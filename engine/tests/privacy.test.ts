// Attacks on privacy. These tests don't only check that something is hidden. They try to work out what it was.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mayFollow, mayLeave, showThemes, teamFacts, totalsBy } from "../src/index.ts";
import type { Answers, Response, Template } from "../src/index.ts";
import { dice } from "./anything.ts";

const kitWith = (sections: number[], minGroup = 2): Template => ({
  id: "x", version: "1.0.0", privacy: { minGroup }, organization: { teams: [{ id: "t", label: "T" }], roles: [{ id: "r", label: "R" }] }, reports: [{ id: "p", type: "team-report", team: "t", roles: ["r"], column: "All" }],
  scales: [{ id: "s", default: true, options: [{ value: "2", label: "Yes", points: 2 }, { value: "1", label: "Partly", points: 1 }, { value: "0", label: "No", points: 0 }] }],
  sections: sections.map((_, i) => ({ id: `s${i}`, name: `S${i}`, weight: 100 / sections.length })), items: sections.flatMap((n, s) => Array.from({ length: n }, (_, i) => ({ id: `q${s}${i}`, text: "?", section: `s${s}`, team: "t" }))),
  measures: [{ id: "m", label: "M", items: ["q00"] }],
  rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "a", from: 50 }, { band: "b", below: 50 }] }],
}) as Template;

// Try every way a whole team could have answered. Put together the ones that look the same from outside.
// If in all of those everyone gave one same answer to a question, a reader would know each person's answer.
function givenAway(kit: Template, people: number): string[] {
  const items = kit.items!.map(i => i.id), spots = items.length * people, looks = new Map<string, (string | null)[][]>();
  for (let n = 0; n < 3 ** spots; n++) {
    const all: string[] = []; for (let k = 0, left = n; k < spots; k++, left = Math.floor(left / 3)) all.push(String(left % 3));
    const forms: Response[] = Array.from({ length: people }, (_, p) => ({ role: "r", date: "2026-01-01", answers: Object.fromEntries(items.map((id, i) => [id, all[p * items.length + i]!])) as Answers }));
    const same = items.map((_, i) => { const first = all[i]!; return forms.every((_, p) => all[p * items.length + i] === first) ? first : null; }), look = JSON.stringify(teamFacts(kit, forms));
    if (!looks.has(look)) looks.set(look, []);
    looks.get(look)!.push(same);
  }
  const out: string[] = [];
  for (const [look, worlds] of looks) items.forEach((id, i) => { if (worlds[0]![i] !== null && worlds.every(w => w[i] === worlds[0]![i])) out.push(`${id} = ${worlds[0]![i]} from ${look.slice(0, 80)}`); });
  return out;
}
for (const [sections, people] of [[[1], 2], [[2], 2], [[3], 2], [[4], 2], [[2, 1], 2], [[1, 1, 1], 2], [[2, 2], 2], [[1], 3], [[2], 3], [[1, 1], 3], [[3], 3]] as [number[], number][])
  test(`Same answer: ${people} people, questions ${sections.join(" and ")}: no reader can work out what everyone said`, () => assert.deepEqual(givenAway(kitWith(sections), people), []));
test("Same answer: with 4 people, twice the smallest group, it is shown", () => {
  const kit = kitWith([1]), form = { role: "r", date: "2026-01-01", answers: { q00: "2" } };
  assert.deepEqual([3, 4].map(n => teamFacts(kit, Array.from({ length: n }, () => form)).items.length), [0, 1]);
  assert.equal(teamFacts(kitWith([1], 5), Array.from({ length: 9 }, () => form)).items.length, 0);
});
test("A shown average is always the true one", () => {
  const kit = kitWith([3, 2]), d = dice(5);
  let shown = 0;
  for (let n = 0; n < 400; n++) {
    const forms = d.many(2 + d.upTo(4), () => ({ role: "r", date: "2026-01-01", answers: Object.fromEntries(kit.items!.map(i => [i.id, d.pick(["0", "1", "2"])])) }));
    const [column] = teamFacts(kit, forms).columns;
    column!.scores.sections.forEach((s, k) => { if (s.score === null) return; shown++; const ids = kit.items!.filter(i => i.section === `s${k}`).map(i => i.id); assert(Math.abs(s.score - forms.reduce((t, f) => t + ids.reduce((x, id) => x + Number(f.answers[id]) * 50, 0) / ids.length, 0) / forms.length) < 1e-6); });
  }
  assert(shown > 300, String(shown));
});

// ---- Totals ----
// Everything a clever reader could get by adding and subtracting totals: solve for each person.
function singledOut(people: { value: number; groups: Record<string, string> }[], b: ReturnType<typeof totalsBy>, floor: number): boolean {
  const sets: number[][] = b.everyone ? [people.map(() => 1)] : [];
  for (const s of b.splits) for (const g of s.groups) if ("count" in g) sets.push(people.map(p => (p.groups[s.by] === g.name ? 1 : 0)));
  const rank = (m: number[][]) => { const a = m.map(r => [...r]); let r = 0; for (let c = 0; c < people.length && r < a.length; c++) { const at = a.findIndex((x, i) => i >= r && Math.abs(x[c]!) > 1e-9); if (at < 0) continue; [a[r], a[at]] = [a[at]!, a[r]!]; for (let i = 0; i < a.length; i++) if (i !== r) { const f = a[i]![c]! / a[r]![c]!; if (f) a[i] = a[i]!.map((v, k) => v - f * a[r]![k]!); } r++; } return r; };
  const full = rank(sets), tooFew = (from: number, out: number[]): boolean => { if (out.length && rank(sets.map(s => s.map((v, k) => (out.includes(k) ? 0 : v)))) < full) return true; if (out.length === floor - 1) return false; for (let i = from; i < people.length; i++) if (tooFew(i + 1, [...out, i])) return true; return false; };
  return full > 0 && tooFew(0, []);
}
test("Totals: no mix of splits, added or subtracted, singles out too few people", () => {
  const d = dice(11); let both = 0, refused = 0;
  for (let n = 0; n < 500; n++) {
    const floor = 2 + d.upTo(1), people = d.many(3 + d.upTo(9), () => ({ value: d.upTo(100), groups: { place: d.pick(["N", "S", "E"]), course: d.pick(["A", "B"]), ...(d.chance(0.8) ? { shift: d.pick(["1", "2"]) } : {}) } }));
    const b = totalsBy(people, ["place", "course", "shift"], floor);
    assert(!singledOut(people, b, floor), JSON.stringify({ floor, people, b }));
    if (b.splits.filter(s => s.shown).length > 1) both++; if (b.splits.some(s => !s.shown)) refused++;
  }
  assert(both > 50 && refused > 50, `${both} ${refused}`);
});
test("Totals: a group where everyone is the same is hidden, and can't be found by subtracting", () => {
  const p = (value: number, place: string) => ({ value, groups: { place } });
  const b = totalsBy([p(80, "N"), p(80, "N"), p(10, "S"), p(20, "S"), p(30, "E"), p(90, "E"), p(50, "E")], ["place"], 2);
  assert.deepEqual(b.splits[0]!.groups.map(g => "hidden" in g), [false, true, true]);
});
test("Totals: too few people in all shows nothing", () => assert.deepEqual(totalsBy([{ value: 5, groups: { a: "x" } }], ["a"], 2), { everyone: null, splits: [{ by: "a", shown: false, groups: [] }] }));

test("Totals over time: a group never moves by one person, and one changed result never shows", () => {
  const p = (who: string, place: string, value = 1, more = "") => ({ key: who + more, who, value, groups: { place } }), first = [p("a", "N"), p("b", "N", 2), p("c", "S"), p("d", "S", 5)];
  assert.equal(mayFollow([], first, 2), true); assert.equal(mayFollow([], first.slice(0, 1), 2), false);
  assert.equal(mayFollow([first], first, 2), false);
  assert.equal(mayFollow([first], [...first, p("e", "N"), p("f", "S")], 2), false); // two in all, but one in each place
  assert.equal(mayFollow([first], [...first, p("e", "N"), p("f", "N", 7)], 2), true);
  assert.equal(mayFollow([first], [p("a", "N", 9, "new"), ...first.slice(1)], 2), false); // one person's result changed
});
// Random growth, checked by solving for each person across every pair of looks that was shown.
test("Totals over time: random growth never singles anyone out", () => {
  const d = dice(23); let steps = 0;
  for (let n = 0; n < 150; n++) {
    const shown: { value: number; key: string; who: string; groups: Record<string, string> }[][] = [], all: (typeof shown)[number] = [];
    for (let k = 0; k < 6; k++) {
      for (let i = d.upTo(3); i >= 0; i--) { const who = `p${all.length}`; all.push({ key: who, who, value: d.upTo(100), groups: { place: d.pick(["N", "S"]), course: d.pick(["A", "B"]) } }); }
      if (mayFollow(shown, all, 2)) { shown.push([...all]); steps++; }
    }
    const sets: number[][] = []; for (const list of shown) { const b = totalsBy(list, ["course", "place"], 2), row = (test: (x: (typeof all)[number]) => boolean) => all.map(x => (list.includes(x) && test(x) ? 1 : 0)); if (b.everyone) sets.push(row(() => true)); for (const s of b.splits) for (const g of s.groups) if ("count" in g) sets.push(row(x => x.groups[s.by] === g.name)); }
    assert(!solves(sets, all.length), `growth ${n}`);
  }
  assert(steps > 200, String(steps));
});
function solves(sets: number[][], size: number): boolean {
  const rank = (m: number[][]) => { const a = m.map(r => [...r]); let r = 0; for (let c = 0; c < size && r < a.length; c++) { const at = a.findIndex((x, i) => i >= r && Math.abs(x[c]!) > 1e-7); if (at < 0) continue; [a[r], a[at]] = [a[at]!, a[r]!]; for (let i = 0; i < a.length; i++) if (i !== r) { const f = a[i]![c]! / a[r]![c]!; if (f) a[i] = a[i]!.map((v, k) => v - f * a[r]![k]!); } r++; } return r; };
  const full = rank(sets);
  return Array.from({ length: size }, (_, k) => k).some(k => rank(sets.map(s => s.map((v, i) => (i === k ? 0 : v)))) < full);
}

// ---- Themes and AI ----
test("Themes: enough different people, never how many, and no order that hints at it", () => {
  const said = (n: number, who = (i: number) => `f${i}`) => Array.from({ length: n }, (_, i) => ({ form: who(i), text: `t${i}` }));
  const r = showThemes([{ label: "Tools", said: said(9), quote: 2 }, { label: "Rooms", said: said(5) }, { label: "SMALL", said: said(4), quote: 0 }, { label: "ONE PERSON", said: said(9, () => "same") }], 5);
  assert.deepEqual(r, { themes: [{ label: "Rooms", atLeast: 5, quote: null }, { label: "Tools", atLeast: 5, quote: "t2" }], someHidden: true });
});
test("AI: what is hidden or not released never leaves, whatever the switches say", () => {
  const all = (["group", "person", "official", "comment"] as const).flatMap(kind => [true, false].flatMap(released => [true, false].map(hidden => ({ kind, released, hidden, facts: 0 }))));
  const kinds = (names: boolean, comments: boolean) => mayLeave(all, { names, comments }).map(x => { assert(x.released && !x.hidden); return x.kind; });
  assert.deepEqual([kinds(false, false), kinds(true, false), kinds(true, true)], [["group", "official"], ["group", "person", "official"], ["group", "person", "official", "comment"]]);
});
