// Start from scratch: the logic. Five answers become a template in the shared shape, and back again.
// It writes only what the person said. Anything they skipped stays out, and is listed as empty.

export const blankAnswers = () => ({ topic: "", decision: "", who: "", names: ["", ""], how: "", questions: [""], kinds: [], after: [], verbatim: { who: "", how: "", after: "" } });

const filled = list => list.map(v => v.trim()).filter(Boolean);
export const namesIn = a => filled(a.names).slice(0, a.who === "sides" ? 2 : undefined);
export const questionsIn = a => filled(a.questions);
// With "A mix", each question can say how it is answered. "" means not decided yet.
const KINDS = { words: { type: "text" }, scale: { type: "rating", scale: "rating" }, yes: { type: "choice", scale: "yes-partly-no" } };
export const kindsIn = a => a.questions.map((q, i) => [q.trim(), a.kinds?.[i] || ""]).filter(([q]) => q).map(([, k]) => k);
// "Verbatim by the client" can be picked on three questions. Its text is kept exactly as typed.
export const VERBATIM = { who: "Who answers", how: "How they answer", after: "What happens with the answers" };
export const pickedVerbatim = (a, key) => (key === "after" ? a.after.includes("verbatim") : a[key] === "verbatim");
export const clientWords = (a, key) => (pickedVerbatim(a, key) && a.verbatim[key].trim() ? a.verbatim[key] : "");

const slug = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
export function uniqueId(wanted, taken) {
  let id = wanted, n = 2;
  while (taken.includes(id)) id = `${wanted}-${n++}`;
  return id;
}
export const projectId = (a, taken) => uniqueId(`my-${slug(a.topic) || "project"}`, taken);
export const UNTITLED = "Untitled project";

const YES_NO = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]].map(([value, label]) => ({ value, label }));

export function toTemplate(a, id) {
  const t = { schema: "pact-template/0.2-draft", id, version: "0.1.0", status: "draft", identity: { name: a.topic.trim() || UNTITLED } };
  if (a.decision.trim()) t.identity.purpose = a.decision.trim();

  if (a.who === "roles" || a.who === "sides") {
    const taken = [];
    const people = namesIn(a).map(label => { const pid = uniqueId(slug(label) || "role", taken); taken.push(pid); return { id: pid, label }; });
    t.organization = { roles: people };
    if (a.who === "sides") t.organization.perspectives = people.map(p => ({ ...p, role: p.id }));
  }
  if (a.who === "anon") t.privacy = { anonymous: true, matchAcrossRounds: false };

  // An empty list of scales means "no scale, on purpose". No list at all means "not decided".
  if (a.how === "words") t.scales = [];
  if (a.how === "scale") t.scales = [{ id: "rating", options: [], default: true }];
  if (a.how === "yes") t.scales = [{ id: "yes-partly-no", options: YES_NO, default: true }];
  const each = a.how === "mix" ? kindsIn(a) : [];
  if (a.how === "mix") t.scales = [{ id: "rating", options: [] }, ...(each.includes("yes") ? [{ id: "yes-partly-no", options: YES_NO }] : [])];
  const kind = i => KINDS[a.how === "mix" ? each[i] : a.how] || {};
  t.items = questionsIn(a).map((text, i) => ({ id: `Q${i + 1}`, order: i + 1, ...kind(i), text }));

  const collection = {};
  if (a.who === "sides") collection.blindUntilRelease = true;
  if (a.after.includes("again")) collection.rounds = { modes: ["recurring"] };
  if (Object.keys(collection).length) t.collection = collection;

  const briefs = [];
  if (a.after.includes("themes")) briefs.push({ id: "themes", passFail: false, outputs: [{ type: "themes" }] });
  if (a.after.includes("flag")) briefs.push({ id: "attention", rules: [] });
  if (briefs.length) t.briefs = briefs;
  if (a.after.includes("plan")) t.actions = { owners: [] };

  const words = Object.keys(VERBATIM).filter(k => pickedVerbatim(a, k)).map(k => ({ id: `verbatim-${k}`, type: "verbatim", text: a.verbatim[k] }));
  if (words.length) t.content = words;
  return t;
}

export function toAnswers(t) {
  const a = blankAnswers(), org = t.organization, has = id => (t.briefs || []).some(b => b.id === id);
  const words = Object.fromEntries((t.content || []).filter(c => c.type === "verbatim").map(c => [c.id.replace("verbatim-", ""), c.text]));
  a.topic = t.identity.name === UNTITLED ? "" : t.identity.name;
  a.decision = t.identity.purpose || "";
  a.who = "who" in words ? "verbatim" : org ? (org.perspectives ? "sides" : "roles") : t.privacy?.anonymous ? "anon" : "";
  if (org) a.names = org.roles.map(r => r.label);
  while (a.names.length < 2) a.names.push("");
  const scale = t.scales?.[0];
  a.how = "how" in words ? "verbatim" : !t.scales ? "" : !scale ? "words" : scale.id === "yes-partly-no" ? "yes" : scale.default ? "scale" : "mix";
  a.questions = t.items.length ? t.items.map(i => i.text) : [""];
  if (a.how === "mix") a.kinds = t.items.map(i => ({ text: "words", rating: "scale", choice: "yes" })[i.type] || "");
  a.after = [["themes", has("themes")], ["flag", has("attention")], ["plan", t.actions], ["again", t.collection?.rounds], ["verbatim", "after" in words]].filter(x => x[1]).map(x => x[0]);
  Object.assign(a.verbatim, words);
  return a;
}

// Takes the settings that Build can add off a saved template, checking each one. What is left must be the five answers.
function takeSettings(t) {
  const out = [], take = (setting, value, label, more) => out.push({ way: "file", setting, value, label: `From your saved file: ${label}`, ...more }), words = v => typeof v === "string" && v.length > 0;
  const n = t.privacy?.minGroup;
  if (Number.isInteger(n) && n >= 2 && n <= 50) { take("minGroup", n, `smallest group shown is ${n}`); delete t.privacy.minGroup; if (!Object.keys(t.privacy).length) delete t.privacy; }
  const intro = t.content?.find(c => c.id === "intro" && c.type === "intro" && Object.keys(c).length === 3);
  if (intro && words(intro.text)) { take("intro", intro.text, "welcome note"); t.content = t.content.filter(c => c !== intro); if (!t.content.length) delete t.content; }
  if (words(t.identity.disclaimer)) { take("disclaimer", t.identity.disclaimer, "note on every report"); delete t.identity.disclaimer; }
  const m = t.modules?.length === 1 && t.modules[0];
  if (m && /^[a-z-]+$/.test(m.id) && m.enabled === true && words(m.version) && Object.keys(m).length === 3) { take("addon", m.version, "add-on", { id: m.id }); delete t.modules; }
  const s = t.scales?.[0];
  if (s?.id === "rating" && s.options.length && s.options.every((o, i) => o.value === String(i + 1) && words(o.label) && Object.keys(o).length === 2)) { take("ratings", s.options, "what the ratings mean"); s.options = []; }
  return out;
}

// Reads a saved file. It is accepted only if writing it out again gives exactly the same template,
// so a damaged file, or one with settings this screen would drop, is refused instead of half-loaded.
export function readFile(text) {
  let t;
  try { t = JSON.parse(text); } catch { return { problem: "This isn't a PACT project file, or it's damaged. Nothing was loaded." }; }
  try {
    const changes = takeSettings(t);
    if (/^my-[a-z0-9-]+$/.test(t.id)) {
      const answers = toAnswers(t);
      if (JSON.stringify(toTemplate(answers, t.id)) === JSON.stringify(t)) return { answers, id: t.id, changes };
    }
  } catch { /* falls through to the same plain message */ }
  return { problem: "This file wasn't made by Start from scratch, or it was changed since. Nothing was loaded." };
}

// What is still empty: [the step to go back to, what to do]
export function emptyParts(a) {
  const out = [];
  if (!a.topic.trim()) out.push(["about", "Name the subject"]);
  if (!a.decision.trim()) out.push(["about", "Say what decision this will help you make"]);
  if (!a.who) out.push(["who", "Choose who answers"]);
  if (a.who === "roles" && namesIn(a).length < 2) out.push(["who", "Name at least two roles"]);
  if (a.who === "sides" && namesIn(a).length < 2) out.push(["who", "Name both sides"]);
  if (!a.how) out.push(["how", "Choose how they answer"]);
  if (!questionsIn(a).length) out.push(["questions", "Write your first question"]);
  if (!a.after.length) out.push(["after", "Choose what happens with the answers"]);
  for (const key of Object.keys(VERBATIM)) if (pickedVerbatim(a, key) && !clientWords(a, key)) out.push([key, `Add the client's words: ${VERBATIM[key].toLowerCase()}`]);
  return out;
}

// What a person must still decide before anything goes out. PACT never fills these in by itself.
export function beforePublishing(a) {
  return [
    ...Object.keys(VERBATIM).filter(k => clientWords(a, k)).map(k => `Choose settings that match the client's words: ${VERBATIM[k].toLowerCase()}`),
    ...(a.who === "roles" ? ["Decide which roles give a name"] : []),
    ...(a.who === "sides" ? ["Set how the two sides are compared", "Choose who releases the answers"] : []),
    ...(a.how === "scale" ? ["Write what each rating means"] : []),
    ...(a.how === "mix" && (!questionsIn(a).length || kindsIn(a).includes("")) ? ["Choose how each question is answered"] : []),
    ...(a.how === "mix" && kindsIn(a).includes("scale") ? ["Write what each rating means"] : []),
    ...(a.after.includes("flag") ? ["Decide what counts as needing attention"] : []),
    ...(a.after.includes("plan") ? ["Choose who can own a step"] : []),
    ...(a.after.includes("again") ? ["Set when to ask again"] : []),
    "Check who can see the results",
  ];
}

export function leftOut(a) {
  return [
    ...(a.how === "words" ? ["Scores and colors"] : []),
    ...(["anon", "roles"].includes(a.who) ? ["Side-by-side comparison"] : []),
    ...(a.who === "anon" ? ["Names and roles"] : []),
    ...(a.after.length && !a.after.includes("plan") && !a.after.includes("verbatim") ? ["Action plan"] : []),
  ];
}
