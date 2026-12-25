// The shared draft of a project. It saves as you go, and puts two people's changes together.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { checkTemplate } from "../../../engine/src/index.ts";
import type { Problem, Template } from "../../../engine/src/index.ts";
import { ask, troubleOf } from "../api.ts";
import type { Trouble } from "../api.ts";
import { mergeTemplates } from "../edit.ts";
import type { Clash } from "../edit.ts";
import { W } from "../words.ts";

export interface Draft { t: Template; published: Template; base: string; revision: number; problems: Problem[]; saving: "" | "saving" | "saved" | "waiting"; clashes: Clash[]; joined: boolean; trouble: Trouble | null; edit(change: (t: Template) => Template): void; flush(): Promise<number>; reload(): Promise<void>; settle(at: string | null): void; wrong(at: string): string | undefined }
interface Read { template: Template; base: string; revision: number; published: Template }

export function useDraft(project: string): { draft: Draft | null; trouble: Trouble | null } {
  const [state, setState] = useState<{ t: Template; published: Template; base: string } | null>(null), [saving, setSaving] = useState<Draft["saving"]>(""), [clashes, setClashes] = useState<Clash[]>([]), [joined, setJoined] = useState(false), [trouble, setTrouble] = useState<Trouble | null>(null);
  const live = useRef({ base: "", t: null as Template | null, seen: null as Template | null, tried: [] as Template[], revision: 0, dirty: false, timer: 0, busy: null as Promise<void> | null });
  const load = useCallback(async () => { try { const d = await ask<Read>("draft.read", { project }); Object.assign(live.current, { base: d.base, t: d.template, seen: d.template, revision: d.revision, dirty: false }); setState({ t: d.template, published: d.published, base: d.base }); setTrouble(null); } catch (e) { setTrouble(troubleOf(e)); } }, [project]);
  const save = useCallback(async (): Promise<void> => {
    const l = live.current; clearTimeout(l.timer); while (l.busy) await l.busy;
    if (!l.dirty || !l.t) return;
    l.dirty = false; setSaving("saving"); const sent = l.t;
    l.busy = (async () => {
      try { l.revision = (await ask("draft.save", { project, template: sent, revision: l.revision, base: l.base })).revision; l.seen = sent; l.tried = []; setSaving("saved"); setTrouble(null); }
      catch (e) {
        const x = troubleOf(e); l.dirty = true;
        if (x.status === 409) { // Somebody else saved first. Take theirs, put mine on top, and save again.
          try { const d = await ask<Read>("draft.read", { project }), mine = l.tried.find(t => JSON.stringify(t) === JSON.stringify(d.template)); l.tried = [];
            // It was my own save, and only the answer got lost on the way back.
            if (mine) { l.seen = mine; l.revision = d.revision; l.base = d.base; l.timer = window.setTimeout(() => void save(), 50); return; }
            const both = mergeTemplates(l.seen, l.t!, d.template); l.seen = d.template; l.revision = d.revision; l.base = d.base; l.t = both.value; setState({ t: l.t, published: d.published, base: d.base }); setJoined(true); if (both.clashes.length) setClashes(c => [...c, ...both.clashes]); l.timer = window.setTimeout(() => void save(), 50); } catch { l.timer = window.setTimeout(() => void save(), 5000); }
        } else if (x.status === 0 || x.status >= 500 || x.status === 429) { l.tried = [...l.tried.slice(-5), sent]; setSaving("waiting"); l.timer = window.setTimeout(() => void save(), 5000); }
        else { l.dirty = false; setSaving(""); setTrouble(x); }
      } finally { l.busy = null; }
    })();
    await l.busy;
  }, [project]);
  useEffect(() => { void load(); return () => { void save(); clearTimeout(live.current.timer); }; }, [load, save]);
  // Closing the page while something isn't saved yet asks first.
  useEffect(() => { const stop = (e: BeforeUnloadEvent) => { if (live.current.dirty) e.preventDefault(); }; addEventListener("beforeunload", stop); return () => removeEventListener("beforeunload", stop); }, []);
  const edit = useCallback((change: (t: Template) => Template) => { const l = live.current; if (!l.t) return; l.t = change(l.t); l.dirty = true; clearTimeout(l.timer); l.timer = window.setTimeout(() => void save(), 600); setSaving(""); setState(s => (s ? { ...s, t: l.t! } : s)); }, [save]);
  const problems = useMemo(() => (state ? checkTemplate(state.t) : []), [state]);
  return { trouble: state ? null : trouble, draft: state && { ...state, revision: live.current.revision, problems, saving, clashes, joined, trouble, edit, reload: load, settle: at => { setClashes(c => c.filter(x => x.at !== at)); if (at === null) { setJoined(false); setClashes([]); } }, flush: async () => { for (let n = 0; n < 5 && (live.current.dirty || live.current.busy); n++) await save(); return live.current.revision; }, wrong: at => problems.find(p => p.at === at || p.at.startsWith(`${at} > `))?.message } };
}
export const Saving = ({ d }: { d: Draft }): ReactNode => <p className="quiet" role="status">{d.saving === "saving" ? W.build.saving : d.saving === "saved" ? `✓ ${W.build.saved}` : d.saving === "waiting" ? `! ${W.build.notSaved}` : "\u00a0"}</p>;
export const STEP_OF: Record<string, string> = { identity: "purpose", terms: "purpose", organization: "audience", privacy: "audience", collection: "audience", stages: "audience", forms: "audience", sources: "knowledge", items: "questions", scales: "questions", sections: "questions", content: "purpose", rules: "analysis", measures: "analysis", comparison: "analysis", briefs: "analysis", scaleMaps: "analysis", layouts: "dashboard", reports: "dashboard" };
