// Steps 9 to 12 of Phase 2, on both hosts: parts and add-ons, sharing, a project without scores, backup, erase and older results.
import assert from "node:assert/strict";
import { encodeResult } from "../../engine/src/index.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import type { CodeFormat, Template } from "../../engine/src/index.ts";
import type { Database } from "../src/ports.ts";
import { eraseProject } from "../src/backup.ts";
import { openRecords } from "../src/records.ts";
import { prepare, STEPS } from "../src/tables.ts";
import { accountOf, crewSite, join, keeper, open, shifts } from "./door.ts";
import { need } from "./needs.ts";

const addOn = (more: object = {}) => ({ schema: "pact-add-on/0.1", id: "slow", name: "Slow spots", version: "1.0.0", does: "Marks weak areas.", worksWith: { from: "0.3.0", before: "1.0.0" }, needs: ["scores"], outputs: ["One finding"], tests: ["Made-up data"], undo: "One step.",
  adds: { briefs: [{ id: "weak", rules: [{ id: "w", kind: "flag", scope: "section", explain: "x", when: { all: [{ score: { lt: 50 } }, { validResponses: { gte: 5 } }] }, then: { finding: "weak" } }] }], content: [{ id: "tip", type: "section-tip", section: "a", text: "Slow down." }] }, ...more });
type Site = Awaited<ReturnType<typeof open>>;
const shiftSite = async (db: Database, raw: unknown) => { const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Shifts", template: shifts() }, owner); return { site, owner, project: project as string }; };
async function round(site: Site, owner: string, project: string, people: number, close = true) {
  const { collection } = await site.ok("collection.open", { project, label: "R" }, owner), { key: link } = await site.ok("link.make", { collection, role: "hand" }, owner);
  for (let n = 0; n < people; n++) { const { key } = await site.ok("form.begin", { link }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: { x: String(1 + (n % 4)), y: String(4 - (n % 3)), say: `SECRET words ${n}` } })).revision }); }
  if (close) await site.ok("collection.release", { collection }, owner);
  return collection as string;
}
const format: CodeFormat = { prefix: "SHFT", template: { id: "shifts", version: "0.9.0" }, fields: [{ key: "i", name: "id", type: "id" }, { key: "n", name: "attempt", type: "attempt" }, { key: "d", name: "date", type: "date" }, { key: "s", name: "site", type: "text", max: 40 }, { key: "m", name: "who", type: "text", max: 40, named: true }, { key: "r", name: "role", type: "role" }, { key: "g", name: "stage", type: "stage" }, { key: "a", name: "answers", type: "answers" }] };

export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "Examples: made-up answers in a project of their own, clearly marked, and gone when erased": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.example", { name: "Crew" }, owner), { projects } = await site.ok("me", {}, owner);
    assert.deepEqual(projects.map((p: { name: string; example: number }) => [p.name, p.example]), [["Crew (example, made up)", 1]]);
    const rounds = await db.all<{ id: string; released: string }>("SELECT id, released FROM collections WHERE project = ?", [project]); assert.equal(rounds.length, 4); assert(rounds.every(r => r.released));
    const r = await site.ok("comparison.read", { collection: rounds[0]!.id }, owner); assert.deepEqual([r.status, r.coverage.eligible], ["compared", 2]); assert.equal((await db.all("SELECT 1 FROM people WHERE project = ? AND id NOT IN (SELECT account FROM members)", [project])).length, 8); // eight made-up people, beside whoever opened it
    const { project: half } = await site.ok("project.example", { name: "Crew", situation: "one-side" }, owner); assert((await db.all<{ released: string | null }>("SELECT released FROM collections WHERE project = ?", [half])).every(c => c.released === null));
    assert.equal((await site.send("project.example", { name: "Nothing" }, owner)).status, 422);
    // Whoever made the project has a name in it, never only an address. Also after a backup from before that was so.
    const maker = async () => (await site.ok("member.list", { project: half }, owner))[0].name; assert.equal(await maker(), "Keeper"); await db.batch([{ sql: "DELETE FROM people WHERE project = ? AND name = 'Keeper'", values: [half] }]); const { file: older } = await site.ok("backup.make", { project: half }, owner), { name: called } = await site.ok("project.read", { project: half }, owner); await site.ok("project.erase", { project: half, typeTheName: called }, owner); await site.ok("backup.restore", { file: older }, owner); assert.equal(await maker(), "Keeper");
    await site.ok("project.erase", { project, typeTheName: "Crew (example, made up)" }, owner); assert.equal((await db.all("SELECT 1 FROM people WHERE project = ?", [project])).length, 0);
  },
  "Parts: off means off for everyone, nothing is lost, and old reports still open": async (db, raw) => {
    need("scores", "totals", "themes", "coaching", "two-sides");
    const { site, owner, project } = await shiftSite(db, raw), collection = await round(site, owner, project, 5), before = await site.ok("teams.read", { collection }, owner), { report } = await site.ok("report.freeze", { collection, kind: "team", title: "Kept" }, owner);
    const { parts } = await site.ok("parts.list", { project }, owner); assert.deepEqual(parts.map((p: { id: string }) => p.id).sort(), Object.keys(ABOUTS).sort()); const on = parts.filter((p: { on: boolean }) => p.on).map((p: { id: string }) => p.id); assert(["scores", "totals", "themes"].every(x => on.includes(x)) && !["two-sides", "coaching", "briefs", "requests"].some(x => on.includes(x)), on.join());
    await site.ok("parts.switch", { project, part: "scores", on: false }, owner);
    for (const [name, input] of [["teams.read", { collection }], ["report.freeze", { collection, kind: "team", title: "x" }]] as const) { const r = await site.send(name, input, owner); assert.equal(r.status, 422); assert.match(r.body.error, /switched off/); }
    assert.deepEqual((await site.ok("report.read", { report }, owner)).result, before);
    await site.ok("parts.switch", { project, part: "scores", on: true }, owner); assert.deepEqual(await site.ok("teams.read", { collection }, owner), before);
    assert.match((await site.send("parts.switch", { project, part: "coaching", on: true }, owner)).body.error, /doesn't have what it needs/);
  },
  "Add-ons: looked at, approved, and taken out whole": async (db, raw) => {
    const { site, owner, project } = await shiftSite(db, raw), old = await round(site, owner, project, 5), before = await site.ok("teams.read", { collection: old }, owner), first = await site.ok("template.read", { project }, owner);
    const look = await site.ok("addon.look", { project, addOn: addOn() }, owner); assert(look.changes.some((c: string) => c.includes("slow:weak")) && look.never.length > 2); assert.equal((await site.ok("template.read", { project }, owner)).version, "1.0.0");
    assert.equal((await site.send("addon.install", { project, addOn: addOn(), approved: false }, owner)).status, 422);
    await site.ok("addon.install", { project, addOn: addOn(), approved: true }, owner); const now = await site.ok("template.read", { project }, owner); assert.deepEqual([now.version, now.briefs[0].id, now.modules.map((m: { id: string }) => m.id)], ["1.1.0", "slow:weak", ["slow"]]);
    assert.deepEqual(await site.ok("teams.read", { collection: old }, owner), before);
    await site.ok("addon.install", { project, addOn: addOn({ version: "1.1.0" }), approved: true }, owner); assert.equal((await site.ok("template.read", { project }, owner)).briefs.length, 1);
    await site.ok("addon.remove", { project, id: "slow" }, owner); const last = await site.ok("template.read", { project }, owner); assert.deepEqual({ ...last, version: "1.0.0", briefs: undefined, content: undefined, modules: undefined }, { ...first, briefs: undefined, content: undefined, modules: undefined }); assert.deepEqual([last.briefs, last.content, last.modules], [[], [], []]);
  },
  "Add-ons: what they may never do is refused": async (db, raw) => {
    need("scores", "coaching");
    const { site, owner, project } = await shiftSite(db, raw), tries: [object, RegExp][] = [
      [{ adds: { items: [{ id: "q", text: "Q" }] } }, /doesn't recognize the setting "items"/], [{ adds: { privacy: { minGroup: 2 } } }, /doesn't recognize/], [{ adds: { rules: [{ id: "o", kind: "select", from: { role: "head" }, explain: "x" }] } }, /whose form is official/], [{ code: "alert(1)" }, /doesn't recognize the setting "code"/],
      [{ worksWith: { from: "9.0.0", before: "10.0.0" } }, /This copy has/], [{ needs: ["coaching"] }, /needs "Coaching", which is off/], [{ id: "scores" }, /can't use the id/], [{ tests: [] }, /how it was tested/], [{ adds: {} }, /adds nothing/], [{ adds: { content: [{ id: "t", type: "section-tip", section: "nowhere", text: "x" }] } }, /doesn't exist/], [{ adds: { reports: [null] } }, /./]];
    for (const [more, message] of tries) { const r = await site.send("addon.install", { project, addOn: addOn(more), approved: true }, owner); assert.equal(r.status, 422, JSON.stringify([more, r.body])); assert.match(r.body.error, message); }
    assert.equal((await site.ok("template.read", { project }, owner)).version, "1.0.0");
  },
  "Sharing a template: nothing private goes along": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, c = await w.round(); await w.fill(w.lead, c, "seen", "1"); await w.fill(w.climber, c, "own", "4"); await site.ok("collection.release", { collection: c }, w.lead); await site.ok("coaching.finding", { collection: c, observation: "SECRET finding", sources: ["rope"] }, w.lead); const invite = await site.ok("member.invite", { project, email: "waiting@example.com", role: "climber" }, w.owner);
    const { file, refused, look } = await site.ok("template.share", { project }, w.owner); assert.deepEqual([refused, look], [[], []]); assert(!/SECRET|North|example\.com/.test(file)); for (const secret of [invite.key, w.who.climber, w.who.lead, c, project]) assert(!file.includes(secret));
    const again = await site.ok("template.check", { file }, w.owner); assert.deepEqual(again.template, await site.ok("template.read", { project }, w.owner));
    const t = await site.ok("template.read", { project }, w.owner), publish = (version: string, more: object) => site.ok("template.publish", { project, template: { ...t, version, ...more }, wordingConfirmed: true }, w.owner);
    await publish("1.1.0", { note: "Ask pat@example.com or 555-123-4567" }); const asked = await site.ok("template.share", { project }, w.owner); assert.deepEqual([asked.look.length, asked.look[0].at, typeof asked.file], [2, "note", "string"]);
    await publish("1.2.0", { modules: [{ id: "x", type: "add-on", settings: { deep: [{ apiKey: "abc" }] } }] }); const held = await site.ok("template.share", { project }, w.owner); assert.deepEqual([held.file, held.refused.length], [null, 1]);
  },
  "A project without scores works from start to finish, and never shows a score": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), template = { schema: "pact-template/0.3", id: "welcome", version: "1.0.0", identity: { name: "Welcome" }, privacy: { anonymous: true, matchAcrossRounds: false, minGroup: 5 }, scales: [{ id: "o", options: [{ value: "1", label: "No" }, { value: "2", label: "Yes" }] }], items: [{ id: "good", text: "What helped?", type: "text" }, { id: "ready", text: "Ready?", type: "rating", scale: "o", scored: false, optional: true }] } as Template;
    const { project } = await site.ok("project.create", { name: "W", template }, owner), { collection } = await site.ok("collection.open", { project, label: "June" }, owner), { key: link } = await site.ok("link.make", { collection }, owner), replies: unknown[] = [];
    for (let n = 0; n < 6; n++) { const { key } = await site.ok("form.begin", { link }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: { good: `Words ${n}`, ...(n % 2 ? { ready: "2" } : {}) } })).revision }); if (!n) assert.equal((await site.send("result.own", { key })).status, 404); }
    await site.ok("collection.release", { collection }, owner); const said = await site.ok("comments.read", { collection }, owner); assert.equal(said.length, 6);
    await site.ok("themes.save", { collection, themes: [{ label: "People", comments: said.slice(0, 5).map((s: { id: string }) => s.id) }, { label: "Too few", comments: [said[5].id] }] }, owner);
    replies.push(said, await site.ok("themes.read", { collection }, owner)); for (const [name, input] of [["teams.read", { collection }], ["totals.read", { project }], ["comparison.read", { collection }]] as const) { const r = await site.send(name, input, owner); assert(r.status === 422 || r.status === 404, name); }
    assert.deepEqual(replies[1], { themes: [{ label: "People", atLeast: 5, quote: null }], someHidden: true }); assert(!/score|level|percent|average|overall/i.test(JSON.stringify(replies)));
  },
  "Backup: sealed, and everything comes back the same": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, c = await w.round(); await w.fill(w.lead, c, "seen", "1"); await w.fill(w.climber, c, "own", "4"); await site.ok("collection.release", { collection: c }, w.lead); const { finding } = await site.ok("coaching.finding", { collection: c, observation: "SECRET", sources: ["rope"] }, w.lead); await site.ok("coaching.action", { collection: c, finding, text: "Practice" }, w.climber); const { report } = await site.ok("report.freeze", { collection: c, kind: "comparison", title: "R" }, w.lead);
    await site.ok("form.reopen", { collection: c, perspective: "seen" }, w.lead); const seat = await site.ok("seat.begin", { collection: c, perspective: "seen" }, w.lead); await site.ok("form.send", { ...seat, revision: (await site.ok("form.read", seat, w.lead)).revision }, w.lead); await site.ok("collection.release", { collection: c }, w.lead);
    const look = async () => [await site.ok("comparison.read", { collection: c }, w.climber), await site.ok("coaching.read", { collection: c }, w.lead), await site.ok("report.read", { report }, w.lead), await site.ok("template.read", { project }, w.owner), (await site.send("comparison.read", { collection: c }, w.other)).status, (await site.send("comparison.read", { collection: c }, w.chief)).status], before = await look();
    const { file, counts } = await site.ok("backup.make", { project }, w.owner); assert(counts.answers === 4 && counts.earlier === 2 && counts.members === 7 && counts.reports === 1); assert(!/SECRET|example\.com/.test(file + atob(file.split(".")[2]!))); // only long words: a sealed file is random, so a short one turns up by chance
    assert.equal((await site.send("backup.restore", { file }, w.owner)).status, 422); // it is still here
    assert.equal((await site.send("project.erase", { project, typeTheName: "crew" }, w.owner)).status, 422); await site.ok("project.erase", { project, typeTheName: "Crew" }, w.owner);
    for (const [name, input, who] of [["comparison.read", { collection: c }, w.climber], ["template.read", { project }, w.owner]] as const) assert.equal((await site.send(name, input, who)).status, 404);
    const broken = file.slice(0, -8) + (file.endsWith("AAAAAAAA") ? "BBBBBBBB" : "AAAAAAAA"); assert.match((await site.send("backup.restore", { file: broken }, w.owner)).body.error, /can't open this backup/);
    const back = await site.ok("backup.restore", { file }, w.owner); assert.deepEqual([back.counts, back.giveAccessAgain.length], [counts, 6]);
    for (const [name, input, who] of [["comparison.read", { collection: c }, w.lead], ["template.read", { project }, w.clerk], ["totals.read", { project }, w.chief]] as const) assert.equal((await site.send(name, input, who)).status, 404); // no rights before an owner decides
    for (const a of back.giveAccessAgain) await site.ok("member.change", { project, account: a.account, role: a.role, reach: a.reach }, w.owner);
    assert.deepEqual(await look(), before); assert.equal((atob(file.split(".")[2]!).length - 16) % 262_144, 0); // whole blocks only
    await assert.rejects(db.batch([{ sql: "DELETE FROM answers" }]), /can not be changed/);
  },
  "Erase: one project goes completely, and its neighbor doesn't notice": async (db, raw) => {
    const { site, owner, project } = await shiftSite(db, raw), { project: other } = await site.ok("project.create", { name: "Other", template: shifts() }, owner), kept = await round(site, owner, other, 4); await round(site, owner, project, 4); const c = await round(site, owner, project, 2, false); await site.ok("member.invite", { project, email: "x@example.com", role: "head" }, owner);
    const tables = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('projects','versions','collections','forms','answers','earlier','requests','reports','notes','history','themes','snapshots','members','people','seats','links','invitations','log')")).map(t => t.name), all = async () => JSON.stringify(await Promise.all(tables.map(t => db.all(`SELECT * FROM ${t}`)))), before = await site.ok("teams.read", { collection: kept }, owner);
    assert((await all()).includes(project)); await site.ok("project.erase", { project, typeTheName: "Shifts" }, owner); const after = await all(); assert(!after.includes(project) && !after.includes(c)); assert.equal((await db.all("SELECT 1 FROM answers")).length, 12); assert.deepEqual(await db.all("SELECT * FROM erasing"), []);
    assert.deepEqual(await site.ok("teams.read", { collection: kept }, owner), before); assert.equal((await db.all("SELECT 1 FROM log WHERE what = 'Erased a project' AND project IS NULL")).length, 1);
    await assert.rejects(db.batch([...(await eraseProject(db, other)), { sql: "INSERT INTO nowhere VALUES (1)" }])); assert.deepEqual(await site.ok("teams.read", { collection: kept }, owner), before);
  },
  "Older results: brought in once, by place, with their version and without names": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), template = shifts({ stages: [{ id: "on", label: "On" }] }), { project } = await site.ok("project.create", { name: "S", template }, owner);
    const code = (id: string, attempt: number, site: string, role: string, x: string) => encodeResult(template, format, { id, attempt, date: `2026-01-0${attempt}T00:00:00.000Z`, site, who: "SECRET NAME", role, stage: "on", answers: { x, y: "2" } });
    const text = ["hand0001", "hand0002", "hand0003"].map((id, n) => code(id, 1, "North", "hand", String(n + 1))).concat(code("head0001", 1, "North", "head", "1"), code("head0001", 2, "North", "head", "4"), code("hand0009", 1, "South", "hand", "1")).map(c => `> ${c.replace(/(.{40})/g, "$1\n> ")}\n`).join("hello\n") + "\nSHFT:AAAA:00000000";
    const bring = (input = {}) => site.send("results.bring", { project, format, text, roundFor: ["site"], ...input }, owner), first = (await bring()).body; assert.deepEqual([first.found, first.rounds.map((r: { round: string; added: number }) => [r.round, r.added]), first.unreadable.length, first.leftOut], [7, [["North", 5], ["South", 1]], 1, ["who"]]);
    assert.deepEqual((await bring()).body.rounds.map((r: { added: number; already: number }) => [r.added, r.already]), [[0, 5], [0, 1]]); assert.deepEqual([...new Set((await db.all<{ made_with: string }>("SELECT made_with FROM forms")).map(f => f.made_with))], ["shifts 0.9.0"]); assert(!JSON.stringify(await db.all("SELECT * FROM forms")).includes("SECRET"));
    const north = first.rounds[0].collection; assert.equal((await site.ok("teams.read", { collection: north }, owner)).official.overall, 75); await site.ok("collection.release", { collection: north }, owner); assert.deepEqual((await bring()).body.rounds[0].added, 0);
    const { facts } = await site.ok("teams.read", { collection: north }, owner); assert.deepEqual(facts.columns.map((c: { count: number }) => c.count), [1, 3]);
    for (const wrong of [{ format: { ...format, template: { id: "other", version: "1.0.0" } } }, { format: { prefix: "a(b" } }, { format: null }, { roundFor: ["who"] }, { roundFor: [] }]) assert.equal((await bring(wrong)).status, 422);
  },
  "An older database catches up, and keeps every answer": async db => {
    // Written the way the first version of the tables held it.
    const kit = shifts(), saved = { x: "2", y: "3" }, at = "2026-12-21T10:00:00.000Z"; await prepare(db, 1);
    await db.batch([{ sql: "INSERT INTO projects (id, name, version, created) VALUES ('p', 'Old', '1.0.0', ?)", values: [at] }, { sql: "INSERT INTO versions (project, version, template, body, added) VALUES ('p', '1.0.0', 'shifts', ?, ?)", values: [JSON.stringify(kit), at] }, { sql: "INSERT INTO collections (id, project, version, details, created) VALUES ('c', 'p', '1.0.0', '{\"project\":\"p\",\"label\":\"1\"}', ?)", values: [at] },
      ...["sent", "draft"].map(f => ({ sql: "INSERT INTO forms (id, collection, role, person, state, revision, draft, sent) VALUES (?, 'c', 'hand', ?, 'draft', 2, ?, NULL)", values: [f, `person ${f}`, JSON.stringify({ answers: f === "sent" ? saved : { x: "1" }, notes: {} })] })), ...Object.entries(saved).map(([item, v]) => ({ sql: "INSERT INTO answers (form, item, value) VALUES ('sent', ?, ?)", values: [item, JSON.stringify(v)] })), { sql: "UPDATE forms SET state = 'submitted', sent = ? WHERE id = 'sent'", values: [at] }]);
    assert.equal(await prepare(db), STEPS.length); let id = 0; const r = openRecords(db, { now: () => new Date(at), newId: () => `i${++id}` });
    assert.deepEqual((await r.asResponses(["c"])).responses, [{ role: "hand", date: at, person: "person sent", answers: saved }]); assert.deepEqual((await r.readForm("draft")).answers, { x: "1" });
    await r.sendForm("draft", 2); assert.equal((await r.asResponses(["c"])).responses.length, 2); await assert.rejects(db.batch([{ sql: "DELETE FROM answers" }]), /can not be changed/);
  },

  // ---------- Holes the reviewer found on December 22, 2026 ----------
  "After a move, whoever opens the invitation can't open the forms from before": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, draft = await w.round(), sent = await w.round(), done = [await w.finish("1", w.climber), await w.finish("4", w.other)]; await w.fill(w.climber, draft, "own", "2", false); await w.fill(w.lead, draft, "seen", "3"); const form = await w.fill(w.climber, sent, "own", "4"); const totals = await site.ok("totals.read", { project }, w.chief); assert.equal(totals.everyone.count, 2);
    const { file } = await site.ok("backup.make", { project }, w.owner); await site.ok("project.erase", { project, typeTheName: "Crew" }, w.owner);
    // A new place: nobody but the keeper has an account.
    for (const table of ["session", "account", "twoFactor", "user"]) await db.batch([{ sql: `DELETE FROM "${table}" WHERE ${table === "user" ? "id" : '"userId"'} <> (SELECT account FROM keeper)` }]);
    const back = await site.ok("backup.restore", { file }, w.owner); assert(back.giveAccessAgain.every((a: { account: string | null }) => a.account === null));
    const again = async (name: string, more: object, two = false) => { const { key } = await site.ok("member.invite", { project, email: `${name}@example.com`, ...more }, w.owner); await site.ok("invitation.accept", { key, name, password: "only-for-these-tests" }); const cookie = await site.enter(`${name}@example.com`); return two ? (await site.twoSteps(cookie)).cookie : cookie; };
    const climber = await again("climber", { role: "climber" }), lead = await again("lead", { role: "lead", reach: "all" }, true), chief = await again("chief", { role: "chief", reach: "all" }, true);
    const mine = await site.ok("seat.begin", { collection: draft, perspective: "own" }, climber), read = await site.ok("form.read", mine, climber); assert.deepEqual([read.answers, read.notes], [{}, {}]);
    for (const name of ["form.read", "form.send"]) assert.equal((await site.send(name, name === "form.read" ? { form } : { form, revision: 1 }, climber)).status, 404, name);
    assert.equal((await site.ok("comparison.read", { collection: done[0] }, climber)).rows[0].raw.seen, "1");
    await site.ok("form.reopen", { collection: sent, perspective: "own" }, lead); assert.deepEqual((await site.ok("form.read", { form }, climber)).answers, {});
    // One more round about the same person is still the same person.
    const { collection } = await site.ok("collection.open", { project, label: "L", groups: [{ by: "valley", name: "North" }] }, w.owner); await site.ok("seat.give", { collection, perspective: "seen", account: await accountOf(site, lead) }, w.owner); await site.ok("seat.give", { collection, perspective: "own", account: await accountOf(site, climber) }, w.owner); await w.fill(lead, collection, "seen", "4"); await w.fill(climber, collection, "own", "4"); await site.ok("collection.release", { collection }, lead);
    assert.deepEqual(await site.ok("totals.read", { project }, chief), totals);
  },
  "Going back in time can't show what one person said": async (db, raw) => {
    const { site, owner, project } = await shiftSite(db, raw), closed = await round(site, owner, project, 4), { collection } = await site.ok("collection.open", { project, label: "R" }, owner), { key: link } = await site.ok("link.make", { collection, role: "hand" }, owner), fill = async () => { const { key } = await site.ok("form.begin", { link }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: { x: "1", y: "2" } })).revision }); };
    for (let n = 0; n < 4; n++) await fill(); const before = await site.ok("teams.read", { collection: closed }, owner), { file } = await site.ok("backup.make", { project }, owner); await fill(); await site.ok("collection.release", { collection }, owner);
    await site.ok("project.erase", { project, typeTheName: "Shifts" }, owner); await site.ok("backup.restore", { file }, owner);
    assert.match((await site.send("collection.release", { collection }, owner)).body.error, /still open when its backup was made/); assert.equal("facts" in (await site.ok("teams.read", { collection }, owner)), false); assert.equal((await site.send("comments.read", { collection }, owner)).status, 422); const next = await site.ok("link.make", { collection, role: "hand" }, owner); assert.equal((await site.send("form.begin", { link: next.key })).status, 422);
    assert.deepEqual(await site.ok("teams.read", { collection: closed }, owner), before);
  },
  "Setup permission can't switch a part back on, and a very long text is refused quickly": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w; await site.ok("parts.switch", { project, part: "two-sides", on: false }, w.owner); const t = await site.ok("template.read", { project }, w.owner);
    assert.match((await site.send("template.publish", { project, template: { ...t, version: "3.0.0", modules: [] } }, w.clerk)).body.error, /Only a project owner/);
    const long = await site.send("template.publish", { project, template: { ...t, version: "3.0.0", note: "a".repeat(160_000) } }, w.clerk); assert.match(long.body.error, /longer than 20000 letters/);
    await site.ok("template.publish", { project, template: { ...t, version: "3.0.0", note: "a".repeat(20_000) } }, w.clerk); await site.ok("template.share", { project }, w.clerk);
    // Short and long text are timed side by side, so a busy computer slows both. What must not happen is time growing much faster than the text does.
    let version = 4; const timed = async (repeats: number) => {
      const content = Array.from({ length: 45 }, (_, n) => ({ id: `c${n}`, type: "verbatim", text: "-eyJ".repeat(repeats) })), began = performance.now();
      await site.ok("template.publish", { project, template: { ...t, version: `${version++}.0.0`, content } }, w.clerk); await site.ok("template.share", { project }, w.clerk); return performance.now() - began;
    };
    const before = await timed(620), full = await timed(4990), after = await timed(620), short = (before + after) / 2;
    assert(full < short * 25, `${Math.round(full)} ms for long text, against ${Math.round(short)} ms for text an eighth as long`);
  },
  "Brought-in results and people's own forms never share a round": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), template = shifts({ stages: [{ id: "on", label: "On" }] }), { project } = await site.ok("project.create", { name: "S", template }, owner), { collection } = await site.ok("collection.open", { project, label: "North" }, owner), { key: link } = await site.ok("link.make", { collection, role: "hand" }, owner); await site.ok("form.begin", { link, stage: "on" });
    const text = encodeResult(template, format, { id: "hand0001", attempt: 1, date: "2026-01-01T00:00:00.000Z", site: "North", role: "hand", stage: "on", answers: { x: "1", y: "1" } }), { rounds } = await site.ok("results.bring", { project, format, text, roundFor: ["site"] }, owner); assert.notEqual(rounds[0].collection, collection);
    assert.match((await site.send("link.make", { collection: rounds[0].collection, role: "hand" }, owner)).body.error, /results from another tool/);
    // A link that is already out keeps its round, even before anyone has used it.
    const south = await site.ok("collection.open", { project, label: "South" }, owner), out = await site.ok("link.make", { ...south, role: "hand" }, owner), more = encodeResult(template, format, { id: "hand0002", attempt: 1, date: "2026-01-01T00:00:00.000Z", site: "South", role: "hand", stage: "on", answers: { x: "1", y: "1" } });
    const [brought, begun] = await Promise.all([site.ok("results.bring", { project, format, text: more, roundFor: ["site"] }, owner), site.send("form.begin", { link: out.key, stage: "on" })]); assert.equal(begun.status, 200); assert.notEqual(brought.rounds[0].collection, south.collection);
  },
  "Several people on one side: no second look can show what one of them said": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), base = shifts(), kit = { ...base, organization: { ...base.organization, perspectives: [{ id: "a", label: "A", role: "hand" }, { id: "b", label: "B", role: "head" }] }, comparison: { direction: { value: "b", minus: "a" } }, collection: { release: { by: "head", when: "manual" }, severalObservers: { allowed: true } } } as unknown as Template;
    kit.privacy!.access!.find(a => a.role === "head")!.may.push("fill-form");
    const { project } = await site.ok("project.create", { name: "Several", template: kit }, owner), hands = await Promise.all(["h1", "h2", "h3"].map(n => join(site, owner, project, n, { role: "hand" }, false))), head = await join(site, owner, project, "head", { role: "head", reach: "all" });
    const start = async () => (await site.ok("collection.open", { project, label: "R" }, owner)).collection as string, fill = async (cookie: string, collection: string, perspective: string) => { await site.ok("seat.give", { collection, perspective, account: await accountOf(site, cookie) }, owner); const { form } = await site.ok("seat.begin", { collection, perspective }, cookie); await site.ok("form.send", { form, revision: (await site.ok("form.save", { form, revision: 1, answers: { x: "1", y: "2" } }, cookie)).revision }, cookie); };
    const one = await start(); await fill(hands[0]!, one, "a"); await fill(hands[1]!, one, "a"); await fill(head, one, "b"); await site.ok("collection.release", { collection: one }, owner); assert.match((await site.send("form.reopen", { collection: one, perspective: "b" }, owner)).body.error, /Several people filled in the same side/);
    const two = await start(); await fill(hands[0]!, two, "a"); await fill(head, two, "b"); const { file } = await site.ok("backup.make", { project }, owner); await site.ok("project.erase", { project, typeTheName: "Several" }, owner); await site.ok("backup.restore", { file }, owner); assert.match((await site.send("collection.release", { collection: two }, owner)).body.error, /still open when its backup was made/);
  },
  "The size of a backup changes by chance, so it says nothing about what is inside": async (db, raw) => {
    // About half a block, so the random filling decides between one block and two.
    const { site, owner, project } = await shiftSite(db, raw); await site.ok("template.publish", { project, template: shifts({ version: "1.1.0", content: Array.from({ length: 6 }, (_, n) => ({ id: `c${n}`, type: "verbatim", text: "a".repeat(20_000) })) }) }, owner);
    const sizes = new Set<number>(); for (let n = 0; n < 30; n++) sizes.add((await site.ok("backup.make", { project }, owner)).file.length); assert.equal(sizes.size, 2);
  },
};
export { accountOf, join };
