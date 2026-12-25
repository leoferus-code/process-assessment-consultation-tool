// The AI apps that can read from PACT, as data. A new one is one more entry.
// Steps read on December 25, 2026. Menu names change, so each step also says what to look for.
import type { Step } from "./providers/shape.ts";

export interface AiApp { id: string; name: string; who: string; online: boolean; hosts: string[]; describes?: boolean; steps: Step[]; address: "address" | "command" } // hosts: where the app sends a person back to. describes: the app may introduce itself from this host. online: it only reaches a PACT that is on the internet.

export const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
export const APPS: AiApp[] = [
  { id: "claude", name: "Claude", who: "Every Claude plan can do this. The free plan gets one connection. On Team and Enterprise plans an owner of that plan adds it first.", online: true, hosts: ["claude.ai", "claude.com"], describes: true, address: "address", steps: [
    { say: "Open Claude's page for connectors, and sign in.", link: "https://claude.ai/customize/connectors" },
    { say: "Add a custom connector, the kind you add yourself with an address." },
    { say: "Paste the address from this page. Keep the sign-in settings that Claude finds by itself." },
    { say: "Choose Connect. PACT opens. Sign in there and say yes." },
    { say: "In a new chat, switch PACT on in the list of connectors, and ask your question." },
    { say: "Does it look different? Claude's own help has the newest steps.", link: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" },
  ] },
  { id: "chatgpt", name: "ChatGPT", who: "OpenAI's help names Business, Enterprise and Edu plans. For a personal plan, check whether you see the choice below. A workspace can have it switched off.", online: true, hosts: ["chatgpt.com"], describes: true, address: "address", steps: [
    { say: "Open ChatGPT's page for plugins in a browser on a computer, and sign in.", link: "https://chatgpt.com/plugins" },
    { say: "Add a custom MCP server. MCP is the name of the common way AI apps connect. Name it PACT." },
    { say: "Paste the address from this page as the server address. For signing in, choose OAuth." },
    { say: "ChatGPT warns you about connections in general. Read it, agree, and create it." },
    { say: "Install the new plugin. PACT opens. Sign in there and say yes." },
    { say: "In a new chat, type @ and choose PACT, then ask your question." },
    { say: "Does it look different? OpenAI's own help has the newest steps.", link: "https://developers.openai.com/api/docs/guides/custom-mcp-server" },
  ] },
  { id: "gemini", name: "Gemini", who: "Only for personal Google accounts of adults in the United States, in English. Work and school accounts can't do it yet. History must be on.", online: true, hosts: ["oauth-redirect.googleusercontent.com"], address: "address", steps: [
    { say: "Open Gemini in a browser on a computer, and sign in with a personal account.", link: "https://gemini.google.com" },
    { say: "Open Settings, then Connected Apps." },
    { say: "Under custom apps, paste the address from this page, and go on." },
    { say: "PACT opens. Sign in there and say yes." },
    { say: "In a new chat, type @ and choose PACT, then ask your question." },
    { say: "Does it look different? Google's own help has the newest steps.", link: "https://support.google.com/gemini/answer/17209137" },
  ] },
  { id: "claude-code", name: "Claude Code", who: "A program for people who are at home in a command window. It also works when PACT runs only on this computer.", online: false, hosts: LOCAL, describes: true, address: "command", steps: [
    { say: "Copy the command from this page, paste it into a command window, and press Enter." },
    { say: "Start Claude Code by typing claude, then type /mcp and choose PACT." },
    { say: "Choose to sign in. PACT opens in your browser. Say yes there." },
    { say: "Go back to Claude Code and ask your question." },
    { say: "Does it look different? The program's own help has the newest steps.", link: "https://code.claude.com/docs/en/mcp" },
  ] },
  { id: "other", name: "Another AI app", who: "It must be able to connect to an MCP server with sign-in. MCP is the name of the common way AI apps connect.", online: true, hosts: [], address: "address", steps: [
    { say: "Look in the app's settings for connectors, apps or MCP servers." },
    { say: "Add a new one, and paste the address from this page." },
    { say: "PACT opens and says that it doesn't know this app. The app then shows up on the page AI helper." },
    { say: "Allow the app there only if you know it, and connect again." },
  ] },
];
export const KNOWN = [...new Set(APPS.flatMap(a => a.hosts))], DESCRIBES = [...new Set(APPS.filter(a => a.describes && a.online).flatMap(a => a.hosts))];
// Whose app is it, by the address it sends people back to? The name an app gives itself proves nothing.
export const appOf = (hosts: string[]): AiApp | null => APPS.find(a => a.hosts.length && hosts.length && hosts.every(h => a.hosts.includes(h))) ?? null;
