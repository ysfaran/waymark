import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { expect } from "vitest";

import { integrationTest, runWaymark } from "../cli-test-fixture.js";

const fallback =
  "If no descriptions fit your task or the documents leave a question unanswered, try waymark find --grep '<task terms>' across the repository.";

integrationTest(
  "discover help works outside a repository",
  ({ temporaryRepositoryPath: root }) => {
    const help = discover(root, "--help");
    for (const option of ["--all", "--scopes", "--kinds", "--tags"]) {
      expect(help).toContain(option);
    }
  },
);

integrationTest(
  "a scoped journey follows only printed commands, even for one document",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    await addGuide(root, "a", ["payments"]);
    const start = discover(root);
    expect(start).toContain("Scopes:\n  payments — Payments (1 document)\n");
    expect(start).not.toMatch(/unused|support|unscoped|a\.md/);
    expect(start).toContain(fallback);
    const files = followExample(root, start);
    expect(files).toContain("a.md — Guide a");
    expect(files).toContain(
      "Read the relevant files and proceed if they cover your task.",
    );
    expect(files).toContain(fallback);
    expect(files.replace(fallback, "")).not.toMatch(/waymark (show|find)|grep/);
  },
);

integrationTest(
  "printed commands lead from scopes through kinds to readable repository paths",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    await mkdir(join(root, "docs"));
    for (const name of "abcdef")
      await addGuide(root, "docs/" + name, ["payments"]);
    await addGuide(root, "general");
    const before = await readdir(root, { recursive: true });
    const start = discover(root);
    const choices = followExample(root, start);
    expect(choices).toContain("guide — Guides (6 documents)");
    expect(choices).toContain("--kinds, --tags, or both");
    expect(choices).toContain("1 unscoped document");
    const files = followExample(root, choices);
    expect(files).not.toContain("general.md");
    const paths = [...files.matchAll(/^(.+\.md) — /gm)].map(
      (match) => match[1],
    );
    expect(paths).toHaveLength(6);
    for (const path of paths) {
      expect(await readFile(join(root, path!), "utf8")).toContain(
        "kind: guide",
      );
    }
    const all = discover(root, "--all");
    expect(all).toContain("guide — Guides (7 documents)");
    expect(followExample(root, all)).toContain("general.md");
    expect(await readdir(root, { recursive: true })).toEqual(before);
  },
);

integrationTest(
  "discover counts overlapping scopes once at the five and six document boundary",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    for (const name of ["e", "b", "a", "d", "c"]) {
      await addGuide(root, name, ["payments", "support"]);
    }
    await addGuide(root, "outside", ["other"], ["billing"]);
    const scopes = ["--scopes", "payments", "support"];
    const five = discover(root, ...scopes);
    expect(five).toContain(
      "a.md — Guide a\nb.md — Guide b\nc.md — Guide c\nd.md — Guide d\ne.md — Guide e\n",
    );
    expect(five).not.toContain("outside");
    await addGuide(root, "f", ["support"]);
    const six = discover(root, ...scopes);
    expect(six).toContain(
      "Kinds:\n  guide — Guides (6 documents)\nTags:\n  refunds — Refunds (6 documents)\n",
    );
    expect(six).not.toMatch(/unused|billing|\.md/);
    expect(six).toContain(
      "waymark discover --scopes payments support --kinds guide",
    );
    expect(six).toContain(fallback);
    expect(discover(root, "--scopes=payments,support")).toBe(six);
    expect(discover(root, "--scopes", "payments", "--scopes", "support")).toBe(
      six,
    );
    const files = followExample(root, six);
    expect(files.match(/\.md —/g)).toHaveLength(6);
    expect(files).not.toContain("outside");
    expect(discover(root, ...scopes, "--tags", "refunds")).toBe(files);
  },
);

integrationTest(
  "discover skips unused scopes and offers a working kind even without tags",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    for (const name of "abcdef") await addGuide(root, name, [], []);
    const start = discover(root);
    expect(start).not.toMatch(/Scopes:|Tags:|--scopes|--tags|unused/);
    expect(followExample(root, start).match(/\.md —/g)).toHaveLength(6);
  },
);

integrationTest(
  "mixed repositories disclose unscoped documents and allow direct repository-wide filters",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    await addGuide(root, "a", ["payments"]);
    await addGuide(root, "b", [], ["billing"]);
    await writeFile(join(root, "notes.md"), "Unregistered");
    await writeFile(
      join(root, "c.md"),
      "---\nkind: adr\ndescription: Decision\nscopes: [support]\ntags: [refunds]\n---\n",
    );
    const start = discover(root);
    const scoped = discover(root, "--scopes", "payments");
    for (const step of [start, scoped]) {
      expect(step).toContain("1 unscoped document");
      expect(step).toContain("waymark discover --all");
      expect(step).not.toContain("b.md");
    }
    const all = discover(root, "--all");
    expect(all.match(/\.md —/g)).toHaveLength(3);
    expect(all).not.toContain("notes.md");
    const guides = discover(root, "--kinds", "guide");
    expect(guides).toContain("a.md — Guide a\nb.md — Guide b");
    expect(guides).not.toContain("c.md");
    expect(discover(root, "--all", "--kinds", "guide")).toBe(guides);
    expect(discover(root, "--tags", "billing")).toContain("b.md");
    expect(
      discover(
        root,
        "--kinds",
        "guide,adr",
        "--tags",
        "refunds",
        "--tags",
        "billing",
      ),
    ).toBe(all);
    const combined = discover(
      root,
      "--scopes",
      "payments",
      "support",
      "--kinds",
      "guide",
      "--tags",
      "refunds",
      "billing",
    );
    expect(combined).toBe(scoped);
  },
);

integrationTest(
  "discover suggests broadening before grep only when there are documents to find",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    const empty = discover(root);
    expect(empty).toContain("No matching Waymark Documents");
    expect(empty).not.toContain("--all");
    await addGuide(root, "a");
    for (const args of [
      ["--scopes", "unused"],
      ["--tags", "unused"],
      ["--kinds", "adr", "--tags", "refunds"],
    ]) {
      const output = discover(root, ...args);
      expect(output).toContain("No matching Waymark Documents");
      expect(output).toContain("waymark discover --all");
      expect(output).toContain(fallback);
      expect(output.indexOf("--all")).toBeLessThan(output.indexOf(fallback));
    }
  },
);

integrationTest(
  "discover offers one way to broaden an empty selection in a mixed repository",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    await addGuide(root, "general");
    await addGuide(root, "scoped", ["payments"]);

    const empty = discover(root, "--scopes", "support");
    expect(empty).toContain("No matching Waymark Documents");
    expect(empty).toContain("To include 1 unscoped document");
    expect(empty.match(/waymark discover --all/g)).toHaveLength(1);
    const files = followExample(root, empty);
    expect(files).toContain("general.md");
    expect(files).toContain("scoped.md");
  },
);

integrationTest(
  "discover rejects conflicting options and invalid identifiers",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    for (const [args, message] of [
      [
        ["--all", "--scopes", "support"],
        "--all cannot be combined with --scopes",
      ],
      [["--scopes", "payments,"], "--scopes contains an empty identifier"],
      [
        ["--kinds", "guide", "--kinds", "guide"],
        '--kinds contains duplicate identifier "guide"',
      ],
      [["--tags", "missing"], '--tags contains undeclared tag "missing"'],
    ] as const) {
      const result = runWaymark({
        arguments: ["discover", ...args],
        workingDirectoryPath: root,
      });
      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(message);
    }
  },
);

integrationTest(
  "discover reports the same repository-wide errors as find before showing choices",
  async ({ temporaryRepositoryPath: root }) => {
    await configure(root);
    await addGuide(root, "a", ["payments"]);
    await addGuide(root, "invalid", ["other"], ["unknown"]);
    for (const path of ["invalid.md", "waymark.yml"]) {
      if (path === "waymark.yml")
        await writeFile(join(root, path), "kinds: []\ntags: {}\n");
      const run = (command: string) =>
        runWaymark({
          arguments: [command, "--scopes", "payments"],
          workingDirectoryPath: root,
        });
      const result = run("discover");
      expect(result.status).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(path);
      expect(result.stderr).toBe(run("find").stderr);
    }
  },
);

function discover(root: string, ...args: string[]): string {
  const result = runWaymark({
    arguments: ["discover", ...args],
    workingDirectoryPath: root,
  });
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  return result.stdout;
}

function followExample(root: string, output: string): string {
  const example = /^  waymark discover (.+)$/m.exec(output);
  expect(example).not.toBeNull();
  return discover(root, ...example![1]!.split(" "));
}

async function configure(root: string) {
  await writeFile(
    join(root, "waymark.yml"),
    "scopes: {payments: Payments, support: Support, other: Other, unused: Unused}\n" +
      "kinds: {guide: Guides, adr: Decisions, unused: Unused}\n" +
      "tags: {refunds: Refunds, billing: Billing, unused: Unused}\n",
  );
}

async function addGuide(
  root: string,
  name: string,
  scopes: string[] = [],
  tags: string[] = ["refunds"],
) {
  await writeFile(
    join(root, name + ".md"),
    `---\nkind: guide\ndescription: Guide ${name}\nscopes: [${scopes.join(", ")}]\ntags: [${tags.join(", ")}]\n---\n`,
  );
}
