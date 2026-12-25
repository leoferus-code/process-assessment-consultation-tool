import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, look, okay, openExample, openRobot, startSite, tap, twoSided } from "../../../app/tests/robot.ts";
import { whenHere } from "../../../server/tests/needs.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person("phone"); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });
const see = async (p: Page, name: string) => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); await look(p, name); };

test("What needs you leads to the right page, and leaders see two numbers and no name", whenHere("two-sides", "plan", "followup", "requests"), async () => {
  await openExample(owner, twoSided().name); const project = owner.url().split("/p/")[1]!.split("/")[0]!, { plan } = await okay(owner, "plan.start", { project, name: "Spring", zone: "UTC", day: "2026-03-02" }), people = ["Annika", "Bogdan", "Cyrus", "Dimitri", "Edwina", "Florin"];
  await okay(owner, "plan.add", { project, plan, tasks: people.map((n, k) => ({ text: `Help ${n}`, status: k < 3 ? "completed" : "open", order: k, origin: { from: "own" }, owner: { name: n }, ...(k === 5 ? { when: { day: "2026-01-02" } } : {}) })) });
  await owner.goto(`/#/p/${project}`); await owner.getByRole("link", { name: "See what needs you" }).click(); await owner.locator(".needs li").first().waitFor(); await see(owner, "review-queue"); await owner.getByRole("button", { name: /^Show the other/ }).click().catch(() => {}); await owner.getByRole("link", { name: "Open the task: Help Florin" }).click(); await owner.getByRole("heading", { name: "Spring" }).waitFor();
  const kit = twoSided(), wide = kit.template.privacy!.access!.find(a => a.may.includes("totals") && !a.may.includes("comparisons"))!, { key } = await okay(owner, "member.invite", { project, email: "totals@example.com", role: wide.role, reach: "all" }), page = await robot.person("phone"); await page.goto(`/#/join/${key}`); await page.getByLabel("Your name").fill("Toni"); await page.getByLabel("Choose a password").fill("only-for-these-tests"); await tap(page, "Join"); await page.getByRole("heading", { name: /example, made up/ }).waitFor();
  await page.goto(`/#/p/${project}/discover/leaders`); await page.locator(".barline", { hasText: "All tasks done" }).waitFor(); await see(page, "leaders"); const text = await page.locator("main").innerText(); assert.match(text, /50%/); for (const n of people) assert(!text.includes(n)); assert.equal(await page.locator(".tabs a", { hasText: "What needs you" }).count(), 0);
  await page.goto(`/#/p/${project}/act`); await page.getByRole("heading", { name: "Nothing for you right now" }).waitFor(); const act = await page.locator("main").innerText(); for (const n of people) assert(!act.includes(n));
});
