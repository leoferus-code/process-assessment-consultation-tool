// Every page of every example, looked at on a phone and on a computer. And every page as each role.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, kitsLibrary, look, okay, openRobot, startSite } from "./robot.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person(); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

for (const [n, entry] of kitsLibrary().entries()) test(`Every page, example ${n + 1}`, async () => {
  const name = entry.template.items?.length ? "project.example" : "", { project } = name ? await okay(owner, name, { name: entry.name }) : await okay(owner, "project.create", { name: "Empty", template: entry.template });
  await owner.goto(`/#/p/${project}`); await owner.reload(); await owner.waitForLoadState("networkidle"); await owner.locator("#menu a").nth(3).waitFor(); const steps = await owner.locator("#menu a").evaluateAll(list => list.map(a => a.getAttribute("href")!).filter(h => h.includes("/p/"))), pages = new Set<string>();
  const bad: string[] = [], see = async (n1: string) => { try { await look(owner, n1); } catch (e) { bad.push(...((e as { actual?: string[] }).actual ?? [String(e)]).slice(0, 4).map(x => `${n1}: ${x}`)); } };
  assert(steps.length >= 3, steps.join());
  for (const s of steps) { await owner.goto(`/${s}`); await owner.locator("h1").waitFor(); for (const h of await owner.locator(".tabs:not(.steps) a").evaluateAll(list => list.map(a => a.getAttribute("href")!))) pages.add(h); if (!pages.size) pages.add(s); pages.add(s); }
  for (const h of pages) { const id = h.split("/").slice(3).join("-"); if (!id.includes("-") && [...pages].some(x => x.startsWith(`${h}/`))) continue; await owner.goto(`/${h}`); await owner.waitForLoadState("networkidle"); assert.equal(await owner.getByText(/This page stopped working|This part isn't working right now/).count(), 0, h); assert.equal(await owner.locator("main [role=alert]").count(), 0, `${h}: ${await owner.locator("main").innerText().then(t => t.slice(0, 400))}`); await see(`example${n + 1}-${id}`); }
  for (const s of ["purpose", "audience", "knowledge", "questions", "analysis", "dashboard", "publish"]) { await owner.goto(`/#/p/${project}/build/setup/${s}`); await owner.waitForLoadState("networkidle"); await owner.locator("main details").evaluateAll(l => l.forEach(d => { (d as HTMLDetailsElement).open = true; })); await see(`example${n + 1}-step-${s}`); }
  assert.deepEqual(bad, []);
});
