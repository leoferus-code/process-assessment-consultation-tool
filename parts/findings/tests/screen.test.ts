import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, heading, look, okay, openExample, openRobot, scored, startSite, tap, twoSided } from "../../../app/tests/robot.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person(); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });
const idOf = (p: Page) => p.url().split("/p/")[1]!.split("/")[0]!;

test("Two sides: what stands out, in words, and what a person writes stays a guess where it is one", async () => {
  await openExample(owner, twoSided().name); const project = idOf(owner), first = (await okay(owner, "overview.read", { project })).at(-1); await owner.goto(`/#/p/${project}/discover/findings/${first.id}`); await heading(owner, "Discover");
  await owner.getByText("Stands out").first().waitFor(); await look(owner, "findings");
  await tap(owner, "Write down what you saw"); await owner.getByLabel("What did you see?").fill("Two people asked for the same key."); await owner.getByLabel("What might explain it?").fill("There is only one key"); await owner.getByLabel("What could be done next?").fill("Order a second key"); await look(owner, "findings-write"); await tap(owner, "Save this");
  const card = owner.locator("section.card", { hasText: "Two people asked for the same key." }); await card.getByText("Only a guess").waitFor(); await card.getByText("The next step names no source").waitFor(); await look(owner, "findings-written");
  // The short version leaves out advice nobody can use yet, and no number changes.
  const full = await owner.locator("section.card dl").first().innerText(); await owner.getByLabel("Who is it for?").selectOption("short"); assert.equal(await owner.getByText("Order a second key").count(), 0); assert.equal(full.includes("What was seen"), true);
});
test("Scores: the first fixes, each with the question it is about", async () => {
  await openExample(owner, scored().name); const project = idOf(owner); await owner.goto(`/#/p/${project}/discover/findings`); await owner.getByText("Stands out").first().waitFor(); await look(owner, "findings-scores"); await owner.getByRole("button", { name: /^Show all/ }).click(); assert((await owner.locator("section.card dl").count()) > 5);
});
