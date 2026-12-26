// The wizard and the other screens, pressed in a real browser. Both ways are connected with nothing but what the screens say.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import type { Page } from "playwright-core";
import { firstOwner, heading, kitWith, look, okay, openRobot, phoneCode, startSite, tap } from "../../../app/tests/robot.ts";
import { pretendServer } from "./pretend-server.ts";
import { whenHere } from "../../../server/tests/needs.ts";

let site: Awaited<ReturnType<typeof startSite>>, robot: Awaited<ReturnType<typeof openRobot>>, owner: Page, ai: Awaited<ReturnType<typeof pretendServer>>, secret: string;
before(async () => { ai = await pretendServer("ollama"); site = await startSite({ ownServer: true }); robot = await openRobot(site.address); owner = await robot.person(); secret = (await firstOwner(owner)).secret; });
after(async () => { try { await robot?.close(); } finally { await site?.close(); await ai?.close(); } });

// A button takes a moment to change its color. The look at the colors waits for that.
const see = async (name: string) => { await owner.waitForTimeout(300); await look(owner, `ai-${name}`); }, pick = (label: string | RegExp) => owner.getByRole("radio", { name: label }).first().check(), title = (name: string | RegExp) => owner.getByRole("heading", { level: 2, name }).first().waitFor();
const start = async () => { await owner.goto("/#/copy"); await owner.getByRole("link", { name: "Open AI helper" }).click(); await heading(owner, "AI helper"); };

test("The way to it: one quiet line on Home, and a link at your own AI apps", async () => {
  await owner.goto("/#/"); await owner.getByText("Everything works without AI.").waitFor(); await owner.getByRole("link", { name: "Open AI helper" }).click(); await title("What do you have?"); await owner.goto("/#/account"); await owner.locator("section.card", { hasText: "AI apps you let in" }).getByRole("link", { name: "Open AI helper" }).click(); await title("What do you have?");
});
test("The way with no AI yet: the pretend one shows how it works", async () => {
  await start(); await title("What do you have?"); const steps: string[] = [], step = async () => { steps.push((await owner.getByText(/^Step \d of \d/).first().innerText()).slice(0, 11)); }; await see("have"); await pick(/Nothing yet/); await tap(owner, "Next");
  await title("What may it see?"); await tap(owner, "Show an example of what would be sent"); await owner.getByText("These answers are made up.").waitFor(); await owner.getByText("average on a scale of 1 to 5: 2.1").waitFor(); await see("see"); await step(); await tap(owner, "Next");
  await title("How much?"); await see("much"); await step(); await tap(owner, "Save and go on"); await title("Try it"); await step(); assert.deepEqual(steps, ["Step 2 of 4", "Step 3 of 4", "Step 4 of 4"]); await tap(owner, "Try it now"); await owner.getByText(/^✓ Connected\. This is what it wrote/).waitFor(); await owner.getByText("Written by the pretend AI").waitFor(); await see("tried");
});
test("A model on our own server: each wrong step gives a plain reason, and then it works", async () => {
  await owner.goto("/#/copy/ai/start"); await title("What do you have?"); await pick(/own computer or server/); await tap(owner, "Next"); await title("Which one?"); await see("which"); await pick(/Ollama/); await tap(owner, "Next");
  await title("What to do: Ollama"); await see("connect"); const address = owner.getByLabel("The address of Ollama"); assert.equal(await address.inputValue(), "http://localhost:11434"); await owner.getByText("A model to begin with: gemma4:12b").waitFor();
  // The question comes first on a phone, and the help is one closed line under it.
  await owner.setViewportSize({ width: 375, height: 812 }); assert.ok((await owner.getByRole("heading", { name: "What to do: Ollama" }).boundingBox())!.y < 260); assert.equal(await owner.getByText("Help with this page").count(), 1); await owner.setViewportSize({ width: 1280, height: 900 });
  await address.fill("http://127.0.0.1:9"); await tap(owner, "Check it"); await owner.getByText(/can't reach an AI service at this address/).waitFor(); await see("wrong-address");
  await address.fill("http://169.254.169.254"); await tap(owner, "Check it"); await owner.getByText("PACT doesn't connect to this address.").waitFor();
  await address.fill(ai.url); await tap(owner, "Check it"); await title("Which model?"); await owner.getByRole("radio", { name: "pretend:8b" }).waitFor(); assert.ok(await owner.getByRole("radio", { name: "pretend:8b" }).isChecked()); await see("model");
  await tap(owner, "Next"); await title("What may it see?"); await tap(owner, "Next"); await title("How much?"); await owner.getByLabel("Requests a month, for everyone together").fill("40"); await tap(owner, "Save and go on");
  for (const [mode, why, fix] of [["bad-key", "The AI company doesn't accept this key.", /Copy the key again/], ["no-model", /doesn't have this model/, /Choose another model/]] as const) { ai.set(mode); await title("Try it"); await owner.getByRole("button", { name: /Try/ }).first().click(); await owner.getByText(why).waitFor(); await owner.getByText(fix).waitFor(); }
  await see("fails"); ai.set("good"); await tap(owner, "Try again"); await owner.getByText(/^✓ Connected\. This is what it wrote/).waitFor(); await owner.getByRole("link", { name: "Done" }).click();
  await title("AI inside PACT"); await owner.getByText("Connected to Ollama. Model: pretend:8b.").waitFor(); await see("overview");
});
test("A key: the steps say where to find it, and a key that isn't one is refused before anything is sent", async () => {
  await owner.goto("/#/copy/ai/start"); await pick(/An API key/); await tap(owner, "Next"); await title("Which one?"); await pick(/Claude/); await tap(owner, "Next"); await title("What to do: Claude"); await see("key");
  assert.ok(await owner.getByRole("button", { name: "Check it" }).isDisabled()); await owner.getByLabel("Your Claude API key").fill("two words"); await tap(owner, "Check it"); await owner.getByText(/doesn't look like a key/).waitFor();
  await owner.goto("/#/copy/ai/key/openai"); await title("What to do: OpenAI"); assert.equal(await owner.getByLabel("Your OpenAI API key").inputValue(), "", "a key typed for one company never shows up at another");
});

let project = "";
test("One project: everything starts off, and the owner decides", async () => {
  const entry = kitWith(t => !t.comparison && (t.items ?? []).some(i => i.type === "text")); project = (await okay(owner, "project.example", { name: entry.name })).project; await owner.reload();
  await owner.goto(`/#/p/${project}/setup/ai`); await title("AI inside PACT"); assert.equal(await owner.getByText("Finished here?").count(), 0); for (const box of await owner.locator("main").getByRole("checkbox").all()) assert.equal(await box.isChecked(), false); await see("project");
  await owner.getByRole("checkbox", { name: /Use AI inside this project/ }).check(); await owner.getByRole("checkbox", { name: /Let AI apps read this project/ }).check(); await tap(owner, "Save"); await owner.getByRole("link", { name: "Suggest themes from comments" }).click(); await owner.getByText("Comments are switched off for AI in this project.").waitFor(); await see("themes-off");
  await owner.goto(`/#/p/${project}/setup/ai`); await owner.getByRole("checkbox", { name: /Comments that people typed/ }).check(); await tap(owner, "Save"); await owner.getByText("✓ Saved.").waitFor();
  await owner.goto(`/#/p/${project}/setup/ai/match`); await owner.getByLabel("The other survey's questions").fill(`${entry.template.items![0]!.text}\nSomething else entirely`); await tap(owner, "Find the matches"); await owner.getByText("Theirs:").first().waitFor(); await see("match");
});
test("Themes: the person ticks, and only then is something saved", whenHere("themes"), async () => {
  ai.set("wrong-numbers"); await owner.goto(`/#/p/${project}/setup/ai/themes`); await tap(owner, "Ask for themes"); await owner.getByText(/Not checked: the number/).first().waitFor(); assert.equal(await owner.getByRole("checkbox", { name: "I checked the marked words myself. Keep this theme" }).count(), 1); await see("themes-marked"); ai.set("good"); await owner.reload();
  await owner.goto(`/#/p/${project}/setup/ai/themes`); await tap(owner, "Ask for themes"); await owner.getByText(/Written by AI: Ollama/).waitFor(); const keep = owner.getByRole("checkbox", { name: "Keep this theme" }); await keep.first().waitFor(); assert.ok(await owner.getByRole("button", { name: "Save the ticked themes" }).isDisabled()); await see("themes"); await keep.first().check(); await tap(owner, "Save the ticked themes"); await owner.getByText("The themes are saved.").waitFor();
});

test("An AI app on this computer: the wizard opens the door, the app asks, the person says yes, and the page notices", async () => {
  await owner.goto("/#/copy/ai/app"); await title("Which one?"); await see("app-which"); await pick(/^Claude Every/); await tap(owner, "Next"); await owner.getByText("This PACT isn't on the internet, so this app can't reach it.").waitFor(); await see("app-offline");
  await owner.goto("/#/copy/ai/app/claude-code"); await title("Before AI apps can connect"); await see("app-before"); assert.ok(await owner.getByRole("button", { name: "Let AI apps connect" }).isDisabled()); await owner.getByRole("checkbox").check(); await tap(owner, "Let AI apps connect");
  await title("Your command"); await owner.getByText(`claude mcp add --transport http pact ${site.address}/ai/mcp`).waitFor(); await owner.getByText("Waiting for the app to connect.").waitFor(); await see("app-steps");
  // The app: the official client, at the address the wizard gave.
  let info: any, tokens: any, to = "", verifier = "", state: any; const redirect = "http://localhost:43118/callback", provider = { redirectUrl: redirect, clientMetadata: { client_name: "Robot app", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }, clientInformation: () => info, saveClientInformation: (i: unknown) => { info = i; }, tokens: () => tokens, saveTokens: (t: unknown) => { tokens = t; }, redirectToAuthorization: (u: URL) => { to = u.href; }, saveCodeVerifier: (v: string) => { verifier = v; }, codeVerifier: () => verifier, saveDiscoveryState: (s: unknown) => { state = s; }, discoveryState: () => state };
  const way = () => new StreamableHTTPClientTransport(new URL(`${site.address}/ai/mcp`), { authProvider: provider as never }), one = way(); await assert.rejects(new Client({ name: "r", version: "1" }).connect(one));
  // The browser window the app opens. Nobody is signed in there yet, so it asks for that first, and then for the same yes.
  const window = await robot.person(); await window.goto(to); await heading(window, "Sign in"); await window.getByLabel("Email").fill("keeper@example.com"); await window.getByLabel("Password").fill("only-for-these-tests"); await tap(window, "Sign in"); await heading(window, "Enter the code from your phone"); await window.getByLabel("6-number code").fill(await phoneCode(secret)); await tap(window, "Check the code");
  await window.getByText("PACT can't check that name. Say yes only if you started it yourself just now.").waitFor(); await window.getByText(/It calls itself "Robot app"/).waitFor(); await look(window, "ai-app-asks");
  await window.getByLabel("The 6-number code from your phone").fill("000000"); await tap(window, "Yes, let it read"); await window.getByText(/This code isn't right/).waitFor();
  let back = ""; await window.route("http://localhost:43118/**", r => { back = r.request().url(); return r.fulfill({ body: "ok" }); }); await window.getByLabel("The 6-number code from your phone").fill(await phoneCode(secret)); await tap(window, "Yes, let it read"); await window.waitForURL(u => u.port === "43118"); await one.finishAuth(new URL(back).searchParams);
  const c = new Client({ name: "r", version: "1" }); await c.connect(way()); const r = await c.callTool({ name: "list_projects", arguments: {} }); assert.ok(JSON.stringify(r.content).includes(project));
  await owner.getByText(/^✓ Connected: Robot app/).waitFor({ timeout: 15000 }); await owner.getByText("Now allow it in a project").waitFor(); await owner.getByRole("link", { name: /^Allow it in / }).first().waitFor(); await see("app-connected"); await owner.getByRole("link", { name: "Done" }).click(); await title("AI apps that read from PACT"); await see("app-overview");
  await owner.getByText("Stop this app", { exact: true }).click(); await tap(owner, "Yes, stop it"); await owner.getByText("No app is connected yet.").waitFor(); await assert.rejects(c.callTool({ name: "list_projects", arguments: {} })); await c.close().catch(() => {});
});
test("A request that isn't right ends on a page of PACT that says what to do", async () => {
  await owner.goto("/ai/authorize?client_id=made-up&redirect_uri=https%3A%2F%2Fevil.example"); await title("This request isn't right"); await see("app-wrong");
});
test("Disconnecting: the key goes, and PACT is as it was before", async () => {
  await owner.goto("/#/copy/ai"); await owner.getByText("Disconnect", { exact: true }).click(); await tap(owner, "Yes, disconnect"); await owner.getByText("No AI is connected.").waitFor(); await owner.getByText("Stop all AI apps", { exact: true }).click(); await owner.getByText(/New apps can't connect either/).waitFor(); await tap(owner, "Yes, stop all of them"); await title("What do you have?");
  await title("AI is still switched on in projects"); await owner.getByText(/AI inside the project, comments for it, AI apps may read it/).waitFor(); await see("still-on"); await owner.getByText("Switch all of it off", { exact: true }).click(); await tap(owner, "Yes, switch it all off"); await owner.getByText("AI is switched off in every project.").waitFor(); assert.equal(await owner.getByText("AI is still switched on in projects").count(), 0);
  await owner.goto(`/#/p/${project}/setup/ai`); await owner.getByText("No AI is connected to this PACT.").waitFor();
});
