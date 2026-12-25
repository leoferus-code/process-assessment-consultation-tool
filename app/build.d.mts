import type { Pages } from "../server/src/pages.ts";
export function buildApp(settings?: { debug?: boolean }): Promise<Pages>;
