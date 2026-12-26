import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import { asAddress, asFeed, asFile, asWebcal, fold, NEUTRAL, quiet, startOf, tells, title } from "../event.ts";
import type { Dated } from "../event.ts";
import { buttonsFor, SERVICES } from "../services.ts";
import type { Service } from "../services.ts";

const e = (more: Partial<Dated> = {}): Dated => ({ id: "0b1c", text: "Check the queue", day: "2026-03-08", zone: "America/New_York", revision: 0, changed: "2026-01-02T03:04:05.678Z", link: "https://pact.example/#/p/1/plan", ...more }), service = (id: string): Service => SERVICES.find(s => s.id === id)!;
// Reads a file the way a calendar does: unfold first, then take each line apart. It knows nothing of how the file was made.
function read(file: string): { name: string; about: string; value: string }[] {
  assert(file.endsWith("\r\n")); assert.equal(/[^\r]\n|\r[^\n]/.test(file), false, "every line ends the same way");
  for (const l of file.split("\r\n")) { assert(new TextEncoder().encode(l).length <= 75, l); assert.equal(l.includes("\uFFFD"), false); }
  return file.replace(/\r\n[ \t]/g, "").trimEnd().split("\r\n").map(l => { const m = /^([A-Z-]+)((?:;[A-Z-]+=[^:;]+)*):(.*)$/s.exec(l); assert(m, `not a line: ${l}`); return { name: m[1]!, about: m[2]!, value: m[3]! }; });
}
const plain = (s: string) => s.replace(/\\([nN\\;,])/g, (_, c) => (c === "n" || c === "N" ? "\n" : c)), of = (file: string, name: string) => read(file).filter(l => l.name === name).map(l => l.about + (l.about ? ":" : "") + l.value);

test("a whole day is one day, and never a time that moves in another zone", () => {
  const f = asFile(e({ day: "2028-02-28" }));
  assert.deepEqual([of(f, "DTSTART"), of(f, "DTEND"), of(f, "TRIGGER")], [[";VALUE=DATE:20280228"], [";VALUE=DATE:20280229"], ["PT9H"]]);
  assert.deepEqual([of(f, "UID"), of(f, "SEQUENCE"), of(f, "DTSTAMP"), of(f, "SUMMARY"), of(f, "URL")], [["0b1c@pact"], ["0"], ["20260102T030405Z"], ["Check the queue"], ["https://pact.example/#/p/1/plan"]]);
});
test("a time is the right moment everywhere, also when the clock changes", () => {
  assert.deepEqual([of(asFile(e({ time: "09:00" })), "DTSTART"), of(asFile(e({ time: "09:00" })), "DTEND")], [["20260308T130000Z"], ["20260308T133000Z"]]);
  assert.deepEqual([startOf(e({ time: "02:30" })), startOf(e({ day: "2026-11-01", time: "01:30" })), startOf(e({ time: "09:00", zone: "Asia/Kathmandu" }))].map(d => d.toISOString().slice(0, 16)), ["2026-03-08T07:30", "2026-11-01T05:30", "2026-03-08T03:15"]);
});
test("a changed date keeps the same event, with a higher number", () => {
  const a = asFile(e({ revision: 1 })), b = asFile(e({ revision: 2, day: "2026-04-01" }));
  assert.deepEqual(of(a, "UID"), of(b, "UID")); assert(Number(of(b, "SEQUENCE")[0]) > Number(of(a, "SEQUENCE")[0]));
  const c = asFile(e({ stopped: true })); assert.deepEqual([of(c, "STATUS"), of(c, "TRIGGER")], [["CANCELLED"], []]);
});
test("any words survive the file, and none can add a line of their own", () => {
  const roll = dice(5545), bits = ["a", "é", "漢", "🙂", ",", ";", "\\", "\n", "\r\nATTENDEE:mailto:x@y.z", "\r", ":", '"', "\\n", " ", "\t", "\u0000", "word "]; let broken = 0;
  for (let n = 0; n < 1500; n++) {
    const text = Array.from({ length: 1 + Math.floor(roll() * 60) }, () => bits[Math.floor(roll() * bits.length)]).join(""), f = asFile(e({ text })), names = read(f).map(l => l.name);
    assert.equal(plain(of(f, "SUMMARY")[0] ?? ""), title(text));
    assert.deepEqual([names.filter(x => x === "ATTENDEE").length, names.filter(x => x === "SUMMARY").length], [0, 1]);
    try { read(`BEGIN:VEVENT\r\nSUMMARY:${text}\r\nEND:VEVENT\r\n`); } catch { broken++; }
  }
  assert(broken > 1000, "writing the words as they are must be found wrong");
  assert.deepEqual(fold("x".repeat(76)).split("\r\n ").map(l => l.length), [75, 1]);
});
test("Google gets the fields its own page describes", () => {
  const u = new URL(asAddress(e({ time: "09:00", text: "Check & sign, 1+1" }), service("google")));
  assert.deepEqual([u.origin + u.pathname, Object.fromEntries(u.searchParams)], ["https://calendar.google.com/calendar/render", { action: "TEMPLATE", text: "Check & sign, 1+1", dates: "20260308T130000Z/20260308T133000Z", stz: "America/New_York", etz: "America/New_York", details: "https://pact.example/#/p/1/plan" }]);
  assert.equal(new URL(asAddress(e(), service("google"))).searchParams.get("dates"), "20260308/20260309");
});
test("Outlook has an address for each kind of account, with no plus signs for spaces", () => {
  for (const [id, host] of [["outlook", "outlook.live.com"], ["outlook-work", "outlook.office.com"]] as const) {
    const a = asAddress(e(), service(id)), u = new URL(a); assert.equal(u.host, host); assert.equal(a.includes("+"), false);
    assert.deepEqual(Object.fromEntries(u.searchParams), { path: "/calendar/action/compose", rru: "addevent", subject: "Check the queue", startdt: "2026-03-08", enddt: "2026-03-09", allday: "true", body: "https://pact.example/#/p/1/plan" });
    assert.deepEqual(["startdt", "enddt", "allday"].map(k => new URL(asAddress(e({ time: "09:00" }), service(id))).searchParams.get(k)), ["2026-03-08T13:00:00Z", "2026-03-08T13:30:00Z", null]);
  }
});
test("an event has no room for anything but the words, the date and the link", () => {
  const more = { ...e({ time: "09:00" }), score: "secret", rated: "secret", goal: "secret" } as Dated;
  for (const out of [asFile(more), asFeed([more], "My tasks"), ...SERVICES.filter(s => s.way === "address").map(s => asAddress(more, s))]) assert.equal(out.includes("secret"), false);
});
test("words that name somebody or hold a number are noticed, also written out", () => {
  const names = ["Ana María Pérez", "Bo", "李小龍"];
  assert.deepEqual(["Talk with Ana", "Talk with ana maria perez's group", "Ask BO.", "跟李小龍談", "Write to x@example.com"].map(t => tells(t, names)), Array(5).fill(["name"]));
  for (const t of ["Raise it from 43% to 60%", "Get 3 of 4 right", "Analyse 24 forms", "Raise returns from 43 percent", "Three of four knots were wrong", "The 1/4 rating", "Score 2.5 in safety", "Half of them failed"]) assert.deepEqual(tells(t, names), ["number"], t);
  assert.deepEqual([tells("Talk to J. about pay", names), tells("Check the board, then analyse the forms", names)], [["name"], []]);
  // The private link never carries the words of a task, whatever they are.
  for (const text of ["Talk with Ana", "Check the queue"]) assert.deepEqual(of(asFeed([quiet(e({ text }))], "My tasks"), "SUMMARY"), [NEUTRAL]);
});
test("the private link gives a calendar that can be read, also with nothing in it", () => {
  const f = asFeed([e(), e({ id: "2", time: "10:00" })], "My tasks"), lines = read(f).map(l => l.name + l.value); assert.equal(lines.filter(l => l === "BEGINVEVENT").length, 2);
  assert(read(asFeed([], "My tasks")).some(l => l.name === "BEGIN" && l.value !== "VCALENDAR"), "a calendar must hold at least one thing");
  assert.equal(asWebcal("https://pact.example/calendar/x.ics"), "webcal://pact.example/calendar/x.ics");
});
test("the button for this device comes first, and all the others stay", () => {
  const first = (device: string, last?: string) => { const l = buttonsFor(device, last); assert.equal(new Set(l).size, SERVICES.length); return l[0]!.id; };
  assert.deepEqual([first("Mozilla/5.0 (Linux; Android 15; Pixel 9)"), first("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), first("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), first("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), first("Mozilla/5.0 (X11; Linux x86_64)")], ["google", "apple", "apple", "outlook", "file"]);
  assert.equal(first("Windows", "outlook-work"), "outlook-work");
});
