import type { Pages } from "../server/src/pages.ts";
export function buildApp(settings?: { debug?: boolean; lists?: { about?: string; app?: string } }): Promise<Pages>;
