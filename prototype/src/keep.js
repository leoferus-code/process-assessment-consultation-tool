// Keeps a sample's changes in this browser only, and lets a tour or a test run on a throwaway copy.
// If the browser refuses to keep anything, everything still works until the page closes.
import { copyOf } from "./ui.js";

const PART = ["collections", "live", "sentIn"];
const name = kit => `pact-sample-${kit.id}`;
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

// lasting: false gives a sample practice copies for a tour, but keeps nothing after the page closes.
export function keeper(kit, fresh, lasting = true) {
  const clean = () => copyOf(fresh.collections), part = () => Object.fromEntries(PART.map(k => [k, kit[k] ?? null]));
  let aside = null;
  const put = data => { for (const k of PART) kit[k] = data[k] ? copyOf(data[k]) : null; kit.collections ||= clean(); kit.forms = null; };
  const stamp = JSON.stringify(fresh.collections).length; // an old save from different sample data is ignored
  const differs = () => JSON.stringify(kit.collections) !== JSON.stringify(fresh.collections) || Boolean(kit.live?.submissions.length);
  const saved = lasting ? read(name(kit)) : null;
  if (saved?.stamp === stamp) put(saved);
  Object.assign(kit, {
    changedAny: differs,
    changed: (id, key) => { const at = list => JSON.stringify(list.find(c => c.id === id)?.submissions.find(s => s.perspective === key)); return at(kit.collections) !== at(fresh.collections); },
    restore(id, key) { const c = kit.collections.find(x => x.id === id), was = fresh.collections.find(x => x.id === id).submissions.find(s => s.perspective === key), i = c.submissions.findIndex(s => s.perspective === key); if (was) c.submissions.splice(i, 1, copyOf(was)); else c.submissions.splice(i, 1); },
    save() { if (!aside && lasting) kit.kept = write(name(kit), { stamp, ...part() }); },
    reset() { put({}); kit.ui = {}; try { localStorage.removeItem(name(kit)); } catch { /* nothing was kept */ } },
    // Practice: the person's own work is set aside, and comes back untouched.
    practice() { if (aside) return; aside = { data: copyOf(part()), ui: kit.ui, template: kit.template, pristine: kit.pristine }; put({}); kit.ui = {}; kit.template = copyOf(fresh.template); kit.pristine = null; },
    stopPractice() { if (!aside) return; put(aside.data); Object.assign(kit, { ui: aside.ui, template: aside.template, pristine: aside.pristine }); aside = null; },
  });
}

// ---------- Which samples are hidden. A choice for tidy demos, not a lock: the page still contains them. ----------

const HIDDEN = "pact-hidden-samples";
export const hiddenSamples = () => { const v = read(HIDDEN); return new Set(Array.isArray(v) ? v : []); };
export const setHidden = ids => write(HIDDEN, [...ids]);
