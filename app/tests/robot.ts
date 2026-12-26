// The test robot: a real site on this computer, and a real browser that presses the real buttons.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { startNode } from "../../server/src/host-node.ts";
import type { LibraryEntry } from "../../server/src/actions.ts";
import type { PartFiles } from "../../server/src/part.ts";
import type { Patience } from "../../server/src/parts.ts";
import { buildApp } from "../build.mjs";

export const PASSWORD = "only-for-these-tests", SETUP = "robot-setup-key";
const here = (f: string) => fileURLToPath(new URL(f, import.meta.url)), axe = readFileSync(here("../../node_modules/axe-core/axe.min.js"), "utf8"), pictures = here("../pictures");
const freePort = () => new Promise<number>(done => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); }); });
export function kitsLibrary(): LibraryEntry[] {
  const kits = here("../../kits"), json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
  return readdirSync(kits).filter(d => existsSync(join(kits, d, "template.json"))).map(d => { const template = json(join(kits, d, "template.json")), made = join(kits, d, "demo-data.json"), demo = existsSync(made) ? json(made) : null; return { name: template.identity?.name ?? d, template, ...(demo?.collections || demo?.responses ? { demo } : {}) }; });
}
let pages: ReturnType<typeof buildApp> | null = null;
// "lists" and "files" put other parts in place, on the screens and on the server.
export async function startSite({ lists, files, patience, ownServer }: { lists?: { about?: string; app?: string }; files?: PartFiles; patience?: Patience; ownServer?: boolean } = {}) {
  const port = await freePort(), address = `http://localhost:${port}`, folder = mkdtempSync(join(tmpdir(), "pact-robot-"));
  const { server, close } = await startNode({ file: join(folder, "pact.db"), address, secret: "robot-secret-0123456789-0123456789-abc", setupKey: SETUP, backupKey: "robot-backup-key-0123456789-0123456789", library: kitsLibrary(), pages: await (lists ? buildApp({ lists }) : (pages ??= buildApp())), ...(files ? { files } : {}), ...(patience ? { patience } : {}), ...(ownServer ? { ownServer } : {}), proxyHeader: "x-robot" });
  await new Promise<void>(done => server.listen(port, "localhost", done));
  return { address, close: async () => { server.closeAllConnections(); await close(); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } };
}
export const SIZES = { phone: { width: 375, height: 812 }, desk: { width: 1280, height: 900 } };
export type Size = keyof typeof SIZES;

// "expected": trouble that a test makes on purpose.
export async function openRobot(address: string, expected?: RegExp) {
  const browser: Browser = await chromium.launch({ channel: process.env.PACT_BROWSER ?? "chrome", headless: true }), wrong: string[] = [];
  let people = 0;
  return {
    browser, wrong,
    // One person, with their own browser. Every person seems to call from another place, so the guessing limit counts each apart.
    async person(size: Size = "desk", zone?: string) { // zone: where their clock is
      const caller = `10.1.${people >> 8}.${++people & 255}`, context: BrowserContext = await browser.newContext({ viewport: SIZES[size], baseURL: address, hasTouch: size === "phone", acceptDownloads: true, ...(zone ? { timezoneId: zone } : {}), extraHTTPHeaders: { "x-robot": caller }, permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage();
      page.setDefaultTimeout(8000);
      page.on("pageerror", e => wrong.push(`${page.url()}: ${e.message}`));
      page.on("console", m => { if (m.type() === "error" && !/status of (4\d\d)/.test(m.text()) && !expected?.test(m.text())) wrong.push(`${page.url()}: ${m.text()}`); });
      return page;
    },
    async close() { await browser.close(); assert.deepEqual(wrong, [], "Something went wrong inside the browser"); },
  };
}
export async function phoneCode(secret: string, at = Date.now()): Promise<string> {
  const bits = [...secret.replace(/=+$/, "")].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join(""), key = Uint8Array.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2))), step = new DataView(new ArrayBuffer(8)); step.setBigUint64(0, BigInt(Math.floor(at / 30000)));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), step.buffer)), n = mac[19]! & 15;
  return String((((mac[n]! & 127) << 24) | (mac[n + 1]! << 16) | (mac[n + 2]! << 8) | mac[n + 3]!) % 1e6).padStart(6, "0");
}
const tap = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
export const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).waitFor();

// Looks at one page the way a careful tester would: nothing cut off, nothing too small to tap, every button and picture has words, and colors are easy to tell apart.
export async function look(page: Page, name: string, { both = true }: { both?: boolean } = {}) {
  const size = page.viewportSize()!, problems: string[] = [];
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.querySelector("main .wait"));
  for (const [kind, view] of Object.entries(both ? SIZES : { now: size })) {
    await page.setViewportSize(view);
    const found = await page.evaluate(() => {
      const out: string[] = [], wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      if (wide > 1) { const right = [...document.querySelectorAll("main *")].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".scroll,pre")).slice(0, 3).map(e => `${e.tagName}.${e.className}: ${(e.textContent || "").slice(0, 40)}`); out.push(`it scrolls sideways by ${wide}: ${right.join(" | ")}`); }
      for (const e of document.querySelectorAll<HTMLElement>("button,select,input:not([type=radio]):not([type=checkbox]):not([hidden]),a.button,.tabs a,#menu a,summary")) { const r = e.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.width < 40) && !e.closest("[hidden]")) out.push(`too small to tap: "${(e.textContent || e.getAttribute("aria-label") || e.id).slice(0, 40)}" ${Math.round(r.width)}x${Math.round(r.height)}`); }
      for (const d of document.querySelectorAll("details:not(.sure)")) { // in "sure", a question stands between the two
        const name = d.querySelector("summary")?.textContent?.trim(), twin = [...d.querySelectorAll("button")].find(b => b.closest("details") === d && b.textContent?.trim() === name); if (twin) out.push(`a fold-out and the button in it have the same name: "${name}"`); }
      if (document.querySelectorAll("h1").length !== 1) out.push(`${document.querySelectorAll("h1").length} main headings`);
      return out;
    });
    problems.push(...found.map(f => `${kind}: ${f}`));
    // Straight into the page's own program space, because the page itself lets nothing foreign load.
    if (!(await page.evaluate("Boolean(window.axe)"))) await page.evaluate(axe);
    const { violations } = await page.evaluate(() => (window as any).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })) as { violations: { id: string; help: string; nodes: { target: string[]; failureSummary: string }[] }[] };
    problems.push(...violations.map(v => `${kind}: ${v.help} (${v.id}) at ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(", ")}: ${v.nodes[0]!.failureSummary.split("\n")[1]?.trim()}`));
    mkdirSync(pictures, { recursive: true }); await page.screenshot({ path: join(pictures, `${name}-${kind}.png`), fullPage: true });
  }
  await page.setViewportSize(size);
  assert.deepEqual(problems, [], `Page "${name}"`);
}

// The first owner, the way a person does it: setup key, password, phone code, saved codes.
export async function firstOwner(page: Page) {
  await page.goto("/"); await heading(page, "Set up this copy of PACT");
  await page.getByLabel("Setup key").fill(SETUP); await page.getByLabel("Your name").fill("Kim Keeper"); await page.getByLabel("Email").fill("keeper@example.com"); await page.getByLabel("Choose a password").fill(PASSWORD); await tap(page, "Make my account");
  const secret = await twoSteps(page); await heading(page, /Ask the right people/);
  return { email: "keeper@example.com", secret };
}
export async function twoSteps(page: Page) {
  await heading(page, "Turn on two-step sign-in"); const secret = (await page.locator("p.key").innerText()).trim();
  await page.getByLabel("Type the code the app shows").fill(await phoneCode(secret)); await tap(page, "Check the code"); await heading(page, "Save these codes"); await tap(page, "I saved them");
  return secret;
}
export async function signIn(page: Page, email: string, secret?: string) {
  await page.goto("/#/"); await heading(page, "Sign in"); await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill(PASSWORD); await tap(page, "Sign in");
  if (secret) { await heading(page, "Enter the code from your phone"); await page.getByLabel("6-number code").fill(await phoneCode(secret)); await tap(page, "Check the code"); }
}
// Straight to the server as this person, for what the screens would never ask.
export const asks = (page: Page, name: string, input: unknown = {}) => page.evaluate(async ([n, i]) => { const r = await fetch(`/api/${(n as string).replaceAll(".", "/")}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(i) }); return { status: r.status, body: await r.json() }; }, [name, input] as const) as Promise<{ status: number; body: any }>;
export async function okay(page: Page, name: string, input: unknown = {}) { const r = await asks(page, name, input); assert.equal(r.status, 200, `${name}: ${JSON.stringify(r.body)}`); return r.body; }
export { tap };
export async function openExample(page: Page, name: string) { await page.goto("/#/"); await page.locator("section.card", { hasText: name }).getByRole("button", { name: "See it with made-up answers" }).click(); await page.getByText("Example: every answer is made up").waitFor(); }
// Finds a saved example by what it can do, never by its name.
export const kitWith = (test: (t: LibraryEntry["template"]) => boolean) => kitsLibrary().find(l => Boolean(l.template.items?.length) && test(l.template))!;
export const twoSided = () => kitWith(t => Boolean(t.comparison)), nameless = () => kitWith(t => t.privacy?.anonymous === true), scored = () => kitWith(t => (t.rules || []).some(r => r.kind === "band" && (r.appliesTo || []).includes("overall")));
export async function newProject(owner: Page, entry: LibraryEntry, name = "Robot project") { const { project } = await okay(owner, "project.create", { name, template: entry.template }); await owner.reload(); return project as string; }
// Answers the open question with one choice, by its place in the list, or with words.
export async function answer(page: Page, n: number) { const radios = page.getByRole("radio"); if (await radios.count()) await radios.nth(Math.min(n, (await radios.count()) - 1)).check(); else await page.getByLabel("Your answer", { exact: true }).fill("Made-up words"); }
