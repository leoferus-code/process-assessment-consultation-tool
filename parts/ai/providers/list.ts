// Every AI PACT can use. The wizard shows this list as it is.
import claude from "./claude.ts";
import openai from "./openai.ts";
import ollama from "./ollama.ts";
import own from "./own-server.ts";
import pretend from "./pretend.ts";
import type { Provider } from "./shape.ts";

export const PROVIDERS: Provider[] = [claude, openai, ollama, own, pretend];
export const provider = (id: string): Provider | null => PROVIDERS.find(p => p.id === id) ?? null;
