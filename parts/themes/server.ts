// Comments that people group by hand. Only the owner reads them, and a theme shows once enough different people said it.
import { groupMinimum, questionsFor, Shapes, showThemes } from "../../engine/src/index.ts";
import { action } from "../../server/src/part.ts";
import type { Base, PartServer, Round } from "../../server/src/part.ts";

const { words, text, list, group } = Shapes;
export default { open({ db, records, ownerFor, mayFor, strictest, refuse, newId, fingerprint }: Base) {
  async function everyComment(c: Round) {
    if (!c.released) return [];
    const questions = new Set(questionsFor(c.kit).filter(q => q.type === "text").map(q => q.id)), sent = await db.all<{ id: string; person: string | null }>("SELECT id, person FROM forms WHERE collection = ? AND state <> 'draft' ORDER BY sent, rowid", [c.id]);
    // People count, not forms. Someone who answered again is one person, with their newest words.
    const forms = [...new Map(sent.map(f => [f.person ?? f.id, f])).values()];
    if (forms.length < groupMinimum(await strictest(c, c.kit))) return [];
    const out: { id: string; item: string; text: string; form: string }[] = [];
    for (const f of forms) for (const [item, a] of Object.entries(await records.answers(f.id))) if (questions.has(item) && typeof a.value === "string") out.push({ id: await fingerprint(`${f.id} ${item}`), item, text: a.value, form: f.id });
    return out;
  }
  // In the order of the words, so two comments by one person can't be matched.
  async function comments(c: Round) {
    if (!c.released) refuse("Close the round first. Comments that arrive one by one could be matched to a person.");
    const all = await everyComment(c);
    if (!all.length) refuse(`Comments show once ${groupMinimum(await strictest(c, c.kit))} people have answered.`);
    return all.map(({ id, item, text }) => ({ id, item, text })).sort((a, b) => a.item.localeCompare(b.item) || a.text.localeCompare(b.text));
  }
  return { actions: {
    "comments.read": action({ who: "A project owner, once enough people have answered and the round is closed", note: "Read the comments", input: group({ "collection!": words }), check: (me, i) => ownerFor(me, i.collection), run: ({ c }) => comments(c) }),
    "themes.save": action({
      who: "A project owner", note: "Grouped comments into themes", input: group({ "collection!": words, "themes!": list(group({ "label!": words, "comments!": list(words), quote: text })) }), check: (me, i) => ownerFor(me, i.collection),
      async run({ c }, i) {
        const known = new Set((await comments(c)).map(x => x.id)), themes = i.themes as { label: string; comments: string[]; quote?: string }[];
        for (const t of themes) if (![...t.comments, ...(t.quote ? [t.quote] : [])].every(id => known.has(id)) || (t.quote && !t.comments.includes(t.quote))) refuse(`The theme "${t.label}" names a comment that isn't in this round.`);
        await db.batch([{ sql: "DELETE FROM themes WHERE collection = ?", values: [c.id] }, ...themes.map(t => ({ sql: "INSERT INTO themes (id, collection, label, said, quote) VALUES (?, ?, ?, ?, ?)", values: [newId(), c.id, t.label, JSON.stringify(t.comments), t.quote ? t.comments.indexOf(t.quote) : null] }))]);
      },
    }),
    "themes.read": action({
      who: "Anyone who may see totals", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "totals"),
      async run({ c }) {
        const all = new Map((await everyComment(c)).map(x => [x.id, x])), rows = await db.all<{ label: string; said: string; quote: number | null }>("SELECT label, said, quote FROM themes WHERE collection = ?", [c.id]);
        return showThemes(rows.map(t => ({ label: t.label, quote: t.quote, said: (JSON.parse(t.said) as string[]).flatMap(id => (all.has(id) ? [{ form: all.get(id)!.form, text: all.get(id)!.text }] : [])) })), groupMinimum(await strictest(c, c.kit)));
      },
    }),
  } };
} } satisfies PartServer;
