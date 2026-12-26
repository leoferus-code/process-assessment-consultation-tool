// Where "Finished here?" leads: build, collect, discover, act, then the next round. Never around in a small circle, and a page may say it is the last.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import type { nextPage as Next, PageDef, Project } from "../src/pages.tsx";

test("What comes after each page", async () => {
  const out = await build({ entryPoints: [fileURLToPath(new URL("../src/pages.tsx", import.meta.url))], bundle: true, write: false, format: "esm", platform: "node", jsx: "automatic", logLevel: "error", banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(process.cwd() + "/");' } }), { nextPage } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0]!.contents).toString("base64")}`) as { nextPage: typeof Next };
  const page = (id: string, path = true, next?: PageDef["next"]): PageDef => ({ id, order: 1, open: () => true, show: () => null, path, ...(next ? { next } : {}) }), p = {} as Project;
  const open = [page("build/setup"), page("collect/rounds"), page("discover/results"), page("act/plan"), page("act/check"), page("act/mine", false, () => null), page("act/other", false, () => "nowhere"), page("act/far", false, () => "discover/results"), page("act/broken", false, () => { throw new Error("no"); }), page("setup/log", false)], after = (id: string, list = open) => nextPage(id, list, p)?.id ?? null, was = console.error; console.error = () => {};
  try { assert.deepEqual(["", "build/setup", "collect/rounds", "discover/results", "act/plan", "act/check", "act/mine", "act/other", "act/far", "act/broken", "setup/log"].map(id => after(id)), ["build/setup", "collect/rounds", "discover/results", "act/plan", "act/check", "collect/rounds", null, "collect/rounds", "discover/results", "collect/rounds", "collect/rounds"]); } finally { console.error = was; }
  const steps = page("build/setup", true, (_p, arg) => (arg?.[0] === "publish" ? undefined : null)), on = (...arg: string[]) => nextPage("build/setup", [steps, page("build/preview")], p, arg)?.id ?? null; assert.deepEqual([on(), on("questions"), on("publish")], [null, null, "build/preview"], "A page can look at where somebody is on it");
  assert.equal(after("act/check", [page("act/check")]), null, "Somebody who can't open anything else gets no box");
});
