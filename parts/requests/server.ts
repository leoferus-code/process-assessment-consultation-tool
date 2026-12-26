// Requests for help: asked in a form, and answered by whoever handles them.
import { compare, Shapes } from "../../engine/src/index.ts";
import { action, formInput, NeedsTwoSteps, NotForYou } from "../../server/src/part.ts";
import type { Base, PartServer, Account, Member, Round } from "../../server/src/part.ts";

const { words, text, group } = Shapes;
export default { open(base: Base) {
  const { db, records, may, myForm, seatsOf, reaches, everyoneIn, refuse, partOn, on } = base;
  const DEFAULT_STATUSES = ["received", "in progress", "completed", "declined"];
  // Help goes with a form. The people who handle it see it once every side is in, so it never shows one side's view to the other early.
  async function requestsFor(me: Account, m: Member, project: string) {
    const rows = await db.all<{ id: string; collection: string; details: string; created: string; name: string | null; person: string | null }>("SELECT r.id, f.collection, r.details, r.created, f.person, p.name FROM requests r JOIN forms f ON f.id = r.form JOIN collections c ON c.id = f.collection LEFT JOIN people p ON p.project = c.project AND p.id = f.person WHERE c.project = ? AND f.state <> 'draft' ORDER BY r.rowid DESC", [project]), rounds = new Map<string, { c: Awaited<ReturnType<typeof records.collection>>; ready: boolean }>(), out = [];
    for (const r of rows) {
      if (!rounds.has(r.collection)) { const c = await records.collection(r.collection), ready = c.released !== null || (c.kit.comparison ? (await everyoneIn(c.id)) && compare(c.kit, (await records.asCollection(c.id)).collection).status === "compared" : true); rounds.set(r.collection, { c, ready: ready && reaches(m, c, await seatsOf(me, c.id)) }); }
      const { c, ready } = rounds.get(r.collection)!, d = JSON.parse(r.details);
      if (ready) out.push({ id: r.id, round: c.label, from: r.name, made: r.created, question: c.kit.items?.find(q => q.id === d.item)?.text ?? d.item, ...d, history: await records.history(r.id), who: r.person ?? r.id, groups: c.groups ?? [] });
    }
    return out;
  }
  return { gives: {
    // The requests this person may read, for a part that looks for what keeps coming back. Nobody gets here what they couldn't read themselves.
    "requests.read": async ({ me, project }: { me: Account; project: string }) => { try { const { m } = await may(me, project, "coaching"); return (await requestsFor(me, m, project)).map(r => { const d = r as unknown as { item: string; type: string }; return { item: d.item, type: d.type, title: r.question, who: r.who, places: r.groups.map((g: { by: string; name: string }) => ({ by: g.by, name: g.name })) }; }); } catch (e) { if (e instanceof NotForYou || e instanceof NeedsTwoSteps) return []; throw e; } },
    // Requests nobody has answered yet, for the reviewer's list. The first line of a request is its own start. The words for its status belong to the project, so they can't tell this.
    "review.waiting": async ({ me, project }: { me: Account; project: string }) => { try { const { m } = await may(me, project, "coaching"); return (await requestsFor(me, m, project)).filter(r => r.history.length < 2).map(r => ({ about: `request ${r.id}`, title: `${r.from ? `${r.from}: ` : ""}${(r as unknown as { request: string }).request}`, reason: "asked-for-help", since: r.made, opens: "act/requests" })); } catch (e) { if (e instanceof NotForYou || e instanceof NeedsTwoSteps) return []; throw e; } },
    // What the form page needs: may this person ask for help, and what happened with what they asked before?
    "form.read": { evenOff: true, give: async ({ project, round, form }: { project: string; round: Round; form: { id: string; state: string; perspective: string | null } }) => {
      const ask = round.kit.collection?.supportRequests, asked = form.state === "draft" ? [] : await db.all<{ id: string; details: string }>("SELECT id, details FROM requests WHERE form = ? ORDER BY rowid", [form.id]);
      return { may: { ask: (await on(project)) && partOn(round.kit) && (!ask?.from || ask.from.includes(form.perspective ?? "")) }, requests: await Promise.all(asked.map(async r => ({ id: r.id, ...JSON.parse(r.details), history: await records.history(r.id) }))) };
    } },
  }, actions: {
    "request.list": action({ who: "Those who may coach these people, once every side is sent", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "coaching"), run: async ({ me, m }, i) => (await requestsFor(me, m, i.project)).map(({ who: _w, groups: _g, ...r }) => r) }),
    "request.status": action({
      who: "Those who may coach these people, once every side is sent", note: "Changed the status of a request", input: group({ "project!": words, "request!": words, "status!": words, note: text }), check: (me, i) => may(me, i.project, "coaching"),
      async run({ me, m, kit }, i) { if (!(await requestsFor(me, m, i.project)).some(r => r.id === i.request)) throw new NotForYou(); const allowed = (kit.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses ?? DEFAULT_STATUSES; if (!allowed.includes(i.status)) refuse(`Choose one of: ${allowed.join(", ")}.`); await records.setStatus(i.request, i.status, i.note); },
    }),
    "form.help": action({ who: "The person whose form it is", input: group({ ...formInput, "item!": words, "type!": words, "request!": words, issue: text, impact: text, priority: text }), check: myForm, async run({ form }, { form: _f, key: _k, ...request }) { await records.askForHelp(form, request as never); } }),
  } };
} } satisfies PartServer;
