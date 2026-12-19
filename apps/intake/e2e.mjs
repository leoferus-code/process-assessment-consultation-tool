// Full run-through against a running site. Run: node e2e.mjs [base-url] [shots-folder]
// Needs: the site running (npm run dev), a published round, and PASSWORD in the environment.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const B = process.argv[2] || "http://localhost:8787", SHOTS = process.argv[3] || "test-shots", PW = process.env.PASSWORD;
if (!PW) { console.error("Set PASSWORD first."); process.exit(1); }
let fails = 0; const t = (n, ok) => { console.log((ok ? "PASS " : "FAIL ") + n); if (!ok) fails++; };
const browser = await chromium.launch();

// Owner signs in and gets the client's link
const owner = await browser.newPage({viewport:{width:1100, height:900}, deviceScaleFactor:2});
await owner.goto(B + "/admin");
await owner.fill("#pw", "wrong-password"); await owner.click("button:has-text(\"Sign in\")");
t("a wrong password is refused", await owner.locator("text=That password is not right").waitFor().then(() => true, () => false));
await owner.fill("#pw", PW); await owner.click("button:has-text(\"Sign in\")");
await owner.waitForSelector(".link-box");
const link = await owner.textContent(".link-box");
t("the dashboard shows the client's link", /\?k=[\w-]{32}$/.test(link));
await owner.screenshot({path:SHOTS + "/6-owner-dashboard-before.png", fullPage:true});

// Client, on a phone
// DEVICE=phone (default), tablet or desktop: the site must work on any device.
const DEVICES = {phone:{viewport:{width:390, height:844}, isMobile:true, hasTouch:true}, tablet:{viewport:{width:820, height:1180}, isMobile:true, hasTouch:true}, desktop:{viewport:{width:1366, height:850}}};
const DEV = process.env.DEVICE || "phone"; console.log("Device: " + DEV);
const ctx = await browser.newContext({...DEVICES[DEV], deviceScaleFactor:2});
const c = await ctx.newPage(); const errors = []; c.on("pageerror", e => errors.push(e.message)); c.on("console", m => m.type() === "error" && errors.push(m.text()));
const next = async () => { const h = await c.textContent("h1"); await c.click("button:has-text('Save and continue')"); await c.waitForFunction(h => document.querySelector("h1")?.textContent !== h, h); };
await c.goto(B + "/"); t("a page without the key shows a plain message", await c.locator("text=This link is not complete").isVisible());
await c.goto(link); await c.waitForSelector("h1");
await c.screenshot({path:SHOTS + "/" + DEV + "-1-welcome.png", fullPage:true});
await c.click("button:has-text('Start')");
await c.fill("#q_name", "Test Person, Service Director"); await c.fill("#q_store", "Test Store, Test City");
await c.screenshot({path:SHOTS + "/2-about-you.png", fullPage:true});
await next();
await c.fill("#q_n_tech", "12");
await next();                     // to the pattern step
await c.click("label:has-text('Fear of running out of work')"); await c.click("label:has-text('How people are paid')");
await c.click("label:has-text('Waiting on parts')");
t("a 'choose up to 3' question stops at 3", await c.locator("label:has-text('Not enough technicians') input").isDisabled());
await c.click("label.opt:has-text('Other') >> nth=0");
t("choosing Other opens a box to say what", await c.locator(".other >> nth=0").isVisible());
await c.screenshot({path:SHOTS + "/3-pattern.png", fullPage:true});
await next();
await c.fill("#q_elr", "about 120");
await c.click("label:has-text('30% to 40%')");
await c.screenshot({path:SHOTS + "/4-numbers.png", fullPage:true});
for (let i = 0; i < 4; i++) await next();   // pay, reports, interviews -> sketches
t("the sketches step shows 3 made-up examples", await c.locator("figure.sketch").count() === 3);
await c.screenshot({path:SHOTS + "/" + DEV + "-5-sketches.png", fullPage:true});
await c.reload(); await c.waitForSelector("h1");
await c.click("button:has-text('Continue')");
t("answers survive a reload", await c.inputValue("#q_name") === "Test Person, Service Director");
for (let i = 0; i < 9; i++) await next();
t("the last step is Check and send", (await c.textContent("h1")).includes("Check and send"));
await c.screenshot({path:SHOTS + "/7-check-and-send.png", fullPage:true});
await c.click("button.main:has-text('Send to')");
await c.waitForSelector("text=Thank you");
t("sending shows a thank-you", true);
t("nothing is wider than the screen", await c.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
t("no script errors on the client page", errors.length === 0 || (console.log(errors), false));

// Owner sees it
await owner.reload(); await owner.waitForSelector(".link-box");
t("the dashboard shows the round was sent", await owner.locator("text=Sent 1 time").isVisible());
await owner.click("summary");
t("the dashboard shows the answers", await owner.locator("dd:has-text('about 120')").isVisible());
await owner.screenshot({path:SHOTS + "/8-owner-dashboard-after.png", fullPage:true});

await browser.close();
console.log(fails ? fails + " check(s) failed." : "All checks passed.");
process.exit(fails ? 1 : 0);
