import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, look, nameless, okay, openExample, openRobot, startSite, tap } from "../../../app/tests/robot.ts";
import { whenHere } from "../../../server/tests/needs.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person("phone"); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });
const see = async (name: string) => { await owner.evaluate(() => scrollTo(0, 0)); await owner.waitForTimeout(200); await look(owner, name); };

test("6 of 10, then 8 of 10: up 20 points, two small samples, and nobody claims the cause", whenHere("plan"), async () => {
  await openExample(owner, nameless().name); const project = owner.url().split("/p/")[1]!.split("/")[0]!, { plan } = await okay(owner, "plan.start", { project, name: "Quicker answers", zone: "UTC", day: "2026-03-02" }); await owner.goto(`/#/p/${project}/act/followup`); await owner.getByRole("heading", { name: "Nothing to check yet" }).waitFor(); await see("followup-none");
  await okay(owner, "plan.add", { project, plan, tasks: [{ text: "Look at the queue every day", status: "open", order: 1, origin: { from: "own" }, baseline: { met: 6, of: 10 }, measure: { id: "sent", text: "Answers sent within 2 days" }, goal: { text: "Most go out in time", met: 8, of: 10 } }] });
  await owner.goto(`/#/p/${project}/act/plan`); await owner.getByRole("button", { name: /^It's done/ }).click(); await owner.getByRole("link", { name: "Check if it helped" }).click(); await owner.getByRole("heading", { name: "2. Was the goal met?" }).waitFor(); await see("followup-before");
  await tap(owner, "Add what you saw"); await owner.getByLabel("This many were right").fill("8"); await owner.getByLabel("Out of how many?").fill("10"); await owner.getByLabel("Did anything else change").fill("People call less"); await see("followup-add"); await tap(owner, "Save what you saw");
  await owner.getByText("6 of 10, then 8 of 10. That is 60%, then 80%: up 20 percentage points.").waitFor(); await owner.getByText("Small samples.").waitFor(); await owner.getByText("Nobody can tell from this.").waitFor(); await see("followup-after");
  await owner.locator("label.choice", { hasText: "Keep going" }).click(); await owner.getByLabel("Why?").fill("Look once more in autumn"); await tap(owner, "Save this decision"); await owner.getByText("Look once more in autumn").waitFor(); assert.equal(await owner.getByRole("button", { name: "Save this decision" }).count(), 0); await see("followup-decided");
  // The start is changed afterward: the answer stays, and the page says so. Taking the task out keeps all of it.
  const t = (await okay(owner, "plan.read", { project, plan })).tasks[0]; await okay(owner, "plan.save", { project, task: t.id, base: t, mine: { ...t, baseline: { met: 1, of: 10 } } }); await owner.reload(); await owner.getByText("was changed after this look").waitFor(); await owner.getByText("up 20 percentage points").waitFor(); await see("followup-corrected");
  const now = (await okay(owner, "plan.read", { project, plan })).tasks[0]; await okay(owner, "plan.save", { project, task: t.id, base: now, mine: { ...now, removed: true } }); await owner.goto(`/#/p/${project}/act/plan`); await owner.getByText("Taken out (1)").click(); await owner.getByRole("link", { name: "See what was seen and decided" }).click(); await owner.getByText("Look once more in autumn").waitFor(); assert.equal(await owner.getByRole("button", { name: "Add what you saw" }).count(), 0);
});
