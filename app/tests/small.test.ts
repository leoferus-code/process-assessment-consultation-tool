// Small things that stopped people who used PACT for the first time. Each has its own test, so it can't come back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { whenHere } from "../../server/tests/needs.ts";
import * as E from "../src/edit.ts";
import { firstOwner, look, okay, openRobot, startSite, tap } from "./robot.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person(); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

const open = (scores = false) => { let t = E.addQuestions(E.setWho(E.blankProject("Small", ""), "nobody-named", []), [{ text: "How did it go?" }]); const [x, scale] = E.useScale(t, "good-to-poor"); t = E.setKind(x, "Q1", "scale", scale); return { ...(scores ? E.setScored(t, true) : t), version: "1.0.0" }; };
const send = async (collection: string, forms: number) => { const { key: link } = await okay(owner, "link.make", { collection }); for (let n = 0; n < forms; n++) { const { key } = await okay(owner, "form.begin", { link }), { revision } = await okay(owner, "form.save", { key, revision: 1, answers: { Q1: "3" } }); await okay(owner, "form.send", { key, revision }); } };

test("A new project: straight to the second step, one Next on each step, and no talk of versions before there are any", async () => {
  await owner.goto("/#/new"); await owner.getByLabel("A short name for your project").fill("First"); await tap(owner, "Make my project"); await owner.getByRole("heading", { name: /Step 2 of [67]: Audience/ }).waitFor();
  assert.equal(await owner.locator("main").getByRole("link", { name: /^Next/ }).count(), 1); await owner.getByLabel(/Anyone, with no names/).check();
  await owner.locator(".steps").getByRole("link", { name: /Questions/ }).click(); await owner.getByLabel("Add a question").fill("How was it?"); await owner.getByRole("button", { name: "Add a question", exact: true }).click(); await owner.getByText("✓ Saved in your draft").waitFor();
  await owner.locator(".steps").getByRole("link", { name: /Publish/ }).click(); const card = owner.locator("section.card", { hasText: "Ready to publish" }); await card.waitFor(); const said = await card.innerText(); assert(!/\d\.\d|old ones|already started/.test(said), said);
  await card.getByText("Version number").click(); await card.getByText(/This will be version \d/).waitFor(); await look(owner, "first-publish"); await tap(owner, "Publish"); await owner.getByRole("heading", { name: /Your project is published/ }).waitFor();
});
test("Once somebody has been asked, publishing says what a change does to earlier answers", async () => {
  const { project } = await okay(owner, "project.create", { name: "Later", template: open() }), { collection } = await okay(owner, "collection.open", { project, label: "June" }); await send(collection, 1);
  const d = await okay(owner, "draft.read", { project }); await okay(owner, "draft.save", { project, revision: d.revision, base: d.base, template: E.addQuestions(d.template, [{ text: "What else?" }]) }); await owner.goto(`/#/p/${project}/build/setup/publish`); await owner.getByText("So new rounds can't be added together with old ones.").waitFor();
});
test("Discover opens on what is still missing, and its help asks for nothing that isn't there", async () => {
  for (const scores of [false, true]) {
    const { project } = await okay(owner, "project.create", { name: `Early ${scores}`, template: open(scores) }), { collection } = await okay(owner, "collection.open", { project, label: "June" }); await send(collection, 2);
    await owner.goto(`/#/p/${project}/discover`); await owner.reload(); await owner.getByRole("heading", { name: "1 more answer needed" }).waitFor();
    if (!scores) { assert.equal(await owner.locator(".help .todo").isVisible(), false); assert.equal(await owner.getByText("Nothing to show yet").count(), 0); await look(owner, "discover-early"); }
  }
});
test("Something that worked is done, also when the page takes long to renew itself", async () => {
  const { project } = await okay(owner, "project.create", { name: "Slow", template: open() }), { collection } = await okay(owner, "collection.open", { project, label: "June" }); await okay(owner, "link.make", { collection });
  await owner.goto(`/#/p/${project}/collect/rounds/${collection}`); await owner.getByRole("button", { name: /Close this link/ }).first().waitFor(); let slow = 0; await owner.route("**/api/link/list", async route => { slow++; await new Promise(r => setTimeout(r, 6000)); await route.continue(); });
  await owner.getByRole("button", { name: /Close this link/ }).first().click(); await owner.waitForTimeout(3000); assert(slow > 0, "The page asks again"); assert.equal(await owner.getByText("One moment").count(), 0); await owner.unroute("**/api/link/list");
});
test("Totals say what the number is, and rounds say what was sent", whenHere("totals"), async () => {
  const { project } = await okay(owner, "project.create", { name: "Numbers", template: open(true) }), { collection } = await okay(owner, "collection.open", { project, label: "June" }); await send(collection, 6);
  await owner.goto(`/#/p/${project}/collect/rounds`); await owner.getByText("6 forms sent").first().waitFor(); await okay(owner, "collection.release", { collection });
  await owner.goto(`/#/p/${project}/discover/totals`); const main = await (async () => { await owner.waitForFunction(() => !document.querySelector("main .wait")); return owner.locator("main").innerText(); })(); if (/%/.test(main)) assert.match(main, /of all possible points, on average/);
});
