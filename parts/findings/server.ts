// What stands out in one round. PACT's own findings are worked out again each time, from results that are out. What a person writes is saved.
import { compare, groupMinimum, officialOf, scoreOne, Shapes, teamFacts } from "../../engine/src/index.ts";
import type { Figures, Template } from "../../engine/src/index.ts";
import { action, hasRights, NeedsTwoSteps, noNames, NotForYou, onlyGrows, ratingsFor, Refused } from "../../server/src/part.ts";
import type { Account, Base, PartServer, Round } from "../../server/src/part.ts";
import { explained, fromBrief, fromComparison, fromScore, inWords, mayUse } from "./finding.ts";
import type { Cite, Finding, FindingSettings } from "./finding.ts";
import { sayOf, titleOf } from "./words.ts";

const { words, text, whole, list, group } = Shapes, MOST = 2000;
interface Saved { id: string; project: string; collection: string; person: string; body: string; made: string; dropped: string | null }
export default {
  tables: {
    steps: [[
      "CREATE TABLE findings_saved (id TEXT PRIMARY KEY, project TEXT NOT NULL, collection TEXT NOT NULL, person TEXT, made TEXT NOT NULL, dropped TEXT, body TEXT NOT NULL) STRICT", "CREATE INDEX findings_saved_round ON findings_saved (collection)",
      ...onlyGrows("findings_saved", ["id", "project", "collection", "made", "body"]), // a saved finding keeps its numbers
      "CREATE TABLE findings_cites (id TEXT PRIMARY KEY, project TEXT NOT NULL, finding TEXT NOT NULL, person TEXT, at TEXT NOT NULL, body TEXT NOT NULL) STRICT", "CREATE INDEX findings_cites_finding ON findings_cites (finding)",
      ...onlyGrows("findings_cites", ["id", "project", "finding", "at", "body"]),
      // What somebody checked by hand before a gap between groups counts. The newest line for each check counts.
      "CREATE TABLE findings_checks (id TEXT PRIMARY KEY, project TEXT NOT NULL, collection TEXT NOT NULL, finding TEXT NOT NULL, check_id TEXT NOT NULL, done INTEGER NOT NULL, person TEXT, at TEXT NOT NULL) STRICT", "CREATE INDEX findings_checks_round ON findings_checks (collection)", ...onlyGrows("findings_checks", ["id", "project", "collection", "finding", "check_id", "done", "at"]),
    ]],
    own: { findings_saved: { people: ["person"] }, findings_cites: { people: ["person"] }, findings_checks: { people: ["person"] } },
  },
  open(base: Base) {
    const { db, records, refuse } = base;
    interface Seen { me: Account; c: Round; kit: Template; write: boolean; ratings: boolean } // ratings: may see what one person was rated
    // Who may open the findings of a round: whoever may see that kind of result, and the people it is about once it is out.
    async function look(who: Account | null, collection: string): Promise<Seen> {
      const me = base.signedIn(who), c = await base.hush(records.collection(collection)), m = await base.memberOf(me, c.project), kit = await records.template(c.project), seats = await base.seatsOf(me, c.id), can = (p: string) => base.can(m, kit, p), here = base.reaches(m, c, seats);
      const two = Boolean(c.kit.comparison), ratings = await ratingsFor(base, me, c), others = ratings === "others" || (here && can(two ? "coaching" : "team-reports")), own = ratings === "own" || (two && base.tookPart(seats) && can("own-coaching") && c.released !== null);
      if (!others && !own) throw new NotForYou();
      if (others) base.twoSteps(me);
      return { me, c, kit, write: here && (two ? can("coaching") : can("team-reports")), ratings: !two || ratings !== null };
    }
    const isOut = (c: Round) => c.released !== null && !c.stopped;
    const checksOf = async (collection: string) => { const out = new Map<string, Record<string, boolean>>(); for (const r of await db.all<{ finding: string; check_id: string; done: number }>("SELECT finding, check_id, done FROM findings_checks WHERE collection = ? ORDER BY rowid", [collection])) out.set(r.finding, { ...out.get(r.finding), [r.check_id]: r.done === 1 }); return out; };
    // The checks a rule asks for, if this finding came from such a rule.
    const asksFor = (kit: Template, f: Finding): string[] => { const [, brief, rule] = f.id.split(" > "), r = f.by === "pact" ? kit.briefs?.find(b => b.id === brief)?.rules?.find(x => x.id === rule) : undefined; return r?.kind === "gap" ? r.checkFirst ?? [] : []; };
    async function found({ c, kit, ratings }: Pick<Seen, "c" | "kit" | "ratings">): Promise<Finding[]> {
      if (!isOut(c) || !ratings) return [];
      const where = { collection: c.id };
      if (c.kit.comparison) return (await base.on(c.project, "two-sides")) ? fromComparison(c.kit, compare(c.kit, (await records.asCollection(c.id)).collection), where) : [];
      if (!(await base.on(c.project, "scores"))) return [];
      const { kit: own, responses } = await records.asResponses([c.id]), strict = await base.strictest(c, own), facts = teamFacts(strict, responses), one = officialOf(own, responses), scores = one ? fromScore(own, scoreOne(own, one.answers, one.stage), where, one.answers) : [];
      // The same numbers as on the dashboard, from what a team report may show.
      const figures: Figures = {
        areas: facts.everyone.sections.filter(s => s.score !== null).map(s => ({ id: s.id, label: s.name, score: s.score!, validResponses: Math.max(0, ...facts.items.filter(i => own.items?.find(q => q.id === i.id)?.section === s.id).map(i => i.everyone!.total)) })),
        groups: facts.columns.filter(x => x.scores.overall !== null).map(x => ({ id: x.names.join(), label: x.names.join(" + "), score: x.scores.overall!, count: x.count })), checks: {},
      };
      const said = await checksOf(c.id), briefs = (kit.briefs ?? []).flatMap(b => (b.rules ?? []).filter(r => (r.kind === "gap" ? figures.groups.length > 1 : figures.areas.length > 0)).flatMap(r => fromBrief(strict, { ...b, rules: [r] }, { ...figures, checks: said.get([c.id, b.id, r.id].join(" > ")) ?? {} }, where)));
      return [...briefs, ...scores];
    }
    const cites = async (project: string) => { const out = new Map<string, Cite[]>(); for (const r of await db.all<{ finding: string; body: string }>("SELECT finding, body FROM findings_cites WHERE project = ? ORDER BY rowid", [project])) out.set(r.finding, [...(out.get(r.finding) ?? []), JSON.parse(r.body)]); return out; };
    const read = (r: Saved, more: Map<string, Cite[]>): Finding => { const f = { ...(JSON.parse(r.body) as Finding), id: r.id }; return f.next ? { ...f, next: { ...f.next, cites: [...f.next.cites, ...(more.get(r.id) ?? [])] } } : f; };
    // One of PACT's own holds the ratings it was found in. So a saved one is as closed as the comparison itself.
    async function saved(c: Round, ratings: boolean): Promise<Finding[]> {
      const rows = await db.all<Saved>("SELECT * FROM findings_saved WHERE collection = ? AND dropped IS NULL ORDER BY rowid DESC", [c.id]), more = await cites(c.project);
      // Written before this part existed. Its sources are plain words, so they are shown and not checked.
      const old = (await records.notes(c.project, "finding")).filter(f => f.collection === c.id).map((f): Finding => ({ ...inWords(c.kit, { id: f.id, observation: [f.observation, f.evidence].filter(Boolean).join(" "), ...(f.item ? { item: f.item } : {}), guesses: f.interpretation ? [f.interpretation] : [], ...(f.nextStep ? { next: { text: f.nextStep, by: "person" as const, cites: (f.sources ?? []).map((s: string) => ({ source: s })) } } : {}) }, { collection: c.id }), version: c.version }));
      return [...rows.map(r => read(r, more)).filter(f => ratings || f.by !== "pact"), ...old];
    }
    const settings = (kit: Template) => (kit.modules?.find(m => m.id === "findings")?.settings ?? {}) as FindingSettings, today = () => base.time().slice(0, 10);
    // The sources of the project as it is now, with the questions and rules of the round.
    const both = (c: Round, kit: Template): Template => ({ ...c.kit, sources: kit.sources ?? [], briefs: kit.briefs ?? [] });
    const cite = (kit: Template, source: string | undefined, where: string | undefined): Cite[] => { if (!source) return []; if (!kit.sources?.some(s => s.id === source)) refuse("This project doesn't have that source."); return [{ source, ...(where?.trim() ? { where: where.trim() } : {}) }]; };
    const lineFor = (project: string, collection: string, person: string, f: Finding) => { const id = base.newId(); return { id, row: { sql: "INSERT INTO findings_saved (id, project, collection, person, made, body) VALUES (?, ?, ?, ?, ?, ?)", values: [id, project, collection, person, base.time(), JSON.stringify(f)] } }; };
    // Finds one by its id: a saved one, or one PACT works out.
    async function one(me: Account, id: string): Promise<{ seen: Seen; f: Finding; row: Saved | null } | null> {
      const [row] = await db.all<Saved>("SELECT * FROM findings_saved WHERE id = ?", [id]), collection = row?.collection ?? id.split(" > ")[0]!;
      const old = row ? null : (await db.all<{ project: string; body: string }>("SELECT project, body FROM notes WHERE id = ? AND kind = 'finding'", [id]))[0], from = old ? (JSON.parse(old.body) as { collection?: string }).collection : collection;
      if (!from) return null;
      try { const seen = await look(me, from); if (!isOut(seen.c)) return null; const f = (row || old ? await saved(seen.c, seen.ratings) : await found(seen)).find(x => x.id === id) ?? (row && seen.ratings ? read(row, await cites(row.project)) : undefined); return f ? { seen, f, row: row ?? null } : null; } catch (e) { if (e instanceof NotForYou || e instanceof Refused) return null; throw e; }
    }
    const short = (kit: Template, f: Finding) => ({ id: f.id, title: titleOf(f), says: sayOf(f), item: f.evidence?.item ?? null, collection: f.collection ?? null, state: f.state, next: f.next?.text ?? null, by: f.next?.by ?? null, usable: f.next ? mayUse(kit, f.next) : false });

    return {
      actions: {
        "findings.list": action({
          who: "Those who may see that kind of result, and the people it is about once the results are out", input: group({ "collection!": words }), check: (me, i) => look(me, i.collection),
          async run(seen) {
            if (!isOut(seen.c)) return { out: false, write: false, ratings: seen.ratings, findings: [], sources: [] };
            const kit = both(seen.c, seen.kit), order = { found: 0, "check-first": 1, "too-little": 2 }, own = await saved(seen.c, seen.ratings), said = await checksOf(seen.c.id), kept = new Set((await db.all<{ was: string }>("SELECT json_extract(body, '$.id') AS was FROM findings_saved WHERE collection = ? AND dropped IS NULL", [seen.c.id])).map(r => r.was)), all = [...own, ...(await found(seen)).filter(f => !kept.has(f.id)).sort((a, b) => order[a.state] - order[b.state])];
            return { out: true, write: seen.write, ratings: seen.ratings, findings: all.map(f => ({ ...explained(kit, f, today(), settings(seen.kit)), id: f.id, title: titleOf(f), says: sayOf(f), saved: own.includes(f), ...(own.includes(f) || !asksFor(kit, f).length ? {} : { checks: asksFor(kit, f).map(id => ({ id, done: said.get(f.id)?.[id] === true })) }) })), sources: (seen.kit.sources ?? []).map(s => ({ id: s.id, title: s.title })) };
          },
        }),
        // How many urgent things each round holds, so the page can open where it matters most. A round this person may not open isn't named.
        "findings.rounds": action({
          who: "Anyone in the project. It names only the rounds whose findings they may open", input: group({ "project!": words }), async check(who, i) { const me = base.signedIn(who); if (!hasRights(await base.memberOf(me, i.project))) throw new NotForYou(); return me; },
          async run(me, i) {
            const rounds: { id: string; urgent: number }[] = [];
            for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NOT NULL AND stopped IS NULL ORDER BY rowid", [i.project])) { try { const seen = await look(me, id), all = (await found(seen)).filter(f => f.state === "found" && f.urgency === "urgent"); rounds.push({ id, urgent: new Set(all.map(f => f.evidence?.item ?? f.evidence?.section ?? f.id)).size }); } catch (e) { if (!(e instanceof NotForYou || e instanceof NeedsTwoSteps)) throw e; } }
            return { rounds };
          },
        }),
        "findings.save": action({
          who: "Those who may coach these people, or see the team reports of this round", note: "Wrote down a finding", input: group({ "collection!": words, "observation!": words, item: text, answered: whole, guess: text, next: text, source: text, where: text }), check: (me, i) => look(me, i.collection),
          async run(seen, i) {
            if (!seen.write) throw new NotForYou();
            if (!isOut(seen.c)) refuse("Release the results of this round first. Then you can write down what you saw.");
            if ([i.observation, i.guess, i.next, i.where].some(v => v && v.length > MOST)) refuse(`Keep each answer under ${MOST} letters.`);
            if (i.item && !seen.c.kit.items?.some(q => q.id === i.item)) refuse("This round has no such question.");
            if (i.answered !== undefined && i.answered < 1) refuse("The number of people must be 1 or more.");
            if (i.answered !== undefined && i.answered < groupMinimum(await base.strictest(seen.c, seen.kit)) && !seen.c.kit.comparison) refuse("This few people could be recognized. Leave the number out, and don't write who they are.");
            const f = inWords(seen.c.kit, { id: "", observation: i.observation, ...(i.item ? { item: i.item } : {}), ...(i.answered !== undefined ? { answered: i.answered } : {}), guesses: i.guess?.trim() ? [i.guess.trim()] : [], ...(i.next?.trim() ? { next: { text: i.next.trim(), by: "person" as const, cites: cite(seen.kit, i.source, i.where) } } : {}) }, { collection: seen.c.id }), { id, row } = lineFor(seen.c.project, seen.c.id, seen.me.id, f);
            await db.batch([row]);
            return { finding: id };
          },
        }),
        "findings.source": action({
          who: "Those who may write findings for this round", note: "Added a source to a finding", input: group({ "project!": words, "finding!": words, "source!": words, where: text }), check: async (who, i) => { const got = await one(base.signedIn(who), i.finding); if (!got?.row || !got.seen.write || got.seen.c.project !== i.project) throw new NotForYou(); return got; },
          async run({ seen, f }, i) { if (!f.next) refuse("This finding has no next step, so it needs no source."); const [c] = cite(seen.kit, i.source, i.where); await db.batch([{ sql: "INSERT INTO findings_cites (id, project, finding, person, at, body) VALUES (?, ?, ?, ?, ?, ?)", values: [base.newId(), i.project, i.finding, seen.me.id, base.time(), JSON.stringify(c)] }]); },
        }),
        // Checking by hand if two groups can be compared. PACT can't do that, so it asks a person.
        "findings.confirm": action({
          who: "Those who may write findings for this round", note: "Confirmed a check between groups", input: group({ "project!": words, "finding!": words, "check!": words, "on!": Shapes.yes }), check: async (who, i) => { const got = await one(base.signedIn(who), i.finding); if (!got?.seen.write || got.seen.c.project !== i.project) throw new NotForYou(); return got; },
          async run({ seen, f, row }, i) { if (row || !asksFor(both(seen.c, seen.kit), f).includes(i.check)) refuse("This finding doesn't ask for that check."); await db.batch([{ sql: "INSERT INTO findings_checks (id, project, collection, finding, check_id, done, person, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", values: [base.newId(), i.project, seen.c.id, f.id, i.check, i.on ? 1 : 0, seen.me.id, base.time()] }]); },
        }),
        "findings.drop": action({
          who: "Those who may write findings for this round", note: "Took a finding off the list", input: group({ "project!": words, "finding!": words }), check: async (who, i) => { const got = await one(base.signedIn(who), i.finding); if (!got?.row || !got.seen.write || got.seen.c.project !== i.project) throw new NotForYou(); return got; },
          async run(_, i) { await db.batch([{ sql: "UPDATE findings_saved SET dropped = ? WHERE id = ? AND dropped IS NULL", values: [base.time(), i.finding] }]); },
        }),
      },
      gives: {
        ...noNames("findings"),
        // For a page that shows a finding of somebody who may see it.
        "findings.one": async ({ me, project, finding }: { me: Account; project: string; finding: string }) => { const got = await one(me, finding); return got && got.seen.c.project === project ? short(both(got.seen.c, got.seen.kit), got.f) : null; },
        // A plan that starts from one of PACT's own findings keeps it, with its numbers.
        "findings.keep": async ({ me, project, finding }: { me: Account; project: string; finding: string }) => {
          const got = await one(me, finding); if (!got || got.seen.c.project !== project) return null;
          const kit = both(got.seen.c, got.seen.kit), says = short(kit, got.f);
          if (got.row || got.f.by !== "pact") return says;
          const [same] = await db.all<{ id: string }>("SELECT id FROM findings_saved WHERE collection = ? AND json_extract(body, '$.id') = ? AND dropped IS NULL", [got.seen.c.id, finding]); if (same) return { ...says, id: same.id };
          const { id, row } = lineFor(project, got.seen.c.id, me.id, got.f); await db.batch([row]); return { ...says, id };
        },
        // Which round each finding is from. For a check before something that rests on it goes out of PACT. It never goes to a page.
        "findings.rounds": { evenOff: true, give: async ({ project }: { project: string }) => [...await db.all<{ id: string; collection: string }>("SELECT id, collection FROM findings_saved WHERE project = ?", [project]), ...(await records.notes(project, "finding")).map(f => ({ id: f.id as string, collection: f.collection as string }))] },
        // Advice that can't be used yet, for the reviewer's list.
        "review.waiting": async ({ me, project }: { me: Account; project: string }) => {
          const out = [], more = await cites(project), kit = await records.template(project);
          for (const r of await db.all<Saved>("SELECT * FROM findings_saved WHERE project = ? AND dropped IS NULL ORDER BY rowid", [project])) { const f = read(r, more); if (f.next && !mayUse(kit, f.next) && f.next.by !== "pact" && (await one(me, r.id))?.seen.write) out.push({ about: `finding ${r.id}`, title: sayOf(f), reason: "no-source", since: r.made, opens: `discover/findings/${r.collection}` }); }
          return out;
        },
      },
    };
  },
} satisfies PartServer;
