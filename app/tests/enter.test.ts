// From an empty copy to a signed-in Home, without a terminal. Then a second person, and what each may open.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { firstOwner, heading, look, okay, openExample, openRobot, twoSided, PASSWORD, signIn, startSite, tap, twoSteps } from "./robot.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>;
before(async () => { site = await startSite(); robot = await openRobot(site.address); });
after(async () => { try { await robot?.close(); } finally { await site?.close(); } });

test("The first owner sets up the copy, opens an example, and signs in again", async () => {
  const page = await robot.person(); await page.goto("/"); await look(page, "first-setup");
  await page.getByLabel("Setup key").fill("wrong"); await page.getByLabel("Your name").fill("K"); await page.getByLabel("Email").fill("k@example.com"); await page.getByLabel("Choose a password").fill(PASSWORD); await tap(page, "Make my account"); await page.getByRole("alert").getByText("This setup key isn't right").waitFor();
  const { secret } = await firstOwner(page); kept = secret; await look(page, "home-empty");
  await openExample(page, twoSided().name); await page.getByText("Example: every answer is made up").waitFor(); await look(page, "project-home");
  await page.getByRole("link", { name: "Home", exact: true }).click(); await heading(page, /Ask the right people/); await page.getByText("Your projects").waitFor(); await look(page, "home");
  await page.getByRole("link", { name: "Your account" }).click(); await heading(page, "Your account"); await look(page, "account"); await tap(page, "Sign out of this device");
  await look(page, "sign-in"); await page.getByLabel("Email").fill("keeper@example.com"); await page.getByLabel("Password").fill("not-the-password"); await tap(page, "Sign in"); await page.getByText("This email and password don't go together.").waitFor();
  await signIn(page, "keeper@example.com", secret); await heading(page, /Ask the right people/);
});
test("Someone who is invited joins on a phone, and sees only what is theirs", async () => {
  const owner = await robot.person(); await signIn(owner, "keeper@example.com", kept); await heading(owner, /Ask the right people/);
  const { projects } = await okay(owner, "me"), project = projects[0].id, { kit } = await okay(owner, "project.read", { project }), role = kit.organization.roles.at(-1).id, { key } = await okay(owner, "member.invite", { project, email: "guest@example.com", role });
  const guest = await robot.person("phone"); await guest.goto(`/#/join/${key}`); await heading(guest, "You are invited"); await look(guest, "join");
  await guest.getByLabel("Your name").fill("Gus Guest"); await guest.getByLabel("Choose a password").fill(PASSWORD); await tap(guest, "Join"); await guest.getByRole("heading", { level: 1 }).filter({ hasNotText: "You are invited" }).waitFor();
  if (await guest.getByRole("heading", { name: "Turn on two-step sign-in" }).isVisible()) { await look(guest, "two-steps"); await twoSteps(guest); }
  await heading(guest, /example, made up/); await look(guest, "project-home-guest");
  await guest.goto(`/#/join/${key}`); await guest.getByText("This invitation doesn't work any more").waitFor();
  await guest.goto("/#/p/made-up-id"); await heading(guest, "This page isn't here"); await look(guest, "not-here");
});
test("With the keyboard alone: skip to the content, and the focus always shows", async () => {
  const page = await robot.person(); await page.goto("/"); await heading(page, "Sign in"); await page.keyboard.press("Tab"); assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Skip to the content"); await page.keyboard.press("Enter"); assert.equal(await page.evaluate(() => document.activeElement?.tagName), "H1");
  await page.keyboard.press("Tab"); assert.equal(await page.evaluate(() => (document.activeElement as HTMLInputElement).type), "email"); assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle), "none");
});
let kept = "";

