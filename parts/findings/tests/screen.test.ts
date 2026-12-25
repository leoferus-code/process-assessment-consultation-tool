import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, heading, look, okay, openExample, openRobot, scored, startSite, tap, twoSided } from "../../../app/tests/robot.ts";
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
  const top = await cards.first().innerText(); assert.match(top, /How far apart: high priority investigation/i); assert.match(top, /How it goes: immediate management review/i); assert.match(top, /3 points apart\./); assert.equal(await cards.first().getByText("Compare the two ratings on each shared item").isVisible(), false, "the full rule waits behind the button"); await owner.getByRole("button", { name: /^Show the other/ }).click(); const titles = await cards.locator("h2").allInnerTexts(); assert(titles.length > 3); assert.equal(new Set(titles.map(t => t.replace(/^\d+\. /, ""))).size, titles.length); await owner.getByRole("button", { name: "Show fewer" }).click();
  await tap(owner, "Write down what you saw"); await owner.getByLabel("What did you see?").fill("Two people asked for the same key."); await owner.getByLabel("What might explain it?").fill("There is only one key"); await owner.getByLabel("What could be done next?").fill("Order a second key"); await see("findings-write"); await tap(owner, "Save this");
  const card = owner.locator("section.card", { hasText: "Two people asked for the same key." }); await card.getByText("Only a guess").first().waitFor(); await card.getByText("The next step has no source yet.").waitFor(); await see("findings-written");
});
test("Scores: the first fixes, each with the question it is about", whenHere("scores"), async () => {
  await openExample(owner, scored().name); const project = idOf(owner); await owner.goto(`/#/p/${project}/discover/findings`); const cards = owner.locator("section.card", { hasText: "Why PACT shows this" }); await cards.first().waitFor(); await cards.first().getByText("A next step:").waitFor(); await see("findings-scores"); await owner.getByRole("button", { name: /^Show the other/ }).click(); assert((await cards.count()) > 5);
});
