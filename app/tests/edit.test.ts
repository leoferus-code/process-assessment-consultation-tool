// The steps that change a project, without a screen. Whatever a person taps, in whatever order, the project stays sound or says plainly what is missing.
import { dice as numbers } from "../../engine/tests/dice.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { canSimulate, checkSample, checkTemplate, simulate, whatChanged } from "../../engine/src/index.ts";
import type { Template } from "../../engine/src/index.ts";
import * as E from "../src/edit.ts";
import { apply, suggest } from "../src/survey.ts";
import { fromRows, fromText, readQuestions, readTable } from "../src/upload.ts";

const same = (a: unknown, b: unknown, m?: string) => assert.deepEqual(a, b, m), sound = (t: Template, why = "") => same(checkTemplate(t), [], why);
function dice(seed: number) { const next = numbers(seed); return { next, pick: <T,>(l: readonly T[]) => l[Math.floor(next() * l.length)]! }; }

test("300 made-up people tap 40 things each: every project stays sound", () => {
  let scored = 0, sides = 0, waits = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { next, pick } = dice(seed * 7919); let t = E.blankProject(`Project ${seed} ñ`, next() < 0.5 ? "To decide" : ""); const did: string[] = [], q = () => (t.items?.length ? pick(t.items).id : "");
    const taps: [string, () => Template][] = [
      ["who", () => E.setWho(t, pick(["open", "nobody-named", "roles", "sides"] as const), ["Coach", "Player", "Fan"])], ["role", () => (E.whoOf(t) === "roles" ? E.addRole(t, `Role ${Math.floor(next() * 9)}`) : t)], ["no role", () => (E.whoOf(t) === "roles" && t.organization!.roles!.length > 1 ? E.removeRole(t, pick(t.organization!.roles!).id) : t)], ["official", () => (E.whoOf(t) === "roles" ? E.setOfficial(t, next() < 0.3 ? "" : pick(t.organization!.roles!).id) : t)], ["may", () => (t.organization?.roles?.length ? E.setMay(t, pick(t.organization.roles).id, pick(["totals", "setup", "history"]), next() < 0.6) : t)],
      ["ask", () => E.addQuestions(t, [{ text: `Question ${Math.floor(next() * 999)}?`, kind: pick(E.KINDS) }])], ["ask", () => E.addQuestions(t, [{ text: "More?" }, { text: "Again?" }])], ["kind", () => (q() ? E.setKind(t, q(), pick(E.KINDS), undefined) : t)], ["scale", () => { if (!q()) return t; const [x, id] = E.useScale(t, pick(Object.keys(E.READY))); return E.setKind(x, q(), "scale", id); }], ["own scale", () => { if (!q()) return t; const [x, id] = E.newScale(t); return E.setKind(x, q(), pick(["scale", "many"] as const), id); }],
      ["remove", () => (q() ? E.removeQuestion(t, q()) : t)], ["copy", () => (q() ? E.copyQuestion(t, q()) : t)], ["section", () => E.addSection(t, `Part ${Math.floor(next() * 5)}`)], ["no section", () => (t.sections?.length ? E.removeSection(t, pick(t.sections).id) : t)], ["score", () => ((t.items ?? []).some(i => t.scales?.find(s => s.id === i.scale)?.options.some(o => o.points !== undefined)) && E.whoOf(t) !== "sides" ? E.setScored(t, next() < 0.7) : t)], ["hold", () => (E.isScored(t) ? E.setHoldsBack(t, next() < 0.6) : t)], ["levels", () => (E.isScored(t) ? E.setLevels(t, [{ band: "best", from: 70 }, { band: "worst", below: 70 }]) : t)],
      ["wait", () => { const list = E.inOrder(t), at = Math.floor(next() * list.length), lead = list.slice(0, at).find(i => i.scale); if (!lead || !list[at]) return t; const value = pick(t.scales!.find(s => s.id === lead.scale)!.options).value; return E.changeQuestion(t, list[at]!.id, i => ({ ...i, askWhen: { question: lead.id, answer: { eq: value } } })); }],
      ["notes", () => (E.whoOf(t) === "sides" && t.scales?.length ? E.setNoteFrom(t, [t.scales[0]!.options[0]!.value]) : t)], ["dashboard", () => ({ ...t, layouts: [{ id: "dashboard", label: "Dashboard", cards: [{ id: "note", type: "note", size: "half" }, { id: "later", type: "a-card-nobody-has" }] }] })]];
    for (let n = 0; n < 40; n++) {
      const [name, go] = pick(taps); did.push(name); t = go();
      const wrong = checkTemplate(t).filter(p => !/Nobody could ever see|weigh/.test(p.message)); same(wrong, [], `project ${seed}, after: ${did.slice(-6).join(", ")}`);
      if (checkTemplate(t).length) t = E.tidyConditions({ ...t, items: (t.items ?? []).map(({ askWhen: _a, ...i }) => i as never) });
    }
    if (E.isScored(t)) scored++; if (E.whoOf(t) === "sides") sides++; if (t.items?.some(i => i.askWhen)) waits++;
    if (!checkTemplate(t).length) for (const s of canSimulate(t)) same(checkSample(t, simulate(t, s)), [], `project ${seed}`);
  }
  assert(scored > 20 && sides > 30 && waits > 30, JSON.stringify({ scored, sides, waits }));
});
test("Moving a question before the one it waits for is caught, and removing that one frees it", () => {
  let t = E.addQuestions(E.blankProject("X", ""), [{ text: "A?" }, { text: "B?" }]); t = E.setKind(t, "Q1", "scale", undefined); t = E.changeQuestion(t, "Q2", i => ({ ...i, askWhen: { question: "Q1", answer: { eq: "4" } } })); sound(t);
  assert(checkTemplate(E.moveQuestion(t, "Q2", 0)).some(p => p.at === "items > Q2 > askWhen")); assert.equal(E.removeQuestion(t, "Q1").items![0]!.askWhen, undefined); assert.equal(E.setKind(t, "Q1", "text").items!.find(i => i.id === "Q2")!.askWhen, undefined);
});
test("Two people's changes come together, and what they both changed is shown", () => {
  const base = E.addQuestions(E.blankProject("X", ""), [{ text: "A?" }, { text: "B?" }]), mine = E.addQuestions(E.changeQuestion(base, "Q1", i => ({ ...i, text: "A, mine?" })), [{ text: "C, mine?" }]), theirs = { ...E.changeQuestion(base, "Q2", i => ({ ...i, text: "B, theirs?" })), identity: { name: "Theirs" } } as Template;
  const { value, clashes } = E.together(base, mine, theirs), t = value as Template; same([clashes, t.items!.map(i => i.text), t.identity], [[], ["A, mine?", "B, theirs?", "C, mine?"], { name: "Theirs" }]);
  const both = E.together(base, mine, E.changeQuestion(base, "Q1", i => ({ ...i, text: "A, theirs?" }))); same(both.clashes, [{ at: "items > Q1 > text", mine: "A, mine?", theirs: "A, theirs?" }]); assert.equal(E.put(both.value as Template, "items > Q1 > text", "A, mine?").items![0]!.text, "A, mine?");
  same((E.together(base, E.removeQuestion(base, "Q1"), theirs).value as Template).items!.map(i => i.id), ["Q2"], "What one person removed stays removed");
});
test("Two people who add a question at the same moment both keep theirs, with what depends on it", () => {
  const base = E.setKind(E.addQuestions(E.blankProject("X", ""), [{ text: "A?" }]), "Q1", "scale"), [withScale, id] = E.newScale(E.addQuestions(base, [{ text: "Mine?" }, { text: "Mine too?" }])), mine = E.changeQuestion(E.setKind(withScale, "Q2", "scale", id), "Q3", i => ({ ...i, askWhen: { question: "Q2", answer: { eq: "a" } } })), [their, id2] = E.newScale(E.addQuestions(base, [{ text: "Theirs?" }])), theirs = E.setScale(E.setKind(their, "Q2", "scale", id2), id2, [{ value: "z", label: "Z" }]);
  const { value: t, clashes } = E.mergeTemplates(base, mine, { ...theirs, version: "0.3.0" }); same([clashes, t.version, t.items!.map(i => i.text).sort()], [[], "0.3.0", ["A?", "Mine too?", "Mine?", "Theirs?"]]); sound(t); const own = t.items!.find(i => i.text === "Mine?")!; assert.equal(t.items!.find(i => i.text === "Mine too?")!.askWhen!.question, own.id); assert.equal(t.scales!.find(s => s.id === own.scale)!.options[0]!.value, "a");
});
const zip = (files: Record<string, string>) => { // a plain, unpacked zip package
  const e = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = []; let at = 0; for (const [name, text] of Object.entries(files)) { const n = e.encode(name), d = e.encode(text), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)); h.setUint32(0, 0x04034b50, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true); c.setUint32(0, 0x02014b50, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, at, true); parts.push(new Uint8Array(h.buffer), n, d); dir.push(new Uint8Array(c.buffer), n); at += 30 + n.length + d.length; }
  const size = dir.reduce((n, x) => n + x.length, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(10, Object.keys(files).length, true); end.setUint32(12, size, true); end.setUint32(16, at, true); return new Uint8Array(Buffer.concat([...parts, ...dir, new Uint8Array(end.buffer)])); };
test("Word and Excel files: read, also without cell addresses, and a broken one can't stop the page", async () => {
  const word = await readQuestions("a.docx", zip({ "word/document.xml": "<w:body><w:p><w:pPr/><w:r><w:t>1. How was </w:t><w:t>it?</w:t></w:r></w:p><w:p/><w:p><w:t>Was it warm?</w:t></w:p></w:body>" })); assert(!("problem" in word)); same(word.list.map(l => l.text), ["How was it?", "Was it warm?"]);
  const box = await readQuestions("t.docx", zip({ "word/document.xml": "<w:p><w:r><w:txbxContent><w:p><w:t>Was it a box?</w:t></w:p></w:txbxContent></w:r><w:r><w:t>Was the room warm?</w:t></w:r></w:p>" })); assert(!("problem" in box)); same(box.list.map(l => l.text), ["Was it a box?", "Was the room warm?"]);
  for (const ref of [true, false]) { const x = await readQuestions("a.xlsx", zip({ "xl/sharedStrings.xml": "<sst><si><t>Question</t></si><si><t>Was it warm?</t></si></sst>", "xl/worksheets/sheet1.xml": `<sheetData><row><c${ref ? ' r="A1"' : ""} t="s"><v>0</v></c></row><row><c${ref ? ' r="A2"' : ""} t="s"><v>1</v></c></row></sheetData>` })); assert(!("problem" in x)); same(x.list.map(l => l.text), ["Was it warm?"]); }
  const start = Date.now(); for (const bad of ["<w:p ".repeat(400000), "<w:p>".repeat(400000), "<w:p><w:t>".repeat(200000), "<w:tab ".repeat(300000), "<w:t ".repeat(300000)]) await readQuestions("b.docx", zip({ "word/document.xml": bad })); assert(Date.now() - start < 1500, `${Date.now() - start} ms`); assert("problem" in (await readQuestions("c.docx", new Uint8Array([1, 2, 3]))));
});
test("Version numbers: new meaning moves the middle one, and nothing ever reuses a number", () => {
  const a = { ...E.addQuestions(E.blankProject("X", ""), [{ text: "A?" }]), version: "1.2.0" }, words = E.changeQuestion(a, "Q1", i => ({ ...i, text: "A, clearer?" })); same([E.nextVersion(a, words, ["1.2.0", "1.2.4"]), E.nextVersion(a, E.addQuestions(a, [{ text: "B?" }]), ["1.2.0"])], [{ version: "1.2.5", meaning: false }, { version: "1.3.0", meaning: true }]); assert.equal(E.nextVersion(a, words, ["1.2.0", "1.4.1"]).version, "1.5.0", "After going back"); assert(whatChanged(a, words).length);
});
test("Lists: numbers and bullets go, repeats and headings are pointed out, and a spreadsheet can say how to answer", () => {
  same(fromText("1. How was it?\n- How was it?\nAbout the food:\n(b) Was it warm?").list.map(l => [l.text, l.why, l.on]), [["How was it?", "", true], ["How was it?", "repeat", false], ["About the food:", "notQuestion", false], ["Was it warm?", "", true]]);
  same(fromRows(readTable('Question,Answer\n"Was it good, really?",Yes/partly/no\nHow many?,number\n')).list.map(l => [l.text, l.kind, l.yes]), [["Was it good, really?", "scale", true], ["How many?", "number", undefined]]);
});
test("A survey becomes a project: the wording stays, and every rejected line is listed", () => {
  const lines = fromText("The food:\nWas it warm?\nWhat would you change?\nWas it warm?\nI felt welcome.").list.map(l => ({ ...l, on: true })), list = suggest(lines), picks = Object.fromEntries(list.map(s => [s.id, { said: s.id === "kind-2" ? "no" as const : "yes" as const, value: s.value }]));
  same(list.map(s => s.what), ["section", "kind", "kind", "twice", "kind"]); const { template, unresolved } = apply(E.blankProject("Food", ""), lines, list, picks, { decision: "Change the menu?", people: "", success: "", who: "nobody-named", again: "yes", scores: "yes" }); sound(template);
  same([template.items!.map(i => [i.text, i.type]), unresolved, (template.identity as { purpose: string }).purpose, template.privacy!.anonymous, E.isScored(template)], [[["Was it warm?", "rating"], ["What would you change?", "text"], ["I felt welcome.", "rating"]], ["What would you change?"], "Change the menu?", true, true]);
});
