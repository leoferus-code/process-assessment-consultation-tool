// Projects at their very beginning: nobody asked yet, one form, too few forms, open and closed, with and without names, scores and sections. Every page opens, says something, and never stops working.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { groupMinimum, levelRule, questionsFor } from "../../engine/src/index.ts";
import type { Template } from "../../engine/src/index.ts";
import { has } from "../../server/tests/needs.ts";
import * as E from "../src/edit.ts";
import { firstOwner, look, okay, openRobot, startSite } from "./robot.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); owner = await robot.person(); await firstOwner(owner); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

// Made with the same steps a person takes in the wizard.
type Who = "open" | "nobody-named" | "roles" | "sides";
function made(who: Who, { scores = false, official = false, sections = false, points = true }: { scores?: boolean; official?: boolean; sections?: boolean; points?: boolean } = {}): Template {
  let t = E.setWho(E.blankProject("Early", ""), who, ["Coach", "Player"]); if (sections) t = E.addSection(E.addSection(t, "First part"), "Second part");
  t = E.addQuestions(t, [{ text: "How did it go?" }, { text: "Was it on time?" }, { text: "What worries you most?" }, { text: "How many came?", kind: "number" }, { text: "Which day?", kind: "date" }]); for (const id of ["Q1", "Q2"]) { const [x, scale] = points ? E.useScale(t, "one-to-four") : E.newScale(t); t = E.setKind(x, id, "scale", scale); }
  if (scores) t = E.setScored(t, true); if (official) t = E.setOfficial(t, "coach"); return { ...t, version: "1.0.0" };
}
const fill = (t: Template, setting: object, n: number) => Object.fromEntries(questionsFor(t, setting).map(q => [q.id, q.type === "rating" ? t.scales!.find(s => s.id === q.scale)!.options[n % 2]!.value : q.type === "number" ? n : q.type === "date" ? "2026-01-05" : `Words ${n}`]));
async function round(project: string, t: Template, label: string, forms: number, close: boolean) {
  const { collection } = await okay(owner, "collection.open", { project, label }), sides = t.organization?.perspectives ?? [], roles = t.organization?.roles ?? [], send = async (key: string, side: object, n: number) => okay(owner, "form.send", { key, revision: (await okay(owner, "form.save", { key, revision: 1, answers: fill(t, side, n) })).revision });
  if (sides.length) for (const s of (t.collection?.sequence?.length ? t.collection.sequence.map(id => sides.find(x => x.id === id)!) : sides).slice(0, forms)) { const { key } = await okay(owner, "pass.make", { collection, perspective: s.id, name: `${label} ${s.id}` }); await send((await okay(owner, "pass.start", { key })).key, { perspective: s.id }, 1); }
  else for (let n = 0; n < forms; n++) { const { key: link } = await okay(owner, "link.make", { collection, ...(roles.length ? { role: roles[n % roles.length]!.id } : {}) }); await send((await okay(owner, "form.begin", { link })).key, {}, n); }
  if (close) await okay(owner, "collection.release", { collection }); return collection as string;
}
const states: [string, Template][] = [["one group, no scores", made("open")], ["no names, no scores, choices with points", made("nobody-named")], ["no names, no scores, choices without points", made("nobody-named", { points: false })], ["no names, scores, no sections of its own", made("nobody-named", { scores: true })], ["one group, scores and sections", made("open", { scores: true, sections: true })],
  ["roles, no scores", made("roles", { sections: true })], ["roles, scores, nobody official", made("roles", { scores: true })], ["roles, scores, one official", made("roles", { scores: true, official: true })], ["two sides", made("sides")]];
for (const [what, t] of states) test(`Every page from the start: ${what}`, async () => {
  const { project } = await okay(owner, "project.create", { name: what, template: t }), wrong: string[] = [];
  const lookAt = async (when: string, rounds: string[]) => {
    await owner.goto(`/#/p/${project}`); await owner.reload(); await owner.locator("#menu a").nth(2).waitFor(); const pages = new Set<string>();
    for (const step of await owner.locator("#menu a").evaluateAll(l => l.map(a => a.getAttribute("href")!).filter(h => h.includes("/p/")))) { await owner.goto(`/${step}`); await owner.waitForFunction(() => document.querySelector("h1") && !document.querySelector("main .wait")); const tabs = await owner.locator(".tabs:not(.steps) a").evaluateAll(l => l.map(a => a.getAttribute("href")!)); for (const h of tabs.length ? tabs : [step]) pages.add(h); }
    for (const page of pages) for (const at of [page, ...(/discover|act/.test(page) && page.split("/").length > 4 ? rounds.map(r => `${page}/${r}`) : [])]) {
      await owner.goto(`/${at}`); await owner.waitForFunction(() => document.querySelector("h1") && !document.querySelector("main .wait"), undefined, { timeout: 8000 }).catch(() => wrong.push(`${when}, ${at.split(project)[1]}: it keeps loading`));
      const said = await owner.locator("main").innerText(), alert = await owner.locator("main [role=alert]").count(); if (alert || /stopped working|isn't working right now|undefined|NaN|\[object/.test(said)) wrong.push(`${when}, ${at.split(project)[1]?.replace(/[0-9a-f-]{36}/, "<round>")}: ${said.replaceAll("\n", " ").slice(-260)}`);
    }
  };
  await lookAt("before anybody is asked", []); const most = t.organization?.perspectives?.length ? 2 : 6, ids = [await round(project, t, "Nobody yet", 0, false), await round(project, t, "One form", 1, false), await round(project, t, "Two forms", 2, false)]; await lookAt("rounds still open", ids);
  ids.push(await round(project, t, "Closed small", 2, true), await round(project, t, "Closed", most, true)); await lookAt("rounds closed", ids.slice(-2)); assert.deepEqual(wrong, []);
  // Too early for results: the page says how many answers are missing, and leads to the round.
  if (!levelRule(t) || !has("scores")) return; const more = groupMinimum(t) - 2; await owner.goto(`/#/p/${project}/discover/results/${ids[2]}`); await owner.getByRole("heading", { name: more > 0 ? `${more} more ${more === 1 ? "answer" : "answers"} needed` : "This round is still open" }).waitFor(); await look(owner, `early-${what.replace(/\W+/g, "-")}`);
  await owner.getByRole("link", { name: "Go to the round" }).click(); await owner.getByRole("heading", { name: "Two forms" }).first().waitFor();
});
