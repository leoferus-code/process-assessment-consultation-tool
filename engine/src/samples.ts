// Sample data: one shape for every kit (decision D36). It is always made up.
import { scaleOf } from "./template.ts";
import type { Problem } from "./shapes.ts";
import type { Collection, Response, Template } from "./types.ts";

export interface SampleCollection extends Collection { label?: string; subject?: string; round?: number; groups?: { by: string; name: string }[]; responses?: Response[] } // responses: one round in one place, with one form for each person
export interface Sample {
  schema: string; note: string; template: { id: string; version: string };
  collections?: SampleCollection[]; // two sides, compared
  responses?: Response[]; // one form each, scored
  followUps?: { collection: string; visit: number; met: number | null; of: number | null }[];
  figures?: Record<string, unknown>; // totals only, when a sample has no single answers
}
export const SAMPLE_FORMAT = "pact-sample/0.1";
const STATES = ["not started", "draft", "submitted", "locked", "released"];
const PARTS = ["schema", "note", "template", "collections", "responses", "followUps", "figures"];

export function checkSample(kit: Template, sample: Sample): Problem[] {
  const out: Problem[] = [], say = (at: string, message: string) => { out.push({ at, message }); };
  for (const k of Object.keys(sample)) if (!PARTS.includes(k)) say(k, `PACT doesn't recognize "${k}" in sample data.`);
  if (sample.schema !== SAMPLE_FORMAT) say("schema", `Sample data must say it is "${SAMPLE_FORMAT}".`);
  if (!sample.note?.trim()) say("note", "Sample data needs a note that says it is made up.");
  if (sample.template?.id !== kit.id) say("template", `This sample belongs to "${sample.template?.id}", not to "${kit.id}".`);
  const stages = new Set((kit.stages || []).map(s => s.id)), sides = new Set((kit.organization?.perspectives || []).map(p => p.id)), roles = new Set((kit.organization?.roles || []).map(r => r.id)), scopes = new Set((kit.collection?.scopes || []).map(s => s.id)), ids = new Set<string>();
  const answersFit = (answers: object | undefined, at: string) => {
    for (const [id, v] of Object.entries(answers || {})) {
      const item = (kit.items || []).find(i => i.id === id);
      if (!item) { say(at, `There is no question ${id}.`); continue; }
      const options = scaleOf(kit, item)?.options;
      if (v !== null && options && !(Array.isArray(v) ? (v as unknown[]) : [v]).every(x => options.some(o => o.value === x))) say(at, `Question ${id} has the answer "${v}", which isn't on its scale.`);
    }
  };
  for (const c of sample.collections || []) {
    const at = `collections > ${c.id}`, seen = new Set<string>();
    if (ids.has(c.id)) say(at, `Two collections share the id "${c.id}".`);
    ids.add(c.id);
    if (c.scope && !scopes.has(c.scope)) say(at, `There is no scope "${c.scope}".`);
    for (const s of c.submissions || []) {
      if (!sides.has(s.perspective)) say(at, `There is no side "${s.perspective}".`);
      if (seen.has(s.perspective) && !(kit.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed) say(at, `The side "${s.perspective}" has two forms.`);
      seen.add(s.perspective);
      if (!STATES.includes(s.state)) say(at, `A form can't be "${s.state}".`);
      answersFit(s.answers, at);
    }
  }
  const formsFit = (list: Response[] | undefined, where: string) => (list || []).forEach((r, i) => { const at = `${where} > ${i + 1}`; if (roles.size ? !roles.has(r.role) : r.role) say(at, `There is no role "${r.role}".`); if (r.stage !== undefined && !stages.has(r.stage)) say(at, `There is no stage "${r.stage}".`); answersFit(r.answers, at); });
  formsFit(sample.responses, "responses"); for (const c of sample.collections || []) formsFit(c.responses, `collections > ${c.id} > responses`);
  for (const f of sample.followUps || []) if (!ids.has(f.collection)) say("followUps", `A follow-up names "${f.collection}", which isn't in the sample.`);
  return out;
}
