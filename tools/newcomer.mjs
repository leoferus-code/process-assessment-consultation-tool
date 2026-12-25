// A browser that somebody can use by typing short commands, for the newcomer test (docs/v3/phase-3/PLAN.md, step 7).
// It shows only what is on the screen. Start it, then send commands with "curl -s localhost:<port> -d '<command>'".
//   node tools/newcomer.mjs <address of PACT> <port>
// Commands: see | picture <file> | go <address> | tap <name> | type <label> => <text> | choose <label> => <option> | tick <label> | key <key> | back | file <label> => <path>
import { createServer } from "node:http";
import { chromium } from "playwright-core";

const [address, port, state] = process.argv.slice(2); // state: a saved sign-in, so the test starts inside
if (!address || !port) { console.error("node tools/newcomer.mjs <address> <port>"); process.exit(1); }
const browser = await chromium.launch({ channel: process.env.PACT_BROWSER ?? "chrome", headless: true }), context = await browser.newContext({ viewport: { width: 1100, height: 850 }, baseURL: address, acceptDownloads: true, ...(state ? { storageState: state } : {}) }), page = await context.newPage();
page.setDefaultTimeout(4000); await page.goto(address); let taps = 0;
const near = name => page.getByRole("button", { name }).or(page.getByRole("link", { name })).or(page.getByRole("checkbox", { name })).or(page.getByRole("radio", { name })).or(page.locator("summary", { hasText: name })).filter({ visible: true }), exact = name => new RegExp(`^\\W*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\W*$`, "i");
async function find(name) { for (const n of [exact(name), name]) { const all = near(n); if (await all.count()) return all.first(); } const text = page.getByText(name).filter({ visible: true }); if (await text.count()) return text.first(); throw new Error(`Nothing on the screen is called "${name}".`); }
async function field(label) { for (const x of [page.getByLabel(label, { exact: true }), page.getByLabel(label)]) { const v = x.filter({ visible: true }); if (await v.count()) return v.first(); } throw new Error(`There is no field called "${label}" on the screen.`); }
const see = async () => `${page.url().replace(address, "")}\n${await page.locator("body").ariaSnapshot()}`;
async function run(line) {
  const [, what, rest = ""] = line.trim().match(/^(\w+)\s*([\s\S]*)$/) ?? [], [a, b] = rest.split("=>").map(x => x.trim());
  taps++;
  if (what === "see") { taps--; return see(); }
  if (what === "picture") { taps--; await page.screenshot({ path: rest }); return `Saved ${rest}`; }
  if (what === "go") await page.goto(rest); else if (what === "back") await page.goBack(); else if (what === "tap") await (await find(rest)).click(); else if (what === "type") await (await field(a)).fill(b ?? ""); else if (what === "choose") await (await field(a)).selectOption({ label: b }); else if (what === "tick") await (await field(rest)).click(); else if (what === "key") await page.keyboard.press(rest); else if (what === "file") await (page.getByLabel(a)).first().setInputFiles(b); else throw new Error("Unknown command.");
  await page.waitForTimeout(500); return see();
}
createServer((req, res) => { let body = ""; req.on("data", d => { body += d; }).on("end", async () => { let out; try { out = body.trim() === "stop" ? "Bye" : await run(body); } catch (e) { out = `That didn't work: ${String(e.message).split("\n")[0]}`; } res.end(`${out}\n[${taps} actions so far]\n`); if (body.trim() === "stop") { await browser.close(); process.exit(0); } }); }).listen(Number(port), "127.0.0.1", () => console.log(`Ready on ${port}`));
