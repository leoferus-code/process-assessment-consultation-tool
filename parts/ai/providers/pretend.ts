// A pretend AI inside PACT, for the demo and for tests. Nothing leaves PACT. It reads the same question a real one gets, and writes simple sentences from the facts.
import type { Provider } from "./shape.ts";

interface Sent { id: string; what?: string; wrote?: string; numbers?: { mark: string; name: string; value: number | string | null; unit?: string }[] }
const cut = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}...` : s), stop = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
const numbers = (f: Sent) => (f.numbers ?? []).filter(n => n.value !== null).map(n => n.mark).join(", ").replace(/, ([^,]*)$/, " and $1"); // PACT's own line below says what each one is
const words = (s: string) => new Set(s.toLowerCase().match(/\p{L}{4,}/gu) ?? []);

export function pretendAnswer(data: string): string {
  const { job, facts } = JSON.parse(data) as { job: string; facts: Sent[] }, of = (a: string) => facts.filter(f => f.id.startsWith(`${a}-`)), finding = of("finding")[0], result = of("result")[0], source = of("source")[0];
  if (job === "themes") {
    // Comments that share their most common longer word belong together.
    const said = of("comment"), count = new Map<string, string[]>();
    for (const c of said) for (const w of words(c.wrote!)) count.set(w, [...(count.get(w) ?? []), c.id]);
    const done = new Set<string>(), themes = [];
    for (const [w, ids] of [...count].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))) { const left = ids.filter(i => !done.has(i)); if (left.length < 2) continue; left.forEach(i => done.add(i)); themes.push({ name: `About ${w}`, about: `These comments mention "${w}".`, from: left }); }
    return JSON.stringify({ themes });
  }
  if (job === "map") {
    const free = of("question"), pairs = [];
    for (const c of of("column")) { const mine = words(c.what!), best = free.map(q => ({ q, n: [...words(q.what!)].filter(w => mine.has(w)).length })).sort((a, b) => b.n - a.n)[0]; if (!best?.n) continue; free.splice(free.indexOf(best.q), 1); pairs.push({ column: c.id, question: best.q.id, sure: best.n > 2 ? "yes" : "maybe" }); }
    return JSON.stringify({ pairs });
  }
  const about = finding!.id, more = [about, ...(result ? [result.id] : [])];
  if (job === "ask") return JSON.stringify({ questions: [{ text: "What happened the last time this came up?", why: "A real example shows more than an opinion.", from: [about] }, { text: "What would make this easier?", why: "The people who do the work often know what is missing.", from: more }] });
  if (job === "step") { const ready = of("task")[0]; return JSON.stringify({ steps: [{ text: ready ? stop(cut(ready.what!)) : "Talk with the people involved about what is behind this, and write down what they say.", why: "The finding says that something is off. It doesn't say why.", from: ready ? [ready.id, about] : [about] }] }); }
  return JSON.stringify({ sentences: [
    { text: `In short: ${stop(cut(finding!.what!))}`, from: [about] },
    ...[finding!, ...(result ? [result] : [])].filter(numbers).map(f => ({ text: `Behind it: ${numbers(f)}.`, from: [f.id] })),
    ...(source ? [{ text: `This is why it stands out. ${stop(cut(source.what!))}`, from: [source.id] }] : []),
    { text: "What may be behind it: people don't know that this is expected, they lack the time for it, or they see it in another way. The answers don't say which.", from: [about] },
    { text: "So ask the people involved what gets in the way, before you change anything.", from: [about] },
  ] });
}

export default {
  id: "pretend", way: "pretend", name: "Pretend AI, for trying out", about: "Not a real AI. PACT writes simple sentences itself, so you can see how it works.", cost: "Free. Nothing leaves PACT.",
  needs: [], steps: [], home: null, room: 200_000,
  async models() { return [{ id: "pretend", name: "Pretend AI" }]; },
  async ask(_c, q) { return pretendAnswer(q.data); },
} satisfies Provider;
