// The cards in a task list. Each card says, as data, what it counts (decision D36).
import type { TaskCard } from "./types.ts";

// What can be counted, and the states each one can be in.
export const COUNTABLE: Record<string, string[]> = {
  forms: ["not started", "draft", "submitted", "locked", "released"], leads: [], invitations: ["not-sent", "sent"], sessions: ["not-scheduled", "scheduled", "held"],
  requests: ["open", "closed"], actions: ["open", "overdue", "completed"], followUps: ["due", "done"],
};
export type Countable = Partial<Record<string, Record<string, unknown>[]>>;

// A list that isn't there gives null, "not known". It never becomes a zero, because a zero would say all is done.
export function countCards(cards: TaskCard[], facts: Countable): { id: string; label: string; count: number | null }[] {
  return cards.map(card => {
    const list = facts[card.counts.of];
    return { id: card.id, label: card.label, count: list ? list.filter(x => Object.entries(card.counts.where || {}).every(([field, want]) => x[field] === want)).length : null };
  });
}
