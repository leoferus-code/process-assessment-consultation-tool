// Themes: comments that people grouped by hand. A theme shows once enough different people said it, and never says exactly how many (decision D35).
import { PRIVACY_FLOOR } from "./privacy.ts";

export interface Theme { label: string; said: { form: string; text: string }[]; quote?: number | null }
export interface ShownTheme { label: string; atLeast: number; quote: string | null }

export function showThemes(themes: Theme[], minimum?: number): { themes: ShownTheme[]; someHidden: boolean } {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0), enough = themes.filter(t => new Set(t.said.map(s => s.form)).size >= floor);
  // The order is by name. An order by size would give the sizes away.
  return { themes: enough.map(t => ({ label: t.label, atLeast: floor, quote: t.quote === null || t.quote === undefined ? null : t.said[t.quote]?.text ?? null })).sort((a, b) => a.label.localeCompare(b.label)), someHidden: enough.length < themes.length };
}
