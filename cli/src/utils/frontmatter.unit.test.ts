import { expect, test } from "vitest";

import { parseFrontmatter } from "./frontmatter.js";

test("a delimiter inside the body does not start frontmatter", () => {
  expect(parseFrontmatter("Title\n---\ntitle: Section\n---\n")).toEqual({
    kind: "none",
  });
});

test.each(["---\ntitle: Missing delimiter\n", "---\ntitle: [\n---\n"])(
  "unterminated or invalid YAML frontmatter is malformed",
  (source) => {
    expect(parseFrontmatter(source)).toEqual({ kind: "malformed" });
  },
);

test("parsing preserves the body after the first closing delimiter", () => {
  const body = "\r\nContent\r\n---\r\nMore content";
  expect(parseFrontmatter(`---\r\ntitle: Intro\r\n---  \r\n${body}`)).toEqual({
    kind: "parsed",
    value: { title: "Intro" },
    body,
  });
});
