// The AI pieces inside the pages of the parts for findings and plans. When those parts aren't there, this is skipped.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, kitWith, look, okay, openRobot, startSite, tap } from "../../../app/tests/robot.ts";

const skip = ["findings", "plan"].every(p => existsSync(new URL(`../../${p}/app.tsx`, import.meta.url))) ? false : "The parts for findings and plans aren't here";
let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page, project = "";
before(async () => { if (skip) return; site = await startSite(); robot = await openRobot(site.address); owner = await robot.person("phone"); await firstOwner(owner); const entry = kitWith(t => !t.comparison && (t.rules ?? []).some(r => r.kind === "band")); project = (await okay(owner, "project.example", { name: entry.name })).project; await owner.reload(); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

test("Without AI, the page with findings has no AI buttons", { skip }, async () => { await owner.goto(`/#/p/${project}/discover/findings`); await owner.waitForLoadState("networkidle"); assert.equal(await owner.getByRole("button", { name: "Let AI help" }).count(), 0); });
test("At a finding: explained, asked about, and a draft for a next step, always marked as AI", { skip }, async () => {
  await okay(owner, "ai.connect", { provider: "pretend", model: "pretend", most: 50 }); await okay(owner, "ai.allow", { project, use: true, apps: false, names: false, comments: false }); await owner.reload(); await owner.waitForLoadState("networkidle"); await owner.getByRole("button", { name: "Let AI help" }).first().click(); const explain = owner.getByRole("button", { name: "Explain this" }).first();
  await explain.click(); await owner.getByText("Written by the pretend AI").first().waitFor(); const said = await owner.locator(".ai-text").first().innerText(), title = (await owner.getByRole("heading", { level: 2 }).first().innerText()).replace(/^\d+\. /, ""); assert.ok(said.includes(title.slice(0, 40)), `the text is about this finding: ${said}`); await owner.evaluate(() => scrollTo(0, 0)); await owner.waitForTimeout(300); await look(owner, "ai-at-finding"); await owner.getByRole("button", { name: "Draft a next step" }).first().click(); await owner.getByText("Why:").first().waitFor(); await owner.evaluate(() => scrollTo(0, 0)); await owner.waitForTimeout(300); await look(owner, "ai-draft-at-finding"); await owner.getByRole("button", { name: "Suggest questions" }).first().click(); await owner.getByText("What would make this easier?").waitFor();
});
test("In a plan that starts from a finding: the draft is changed by a person first, and the plan says who drafted it", { skip }, async () => {
  await owner.evaluate(() => scrollTo(0, 0)); await owner.getByRole("link", { name: "Make a task from this" }).first().click(); const name = owner.getByLabel("What is this plan for?"); await name.waitFor(); await name.fill("After the round"); await tap(owner, "Start a plan");
  await owner.getByRole("heading", { name: "Let AI draft it" }).waitFor(); await owner.getByRole("button", { name: "Draft a next step" }).click(); const step = owner.getByLabel("The next step"); await step.waitFor(); await owner.evaluate(() => scrollTo(0, 0)); await owner.waitForTimeout(300); await look(owner, "ai-in-plan"); await step.fill("Ask both what is behind this"); await tap(owner, "Add this to the plan"); await owner.locator("li.task", { hasText: "Ask both what is behind this" }).waitFor();
  const { plans } = await okay(owner, "plan.list", { project }), { tasks } = await okay(owner, "plan.read", { project, plan: plans[0].id }); assert.equal(tasks[0].origin.from, "ai"); assert.equal(tasks[0].findings.length, 1);
});
