// Saving and reading the four building blocks. It decides nothing about who may do what: that is the permission check in front of it (step 7).
// Every rule about answers, versions and results comes from the engine.
import { acceptAnswer, LONGEST_TEXT, checkNewVersion, checkRecord, checkSample, checkTemplate, closeForm, questionsFor, sharedQuestions, whatChanged } from "../../engine/src/index.ts";
import type { Parts, AnswerValue, Collection, Given, Problem, Response, Sample, SampleCollection, Submission, Template } from "../../engine/src/index.ts";
import type { Database, Statement } from "./ports.ts";

export const ENGINE_VERSION = "0.3.0";
const MOST_REQUESTS = 30;
export class Refused extends Error { problems: Problem[]; constructor(problems: Problem[]) { super(problems.map(p => p.message).join(" ")); this.name = "Refused"; this.problems = problems; } }
export class Changed extends Error { constructor() { super("Someone changed this a moment ago. Load it again, then try once more. Nothing was saved."); this.name = "Changed"; } }

export interface Tools { now(): Date; newId(): string; parts?(): Parts } // parts: the ones this copy has, for checking a project file
export interface CollectionDetails { project: string; label: string; round?: number; subject?: string; event?: string; scope?: string; groups?: { by: string; name: string }[] }
export interface FormDetails { collection: string; role?: string; perspective?: string; person?: string; stage?: string; scope?: string }
interface FormRow { id: string; collection: string; role: string | null; perspective: string | null; person: string | null; stage: string | null; scope: string | null; state: "draft" | "submitted" | "locked"; revision: number; draft: string; sent: string | null; moved?: string | null }
export interface SavedAnswer { value: AnswerValue | null; missing: string | null; note: string | null }

const refuse = (...messages: string[]): never => { throw new Refused(messages.map(message => ({ at: "", message }))); };
const tidy = <T extends object>(row: T): T => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== undefined)) as T;
const checked = (kind: string, value: unknown) => { const problems = checkRecord(kind, value); if (problems.length) throw new Refused(problems); };

export function openRecords(db: Database, tools: Tools) {
  const now = () => tools.now().toISOString();
  // In an anonymous project only the day is kept, because an exact time can point to a person.
  const when = (kit: Template) => (kit.privacy?.anonymous ? now().slice(0, 10) : now());
  // Everything in "list" happens only if "sql" still finds a row. Two people saving at once can't overwrite each other.
  const onlyIf = async (sql: string, values: Statement["values"], list: Statement[]) => {
    try { await db.batch([{ sql: `INSERT INTO still_true (ok) SELECT EXISTS (${sql})`, values }, { sql: "DELETE FROM still_true" }, ...list]); }
    catch (e) { if (/still_true/.test(String(e))) throw new Changed(); throw e; }
  };
  const one = async <Row>(what: string, sql: string, ...values: (string | number)[]): Promise<Row> => (await db.all<Row>(sql, values))[0] ?? refuse(`PACT can't find ${what}.`);
  const templateOf = async (project: string, version?: string): Promise<Template> =>
    JSON.parse((await one<{ body: string }>("this version of the project", version ? "SELECT body FROM versions WHERE project = ? AND version = ?" : "SELECT v.body FROM versions v JOIN projects p ON p.id = v.project AND p.version = v.version WHERE p.id = ?", project, ...(version ? [version] : []))).body);
  const collectionOf = async (id: string) => {
    const row = await one<{ id: string; project: string; version: string; details: string; released: string | null; stopped: string | null }>("this collection", "SELECT * FROM collections WHERE id = ?", id);
    return { ...(JSON.parse(row.details) as CollectionDetails), id: row.id, project: row.project, version: row.version, released: row.released, stopped: row.stopped ?? null, kit: await templateOf(row.project, row.version) };
  };
  const STOPPED = "This round was still open when its backup was made, so it can't go on or show results. Start a new round.";
  const formOf = (id: string) => one<FormRow>("this form", "SELECT * FROM forms WHERE id = ?", id);
  const setting = (f: FormRow) => tidy({ stage: f.stage ?? undefined, scope: f.scope ?? undefined, perspective: f.perspective ?? undefined });
  const answersOf = async (form: string): Promise<Record<string, SavedAnswer>> => Object.fromEntries((await db.all<{ item: string; value: string | null; missing: string | null; note: string | null }>("SELECT item, value, missing, note FROM answers WHERE form = ? ORDER BY rowid", [form])).map(a => [a.item, { value: a.value === null ? null : JSON.parse(a.value), missing: a.missing, note: a.note }]));
  const plainAnswers = (answers: Record<string, SavedAnswer>) => Object.fromEntries(Object.entries(answers).filter(([, a]) => a.value !== null).map(([id, a]) => [id, a.value]));
  const sound = (template: Template) => { const problems = checkTemplate(template, tools.parts?.() ?? {}); if (problems.length) throw new Refused(problems); };
  const versionRow = (project: string, t: Template): Statement => ({ sql: "INSERT INTO versions (project, version, template, body, added) VALUES (?, ?, ?, ?, ?)", values: [project, t.version, t.id, JSON.stringify(t), now()] });
  const note = async (kind: "finding" | "action" | "review", about: string | null, project: string, body: object) => { const id = tools.newId(); await db.batch([{ sql: "INSERT INTO notes (id, project, kind, about, body, made) VALUES (?, ?, ?, ?, ?, ?)", values: [id, project, kind, about, JSON.stringify(body), now()] }]); return id; };
  const noteOf = async (kind: string, id: string) => { const row = await one<{ id: string; project: string; about: string | null; body: string }>(`this ${kind}`, "SELECT * FROM notes WHERE id = ? AND kind = ?", id, kind); return { ...row, body: JSON.parse(row.body) }; };

  return {
    collection: collectionOf, form: formOf, onlyIf,
    // ---- 1. Project ----
    async createProject(name: string, template: Template): Promise<string> {
      checked("project", { name, template, id: "new" }); sound(template);
      const id = tools.newId();
      await db.batch([{ sql: "INSERT INTO projects (id, name, version, created) VALUES (?, ?, ?, ?)", values: [id, name, template.version, now()] }, versionRow(id, template)]);
      return id;
    },
    // A project full of made-up answers, all in one step. It is marked as an example for good.
    async createExample(name: string, template: Template, sample: Sample, owner: Statement[] = [], project = tools.newId()): Promise<string> {
      checked("project", { name, template, id: "new" }); sound(template);
      const wrong = checkSample(template, sample); if (wrong.length) throw new Refused(wrong);
      const list: Statement[] = [{ sql: "INSERT INTO projects (id, name, version, created, example) VALUES (?, ?, ?, ?, 1)", values: [project, name, template.version, now()] }, versionRow(project, template)], people = new Map<string, string>();
      const personOf = (said: string, role: string, name = said) => { const key = `${role} ${said}`; if (!people.has(key)) { const id = tools.newId(); people.set(key, id); list.push({ sql: "INSERT INTO people (project, id, name, role) VALUES (?, ?, ?, ?)", values: [project, id, name || `Person ${people.size} (made up)`, role || null] }); } return people.get(key)!; };
      const rounds: SampleCollection[] = [...(sample.collections || []), ...(sample.responses ? [{ id: "all", label: "Example round (made up)", round: 1, responses: sample.responses }] : [])], nameless = template.privacy?.anonymous === true;
      for (const c of rounds) {
        const collection = tools.newId(), sides = template.organization?.perspectives || [], sent = (c.submissions || []).filter(s => ["submitted", "locked", "released"].includes(s.state));
        const details: CollectionDetails = tidy({ project, label: c.label ?? c.id, round: c.round, subject: c.subject, scope: c.scope, groups: c.groups } as CollectionDetails), closed = c.responses ? c.responses.length > 0 : sides.every(p => sent.some(s => s.perspective === p.id));
        checked("collection", details);
        list.push({ sql: "INSERT INTO collections (id, project, version, details, created) VALUES (?, ?, ?, ?, ?)", values: [collection, project, template.version, JSON.stringify(details), now()] });
        const forms: { role: string; perspective?: string; person?: string; stage?: string; date?: string; answers: Given; notes: Record<string, string>; asks: { item: string; [field: string]: unknown }[] }[] = [
          ...sent.map((s: Submission) => { const side = sides.find(p => p.id === s.perspective)!; return { role: side.role, perspective: side.id, person: personOf(String(s.respondent ?? s.who ?? `${side.label ?? side.id} ${sent.filter(x => x.perspective === s.perspective).indexOf(s) + 1}: ${c.subject ?? c.id}`), side.role, s.respondent ?? s.who ? undefined : side.id === template.comparison?.direction.value && c.subject ? c.subject : ""), answers: (s.answers || {}) as Given, notes: (s.evidence || {}) as Record<string, string>, asks: s.supportRequests || [] }; }),
          ...(c.responses || []).map((r, n) => ({ role: r.role, ...(nameless ? {} : { person: personOf(r.person ? `${r.person} (made up)` : `Person ${n + 1}, ${c.label ?? c.id}`, r.role, r.person ? undefined : "") }), ...(r.stage ? { stage: r.stage } : {}), date: r.date, answers: r.answers as Given, notes: {}, asks: [] }))];
        for (const f of forms) {
          const { answers, problems } = closeForm(template, tidy({ stage: f.stage, scope: c.scope, perspective: f.perspective }), Object.fromEntries(Object.entries(f.answers).filter(([id]) => questionsFor(template, tidy({ stage: f.stage, scope: c.scope, perspective: f.perspective })).some(q => q.id === id))), f.notes), id = tools.newId(), day = f.date?.slice(0, 10) ?? when(template);
          const hard = problems.filter(p => !/ needs a note: /.test(p)); if (hard.length) refuse(...hard); // a made-up form may leave a note out
          list.push({ sql: "INSERT INTO forms (id, collection, role, perspective, person, stage, scope, seat, state, revision, draft, sent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, '{\"answers\":{},\"notes\":{}}', ?)", values: [id, collection, f.role || null, f.perspective ?? null, f.person ?? null, f.stage ?? null, c.scope ?? null, f.perspective ? `${f.perspective}:${f.person}` : null, day] },
            { sql: "INSERT INTO answers (form, item, value, missing, note) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?) ORDER BY key", values: [id, JSON.stringify(Object.entries(answers).map(([item, a]) => [item, a.value === null ? null : JSON.stringify(a.value), a.missing, f.notes[item] ?? null]))] });
          for (const { item, type, priority, issue, impact, request, owner: who } of f.asks) { const ask = tidy({ item, type: type ?? "help", priority, issue, impact, request: request ?? issue ?? "Made up", owner: who }), at = tools.newId(); checked("request", ask); list.push({ sql: "INSERT INTO requests (id, form, details, created) VALUES (?, ?, ?, ?)", values: [at, id, JSON.stringify(ask), day] }, { sql: "INSERT INTO history (about, place, status, at) VALUES (?, 1, ?, ?)", values: [at, (template.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses?.[0] ?? "received", day] }); }
          list.push({ sql: "UPDATE forms SET state = ? WHERE id = ?", values: [template.collection?.lockOnSubmit ? "locked" : "submitted", id] });
        }
        if (closed) list.push({ sql: "UPDATE collections SET released = ? WHERE id = ?", values: [now(), collection] });
      }
      await db.batch([...list, ...owner]);
      return project;
    },
    template: templateOf,
    // A new version sits beside the old ones. Collections that are already open keep theirs.
    async publishVersion(project: string, template: Template, wordingConfirmed = false): Promise<void> {
      sound(template);
      const before = await templateOf(project), problems = checkNewVersion(before, template, wordingConfirmed);
      if (!problems.length && (await db.all("SELECT 1 FROM versions WHERE project = ? AND version = ?", [project, template.version])).length) refuse(`This project already has a version ${template.version}. Choose a higher number.`);
      if (problems.length) refuse(...problems);
      // Versions that differ only in their last number always mean the same. Going back to an old one must not break that.
      const family = template.version.split(".").slice(0, 2).join(".");
      for (const v of await db.all<{ version: string }>("SELECT version FROM versions WHERE project = ?", [project])) if (v.version.split(".").slice(0, 2).join(".") === family && whatChanged(await templateOf(project, v.version), template).some(c => c.kind === "meaning")) refuse(`This isn't the same as version ${v.version}, so the first or second number of the version must go up.`);
      await onlyIf("SELECT 1 FROM projects WHERE id = ? AND version = ?", [project, before.version], [versionRow(project, template), { sql: "UPDATE projects SET version = ? WHERE id = ?", values: [template.version, project] }]);
    },
    // Going back keeps every later version, and every answer given under it.
    versions: (project: string) => db.all<{ version: string; added: string; now: number; rounds: number }>("SELECT v.version, v.added, v.version = p.version AS now, (SELECT COUNT(*) FROM collections c WHERE c.project = v.project AND c.version = v.version) AS rounds FROM versions v JOIN projects p ON p.id = v.project WHERE v.project = ? ORDER BY v.rowid DESC", [project]),
    async useVersion(project: string, version: string): Promise<void> { await templateOf(project, version); await db.batch([{ sql: "UPDATE projects SET version = ? WHERE id = ?", values: [version, project] }]); },

    // ---- 2. Collection and forms ----
    async openCollection(details: CollectionDetails): Promise<string> {
      checked("collection", details);
      const kit = await templateOf(details.project), id = tools.newId();
      if (details.scope && !kit.collection?.scopes?.some(s => s.id === details.scope)) refuse(`This project has no scope "${details.scope}".`);
      await db.batch([{ sql: "INSERT INTO collections (id, project, version, details, created) VALUES (?, ?, ?, ?, ?)", values: [id, details.project, kit.version, JSON.stringify(details), now()] }]);
      return id;
    },
    async startForm(details: FormDetails): Promise<string> {
      checked("form", details);
      const c = await collectionOf(details.collection), { kit } = c, org = kit.organization || {}, id = tools.newId(), side = org.perspectives?.find(p => p.id === details.perspective);
      if (c.released) refuse("The results of this collection are released, so no new form can start.");
      if (c.stopped) refuse(STOPPED);
      if (org.roles?.length ? !org.roles.some(r => r.id === details.role) : details.role !== undefined) refuse(org.roles?.length ? "Say which of the project's roles this form is for." : "This project has no roles.");
      if (org.perspectives?.length ? !side || side.role !== details.role : details.perspective !== undefined) refuse(org.perspectives?.length ? "Say which side this form is for. The side must belong to the role." : "This project has no sides.");
      if (details.stage !== undefined && !kit.stages?.some(s => s.id === details.stage)) refuse(`This project has no stage "${details.stage}".`);
      // One side may have to send first, and one side may choose what was seen. The other sides follow it.
      const place = side ? (kit.collection?.sequence || []).indexOf(side.id) : -1, earlier = place > 0 ? kit.collection!.sequence!.slice(0, place) : [], chooser = kit.collection?.scopeSetBy, others = side ? await db.all<{ perspective: string; state: string; scope: string | null }>("SELECT perspective, state, scope FROM forms WHERE collection = ?", [c.id]) : [];
      const first = earlier.find(id => !others.some(f => f.perspective === id && f.state !== "draft") || others.some(f => f.perspective === id && f.state === "draft"));
      if (first) refuse(`"${org.perspectives!.find(p => p.id === first)?.label ?? first}" has to be sent first. This form opens after that.`);
      if (side && chooser && chooser !== side.id && details.scope !== undefined && details.scope !== c.scope) refuse(`"${org.perspectives!.find(p => p.id === chooser)?.label ?? chooser}" chooses which part this is about.`);
      if (side && chooser && chooser !== side.id && !c.scope && kit.collection?.scopes?.length && details.person && !others.some(f => f.perspective === chooser)) refuse(`"${org.perspectives!.find(p => p.id === chooser)?.label ?? chooser}" chooses first which part this is about. This form opens after that.`);
      const scope = c.scope ?? (side && chooser && chooser !== side.id ? others.find(f => f.perspective === chooser && f.scope)?.scope ?? undefined : details.scope);
      if (scope !== undefined && !kit.collection?.scopes?.some(s => s.id === scope)) refuse(`This project has no scope "${scope}".`);
      if (kit.privacy?.anonymous && details.person !== undefined) refuse("This project is anonymous, so a form can't say who filled it in.");
      const several = (kit.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed, seat = !side ? null : several && details.person ? `${side.id}:${details.person}` : side.id;
      if (seat && (await db.all("SELECT 1 FROM forms WHERE collection = ? AND seat = ?", [c.id, seat])).length) refuse("There is already a form for this side.");
      // Brought-in results and people's own forms never share a round. Otherwise a made-up result could show a real one by subtracting.
      if ((await db.all("SELECT 1 FROM forms WHERE collection = ? AND outside IS NOT NULL LIMIT 1", [c.id])).length) refuse("This round holds results from another tool, so nobody can fill in a form here. Start a new round.");
      await onlyIf("SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM forms WHERE collection = ? AND outside IS NOT NULL)", [c.id], [{ sql: "INSERT INTO forms (id, collection, role, perspective, person, stage, scope, seat, state, revision, draft) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, '{\"answers\":{},\"notes\":{}}')", values: [id, c.id, details.role ?? null, details.perspective ?? null, details.person ?? null, details.stage ?? null, scope ?? null, seat] }]);
      return id;
    },
    // Brings in finished results from another tool. Each one keeps its own number, so the same result never counts twice.
    async bringIn(collection: string, results: { outside: string; madeWith: string; role: string; person: string; stage?: string; sent: string; answers: Given }[]): Promise<{ added: number; already: number }> {
      const c = await collectionOf(collection), list: Statement[] = [], known = new Set((await db.all<{ outside: string }>("SELECT outside FROM forms WHERE outside IN (SELECT value FROM json_each(?))", [JSON.stringify(results.map(r => r.outside))])).map(r => r.outside));
      if (c.released) refuse("The results of this round are out, so nothing can be added.");
      const fresh = [...new Map(results.filter(r => !known.has(r.outside)).map(r => [r.outside, r])).values()];
      for (const r of fresh) {
        const { answers, problems } = closeForm(c.kit, r.stage ? { stage: r.stage } : {}, r.answers);
        if (problems.length) refuse(...problems);
        const id = tools.newId();
        list.push({ sql: "INSERT INTO forms (id, collection, role, person, stage, state, revision, draft, sent, outside, made_with) VALUES (?, ?, ?, ?, ?, 'draft', 1, '{\"answers\":{},\"notes\":{}}', ?, ?, ?)", values: [id, collection, r.role, r.person, r.stage ?? null, r.sent, r.outside, r.madeWith] },
          { sql: "INSERT INTO answers (form, item, value, missing) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?) ORDER BY key", values: [id, JSON.stringify(Object.entries(answers).map(([item, a]) => [item, a.value === null ? null : JSON.stringify(a.value), a.missing]))] },
          { sql: "UPDATE forms SET state = 'submitted' WHERE id = ?", values: [id] });
      }
      if (list.length) await onlyIf("SELECT 1 FROM collections c WHERE id = ? AND released IS NULL AND NOT EXISTS (SELECT 1 FROM forms WHERE collection = c.id AND outside IS NULL) AND NOT EXISTS (SELECT 1 FROM links WHERE collection = c.id)", [collection], list);
      return { added: fresh.length, already: results.length - fresh.length };
    },
    // A draft is for the person filling it in. Nothing here ever reaches a result.
    async readForm(id: string) { const f = await formOf(id), c = await collectionOf(f.collection); return { id, state: f.state, revision: f.revision, sent: f.sent, version: c.version, questions: questionsFor(c.kit, setting(f)), ...(JSON.parse(f.draft) as { answers: Given; notes: Record<string, string> }) }; },
    async saveDraft(id: string, revision: number, answers: Given, notes: Record<string, string> = {}): Promise<number> {
      const f = await formOf(id), { kit } = await collectionOf(f.collection), asked = new Map(questionsFor(kit, setting(f)).map(i => [i.id, i])), problems: string[] = [];
      for (const [item, given] of Object.entries(answers)) { const q = asked.get(item), a = q ? acceptAnswer(kit, q, given) : { problem: `Question ${item} isn't part of this form.` }; if ("problem" in a) problems.push(a.problem); }
      for (const [item, note] of Object.entries(notes)) if (!asked.has(item)) problems.push(`Question ${item} isn't part of this form.`); else if (note.length > LONGEST_TEXT) problems.push(`The note for question ${item} is longer than ${LONGEST_TEXT} letters.`);
      if (problems.length) refuse(...problems);
      await onlyIf("SELECT 1 FROM forms WHERE id = ? AND state = 'draft' AND revision = ?", [id, revision], [{ sql: "UPDATE forms SET draft = ?, revision = revision + 1 WHERE id = ?", values: [JSON.stringify({ answers, notes }), id] }]);
      return revision + 1;
    },
    // From here on the answers can't change. Every question gets a line, with one of six reasons if there is no answer.
    async sendForm(id: string, revision: number): Promise<{ unanswered: string[] }> {
      const f = await formOf(id), { kit, stopped } = await collectionOf(f.collection), draft = JSON.parse(f.draft) as { answers: Given; notes: Record<string, string> };
      const { answers, unanswered, problems } = closeForm(kit, setting(f), draft.answers, draft.notes);
      if (stopped) refuse(STOPPED);
      if (problems.length) refuse(...problems);
      const lines = Object.entries(answers).map(([item, a]) => [item, a.value === null ? null : JSON.stringify(a.value), a.missing, a.missing === "hidden" ? null : draft.notes[item] ?? null]);
      const sent = when(kit);
      await onlyIf("SELECT 1 FROM forms f JOIN collections c ON c.id = f.collection WHERE f.id = ? AND f.state = 'draft' AND f.revision = ? AND c.released IS NULL", [id, revision], [
        { sql: "DELETE FROM answers WHERE form = ?", values: [id] },
        { sql: "INSERT INTO answers (form, item, value, missing, note) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?) ORDER BY key", values: [id, JSON.stringify(lines)] },
        { sql: "UPDATE forms SET state = ?, sent = ?, revision = revision + 1 WHERE id = ?", values: [kit.collection?.lockOnSubmit ? "locked" : "submitted", sent, id] },
      ]);
      return { unanswered };
    },
    // Opening a form again takes the release back (D35).
    async reopenForm(id: string): Promise<void> {
      const f = await formOf(id), c = await collectionOf(f.collection);
      if (f.state === "draft") refuse("This form is already open.");
      // Group results before and after one changed form would show that person's change.
      if (c.released && !c.kit.organization?.perspectives?.length) refuse("The results of this round are out, so a form can't be opened again. Start a new round instead.");
      if (c.released && (await db.all("SELECT 1 FROM forms WHERE collection = ? AND state <> 'draft' GROUP BY perspective HAVING COUNT(*) > 1", [c.id])).length) refuse("Several people filled in the same side, and the results are out. A changed form would show what one of them said. Start a new round instead.");
      await onlyIf("SELECT 1 FROM forms WHERE id = ? AND revision = ?", [id, f.revision], [{ sql: "INSERT INTO earlier (form, revision, item, value, missing, note) SELECT form, ?, item, value, missing, note FROM answers WHERE form = ?", values: [f.revision, id] }, { sql: `UPDATE forms SET state = 'draft', sent = NULL, revision = revision + 1${f.moved ? ", moved = NULL, draft = '{\"answers\":{},\"notes\":{}}'" : ""} WHERE id = ?`, values: [id] }, { sql: "UPDATE collections SET released = NULL WHERE id = ?", values: [f.collection] }]);
    },
    async release(collection: string): Promise<void> {
      const c = await collectionOf(collection);
      if (c.stopped) refuse(STOPPED);
      const forms = await db.all<FormRow>("SELECT * FROM forms WHERE collection = ?", [collection]), sides = c.kit.organization?.perspectives || [];
      const named = c.kit.comparison ? Object.values({ a: c.kit.comparison.direction.value, b: c.kit.comparison.direction.minus }) : [], must = sides.length ? (named.length ? named : sides.map(p => p.id)) : [];
      if (sides.length ? forms.some(f => f.state === "draft") || must.some(id => !forms.some(f => f.perspective === id)) : !forms.some(f => f.state !== "draft")) refuse(sides.length ? "Every form must be sent before the results can be released." : "Nobody has sent a form yet.");
      // Without sides, a form somebody left unfinished doesn't hold everyone up. It can't be sent once the round is closed.
      await onlyIf(sides.length ? "SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM forms WHERE collection = ? AND state = 'draft')" : "SELECT 1 FROM collections WHERE id = ?", [collection], [{ sql: "UPDATE collections SET released = ? WHERE id = ? AND released IS NULL", values: [now(), collection] }]);
    },
    answers: answersOf,
    async askForHelp(form: string, request: { item: string; type: string; request: string; [field: string]: unknown }): Promise<string> {
      checked("request", request);
      const f = await formOf(form), { kit } = await collectionOf(f.collection), id = tools.newId(), statuses = (kit.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses;
      if (!kit.items?.some(i => i.id === request.item)) refuse(`There is no question ${request.item}.`);
      if (f.state !== "draft") refuse("This form is already sent. A request for help goes with the form.");
      const ask = kit.collection?.supportRequests as { from?: string[]; types?: string[] } | undefined;
      if (f.perspective && ask?.from && !ask.from.includes(f.perspective)) refuse("This side can't ask for help in this project.");
      if (ask?.types?.length && !ask.types.includes(request.type)) refuse(`Choose one of: ${ask.types.join(", ")}.`);
      if (request.request.length > 2000) refuse("Keep the request under 2000 letters.");
      if ((await db.all("SELECT 1 FROM requests WHERE form = ?", [form])).length >= MOST_REQUESTS) refuse(`One form can hold ${MOST_REQUESTS} requests.`);
      await db.batch([{ sql: "INSERT INTO requests (id, form, details, created) VALUES (?, ?, ?, ?)", values: [id, form, JSON.stringify(request), when(kit)] }, { sql: "INSERT INTO history (about, place, status, at) VALUES (?, 1, ?, ?)", values: [id, statuses?.[0] ?? "received", when(kit)] }]);
      return id;
    },
    async setStatus(about: string, status: string, why?: string): Promise<void> {
      if (!(await db.all("SELECT 1 FROM history WHERE about = ? LIMIT 1", [about])).length) refuse("PACT can't find this request or action.");
      await db.batch([{ sql: "INSERT INTO history (about, place, status, note, at) SELECT ?, MAX(place) + 1, ?, ?, ? FROM history WHERE about = ?", values: [about, status, why ?? null, now(), about] }]);
    },
    history: (about: string) => db.all<{ status: string; note: string | null; at: string }>("SELECT status, note, at FROM history WHERE about = ? ORDER BY place", [about]),

    // ---- 3. Comparison and results. Drafts are never read here. ----
    async asCollection(id: string): Promise<{ kit: Template; collection: Collection }> {
      const c = await collectionOf(id), forms = await db.all<FormRow>("SELECT * FROM forms WHERE collection = ? ORDER BY rowid", [id]), submissions = [];
      for (const f of forms) if (f.perspective) {
        const sent = f.state !== "draft", saved = sent ? await answersOf(f.id) : {}, asked = sent ? await db.all<{ details: string }>("SELECT details FROM requests WHERE form = ? ORDER BY rowid", [f.id]) : [];
        submissions.push({ who: f.person ?? f.id, perspective: f.perspective, state: f.state, answers: plainAnswers(saved) as never, evidence: Object.fromEntries(Object.entries(saved).filter(([, a]) => a.note).map(([item, a]) => [item, a.note])), supportRequests: asked.flatMap(r => { try { return [JSON.parse(r.details)]; } catch { return []; } }) }); // a damaged request never takes the comparison along
      }
      const scope = c.scope ?? forms.find(f => f.scope)?.scope;
      return { kit: c.kit, collection: { id, ...(scope ? { scope } : {}), released: c.released !== null, submissions } };
    },
    // All with one version of the questions. Mixing versions is refused, because the numbers would not mean the same.
    async asResponses(collections: string[]): Promise<{ kit: Template; responses: Response[] }> {
      if (!collections.length) refuse("Choose at least one collection.");
      const all = await Promise.all(collections.map(collectionOf)), first = all[0]!, responses: Response[] = [];
      if (all.some(c => c.project !== first.project || c.version !== first.version)) refuse("These collections used different versions of the questions. Compare them on the questions they share.");
      for (const c of all) for (const f of await db.all<FormRow>("SELECT * FROM forms WHERE collection = ? AND state <> 'draft' ORDER BY rowid", [c.id]))
        responses.push({ role: f.role ?? "", date: f.sent!, ...(f.stage ? { stage: f.stage } : {}), ...(f.person ? { person: f.person } : {}), answers: plainAnswers(await answersOf(f.id)) as never });
      return { kit: first.kit, responses };
    },
    async sharedBetween(a: string, b: string) { const [x, y] = await Promise.all([collectionOf(a), collectionOf(b)]); return { versions: [x.version, y.version], ...sharedQuestions(x.kit, y.kit) }; },
    async freezeReport(report: { project: string; title: string; kind: string; collections: string[]; result: unknown }): Promise<string> {
      checked("report", report);
      const id = tools.newId(), used = await Promise.all(report.collections.map(collectionOf));
      if (used.some(c => c.project !== report.project)) refuse("A report can only use collections from its own project.");
      await db.batch([{ sql: "INSERT INTO reports (id, project, versions, engine, body, made) VALUES (?, ?, ?, ?, ?, ?)", values: [id, report.project, JSON.stringify([...new Set(used.map(c => c.version))]), ENGINE_VERSION, JSON.stringify(report), now()] }]);
      return id;
    },
    reports: async (project: string) => (await db.all<{ id: string; body: string; made: string; versions: string }>("SELECT id, body, made, versions FROM reports WHERE project = ? ORDER BY rowid DESC", [project])).map(r => { const b = JSON.parse(r.body); return { id: r.id, title: b.title as string, kind: b.kind as string, collections: b.collections as string[], made: r.made, versions: JSON.parse(r.versions) as string[] }; }),
    async readReport(id: string) { const r = await one<{ versions: string; engine: string; body: string; made: string }>("this report", "SELECT * FROM reports WHERE id = ?", id); return { ...(JSON.parse(r.body) as { title: string; kind: string; collections: string[]; result: unknown }), versions: JSON.parse(r.versions) as string[], engine: r.engine, made: r.made }; },

    // ---- 4. Finding, action and review ----
    async addFinding(finding: { project: string; observation: string; sources: string[]; [field: string]: unknown }) { checked("finding", finding); await templateOf(finding.project); return note("finding", null, finding.project, finding); },
    async addAction(action: { project: string; text: string; source: string; finding?: string; [field: string]: unknown }): Promise<string> {
      checked("action", action); await templateOf(action.project);
      if (action.finding && (await noteOf("finding", action.finding)).project !== action.project) refuse("This finding belongs to another project.");
      const id = await note("action", action.finding ?? null, action.project, action);
      await db.batch([{ sql: "INSERT INTO history (about, place, status, at) VALUES (?, 1, ?, ?)", values: [id, (action.status as string) ?? "open", now()] }]);
      return id;
    },
    // Earlier decisions are never overwritten. A new one is added after them.
    async addReview(review: { action: string; decision: string; reason: string; [field: string]: unknown }) { checked("review", review); return note("review", review.action, (await noteOf("action", review.action)).project, review); },
    async notes(project: string, kind: "finding" | "action" | "review", about?: string) { return (await db.all<{ id: string; body: string; made: string }>(`SELECT id, body, made FROM notes WHERE project = ? AND kind = ?${about ? " AND about = ?" : ""} ORDER BY rowid`, [project, kind, ...(about ? [about] : [])])).map(n => ({ id: n.id, made: n.made, ...JSON.parse(n.body) })); },
  };
}
export type Records = ReturnType<typeof openRecords>;
