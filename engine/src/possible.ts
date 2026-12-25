// Which results could somebody get at all? The privacy rule for totals needs to know.
import { questionsNow, type Setting } from "./asking.ts";
import { scoreOne } from "./scores.ts";
import { pointsOf, questionsFor, scaleOf } from "./template.ts";
import type { Answers, Item, Template } from "./types.ts";

const MOST_WAYS = 1100, MOST_LEVELS = 40;
export interface Possible { ends: [number, number]; levels?: number[] }

// Every result one person can get, by trying every way to answer. "raters" says how many people rate them. Null: too many ways, or a question that can't be tried out.
export function possibleResults(kit: Template, setting: Setting, raters = 1): Possible | null {
  const compares = Boolean(kit.comparison), who = compares ? { ...setting, perspective: kit.comparison!.direction.minus } : setting, all = questionsFor(kit, who), counts = (i: Item) => !compares || i.shared !== false, leads = JSON.stringify(all.map(i => i.askWhen || null));
  const matters = all.filter(i => (counts(i) && scaleOf(kit, i)?.options.some(o => o.points !== undefined)) || leads.includes(JSON.stringify(i.id)));
  if (matters.some(i => i.type === "many" || !scaleOf(kit, i))) return null;
  let ways: Answers[] = [{}];
  for (const i of matters) {
    const choices = [...scaleOf(kit, i)!.options.map(o => o.value), ...(i.optional ? [null] : [])];
    if ((ways.length * choices.length) ** raters > MOST_WAYS) return null;
    ways = ways.flatMap(w => choices.map(v => ({ ...w, [i.id]: v }) as Answers));
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length, results: number[] = [];
  if (!compares) for (const w of ways) { const n = scoreOne(kit, w, setting.stage).overall; if (n !== null) results.push(n); }
  if (compares) {
    const forms = ways.map(w => { const shown = new Set(questionsNow(kit, who, w).map(i => i.id)); return matters.map(i => (counts(i) && shown.has(i.id) && w[i.id] !== null && w[i.id] !== undefined ? pointsOf(kit, i, w[i.id]!) : null)); });
    const go = (chosen: typeof forms): void => { if (chosen.length === raters) { const each = matters.flatMap((_, q) => { const p = chosen.map(f => f[q]).filter(n => typeof n === "number"); return p.length ? [mean(p)] : []; }); if (each.length) results.push(mean(each)); return; } for (const f of forms) go([...chosen, f]); };
    go([]);
  }
  const levels = results.sort((a, b) => a - b).filter((n, i, l) => !i || n - l[i - 1]! > 1e-9);
  return levels.length ? { ends: [levels[0]!, levels.at(-1)!], ...(levels.length <= MOST_LEVELS ? { levels } : {}) } : null;
}
