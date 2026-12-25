// The Kit Builder's text exists twice, for different agents. Both must say the same.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("The Kit Builder skill and its plain copy are the same", () => {
  const read = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8").replaceAll("\r\n", "\n"), skill = read(".claude/skills/kit-builder/SKILL.md"), plain = read("docs/agents/KIT-BUILDER.md");
  assert.match(skill, /^---\nname: kit-builder\ndescription: .{50,1000}\n---\n\n/); assert.equal(skill.replace(/^---\n[\s\S]*?\n---\n\n/, ""), plain);
  for (const [, path] of plain.matchAll(/`((?:docs|kits|tools)\/[\w./-]+)`/g)) if (!path!.includes("<")) assert(existsSync(new URL(`../../${path}`, import.meta.url)), `${path} doesn't exist`);
});
