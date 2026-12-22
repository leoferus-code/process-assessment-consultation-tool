// Results codes: one finished form as one line of text that survives being emailed.
// A format file beside a template says how its codes are written. This file knows no format by name.
// Notes are never part of a code: only the fields the format lists are written or read.
import { questionsFor } from "./template.ts";
import type { Answers, Template } from "./types.ts";

// Built into browsers, Cloudflare Workers and Node.js alike.
declare function atob(text: string): string;
declare function btoa(text: string): string;
declare class TextEncoder { encode(text: string): Uint8Array }
declare class TextDecoder { constructor(label?: string, options?: { fatal?: boolean }); decode(bytes: Uint8Array): string }

// "named: true" on a field means it is written only for a role that gives a name.
export type CodeField = { key: string; name: string; named?: boolean } & (
  | { type: "id" | "attempt" | "date" | "role" | "stage" | "answers" }
  | { type: "text"; max: number }
  | { type: "amount"; units: string[]; sources: string[] }
  | { type: "plan"; statuses: string[] });
export interface CodeFormat { prefix: string; template: { id: string; version: string }; fields: CodeField[] }
export interface CodeRecord { [field: string]: unknown }
interface Amount { n: string; unit: string; how: string }
interface PlanStep { owner?: string; due?: string; status?: string }

const BAD = "This code could not be read.", DAMAGED = "This code is damaged. Part of it is missing or changed.";
const LONGEST_ANSWERS = 600;

// FNV-1a. It catches accidents, such as a lost line. It is not a signature, and proves nothing about who sent a code.
function checkNumber(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
const longestFirst = (list: string[]) => [...list].sort((a, b) => b.length - a.length).map(escape).join("|");
const roleOf = (kit: Template, id: unknown) => (kit.organization?.roles || []).find(r => r.id === id);
function fieldOf(format: CodeFormat, type: CodeField["type"]): CodeField {
  const field = format.fields.find(f => f.type === type);
  if (!field) throw new Error(`The code format has no "${type}" field`);
  return field;
}

export function encodeResult(kit: Template, format: CodeFormat, record: CodeRecord): string {
  const role = roleOf(kit, record[fieldOf(format, "role").name]);
  if (!role) throw new Error("This form has no role that the template knows.");
  const stage = record[fieldOf(format, "stage").name] as string, packed: Record<string, unknown> = {};
  for (const field of format.fields) {
    if (field.named && !role.givesName) continue;
    const value = record[field.name];
    if (field.type === "answers") packed[field.key] = questionsFor(kit, { stage }).map(i => i.id + ((value as Answers)[i.id] || "-")).join("");
    else if (field.type === "amount") { const a = value as Amount | undefined; if (a?.how) packed[field.key] = [a.n, a.unit, a.how]; }
    else if (field.type === "plan") {
      const first = field.statuses[0]!, plan: Record<string, string[]> = {};
      for (const [id, step] of Object.entries((value || {}) as Record<string, PlanStep>))
        if (kit.items?.some(i => i.id === id) && (step.owner || step.due || (step.status && step.status !== first))) plan[id] = [step.owner || "", step.due || "", step.status || first];
      if (Object.keys(plan).length) packed[field.key] = plan;
    } else packed[field.key] = value;
  }
  let binary = "";
  new TextEncoder().encode(JSON.stringify(packed)).forEach(b => { binary += String.fromCharCode(b); });
  const body = btoa(binary).replace(/=+$/, "");
  return `${format.prefix}:${body}:${checkNumber(body)}`;
}

// Finds every code in pasted text, even if an email wrapped the line or added > marks.
export function findCodes(format: CodeFormat, text: string): string[] {
  const clean = (s: string) => s.replace(/[\s>\u200b\u00a0]/g, "");
  return [...text.matchAll(new RegExp(`${escape(format.prefix)}:([A-Za-z0-9+/\\s>\\u200b\\u00a0]+?):\\s*((?:[0-9a-f][\\s>]*){8})`, "g"))].map(m => `${format.prefix}:${clean(m[1]!)}:${clean(m[2]!)}`);
}

// Gives back the record, and the template version it was made with. Old codes carry no version, so the format says which one it was.
export function decodeResult(kit: Template, format: CodeFormat, code: string): { template: { id: string; version: string }; record: CodeRecord } {
  const m = new RegExp(`^${escape(format.prefix)}:([A-Za-z0-9+/]+):([0-9a-f]{8})$`).exec(code);
  if (!m) throw new Error("This is not a results code.");
  if (checkNumber(m[1]!) !== m[2]) throw new Error(DAMAGED);
  let packed: Record<string, unknown>;
  try { packed = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]!), c => c.charCodeAt(0)))); } catch { throw new Error(BAD); }
  if (!packed || typeof packed !== "object" || Array.isArray(packed)) throw new Error(BAD);
  const role = roleOf(kit, packed[fieldOf(format, "role").key]);
  if (!role) throw new Error(BAD);
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const record: CodeRecord = {};
  for (const field of format.fields) {
    const allowed = !field.named || Boolean(role.givesName), value = allowed ? packed[field.key] : undefined;
    switch (field.type) {
      case "role": record[field.name] = role.id; break;
      case "text": record[field.name] = text(value, field.max); break;
      case "attempt": record[field.name] = Math.min(999, Math.max(1, parseInt(String(value), 10) || 1)); break;
      case "id": if (!/^[a-z0-9]{6,20}$/.test(String(value))) throw new Error(BAD); record[field.name] = value; break;
      case "stage": if (!kit.stages?.some(s => s.id === value)) throw new Error(BAD); record[field.name] = value; break;
      case "date": { const time = Date.parse(String(value)); if (isNaN(time)) throw new Error(BAD); record[field.name] = new Date(time).toISOString(); break; }
      case "answers": {
        const ids = (kit.items || []).map(i => i.id), values = [...new Set((kit.scales || []).flatMap(s => s.options.map(o => String(o.value))))], answers: Answers = {};
        for (const [, id, answer] of text(value, LONGEST_ANSWERS).matchAll(new RegExp(`(${longestFirst(ids)})(${longestFirst([...values, "-"])})`, "g"))) if (answer !== "-") answers[id!] = answer;
        record[field.name] = answers; break;
      }
      case "amount": {
        const a = Array.isArray(value) && field.sources.includes(value[2]) ? value : null;
        record[field.name] = a ? { n: text(String(a[0]), 8), unit: field.units.includes(a[1]) ? a[1] : field.units[0], how: a[2] } : { n: "", unit: field.units[0], how: "" }; break;
      }
      case "plan": {
        const plan: Record<string, PlanStep> = {};
        if (value && typeof value === "object") for (const [id, step] of Object.entries(value)) if (kit.items?.some(i => i.id === id) && Array.isArray(step))
          plan[id] = { owner: text(step[0], 60), due: /^\d{4}-\d\d-\d\d$/.test(step[1]) ? step[1] : "", status: field.statuses.includes(step[2]) ? step[2] : field.statuses[0] };
        record[field.name] = plan;
      }
    }
  }
  return { template: { ...format.template }, record };
}
