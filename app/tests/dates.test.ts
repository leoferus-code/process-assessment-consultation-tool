// Every date follows the reader's own clock. This reader lives where it is already tomorrow, or still yesterday, compared with world time.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { has, whenHere } from "../../server/tests/needs.ts";
import * as E from "../src/edit.ts";
import { firstOwner, okay, openExample, openRobot, startSite, twoSided } from "./robot.ts";

const zone = new Date().getUTCHours() < 12 ? "Etc/GMT+12" : "Pacific/Kiritimati", long = (timeZone: string) => new Date().toLocaleDateString("en-US", { timeZone, month: "long", day: "numeric", year: "numeric" }), here = long(zone), world = long("UTC");
let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, reader: Page;
before(async () => { site = await startSite(); robot = await openRobot(site.address); reader = await robot.person("desk", zone); await firstOwner(reader); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

const said = async (at: string) => { await reader.goto(`/#/p/${at}`); await reader.waitForFunction(() => document.querySelector("h1") && !document.querySelector("main .wait")); return reader.locator("main").evaluate(m => { m.querySelectorAll("details").forEach(d => { d.open = true; }); return (m as HTMLElement).innerText; }); };
async function pages(project: string, list: string[], must: string[]) {
  const wrong: string[] = []; for (const page of list) { const text = await said(`${project}/${page}`); if (text.includes(world)) wrong.push(`${page} shows world time`); if (must.includes(page) && !text.includes(here)) wrong.push(`${page} doesn't show ${here}`); }
  assert.deepEqual(wrong, []);
}
test("Two sides, requests, the log and reports", whenHere("two-sides", "requests", "reports"), async () => {
  assert.notEqual(here, world); await openExample(reader, twoSided().name); const project = reader.url().split("/p/")[1]!.split("/")[0]!, [round] = (await okay(reader, "overview.read", { project })).filter((r: { status: string }) => r.status === "compared"); await okay(reader, "report.freeze", { collection: round.id, kind: "comparison", title: "Kept" });
  const [asked] = await okay(reader, "request.list", { project }); if (asked) await okay(reader, "request.status", { project, request: asked.id, status: "completed", note: "Done" });
  await pages(project, ["collect/rounds", "discover/overview", "discover/history", "discover/reports", "act/requests", "setup/log", "setup/people", "build/setup/publish"], ["discover/history", "discover/reports", ...(asked ? ["act/requests"] : []), "setup/log"]);
});
test("The official result, on the screen and in the file", whenHere("scores"), async () => {
  let t = E.addQuestions(E.setWho(E.blankProject("Days", ""), "roles", ["Lead", "Crew"]), [{ text: "How did it go?" }]); const [x, scale] = E.useScale(t, "good-to-poor"); t = { ...E.setOfficial(E.setScored(E.setKind(x, "Q1", "scale", scale), true), "lead"), version: "1.0.0" };
  const { project } = await okay(reader, "project.create", { name: "Days", template: t }), { collection } = await okay(reader, "collection.open", { project, label: "June" }); for (const role of ["lead", "crew", "crew", "crew"]) { const { key: link } = await okay(reader, "link.make", { collection, role }), { key } = await okay(reader, "form.begin", { link }), { revision } = await okay(reader, "form.save", { key, revision: 1, answers: { Q1: "3" } }); await okay(reader, "form.send", { key, revision }); } await okay(reader, "collection.release", { collection });
  await pages(project, ["discover/results", `discover/results/${collection}`, "discover/teams", ...(has("dashboard") ? ["discover/dashboard"] : []), "collect/rounds"], [`discover/results/${collection}`]);
  await said(`${project}/discover/results`); const [down] = await Promise.all([reader.waitForEvent("download"), reader.getByRole("button", { name: "Save as a spreadsheet" }).click()]), text = readFileSync(await down.path(), "utf8"), day = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date()); assert(text.includes(day(zone)) && !text.includes(day("UTC")), text);
});
