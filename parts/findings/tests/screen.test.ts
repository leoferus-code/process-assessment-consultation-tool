import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, kitWith, heading, look, okay, openExample, openRobot, scored, startSite, tap, twoSided } from "../../../app/tests/robot.ts";
import { whenHere } from "../../../server/tests/needs.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person(); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });
const see = async (name: string) => { await owner.evaluate(() => scrollTo(0, 0)); await owner.waitForTimeout(200); await look(owner, name); };
const idOf = (p: Page) => p.url().split("/p/")[1]!.split("/")[0]!;

test("Two sides: what stands out, in words, and what a person writes stays a guess where it is one", whenHere("two-sides", "coaching"), async () => {
  await openExample(owner, twoSided().name); const project = idOf(owner), first = (await okay(owner, "overview.read", { project })).at(-1); await owner.goto(`/#/p/${project}/discover/findings/${first.id}`); await heading(owner, "Discover");
  const cards = owner.locator("section.card", { hasText: "Why PACT shows this" }); await cards.first().waitFor(); assert.equal(await cards.count(), 3); await see("findings");
  // One question is one card, also when it stands out for two reasons. What was seen can be read aloud.
  const top = await cards.first().innerText(); assert.match(top, /Why it is here: The two ratings are 3 or more apart\. This question matters a lot here/); assert.doesNotMatch(top, /high priority|management review/i, "the project's own words wait behind the button"); await cards.first().getByText("Why PACT shows this").click(); assert.match(await cards.first().innerText(), /How far apart\. The project calls this "high priority investigation"/i); await cards.first().getByText("Why PACT shows this").click(); assert.match(top, /3 points apart\./); assert.equal(await cards.first().getByText("Compare the two ratings on each shared item").isVisible(), false, "the full rule waits behind the button"); await owner.getByRole("button", { name: /^Show the other/ }).click(); const titles = await cards.locator("h2").allInnerTexts(); assert(titles.length > 3); assert.equal(new Set(titles.map(t => t.replace(/^\d+\. /, ""))).size, titles.length); await owner.getByRole("button", { name: "Show fewer" }).click();
  // Without a choice, the round with the most urgent things opens. It says how many others there are.
  const { rounds } = await okay(owner, "findings.rounds", { project }), most = Math.max(...rounds.map((r: { urgent: number }) => r.urgent)); await owner.goto(`/#/p/${project}/discover/findings`); await cards.first().waitFor(); const open = await owner.getByLabel("Which round?").inputValue(); assert.equal(rounds.find((r: { id: string }) => r.id === open).urgent, most); if (rounds.some((r: { id: string; urgent: number }) => r.id !== open && r.urgent)) await owner.getByText(/(other rounds have|Another round has) \d+ urgent/).waitFor(); await see("findings-most-urgent"); await owner.goto(`/#/p/${project}/discover/findings/${first.id}`); await cards.first().waitFor();
  await tap(owner, "Write down what you saw"); await owner.getByLabel("What did you see?").fill("Two people asked for the same key."); await owner.getByLabel("What might explain it?").fill("There is only one key"); await owner.getByLabel("What could be done next?").fill("Order a second key"); await see("findings-write"); await tap(owner, "Save this");
  const card = owner.locator("section.card", { hasText: "Two people asked for the same key." }); await card.getByText("Only a guess").first().waitFor(); await card.getByText("The next step has no source yet.").waitFor(); await see("findings-written");
});
test("Scores: the first fixes, each with the question it is about", whenHere("scores"), async () => {
  await openExample(owner, scored().name); const project = idOf(owner); await owner.goto(`/#/p/${project}/discover/findings`); const cards = owner.locator("section.card", { hasText: "Why PACT shows this" }); await cards.first().waitFor(); await cards.first().getByText("A next step:").waitFor(); await see("findings-scores"); await owner.getByRole("button", { name: /^Show the other/ }).click(); assert((await cards.count()) > 5);
});
test("A gap between groups counts once somebody has ticked every check", whenHere("scores"), async () => {
  const kit = kitWith(t => (t.briefs ?? []).some(b => b.rules?.some(r => r.kind === "gap" && r.checkFirst?.length))); await openExample(owner, kit.name); const project = idOf(owner), rounds = (await okay(owner, "collection.list", { project })) as { id: string }[]; let at = "";
  for (const r of rounds) if ((await okay(owner, "findings.list", { collection: r.id })).findings.some((f: { checks?: unknown[] }) => f.checks?.length)) at = r.id; assert(at, "one round of the example has such a gap");
  await owner.goto(`/#/p/${project}/discover/findings/${at}`); await owner.locator("section.card", { hasText: "Why PACT shows this" }).first().waitFor(); const more = owner.getByRole("button", { name: /^Show the other/ }); if (await more.count()) await more.click(); const card = owner.locator("section.card", { hasText: "Tick what you have checked" }), boxes = card.locator("fieldset label.choice"); await card.waitFor(); assert.equal(await boxes.count(), 3); assert.equal(await card.getByText("A next step:").count(), 0);
  for (let n = 0; n < 3; n++) { await boxes.nth(n).click(); await card.locator("fieldset label.choice.picked").nth(n).waitFor(); if (n === 0) await see("findings-checks"); } await card.getByText("A next step:").waitFor();
});
