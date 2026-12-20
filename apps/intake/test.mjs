// Rule tests. Run: npm test (builds first). Plain results, exits 1 on any failure.
import { checkRound, cleanAnswers, missingRequired } from "./src/rules.js";
import BUILT from "./src/kit.gen.js";

let fails = 0; const t = (name, ok) => { console.log((ok ? "PASS " : "FAIL ") + name); if (!ok) fails++; };
const base = () => ({id:"round-x", title:"X", published:false, sections:[{id:"a", title:"A", questions:[
  {id:"name", type:"text", label:"Name", required:true},
  {id:"pick", type:"choice", label:"Pick", options:["Yes", "No", "Other"]},
  {id:"many", type:"multi", label:"Many", max:2, options:["A", "B", "C"]}]}]});

t("every kit round passes the checks", BUILT.rounds.every(r => checkRound(r).length === 0));
t("a good round passes", checkRound(base()).length === 0);
{ const r = base(); r.sections[0].questions[1].id = "name"; t("a repeated question id is refused", checkRound(r).some(p => p.includes("used twice"))); }
{ const r = base(); r.sections[0].questions[1].type = "slider"; t("an unknown type is refused", checkRound(r).some(p => p.includes("unknown type"))); }
{ const r = base(); r.published = true; t("a published round without an approver is refused", checkRound(r).some(p => p.includes("approved"))); }
{ const r = base(); r.sections[0].mockups = [{id:"m", kind:"report", items:[{color:"Blue"}]}]; t("a report color other than Green, Yellow, Red is refused", checkRound(r).some(p => p.includes("color"))); }
{ const r = base(); r.sections[0].mockups = [{id:"m", kind:"chart", values:[1, "x"]}]; t("a chart with a non-number is refused", checkRound(r).some(p => p.includes("numbers"))); }

{ const r = base(); r.sections[0].links = [{text:"Folder", url:"https://example.com/folder"}]; t("a link that starts with https:// passes", checkRound(r).length === 0); }
{ const r = base(); r.sections[0].links = [{text:"Bad", url:"javascript:alert(1)"}]; t("a link that is not https:// is refused", checkRound(r).some(p => p.includes("https://"))); }

const r = base();
const c = cleanAnswers(r, {name:"the client", pick:"Maybe", many:["A", "B", "C", "Z"], pick__other:"x", junk:"drop me"});
t("unknown answers are dropped", !("junk" in c));
t("a choice not in the list is dropped", !("pick" in c));
t("a multi keeps only listed options, up to max", JSON.stringify(c.many) === '["A","B"]');
t("long text is cut to 4000 characters", cleanAnswers(r, {name:"x".repeat(9000)}).name.length === 4000);
t("the 'Other' note is kept", cleanAnswers(r, {pick:"Other", pick__other:"Sometimes"}).pick__other === "Sometimes");
t("a missing needed answer is found", missingRequired(r, {}).length === 1 && missingRequired(r, {name:"B"}).length === 0);
t("bad input gives no answers", Object.keys(cleanAnswers(r, null)).length === 0 && Object.keys(cleanAnswers(r, [1])).length === 0);

console.log(fails ? fails + " test(s) failed." : "All tests passed.");
process.exit(fails ? 1 : 0);
