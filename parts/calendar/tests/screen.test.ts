import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { firstOwner, look, nameless, okay, openExample, openRobot, SIZES, startSite, tap } from "../../../app/tests/robot.ts";
import { whenHere } from "../../../server/tests/needs.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page, project = "", plan = "", task = "";
before(async () => {
  site = await startSite(); robot = await openRobot(site.address); owner = await robot.person("phone"); await firstOwner(owner); await openExample(owner, nameless().name); project = owner.url().split("/p/")[1]!.split("/")[0]!;
  plan = (await okay(owner, "plan.start", { project, name: "Quicker answers", zone: "America/New_York", day: "2026-03-07", time: "09:00" })).plan; const me = (await okay(owner, "plan.read", { project, plan })).people[0].id; [task] = (await okay(owner, "plan.add", { project, plan, tasks: [{ text: "Raise it from 43% to 60%", status: "open", order: 1, origin: { from: "own" }, owner: { person: me }, when: { after: { event: "start", amount: 1, unit: "days" } } }] })).tasks;
});
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });
const see = async (p: Page, name: string) => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); await look(p, name); };

test("On an Android phone Google comes first. Others stay, and a result in the words is noticed", whenHere("plan"), async () => {
  const context = await robot.browser.newContext({ baseURL: site.address, viewport: SIZES.phone, hasTouch: true, storageState: await owner.context().storageState(), userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" }), page = await context.newPage(); page.setDefaultTimeout(8000);
  await page.goto(`/#/p/${project}/act/my-tasks`); await page.getByText("Add to my calendar").click(); const ways = page.locator(".ways a"); await ways.first().waitFor(); assert.deepEqual(await ways.allInnerTexts(), ["Google Calendar, for Android phones", "Apple Calendar, for iPhone, iPad and Mac", "Outlook, with your own account", "Outlook, for work or school", "Any other calendar", "Keep my calendar up to date"]);
  await page.getByText("hold a number").waitFor(); assert.equal(new URL((await ways.first().getAttribute("href"))!).searchParams.get("text"), "A task in PACT"); await see(page, "calendar-task"); await page.locator("label.choice", { hasText: "Use the words of the task" }).click(); assert.equal(new URL((await ways.first().getAttribute("href"))!).searchParams.get("text"), "Raise it from 43% to 60%"); await context.close();
});
test("A file can be saved, and a new date is pointed out", whenHere("plan"), async () => {
  await owner.goto(`/#/p/${project}/act/my-tasks`); await owner.getByText("Add to my calendar").click(); const [down] = await Promise.all([owner.waitForEvent("download"), owner.getByRole("link", { name: "Any other calendar" }).click()]), text = readFileSync(await down.path(), "utf8"); assert.match(text, /^BEGIN:VCALENDAR\r\n/); assert.match(text, /DTSTART:20260308T130000Z/);
  await owner.getByText("It isn't in your calendar until you save it there.").waitFor(); const d = await okay(owner, "plan.read", { project, plan }); await okay(owner, "plan.events", { project, plan, name: d.plan.name, zone: d.plan.zone, events: [{ ...d.plan.events[0], day: "2026-04-01" }], revision: d.plan.revision }); await owner.reload(); await owner.getByText("The date has changed since you put this in your calendar").waitFor(); await see(owner, "calendar-moved"); assert(task);
});
test("Keeping a calendar up to date is one press away from My tasks and from Your account", whenHere("plan"), async () => {
  for (const at of [`/#/p/${project}/act/my-tasks`, "/#/account"]) { await owner.goto(at); await owner.locator("section.card", { hasText: "Keep my calendar up to date" }).getByRole("link", { name: "Set up my calendar link" }).click(); await owner.getByRole("heading", { name: "Your private link" }).waitFor(); }
});
test("The private link: made once, shown once, cut off at once", whenHere("plan"), async () => {
  await owner.goto("/#/copy/my-calendar"); await tap(owner, "Make my private link"); const address = await owner.locator("p.key").innerText(); await see(owner, "calendar-link"); assert.equal((await fetch(address)).status, 200); await owner.reload(); await owner.getByText("A calendar last read it on").waitFor(); assert.equal(await owner.locator("p.key").count(), 0);
  await owner.getByText("Cut the link off").click(); await owner.getByRole("button", { name: "Cut it off" }).click(); await owner.getByText("The link is cut off.").waitFor(); assert.equal((await fetch(address)).status, 404);
});
