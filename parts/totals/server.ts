// Totals by group, with no names. They move on in steps of several people, so nobody can compare before and after to find one person.
import { compareSeveral, groupMinimum, mayFollow, officialOf, possibleResults, scaleOf, scoreOne, Shapes, totalsBy, whatChanged } from "../../engine/src/index.ts";
import type { Item, Kept, Possible, Template } from "../../engine/src/index.ts";
import { action, Changed } from "../../server/src/part.ts";
import type { Base, PartServer } from "../../server/src/part.ts";

const { words, group } = Shapes;
export default { open(base: Base) {
  const { db, records, may, aboutWhom, time } = base;
  // The rounds that can be added together: those whose questions and rules still mean the same.
  async function countedRounds(project: string, kit: Template): Promise<{ rows: { id: string }[]; leftOut: boolean; fits: Set<string> }> {
    const every = await db.all<{ id: string; version: string; released: string | null }>("SELECT id, version, released FROM collections WHERE project = ? ORDER BY rowid", [project]), all = every.filter(r => r.released !== null), same = new Map<string, boolean>();
    for (const v of new Set(every.map(r => r.version))) same.set(v, v === kit.version || !whatChanged(await records.template(project, v), kit).some(c => c.kind === "meaning"));
    return { rows: all.filter(r => same.get(r.version)), leftOut: all.some(r => !same.get(r.version)), fits: new Set(every.filter(r => same.get(r.version)).map(r => r.id)) };
  }
  // What was shown before stays, until the new totals can follow without showing anyone. Every total ever shown is kept, because a reader may have kept them too.
  async function newestTotals(project: string, kit: Template, tries = 3): Promise<Kept[]> {
    const { rows, fits } = await countedRounds(project, kit), [kept] = await db.all<{ body: string }>("SELECT body FROM snapshots WHERE project = ?", [project]);
    const told = new Map<string, Kept>(), earlier: Kept[][] = (kept ? (JSON.parse(kept.body) as Kept[][]) : []).map(look => look.map(k => { told.set(k.key, { ...told.get(k.key), ...k }); return told.get(k.key)!; })), next = new Map<string, Kept>(), tried = new Map<string, Possible | null>();
    for (const { id } of rows) {
      const number = await oneNumber(id, tried);
      if (!number) continue;
      const { value, ...rest } = number;
      const c = await records.collection(id), who = await aboutWhom(c);
      next.set(who, { key: `${id} ${value}`, who, value, ...rest, groups: Object.fromEntries((c.groups || []).map(g => [g.by, g.name])) }); // only the newest round of each person
    }
    // Totals from before the questions or the scale changed would stand on another ruler. They still protect people, but they no longer show.
    const last = earlier.at(-1) || [], stays = last.every(k => fits.has(k.key.split(" ")[0]!)) ? last : [];
    // Totals from an older version of PACT don't say what each result could have been. The round they came from still does.
    for (const k of told.values()) if (!k.ends) { const again = await oneNumber(k.key.split(" ")[0]!, tried).catch(() => null); if (again) { const { value: _v, ...rest } = again; Object.assign(k, rest); } }
    for (const look of earlier) look.forEach((k, n) => { look[n] = told.get(k.key)!; });
    if (!mayFollow(earlier, [...next.values()], groupMinimum(kit))) return stays;
    // What each result could have been is kept once, so many looks stay small.
    const once = new Set<string>(), body = JSON.stringify([...earlier, [...next.values()]].map(look => look.map(k => { if (once.has(k.key)) { const { ends: _e, levels: _l, steps: _s, kind: _k, ...short } = k; return short; } once.add(k.key); return k; })));
    // If someone else's look moved the totals at the same moment, start over from theirs.
    try { await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT body FROM snapshots WHERE project = ?), '') = ?", [project, kept?.body ?? ""], [{ sql: "INSERT INTO snapshots (project, taken, body) VALUES (?, ?, ?) ON CONFLICT (project) DO UPDATE SET taken = excluded.taken, body = excluded.body", values: [project, time().slice(0, 10), body] }]); }
    catch (e) { if (e instanceof Changed && tries > 1) return newestTotals(project, kit, tries - 1); throw e; }
    return [...next.values()];
  }
  // One number for one collection: the official score, or the average rating by the side that is compared against.
  // With it comes what it could have been, so the privacy rule knows when a sum gives people away. "tried" remembers that for people with the same questions.
  async function oneNumber(id: string, tried: Map<string, Possible | null>): Promise<{ value: number; kind?: string; steps?: number[] } & Possible | null> {
    const c = await records.collection(id), mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const range = (kit: Template, item: Item) => { const p = (scaleOf(kit, item)?.options || []).flatMap(o => (o.points === undefined ? [] : [o])).sort((a, b) => a.points! - b.points!); return [p[0]!, p.at(-1)!] as const; };
    // Every way to answer, when those are few. Otherwise an estimate, together with what other people with these questions got.
    const could = (kit: Template, setting: { scope?: string; stage?: string }, raters: number, estimate: () => [number, number], steps: () => number[]) => { const kind = JSON.stringify([c.version, setting, raters]); if (!tried.has(kind)) tried.set(kind, possibleResults(kit, setting, raters)); const all = tried.get(kind); return all?.levels ? all : { ...(all ?? { ends: estimate(), kind }), steps: [...new Set(steps().filter(n => n > 1e-9).map(n => Number(n.toFixed(12))))].sort((a, b) => b - a) }; };
    const gaps = (kit: Template, item: Item) => { const p = (scaleOf(kit, item)?.options || []).flatMap(o => (o.points === undefined ? [] : [o.points])).sort((a, b) => a - b); return p.slice(1).map((n, k) => n - p[k]!); };
    if (c.kit.comparison) {
      const { kit, collection } = await records.asCollection(id), several = compareSeveral(kit, collection), list = several.average.filter(a => a.average !== null);
      return list.length ? { value: mean(list.map(a => a.average!)), ...could(kit, collection.scope ? { scope: collection.scope } : {}, several.observers.length, () => [0, 1].map(e => mean(list.map(a => range(kit, a.item)[e]!.points!))) as [number, number], () => list.flatMap(a => gaps(kit, a.item).map(g => g / a.observers / list.length))) } : null;
    }
    const { kit, responses } = await records.asResponses([id]), o = officialOf(kit, responses), value = o ? scoreOne(kit, o.answers, o.stage).overall : null;
    if (!o || value === null) return null;
    // The same questions, all with the lowest choice, and all with the highest. A choice without points stays what it is.
    const items = (kit.items || []).filter(i => o.answers[i.id] !== undefined && o.answers[i.id] !== null).map(({ askWhen: _, ...i }) => i as Item), given = (i: Item) => scaleOf(kit, i)?.options.find(x => x.value === o.answers[i.id])?.points !== undefined;
    const at = (e: 0 | 1) => scoreOne({ ...kit, items }, { ...o.answers, ...Object.fromEntries(items.filter(given).map(i => [i.id, range(kit, i)[e]!.value])) }, o.stage).overall ?? value;
    return { value, ...could(kit, o.stage ? { stage: o.stage } : {}, 1, () => [at(0), at(1)], () => {
      // How far one answer moves the score, for each question.
      const base = Object.fromEntries(items.filter(given).map(i => [i.id, range(kit, i)[0]!.value])), top = (i: Item) => range(kit, i)[1]!.points! - range(kit, i)[0]!.points!, low = at(0);
      return items.filter(given).filter(top).flatMap(i => { const all = (scoreOne({ ...kit, items }, { ...o.answers, ...base, [i.id]: range(kit, i)[1]!.value }, o.stage).overall ?? low) - low; return gaps(kit, i).map(g => (all * g) / top(i)); });
    }) };
  }
  return { actions: {
    "totals.read": action({
      who: "Anyone who may see totals", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "totals"),
      async run({ kit }, i) {
        const people = await newestTotals(i.project, kit);
        const b = totalsBy(people, [...new Set(people.flatMap(p => Object.keys(p.groups)))].sort(), groupMinimum(kit));
        // No more digits than the screen shows: one for points, none for a percentage. The exact number could tell more than the reader sees.
        const digits = kit.comparison ? 10 : 1, short = <T extends object>(t: T): T => ("average" in t ? { ...t, average: Math.round((t.average as number) * digits) / digits } : t);
        return { everyone: b.everyone && short(b.everyone), splits: b.splits.map(s => ({ ...s, groups: s.groups.map(short) })), leftOut: (await countedRounds(i.project, kit)).leftOut };
      },
    }),
  } };
} } satisfies PartServer;
