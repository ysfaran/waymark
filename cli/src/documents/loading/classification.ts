import { z } from "zod";

import type { Configuration } from "../../configuration/index.js";
import type { Diagnostic } from "../../diagnostics.js";
import { parseFrontmatter } from "../../utils/frontmatter.js";

const rawFrontmatterSchema = z.record(z.string(), z.unknown());

type RawFrontmatter = z.infer<typeof rawFrontmatterSchema>;

type DocumentClassificationPolicy = Pick<
  Configuration,
  "requireNamespace" | "enableScopes" | "scopes" | "kinds" | "tags"
>;

export type ClassifiedDocument = z.infer<
  ReturnType<typeof createDocumentSchema>
> & {
  body: string;
};

type DocumentClassification =
  | { kind: "unregistered" }
  | { kind: "invalid"; diagnostics: Diagnostic[] }
  | { kind: "waymark"; document: ClassifiedDocument };

export function classifyDocument({
  source,
  policy,
  path,
}: {
  source: string;
  policy: DocumentClassificationPolicy;
  path: string;
}): DocumentClassification {
  const frontmatter = parseFrontmatter(source);
  if (frontmatter.kind === "malformed") {
    return {
      kind: "invalid",
      diagnostics: [
        {
          path,
          field: "frontmatter",
          message: "Malformed YAML frontmatter.",
        },
      ],
    };
  }
  if (frontmatter.kind === "none") {
    return { kind: "unregistered" };
  }

  const frontmatterResult = rawFrontmatterSchema.safeParse(frontmatter.value);
  if (!frontmatterResult.success) return { kind: "unregistered" };

  return classifyMetadata({
    frontmatter: frontmatterResult.data,
    body: frontmatter.body,
    policy,
    path,
  });
}

function classifyMetadata({
  frontmatter,
  body,
  policy,
  path,
}: {
  frontmatter: RawFrontmatter;
  body: string;
  policy: DocumentClassificationPolicy;
  path: string;
}): DocumentClassification {
  const { requireNamespace } = policy;
  const hasNamespace = Object.hasOwn(frontmatter, "waymark");
  const hasRecognizedFlatMetadata =
    Object.hasOwn(frontmatter, "kind") &&
    Object.hasOwn(frontmatter, "description");

  if (requireNamespace && !hasNamespace) return { kind: "unregistered" };
  if (!requireNamespace && !hasNamespace && !hasRecognizedFlatMetadata) {
    return { kind: "unregistered" };
  }

  if (hasNamespace && hasRecognizedFlatMetadata) {
    return {
      kind: "invalid",
      diagnostics: [
        {
          path,
          field: "waymark",
          message: "Flat and namespaced metadata cannot both be declared.",
        },
      ],
    };
  }

  const namespaced = hasNamespace;
  const value = namespaced
    ? frontmatter.waymark
    : {
        kind: frontmatter.kind,
        description: frontmatter.description,
        scopes: frontmatter.scopes,
        tags: frontmatter.tags,
      };
  const fieldPrefix = namespaced ? "waymark." : "";
  const metadataResult = createDocumentSchema(policy).safeParse(value);
  if (!metadataResult.success) {
    return {
      kind: "invalid",
      diagnostics: createDocumentDiagnostics({
        error: metadataResult.error,
        path,
        fieldPrefix,
        rootField: namespaced ? "waymark" : "frontmatter",
      }),
    };
  }

  return {
    kind: "waymark",
    document: { ...metadataResult.data, body },
  };
}

function createDocumentSchema({
  enableScopes,
  scopes: declaredScopes,
  kinds: declaredKinds,
  tags: declaredTags,
}: DocumentClassificationPolicy) {
  return z.strictObject(
    {
      kind: z
        .string({
          error: (issue) =>
            issue.input === undefined
              ? "Document kind is required."
              : "Document kind must be a non-empty string.",
        })
        .refine((kind) => kind.trim() !== "", {
          error: "Document kind must be a non-empty string.",
        })
        .superRefine((kind, context) => {
          if (kind.trim() !== "" && !declaredKinds.has(kind)) {
            context.addIssue({
              code: "custom",
              message: `Undeclared kind "${kind}".`,
            });
          }
        }),
      description: z
        .string({
          error: (issue) =>
            issue.input === undefined
              ? "Document Description is required."
              : "Document Description must be a non-empty string.",
        })
        .refine((description) => description.trim() !== "", {
          error: "Document Description must be a non-empty string.",
        }),
      scopes: z
        .array(z.unknown(), { error: "Expected a YAML sequence of scopes." })
        .default([])
        .superRefine((scopes, context) => {
          if (enableScopes && scopes.length === 0) {
            context.addIssue({
              code: "custom",
              message: "At least one scope is required.",
            });
          }

          if (!enableScopes && scopes.length > 0) {
            context.addIssue({
              code: "custom",
              message: "Remove document scopes or set enableScopes to true.",
            });
            return;
          }

          const seenScopes = new Set<string>();
          for (const scope of scopes) {
            if (typeof scope !== "string" || scope.trim() === "") {
              context.addIssue({
                code: "custom",
                message: "Every scope must be a non-empty string.",
              });
              continue;
            }
            if (seenScopes.has(scope)) {
              context.addIssue({
                code: "custom",
                message: `Duplicate scope "${scope}".`,
              });
              continue;
            }
            seenScopes.add(scope);
            if (!declaredScopes.has(scope)) {
              context.addIssue({
                code: "custom",
                message: `Undeclared scope "${scope}".`,
              });
            }
          }
        })
        .transform((scopes): string[] =>
          scopes.filter((scope): scope is string => typeof scope === "string"),
        ),
      tags: z
        .array(z.unknown(), { error: "Expected a YAML sequence of tags." })
        .default([])
        .superRefine((tags, context) => {
          const seenTags = new Set<string>();
          for (const tag of tags) {
            if (typeof tag !== "string" || tag.trim() === "") {
              context.addIssue({
                code: "custom",
                message: "Every tag must be a non-empty string.",
              });
              continue;
            }
            if (seenTags.has(tag)) {
              context.addIssue({
                code: "custom",
                message: `Duplicate tag "${tag}".`,
              });
              continue;
            }
            seenTags.add(tag);
            if (!declaredTags.has(tag)) {
              context.addIssue({
                code: "custom",
                message: `Undeclared tag "${tag}".`,
              });
            }
          }
        })
        .transform((tags): string[] =>
          tags.filter((tag): tag is string => typeof tag === "string"),
        ),
    },
    { error: "Expected a mapping." },
  );
}

function createDocumentDiagnostics({
  error,
  path,
  fieldPrefix,
  rootField,
}: {
  error: z.ZodError;
  path: string;
  fieldPrefix: string;
  rootField: string;
}): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        diagnostics.push({
          path,
          field: `${fieldPrefix}${key}`,
          message: "Unknown field.",
        });
      }
      continue;
    }
    const field = issue.path.find(
      (segment): segment is string => typeof segment === "string",
    );
    diagnostics.push({
      path,
      field: field === undefined ? rootField : `${fieldPrefix}${field}`,
      message: issue.message,
    });
  }
  return diagnostics;
}
