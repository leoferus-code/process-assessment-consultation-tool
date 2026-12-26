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
  await page.goto(`/#/p/${project}/discover/leaders`); await page.getByRole("heading", { name: "No totals yet" }).waitFor(); await see(page, "leaders-none");
  // Six people with an account and a task. Typed names never count.
  const guest = await robot.person(); await guest.goto("/"); for (const n of ["Una", "Vera", "Wim", "Xeno"]) { const { key: k } = await okay(owner, "member.invite", { project, email: `${n.toLowerCase()}@example.com`, role: wide.role, reach: "all" }); await okay(guest, "invitation.accept", { key: k, name: n, password: "only-for-these-tests" }); } const all = (await okay(owner, "plan.read", { project, plan })).people.filter((x: { account: boolean }) => x.account); assert.equal(all.length, 6);
  await okay(owner, "plan.add", { project, plan, tasks: all.map((x: { id: string }, k: number) => ({ text: `Do ${k}`, status: k < 3 ? "completed" : "open", order: k, origin: { from: "own" }, owner: { person: x.id } })) }); await page.reload(); await page.locator(".level", { hasText: "About half" }).waitFor(); await see(page, "leaders"); const text = await page.locator("main").innerText(); assert(!/\d+ ?%/.test(text)); for (const n of [...people, "Una", "Vera"]) assert(!text.includes(n)); assert.equal(await page.locator(".tabs a", { hasText: "What needs you" }).count(), 0);
  // Too few are left, and a part that is too slow. The server's side of both is in the other tests.
  const say = (p: Page, name: string, body: object) => p.route(`**/api/review/${name}`, route => route.fulfill({ json: body })); await say(page, "leaders", { view: { done: "half", better: "few" }, taken: "2026-11-02", still: true, slow: [] }); await page.reload(); await page.getByText("These words don't change any more.").waitFor(); assert.equal(await page.getByText("They move on once a month").count(), 0); await see(page, "leaders-still"); await page.unrouteAll();
  await say(owner, "queue", { lines: [], slow: ["The plan"] }); await owner.goto(`/#/p/${project}/act/review`); await owner.reload(); await owner.getByText("This took too long, so it isn't on the page: The plan.").waitFor(); assert.equal(await owner.getByText("Nothing needs you right now").count(), 0); await see(owner, "review-slow"); await owner.unrouteAll(); await tap(owner, "Try again"); await owner.locator(".needs li").first().waitFor();
  await page.goto(`/#/p/${project}/act`); await page.getByRole("heading", { name: /^Do / }).waitFor(); const act = await page.locator("main").innerText(); for (const n of people) assert(!act.includes(n));
});
