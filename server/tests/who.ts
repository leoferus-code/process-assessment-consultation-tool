// For the tests of a part: each of its actions, tried by every kind of person. A part's own test file says who may get in.
import assert from "node:assert/strict";
import { openPact } from "../src/actions.ts";
import type { Database } from "../src/ports.ts";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { webTools } from "../src/web.ts";
import { crewSite } from "./door.ts";

export type Crew = Awaited<ReturnType<typeof crewSite>>;
export type Person = "nobody" | "stranger" | "other" | "climber" | "lead" | "farLead" | "chief" | "clerk" | "owner";
export const EVERYONE: Person[] = ["nobody", "stranger", "other", "climber", "lead", "farLead", "chief", "clerk", "owner"];
// One released round: the lead rates, the climber rates themself. The far lead has another place, the chief sees totals, the clerk changes settings.
export async function withCrew(run: (w: Crew & { done: string; db: Database }) => Promise<void>, ropes: [string, string] = ["1", "4"]): Promise<void> {
  const db = sqliteDatabase(":memory:");
  try { const w = await crewSite(db, db.raw), done = await w.round(); await w.fill(w.lead, done, "seen", ropes[0]); await w.fill(w.climber, done, "own", ropes[1]); await w.site.ok("collection.release", { collection: done }, w.lead); await run({ ...w, done, db }); } finally { db.close(); }
}
// "part" is the start of its actions' names. Every one of them needs a line.
export async function onlyThese(w: Crew & { db: Database }, parts: string[], table: Record<string, [object, Person[]]>): Promise<void> {
  const real = Object.keys((await openPact({ ...webTools, connectors: { database: w.db }, setupKey: "" })).actions).filter(a => parts.includes(a.split(".")[0]!)).sort(), cookies = { nobody: "", stranger: w.stranger, other: w.other, climber: w.climber, lead: w.lead, farLead: w.farLead, chief: w.chief, clerk: w.clerk, owner: w.owner };
  assert.deepEqual(Object.keys(table).sort(), real, "Every action needs a line here that says who may use it");
  for (const [name, [input, allowed]] of Object.entries(table)) for (const person of EVERYONE) {
    const r = await w.site.send(name, input, cookies[person]), past = ![401, 403, 404].includes(r.status), why = `${name} by ${person}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`;
    assert(r.status !== 500 && r.status !== 503, why); assert.equal(past, allowed.includes(person), why);
    if (!past) assert(!/SECRET|North|rope/.test(JSON.stringify(r.body)), why);
  }
}
