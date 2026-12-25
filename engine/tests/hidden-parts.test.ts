// Phase 3, step 1: questions that wait for an answer, several observers, changed scales, and made-up answers. The subject is a village choir.
import assert from "node:assert/strict";
import { test } from "node:test";
import { betweenObservers, canBeReached, canSimulate, changeBetween, checkSample, checkTemplate, closeForm, compare, compareGroups, compareSeveral, questionsNow, reachLevels, scoreOne, seenIn, simulate, teamFacts, totalsBy, WHY_NOT } from "../src/index.ts";
import { dice } from "./dice.ts";
import { answerFacts, mayFollow, orderOf, possibleResults, urgentTier } from "../src/index.ts";
import type { Answers, Collection, Item, Response, Seen, Template } from "../src/index.ts";

const same = (a: unknown, b: unknown, why?: string) => assert.deepEqual(a, b, why), says = (t: unknown, re: RegExp) => assert(checkTemplate(t).some(p => re.test(p.message)), JSON.stringify(checkTemplate(t)));
const yesNo = { id: "yn", options: [{ value: "yes", label: "Yes", points: 1 }, { value: "no", label: "No", points: 0 }] }, four = { id: "four", default: true, options: ["1", "2", "3", "4"].map(v => ({ value: v, label: v, points: Number(v) })) };
const choir = (items: Item[], more: object = {}): Template => ({ schema: "pact-template/0.3", id: "choir", version: "1.0.0", scales: [four, yesNo], items: items.map(i => ({ text: `Question ${i.id}`, type: "rating", ...i })), ...more }) as Template;
const opened = (kit: Template, given: Answers) => questionsNow(kit, {}, given).map(i => i.id);
const tour = (more: object = {}) => choir([{ id: "tour", scale: "yn", type: "choice" }, { id: "bus", askWhen: { question: "tour", answer: { eq: "yes" } } }, { id: "why", type: "text", askWhen: { question: "bus", answer: { lte: 2 } } }, { id: "songs" }], more);

test("A question waits for an earlier answer, also through another one", () => {
  const kit = tour(); same(checkTemplate(kit), []);
  same([{}, { tour: "no" }, { tour: "yes" }, { tour: "yes", bus: "2" }, { tour: "yes", bus: "3" }].map(g => opened(kit, g)), [["tour", "songs"], ["tour", "songs"], ["tour", "bus", "songs"], ["tour", "bus", "why", "songs"], ["tour", "bus", "songs"]]);
  same(opened(kit, { tour: "no", bus: "1" }), ["tour", "songs"], "An old answer to a closed question opens nothing");
});
test("What wasn't shown is recorded as hidden, and an answer left behind is dropped", () => {
  const { answers, unanswered, problems } = closeForm(tour(), {}, { tour: "no", bus: "1", why: "SECRET", songs: "4" });
  same([problems, unanswered, answers.bus, answers.why], [[], [], { value: null, missing: "hidden" }, { value: null, missing: "hidden" }]);
  same(closeForm(tour(), {}, { tour: "yes" }).unanswered, ["bus", "songs"]);
});
test("Several choices, numbers, and conditions together", () => {
  const kit = choir([{ id: "parts", type: "many" }, { id: "years", type: "number", min: 0, max: 60 }, { id: "a", askWhen: { question: "parts", answer: { eq: "2" } } }, { id: "b", askWhen: { question: "parts", answer: { not: "2" } } }, { id: "c", askWhen: { all: [{ question: "years", answer: { gte: 10 } }, { any: [{ question: "parts", answer: { in: ["1", "4"] } }, { question: "a", answer: { eq: "1" } }] }] } }]);
  same(checkTemplate(kit), []);
  same([{ parts: ["1", "2"] }, { parts: ["3"] }, { parts: ["3"], years: 12 }, { parts: ["4"], years: 12 }, { parts: ["2"], a: "1", years: 10 }].map(g => opened(kit, g as never).filter(id => id.length === 1)), [["a"], ["b"], ["b"], ["b", "c"], ["a", "c"]]);
});
test("The checker refuses a question nobody can reach, circles, and mistakes", () => {
  const lead: Item = { id: "x", scale: "yn", type: "choice" }, q = (askWhen: Item["askWhen"], id = "y"): Item => ({ id, askWhen });
  says(choir([lead, q({ all: [{ question: "x", answer: { eq: "yes" } }, { question: "x", answer: { eq: "no" } }] })]), /Nobody could ever see question y/);
  says(choir([lead, q({ question: "x", answer: { eq: "yes" } }), q({ all: [{ question: "y", answer: { gte: 1 } }, { question: "x", answer: { eq: "no" } }] }, "z")]), /Nobody could ever see question z/);
  says(choir([{ id: "n", type: "number", min: 0, max: 5 }, q({ question: "n", answer: { gt: 5 } })]), /Nobody could ever see question y/);
  says(choir([q({ question: "z", answer: { eq: "1" } }), q({ question: "y", answer: { eq: "1" } }, "z")]), /waits for itself/);
  says(choir([q({ question: "y", answer: { eq: "1" } })]), /waits for itself/);
  says(choir([q({ question: "x", answer: { eq: "yes" } }), lead]), /comes after it/);
  says(choir([lead, q({ question: "gone", answer: { eq: "1" } })]), /doesn't exist/); says(choir([lead, q({ question: "x", answer: { eq: "maybe" } })]), /isn't one of its choices/);
  says(choir([{ id: "t", type: "text" }, q({ question: "t", answer: { eq: "1" } })]), /answered with words/); says(choir([lead, q({ question: "x" })]), /both an earlier question and the answer/); says(choir([lead, q({})]), /doesn't say which one/);
  assert.equal(canBeReached(choir([{ id: "n", type: "number" }, q({ question: "n", answer: { gt: 5 } })]), "y"), true);
});
test("A question that wasn't shown never lowers a score or blocks it", () => {
  const kit = choir([{ id: "a", section: "s" }, { id: "b", section: "s", mustHave: true, askWhen: { question: "a", answer: { gte: 3 } } }], { sections: [{ id: "s", name: "S", weight: 100 }], rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "up", from: 50 }, { band: "down", below: 50 }] }, { id: "c", kind: "cap", explain: "x", when: { any: { item: { mustHave: true }, answer: { lte: 2 } } }, then: { bestBand: "down" } }] });
  same(checkTemplate(kit), []);
  same([{ a: "2" }, { a: "2", b: "1" }, { a: "4" }, { a: "4", b: "4" }, { a: "4", b: "1" }].map(x => { const s = scoreOne(kit, x); return [s.complete, s.overall, s.level]; }), [[true, 50, "up"], [true, 50, "up"], [false, null, null], [true, 100, "up"], [true, 62.5, "down"]]);
});
test("A follow-up question gives nothing away when the question before it is hidden", () => {
  const kit = choir([{ id: "a", section: "s", scale: "yn", type: "choice" }, { id: "b", section: "s", askWhen: { question: "a", answer: { eq: "yes" } } }, { id: "c", section: "s2" }], { sections: [{ id: "s", name: "S", weight: 50 }, { id: "s2", name: "S2", weight: 50 }], organization: { teams: [{ id: "t", label: "T" }], roles: [{ id: "singer", label: "Singer", team: "t" }] }, reports: [{ id: "r", type: "team-report", team: "t", roles: ["singer"], column: "Singers" }], rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "up", from: 50 }, { band: "down", below: 50 }] }] });
  same(checkTemplate(kit), []);
  const facts = (list: Answers[]) => teamFacts(kit, list.map((answers, n): Response => ({ role: "singer", date: `2026-01-1${n}`, answers }))), all = facts([{ a: "yes", b: "1", c: "1" }, { a: "yes", b: "4", c: "2" }, { a: "yes", b: "2", c: "3" }]), none = facts([{ a: "no", c: "1" }, { a: "no", c: "2" }, { a: "no", c: "3" }]);
  same(all, none, "Three people who all said yes look exactly like three who all said no");
  const mixed = facts([{ a: "yes", b: "1", c: "1" }, { a: "yes", b: "4", c: "2" }, { a: "no", c: "3" }]); same(mixed.items.map(i => i.id), ["a", "b", "c"]);
});

const pairs = (more: object = {}) => choir([{ id: "pitch", critical: true }, { id: "tempo" }, { id: "solo", askWhen: { question: "tempo", answer: { gte: 3 } } }], {
  organization: { roles: [{ id: "coach", label: "Coach", givesName: true }, { id: "singer", label: "Singer", givesName: true }], perspectives: [{ id: "seen", label: "Seen", role: "coach" }, { id: "own", label: "Own", role: "singer" }] }, comparison: { method: "one-to-many", direction: { value: "own", minus: "seen" } },
  collection: { release: { by: "coach", when: "manual" }, severalObservers: { allowed: true, combine: "keep-separate" } }, rules: [{ id: "g", kind: "gap", between: "perspectives", explain: "x", levels: [{ gap: 0, finding: "same" }, { gap: 1, finding: "talk" }, { gap: 2, finding: "look" }] }], ...more });
const event = (own: Answers, ...seen: Answers[]): Collection => ({ id: "e", submissions: [...seen.map((answers, n) => ({ who: `coach ${n + 1}`, perspective: "seen", state: "submitted", answers })), { who: "singer", perspective: "own", state: "submitted", answers: own }] });

test("One to one: a question only one side was shown isn't counted as a missing pair", () => {
  const kit = pairs(); same(checkTemplate(kit), []);
  const r = compare(kit, event({ pitch: "3", tempo: "2", solo: "4" }, { pitch: "3", tempo: "4", solo: "1" }));
  same([r.coverage, r.rows.map(x => [x.id, x.gap, x.hiddenFor])], [{ paired: 2, eligible: 2 }, [["pitch", 0, []], ["tempo", -2, []], ["solo", null, ["own"]]]]);
  same(compare(kit, event({ pitch: "3", tempo: "1" }, { pitch: "3", tempo: "2" })).rows.map(x => x.id), ["pitch", "tempo"]);
});
test("One to many: each observer apart, an average with its spread, and any of them", () => {
  const kit = pairs(), c = event({ pitch: "4", tempo: "2" }, { pitch: "4", tempo: "2" }, { pitch: "1", tempo: "2" }, { pitch: "4", tempo: "1" }), r = compareSeveral(kit, c), pitch = r.average.find(a => a.id === "pitch")!;
  same(r.observers.map(o => o.result.rows[0]!.gap), [0, 3, 0]); same([pitch.observers, pitch.average, pitch.lowest, pitch.highest, pitch.apart, pitch.gap, pitch.finding], [3, 3, 1, 4, 3, 1, "talk"]);
  same([r.ranked[0]!.id, r.ranked[0]!.tier, r.ranked[0]!.seenBy], ["pitch", 1, ["coach 2"]], "The average looks fine, but one observer saw something critical");
  const two = compareSeveral(kit, c, ["coach 1", "coach 3"]); same([two.included, two.average[0]!.average, two.ranked.some(x => x.tier === 1)], [["coach 1", "coach 3"], 4, false]);
  same(compareSeveral(kit, c, []).average, []);
});
test("Group to group uses only totals that are safe to show", () => {
  const people = [[1, "hall"], [2, "hall"], [3, "hall"], [4, "barn"], [3, "barn"], [2, "barn"], [4, "shed"]].map(([value, room]) => ({ value: value as number, groups: { room: room as string } })), t = totalsBy(people, ["room"], 2);
  const x = compareGroups(t, "room", "hall", "barn"); assert(!x.shown || x.gap === x.one.average - x.other.average); same(compareGroups(t, "room", "hall", "shed"), { shown: false }); same(compareGroups(t, "room", "hall", "nowhere"), { shown: false });
  const safe = totalsBy(people.slice(0, 6), ["room"], 2); same(compareGroups(safe, "room", "hall", "barn"), { shown: true, one: { name: "hall", count: 3, average: 2 }, other: { name: "barn", count: 3, average: 3 }, gap: -1 });
});

const seen = (kit: Template, subject: string, round: number, ...forms: [string, Answers][]): Seen => seenIn(kit, { id: `${subject} ${round}`, submissions: forms.map(([who, answers]) => ({ who, perspective: "seen", state: "submitted", answers })) }, { subject, round });
test("Between observers: who rates lower, where they differ, and whether it grows", () => {
  const kit = pairs(), people = ["a", "b", "c", "d", "e"], one = people.map(p => seen(kit, p, 1, ["x", { pitch: "3", tempo: "2" }], ["y", { pitch: "1", tempo: "2" }])), two = people.map(p => seen(kit, p, 2, ["x", { pitch: "3", tempo: "2" }], ["y", { pitch: "3", tempo: "2" }]));
  const b = betweenObservers(kit, one); same([b.people, b.questions.map(q => [q.id, q.apart, q.often]), b.observers.map(o => [o.who, o.lean]), b.trend], [5, [["pitch", 2, true], ["tempo", 0, false]], [["x", "higher"], ["y", "lower"]], null]);
  same(betweenObservers(kit, [...one, ...two]).trend, "shrinking"); same(betweenObservers(kit, [...one.map(e => ({ ...e, round: 2 })), ...two.map(e => ({ ...e, round: 1 }))]).trend, "growing");
  const few = betweenObservers(kit, one.slice(0, 4)); same([few.questions[0]!.often, few.observers.map(o => o.lean), few.trend], [null, [null, null], null], "Four people are too few to call anything a pattern");
  same(betweenObservers(kit, [...one.slice(0, 1), ...one.slice(0, 1), ...one.slice(0, 1), ...one.slice(0, 1), ...one.slice(0, 1)]).observers.map(o => o.lean), [null, null], "One person seen five times is one person");
  same(betweenObservers(pairs({ comparison: { direction: { value: "own", minus: "seen" }, observers: { minPeople: 4 } } }), one.slice(0, 4)).observers.map(o => o.lean), ["higher", "lower"]);
  const three = people.map(p => seen(kit, p, 1, ["x", { pitch: "3" }], ["y", { pitch: "1" }], ["z", { pitch: "3" }])); same(betweenObservers(kit, three, ["x", "z"]).questions.map(q => q.apart), [0]); same(betweenObservers(kit, three, ["x"]).people, 0);
  same(betweenObservers(kit, [seen(kit, "a", 1, ["x", { pitch: "3" }])]).questions, [], "Nobody to compare with");
  says(pairs({ comparison: { direction: { value: "own", minus: "seen" }, observers: { minPeople: 1 } } }), /at least 2 people/);
});
test("A changed scale is compared only with a written map", () => {
  const before = choir([{ id: "a" }, { id: "b" }, { id: "gone" }]), ten = { id: "three", options: ["low", "mid", "high"].map((v, n) => ({ value: v, label: v, points: n + 1 })) }, after = (maps?: object[]) => choir([{ id: "a", scale: "three" }, { id: "b" }, { id: "new" }], { version: "2.0.0", scales: [four, yesNo, ten], ...(maps ? { scaleMaps: maps } : {}) });
  const map = { id: "m", fromVersion: "1.0.0", fromScale: "four", toScale: "three", values: { 1: "low", 2: "low", 3: "mid", 4: "high" }, explain: "One and two both meant low." }, go = (kit: Template) => changeBetween({ kit: before, answers: { a: "2", b: "3", gone: "1" } }, { kit, answers: { a: "high", b: "4", new: "2" } });
  same(go(after()).map(c => [c.id, c.change, c.how, c.why]), [["a", null, "not-compared", WHY_NOT["no-map"]], ["b", 1, "same", null], ["new", null, "not-compared", WHY_NOT["one-round"]], ["gone", null, "not-compared", WHY_NOT["one-round"]]]);
  same(checkTemplate(after([map])), []); same(go(after([map]))[0], { id: "a", before: 1, after: 3, change: 2, how: "mapped", why: null });
  says(after([{ ...map, values: { 1: "best" } }]), /isn't on the scale/); says(after([map, { ...map, id: "n" }]), /Keep one/); says(after([{ ...map, toScale: "x" }]), /doesn't exist/);
});
test("Made-up answers fit the project, are marked, and are the same every time", () => {
  for (const kit of [tour(), pairs()]) for (const s of canSimulate(kit)) { const x = simulate(kit, s); same(checkSample(kit, x), [], s); same(simulate(kit, s), x); assert.match(x.note, /made-up/i); }
  same(canSimulate(tour()), ["good", "few"]); same(canSimulate(choir([])), []);
  const one = simulate(pairs(), "one-side").collections![0]!; same(compare(pairs(), one).status, "waiting");
  const never = choir([{ id: "a", section: "s" }], { sections: [{ id: "s", name: "S", weight: 100 }], rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "up", from: 101 }, { band: "down", below: 101 }] }] }); same(reachLevels(never).map(l => l.reached), [false, true]);
});

// What a separate reviewer found in step 1.
const teamKit = (items: Item[], more: object = {}) => choir(items.map(i => ({ section: "s", ...i })), { sections: [{ id: "s", name: "S", weight: 100 }], stages: [{ id: "early", label: "E" }, { id: "late", label: "L" }], organization: { teams: [{ id: "t", label: "T" }], roles: [{ id: "singer", label: "Singer", team: "t" }] }, reports: [{ id: "r", type: "team-report", team: "t", roles: ["singer"], column: "Singers" }], rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "up", from: 50 }, { band: "down", below: 50 }] }], ...more });
const factsOf = (kit: Template, list: (Answers & { stage?: string })[]) => teamFacts(kit, list.map(({ stage, ...answers }, n): Response => ({ role: "singer", date: `2026-01-${10 + n}`, ...(stage ? { stage } : {}), answers })));
test("A follow-up to two questions never shows how their answers overlap", () => {
  const kit = teamKit([{ id: "boss", scale: "yn", type: "choice" }, { id: "b", scale: "yn", type: "choice" }, { id: "d", askWhen: { any: [{ question: "boss", answer: { eq: "yes" } }, { question: "b", answer: { eq: "no" } }] } }]); same(checkTemplate(kit), []);
  const world = (bossSays: string) => factsOf(kit, [["yes", bossSays], ["no", bossSays === "no" ? "yes" : "no"], ["no", "no"], ["no", "no"], ["no", "yes"], ["no", "yes"]].map(([boss, b]) => ({ boss: boss!, b: b!, ...(boss === "yes" || b === "no" ? { d: "3" } : {}) })));
  same(world("yes"), world("no"));
});
test("A stage that skips the follow-up doesn't show what the people in it said", () => {
  const kit = teamKit([{ id: "a", scale: "yn", type: "choice" }, { id: "b", hiddenAt: ["late"], askWhen: { question: "a", answer: { eq: "yes" } } }]), world = (late: string) => factsOf(kit, [{ stage: "late", a: late }, ...["yes", "yes", "no", late === "yes" ? "no" : "yes"].map(a => ({ stage: "early", a, ...(a === "yes" ? { b: "3" } : {}) }))]);
  same(world("yes").items, world("no").items); same(world("yes").columns, world("no").columns);
});
test("An opener without points doesn't wipe out a large team's score", () => {
  const plain = { id: "plain", options: [{ value: "y", label: "Y" }, { value: "n", label: "N" }] }, kit = teamKit([{ id: "o", scale: "plain", type: "choice", section: "s" }, { id: "f", askWhen: { question: "o", answer: { eq: "y" } } }, { id: "z" }], { scales: [four, yesNo, plain] }), f = factsOf(kit, Array.from({ length: 40 }, (_, n) => ({ o: n % 2 ? "y" : "n", z: String(1 + (n % 4)), ...(n % 2 ? { f: String(1 + (n % 3)) } : {}) })));
  assert(f.items.some(i => i.id === "f")); assert.equal(typeof f.columns[0]!.scores.overall, "number");
  const small = (o: string) => factsOf(kit, ["1", "2", "3"].map(z => ({ o, z, ...(o === "y" ? { f: z } : {}) }))); same(small("y"), small("n"), "Three people who all went on look like three who didn't");
});
test("A section nobody was shown is left out of a team's score, as it is for one person", () => {
  const kit = teamKit([{ id: "a", scale: "yn", type: "choice" }, { id: "b", section: "s2", askWhen: { question: "a", answer: { eq: "yes" } } }], { sections: [{ id: "s", name: "S", weight: 50 }, { id: "s2", name: "S2", weight: 50 }] });
  same(scoreOne(kit, { a: "no" }).overall, 0); same(factsOf(kit, ["no", "no", "no", "no"].map(a => ({ a }))).columns[0]!.scores.overall, 0);
});
test("The checker stays quick, accepts what can happen, and refuses what it can't be sure of", () => {
  const big = { id: "big", options: Array.from({ length: 140 }, (_, n) => ({ value: `v${n}`, label: `${n}` })) }, last = { eq: "v139" }, many = choir([{ id: "p", scale: "big", type: "choice" }, { id: "q", scale: "big", type: "choice" }, ...Array.from({ length: 100 }, (_, n): Item => ({ id: `f${n}`, askWhen: { all: [{ question: "p", answer: last }, { question: "q", answer: last }] } }))], { scales: [four, big] });
  const start = Date.now(); same(checkTemplate(many), []); assert(Date.now() - start < 1500, `${Date.now() - start} ms`);
  const number = (min: number, max: number, answer: object) => checkTemplate(choir([{ id: "n", type: "number", min, max }, { id: "y", askWhen: { question: "n", answer } }])); same([number(30, 45, { gt: 36.5, lt: 37 }), number(0, 9, { gt: 0, lt: 0.5 })], [[], []]); assert(number(0, 9, { gt: 5, lt: 5 }).length);
  const five = { id: "five", options: ["a", "b", "c", "d", "e"].map(v => ({ value: v, label: v })) }, one = (t: object) => ({ question: "m", answer: t }); same(checkTemplate(choir([{ id: "m", scale: "five", type: "many" }, { id: "y", askWhen: { all: [one({ eq: "a" }), one({ eq: "b" }), one({ eq: "c" }), one({ not: "d" })] } }], { scales: [four, five] })), []);
  says(pairs({ items: [{ id: "a", text: "A", type: "rating", perspectives: ["seen"] }, { id: "b", text: "B", type: "rating", perspectives: ["own"], askWhen: { question: "a", answer: { eq: "1" } } }] }), /Nobody could ever see/);
  const wide = Array.from({ length: 14 }, (_, n): Item => ({ id: `w${n}` })); says(choir([...wide, { id: "y", askWhen: { all: wide.map(w => ({ question: w.id, answer: { eq: "1" } })) } }]), /too|simpler|Nobody/);
  let deep: object = { question: "a", answer: { eq: "1" } }; for (let n = 0; n < 5000; n++) deep = { all: [deep] }; says(choir([{ id: "a" }, { id: "y", askWhen: deep }]), /too deep/);
});
test("One odd round marks nobody, a new condition needs no scale map, and a scale without choices doesn't stop the made-up answers", () => {
  const kit = pairs(), people = ["a", "b", "c", "d", "e"], rounds = people.flatMap(p => Array.from({ length: 10 }, (_, r) => seen(kit, p, r + 1, ["x", { pitch: "4" }], ["y", { pitch: r ? "4" : "1" }]))); same(betweenObservers(kit, rounds).questions[0]!.often, false);
  const before = choir([{ id: "a" }, { id: "b" }]), after = choir([{ id: "a" }, { id: "b", askWhen: { question: "a", answer: { gte: 2 } } }], { version: "2.0.0" }); same(changeBetween({ kit: before, answers: { a: "2", b: "1" } }, { kit: after, answers: { a: "2", b: "4" } }).map(c => [c.how, c.change]), [["same", 0], ["same", 3]]);
  const empty = choir([{ id: "a" }, { id: "b", scale: "none", type: "choice" }], { scales: [four, { id: "none", options: [] }] }); same(simulate(empty, "good").responses!.length, 3);
});
test("An owner may change what comes first, and an urgent answer still counts as urgent", () => {
  const kit = pairs(), order = orderOf(kit)!; assert.equal(urgentTier(kit), 1); const moved = pairs({ rules: [...kit.rules!, { id: "first", kind: "tier", scope: "item", explain: "x", ties: order.ties, tiers: [order.tiers[2]!, order.tiers[0]!, order.tiers[1]!, order.tiers[3]!, order.tiers[4]!].map((t, i) => ({ ...t, tier: i + 1 })) }] }); same(checkTemplate(moved), []); assert.equal(urgentTier(moved), 2);
  const c = event({ pitch: "1", tempo: "4" }, { pitch: "2", tempo: "1" }); same([compare(kit, c).lead!.id, compare(moved, c).lead!.id], ["pitch", "tempo"]);
});
test("A follow-up never shows when the question it waits for is hidden, also with several choices", () => {
  const kit = choir([{ id: "do", type: "many", scale: "habits" }, { id: "week", type: "number", askWhen: { question: "do", answer: { eq: "drink" } } }], { scales: [four, { id: "habits", options: ["drink", "smoke"].map(v => ({ value: v, label: v })) }], privacy: { minGroup: 2 } }), f = answerFacts(kit, [{ do: ["smoke"] }, { do: ["smoke", "drink"], week: 3 }, { do: ["smoke", "drink"], week: 9 }].map((answers, n): Response => ({ role: "", date: `2026-01-1${n}`, answers: answers as never }))); same(f.items.map(i => i.everyone), [null, null]);
});
test("A scale map still works after a small new version, which never changes what an answer means", () => {
  const before = choir([{ id: "a" }], { version: "1.0.3" }), three = { id: "three", options: ["low", "high"].map((v, n) => ({ value: v, label: v, points: n + 1 })) }, after = choir([{ id: "a", scale: "three" }], { version: "2.0.0", scales: [four, three], scaleMaps: [{ id: "m", fromVersion: "1.0.0", fromScale: "four", toScale: "three", values: { 1: "low", 2: "low", 3: "high", 4: "high" }, explain: "x" }] }), go = (v: string) => changeBetween({ kit: { ...before, version: v }, answers: { a: "1" } }, { kit: after, answers: { a: "high" } })[0]!; same([go("1.0.3").change, go("1.1.0").change], [1, null]);
});
test("A scale map is used only for the choices it was written for", () => {
  const five = { id: "four", default: true, options: ["1", "2", "3", "4", "5"].map(v => ({ value: v, label: v, points: Number(v) })) }, ten = Object.fromEntries(Array.from({ length: 10 }, (_, n) => [String(n + 1), String(Math.ceil((n + 1) / 2))])), go = (values: Record<string, string>) => changeBetween({ kit: choir([{ id: "a" }], { version: "2.0.1" }), answers: { a: "4" } }, { kit: choir([{ id: "a" }], { version: "3.0.0", scales: [five], scaleMaps: [{ id: "m", fromVersion: "2.0.0", fromScale: "four", toScale: "four", values, explain: "x" }] }), answers: { a: "5" } })[0]!; same([go(ten).how, go({ 1: "1", 2: "2", 3: "4", 4: "5" }).change, go({ 1: "1" }).how], ["not-compared", 0, "not-compared"]);
});
test("Two looks at the totals never show that a few new people all got the same", () => {
  const p = (key: string, value: number, room = "x") => ({ key, who: key, value, groups: { room } }), first = [p("a", 1), p("b", 2), p("c", 3)]; same([mayFollow([first], [...first, p("d", 4), p("e", 4)], 2), mayFollow([first], [...first, p("d", 4), p("e", 3)], 2), mayFollow([first], [...first, p("d", 4), p("e", 4), p("f", 4), p("g", 4)], 2)], [false, true, true]);
  // Also when it takes three looks, or people leaving, to work it out.
  const second = [...first, p("d", 4), p("e", 3), p("f", 4)]; const fewer = second.filter(x => x.key !== "a" && x.key !== "b"); same([mayFollow([second], fewer, 2), mayFollow([first, second], fewer, 2)], [true, false], "With the first look as well, one person could be worked out"); const alike = [p("a", 1), p("b", 1), p("c", 3), p("d", 2)]; same(mayFollow([alike], alike.slice(2), 2), false);
});
test("No pair of looks, in 4000 made-up histories, gives away a small group that agrees", () => {
  let shown = 0; const next = dice(7), floor = 2;
  for (let n = 0; n < 4000; n++) { const history: { key: string; who: string; value: number; groups: Record<string, string> }[][] = []; let now: (typeof history)[number] = []; for (let step = 0; step < 4; step++) { now = [...now.filter(() => next() < 0.9), ...Array.from({ length: 1 + Math.floor(next() * 4) }, (_, k) => ({ key: `${n} ${step} ${k}`, who: `${n} ${step} ${k}`, value: 1 + Math.floor(next() * 3), groups: { room: next() < 0.5 ? "x" : "y" } }))]; if (!mayFollow(history, now, floor)) continue; const before = history.at(-1); history.push(now); if (!before || !totalsBy(before, ["room"], floor).everyone || !totalsBy(now, ["room"], floor).everyone) continue; shown++; const came = now.filter(p => !before.includes(p)), left = before.filter(p => !now.includes(p)); for (const some of [came, left]) if (some === came ? !left.length : !came.length) assert(!some.length || some.length >= 2 * floor || some.some(p => p.value !== some[0]!.value), JSON.stringify([before, now])); } }
  assert(shown > 500, String(shown));
});
test("A sum at an end of the scale gives nobody away", () => {
  const p = (key: string, value: number, a = "x", b = "p", who = key) => ({ key, who, value, groups: { a, b }, ends: [1, 4] as [number, number] }), four = [p("a", 1), p("b", 1), p("c", 3), p("d", 2)], three = [p("a", 1), p("b", 2), p("c", 3)];
  same([mayFollow([four], [p("a2", 4, "x", "p", "a"), p("b2", 4, "x", "p", "b"), ...four.slice(2)], 2), mayFollow([three], [p("a2", 4, "x", "p", "a"), ...three.slice(1), p("e", 4)], 2), mayFollow([four], [p("a2", 4, "x", "p", "a"), p("b2", 3, "x", "p", "b"), ...four.slice(2)], 2)], [false, false, true]);
  // One look, split two ways: the two groups share one person, and the difference is as large as it can be.
  const t = totalsBy([p("a", 4, "y", "p"), p("s", 2, "y", "q"), p("b", 1, "x", "q"), p("c", 3, "x", "p"), p("d", 2, "x", "p")], ["a", "b"], 2); same(t.splits.map(s => s.shown), [true, false]);
});
test("Trying every possible answer against what was shown never gives away a few people", () => {
  let shown = 0; const next = dice(7), floor = 2;
  type One = { key: string; who: string; value: number; groups: Record<string, string>; ends: [number, number]; levels?: number[]; steps?: number[] };
  for (let n = 0; n < 24000; n++) {
    const low = n % 3 === 2, top = low ? 19 : 3 + (n % 2), most = low ? 3 : top, seen: One[][] = []; let id = 0, now: One[] = []; const make = (old?: One): One => { const key = `r${id++}`; return { key, who: old?.who ?? key, value: 1 + Math.floor(next() * most), groups: old?.groups ?? { a: next() < 0.5 ? "x" : "y", b: next() < 0.5 ? "p" : "q" }, ends: [1, top], ...(low ? { steps: [1] } : { levels: Array.from({ length: top }, (_, k) => k + 1) }) }; }; // the third kind: six questions, everyone near the bottom
    for (let step = 0; step < 3 && id < 8; step++) { now = [...now.filter(() => next() < 0.9).map(p => (step && next() < 0.25 ? make(p) : p)), ...Array.from({ length: step ? Math.floor(next() * 5) : 2 + Math.floor(next() * 3) }, () => make())]; if (id > 8) break; if (mayFollow(seen, now, floor)) seen.push(now); }
    const all = [...new Map(seen.flat().map(p => [p.key, p])).values()], sums: { has: boolean[]; left: number }[] = [], add = (list: One[]) => { const keys = new Set(list.map(p => p.key)); sums.push({ has: all.map(p => keys.has(p.key)), left: list.reduce((t, p) => t + p.value, 0) }); };
    for (const look of seen) { const b = totalsBy(look, ["a", "b"], floor); if (b.everyone) { add(look); shown++; } for (const s of b.splits) for (const g of s.groups) if ("count" in g) add(look.filter(p => p.groups[s.by] === g.name)); }
    const could = all.map(() => new Set<number>()), said: number[] = [], go = (i: number): void => { if (i === all.length) { if (sums.every(s => s.left === 0)) said.forEach((v, k) => could[k]!.add(v)); return; } for (let v = 1; v <= top; v++) { if (sums.some(s => s.has[i] && s.left < v)) break; const mine = sums.filter(s => s.has[i]); for (const s of mine) s.left -= v; said[i] = v; if (mine.every(s => s.left >= 0)) go(i + 1); for (const s of mine) s.left += v; } };
    go(0); const known = all.filter((_, i) => could[i]!.size === 1 && sums.some(s => s.has[i])); assert(known.every(p => (p.value === 1 || p.value === top) && new Set(known.filter(q => q.value === p.value).map(q => q.who)).size >= 2 * floor), JSON.stringify([known, seen]));
  }
  assert(shown > 5000, String(shown));
});
test("With whole numbers there are fewer ways to reach the same totals, and the rule knows it", () => {
  const p = (key: string, value: number, g: string, levels = [1, 2, 3, 4]) => ({ key, who: key, value, groups: { a: g[0]!, b: g[1]! }, ends: [1, 4] as [number, number], levels }), first = [p("0", 1, "yy"), p("1", 2, "xx")], more = [p("2", 4, "xx"), p("3", 2, "yy"), p("4", 1, "xy"), p("5", 3, "yx")];
  same(mayFollow([first], [...first, ...more], 2), false); const halves = [1, 1.5, 2, 2.5, 3, 3.5, 4], fine = [...first, ...more].map(x => ({ ...x, levels: halves })); same(mayFollow([fine.slice(0, 2)], fine, 2), true, "With half points there is another way");
});
test("What somebody could get at all: follow-ups, several raters, scores and too many questions", () => {
  const scale = (id: string, from: number, to: number) => ({ id, options: Array.from({ length: to - from + 1 }, (_, n) => ({ value: String(n + from), label: String(n + from), points: n + from })) }), sides = { organization: { perspectives: [{ id: "own", label: "Own" }, { id: "seen", label: "Seen" }] }, comparison: { direction: { value: "own", minus: "seen" } } }, two = choir([{ id: "lead", scale: "a" }, { id: "more", scale: "b", askWhen: { question: "lead", answer: { eq: "1" } } }], { scales: [scale("a", 1, 4), scale("b", 0, 10)], ...sides } as never);
  const one = possibleResults(two, {})!; same(one.ends, [0.5, 5.5]); assert(one.levels!.includes(4)); const half = possibleResults(choir([{ id: "x", scale: "a" }], { scales: [scale("a", 1, 4)], ...sides } as never), {}, 2)!; same(half.levels, [1, 1.5, 2, 2.5, 3, 3.5, 4]);
  same(possibleResults(choir(Array.from({ length: 9 }, (_, n) => ({ id: `q${n}`, scale: "a" })), { scales: [scale("a", 1, 4)], ...sides } as never), {}), null);
});
test("Results that move in different steps: a blank question, and one rater or two", () => {
  const p = (key: string, value: number, step: number, who = key) => ({ key, who, value, groups: {}, ends: [1, 4] as [number, number], steps: [step] }), sixth = 1 / 6, fifth = 1 / 5;
  // Many at the top don't cover one person who came from the bottom.
  const q = (key: string, value: number, who = key) => ({ key, who, value, groups: {}, ends: [1, 4] as [number, number], levels: [1, 2, 3, 4] }), rest = [q("b", 4), q("c", 2), q("d", 4)]; assert.equal(mayFollow([[q("a", 1), ...rest]], [q("a2", 4, "a"), ...rest, q("e", 4), q("f", 4), q("g", 4)], 2), false);
  // Two people, 3.9 on average: with six answers against five, only 4.0 and 3.8 fit.
  assert.equal(totalsBy([p("a", 4, sixth), p("b", 3.8, fifth)], [], 2).everyone, null); assert.equal(mayFollow([], [p("a", 4, sixth), p("b", 3.8, fifth)], 2), false);
  assert(totalsBy([p("a", 3, sixth), p("b", 2.8, fifth), p("c", 2.5, sixth)], [], 2).everyone); assert(totalsBy([p("a", 3 + sixth, sixth), p("b", 3, sixth)], [], 2).everyone);
});
