# PACT v3: analysis, comparison with v2, and how to bring it into the codebase

Prepared December 19, 2026, for Ricardo Gomez. Planning only. No code, commit, push or deployment was done.

> **Update, later on December 19.** Ricardo chose the full v3 platform (D2), asked to reconcile every Drive file and all the repository code into v3 (D1), and asked to keep each implementation as a saved example (D9). The result is the new `PLAN.md`, the files in `docs/v3/` and the examples in `kits/`.
>
> Corrections to this report:
> - The "three demo dealers" are in `pact-private-archive/baseline/online/mockup.mjs`, not `tests.js`.
> - The Training instruments were found in a client sub-folder of the Drive project folder.
> - The decision numbers in section 8 are superseded by `docs/v3/DECISIONS.md`.

## 1. What I read

**PACT v3 folder (Google Drive), two files, both dated December 19:**
- `PACT v3 - Integration Brief.md`: what v3 changes.
- `PACT v3 - Claude Code Prompt.md`: the assignment for an agent to write the full v3 plan, then commit and push it.

**Compared against:**
- `PACT - v2 Plan and Discover Pitch.md` (December 14), from the "PACT - v2" folder.
- The "PACT - Training Department Build" discovery doc (Google Doc, December 16). This is the Training discovery that v3 turns into general features. The brief calls it the "December 17 additions."
- This repository: `PLAN.md` (version 1, December 5), `AGENTS.md`, the playbook, and the frozen `pact-private-archive/baseline/` code.

**Not available to me (data gaps):**
- `demo/PACT Demo.html` and its files (`rubric.js`, `data.js`, `survey.js`, `dashboard.js`, `app.js`).
- `LinkedIn/Training-Department/Article.md`.
- The local `Phase 1/v2/` folder, including `v1 originals/`.

These live on your computer, not in Drive or GitHub. The brief says the demo picks priorities two different ways and asks for those differences to become test cases. I cannot do that until the demo is shared. The `PACT v2.zip` in Drive may hold some of these files. I did not open it.

---

## 2. The short version

1. **v3 is not a new product.** It keeps all of v2 and adds one idea: **compare several perspectives on the same thing, then follow up and check the outcome.** The Training build is the first example of that idea.
2. **The main rule of v3 is topic independence.** Training, VMPI and Wholesale Parts are all just examples. No mode, wording or workflow for any one of them goes into the shared engine.
3. **v3 adds four building blocks** to the data model: the project definition, the collection and submission, the comparison, and the finding and action.
4. **The repository is two versions behind.** `PLAN.md` here is version 1 (December 5). It never took in v2. So the v3 work must merge three layers, not two.
5. **The v3 brief leaves out about ten decisions you made in the Training build.** Examples: blind assessment, support requests, and "acknowledged but still disagree." I list them in section 5 and recommend writing each one in neutral terms.
6. **Scope is the biggest risk.** v1 was a kit engine plus a Kit Builder. v2 and v3 describe a full platform. The v2 time estimate of 15 to 26 working days was already marked as too low, and v3 adds more.
7. **One instruction conflict:** the v3 prompt says to commit and push. `AGENTS.md` says to commit only when you ask. I did neither.

---

## 3. What v3 keeps from v2, unchanged

The brief says to carry these forward in full:
- Build, Collect and Discover, plus shared services.
- Three ways to build the same project: visual wizard, custom agent, and GitHub.
- The seven-step wizard: Purpose, Audience, Knowledge, Questions, Analysis, Dashboard, Publish.
- All five delivery phases and their review gates.
- Install choices: Cloudflare first, plus self-managed hosting, and the migration test between them.
- Privacy protections: group minimums, suppression by subtraction, and checks on the server.
- Version rules: stable question ids, and old results stay valid.
- Time targets: install in under 15 minutes, and a basic assessment in under 10 minutes. These are still unproven targets.
- VMPI parity: the 14 scoring tests and the three demo dealers.
- The acceptance projects: VMPI, Wholesale Parts, and Employee onboarding.
- AI is optional, and every essential task works without it.

---

## 4. What v3 adds or changes

### 4.1 New: "Start with an existing assessment"
- This is a fourth starting point, next to blank, template and guided interview.
- The owner brings a survey, checklist, policy or rubric, plus the decision they want to make.
- PACT shows three things apart:
  - the **source wording**, kept exactly
  - the **settings it suggests**
  - the **open questions**
- The owner can edit or reject each suggestion. There is a manual mapping path that needs no AI.
- **Changes v2:** v2 had "import a document." v3 makes the source and the suggestions visibly separate, and requires your approval for anything unclear, such as scales, access rules and publishing.

### 4.2 New: several perspectives on one subject
- Example: a manager observes, and the instructor rates themselves. Each one fills in their own form.
- A form can have **shared items**, which both answer, and **role-only items**.
- Answers stay **hidden from each other until a set release point**.
- **Matching is optional.** It is never done by display name or by list position. Unclear duplicates go to a person for review.
- If there are several observers, the project must say how their answers combine. There is no silent default.
- **Changes v2:** v2 compared groups, such as management against staff. v3 adds pairing of individual submissions.

### 4.3 New: three separate measures
- **Performance:** how the rating compares with the client's standard.
- **Alignment:** how far apart the perspectives are, and in which direction.
- **Coverage:** how many people have at least one valid pair, reported apart from the share of items that were paired.
- **Why it matters:** two people who both rate a 1 are perfectly aligned, and still have a serious problem. An average of 4 and 2 is 3, which hides the real disagreement.

### 4.4 New: more kinds of "missing"
- v3 keeps **unanswered**, **not observed** and **not applicable** apart. Each answer carries either a value or a missing reason.
- v2 already kept "Not sure," skipped, unanswered, not applicable and hidden apart. v3 adds **not observed** and **evidence**, with separate permissions on the evidence.

### 4.5 New: one calculation service
- The queue, the detail view, reports and suggested actions must all use **one** set of rules.
- **Reason:** the Training demo picks priorities in two places, and they disagree.
- The baseline already does this well: `core.js` is shared by the survey and the dashboard, so both always give the same score.

### 4.6 Changed: action planning becomes an evidence chain
- v2 had baseline, target, measurement window and owner.
- v3 adds a reviewer, and links: **original observation, then finding, then action, then reassessment, then outcome decision.** Each review decision and its reason is kept.
- **"Done" and "improved" are separate.** A finished action with no new observation stays "outcome unverified."
- A later report cannot claim change on a measure the first visit did not record. The brief's own Training example shows this.

### 4.7 Changed: acceptance tests
- **New topic-independence test:** build a project on a subject nobody has seen before, from blank. Collect anonymous comments once, and report themes. Use no profession-specific roles, no number scales, no pairing and no action plans. Then build a second project with several perspectives and follow-up. Switching between them must show no leftover wording, rules or private data.
- **Onboarding is stricter:** v2 allowed comments plus ratings. v3's blank test needs no number scales at all.
- **New Phase 5 target:** an independent owner turns a sample from a client into a reviewable project in one working session. Log time, corrections, help given and code changes.
- **Three separate questions to report to you:**
  - Can the owner create the project?
  - Can a manager explain a finding and schedule a check?
  - Can leadership tell finished work from proven improvement, without seeing restricted notes?

### 4.8 Changed: who leads the work
- v2 section 12 named GPT models as leads for design, data, development and accessibility.
- v3 says **Claude Code** runs integration, review and GitHub work. You keep scope, publication and release decisions.
- This is a real change. It needs your confirmation (decision D6).

### 4.9 Training example: the test cases v3 proposes
These are fictional, and live only in the Training example's tests.
- Gap = self minus observer. So 4 against 2 shows +2, and 2 against 4 shows −2.
- Critical item rated 1, and the other answer missing: send to critical review, and show no gap number.
- Both rate 2, and the minimum is 3: show agreement, plus a coaching need.
- Both rate 4: show a shared strength.
- 4 and 2, then reversed: keep the direction, and open both accounts for discussion.
- A draft, a different scale, or the wrong event: leave the pair out, and say why without showing private content.
- An action is done, but there is no new observation: the outcome stays unverified.
- The next visit shows 4 of 4, 3 of 4, or not enough evidence: record target met, missed, or inconclusive. The reviewer closes, adjusts, or continues.

---

## 5. Gaps: Training decisions the v3 brief leaves out

You made these decisions in the December 16 Training build. The v3 brief covers only some of them. Each one is useful beyond Training, so I recommend writing each as a neutral, optional setting. The Training settings in brackets would then be example values only.

1. **Order of submission:** one perspective can be required to submit and lock first. [Manager first.]
2. **Invitation:** PACT writes the link and the email draft. A person presses Send. Nothing is sent automatically.
3. **Release control:** one role sees the comparison first and decides when to release it. [Manager, before or during coaching.]
4. **No forced agreement:** both original ratings are kept forever. A disagreement is a finding to look into, with no winner. You rejected a "third, agreed rating."
5. **Scope of what was observed:** the first person sets the scope. The second person sees it, so both rate the same thing. Items outside the scope are hidden, and the record of what was left out is kept.
6. **Gap levels:** you approved 0 = aligned, 1 = discuss, 2 = look into it, 3 = high priority, plus "not observed against a number" = evidence gap, and "not applicable against a number" = disagreement about whether it applies. **Conflict:** the v3 brief says the trigger for discussion is two points. Your Training decision flags one point for discussion. I recommend your version, as a setting.
7. **The reviewer picks what to examine,** but critical items and support requests always stay visible and traceable.
8. **Shared low scores are recommended for development, not forced.** You said "recommend," not "auto-flag."
9. **Critical concern from either side** starts a review. Critical items have their own rules: 1 = immediate review, 2 = corrective coaching, not observed = observation still owed, not applicable = reason required.
10. **Support requests:** the person being assessed can raise a request from any item, such as equipment, help, or an investigation. It becomes a tracked work item with an owner and a status. Many similar requests across places point to a problem in the organization, not in a person.
11. **Acknowledged, still disagree:** a person can confirm the conversation happened and still disagree with the finding.
12. **Evidence rules by rating:** for example, evidence required for 4, 2 and 1. The same rule applies to both sides.
13. **Checking the assessors:** analytics can spot problems with an observer or with the standard. For example, 20 instructors who all disagree with one manager on the same item.
14. **A to-do list for the reviewer:** drafts in progress, invitations not yet sent, overdue self-assessments, critical findings, open requests, overdue actions, and follow-ups due.
15. **Leadership sees totals first,** then digs deeper if it has permission.
16. **Several observers per subject,** and drafts that resume on another device. v3 asks for an "aggregation policy." The Training build also wants each observer kept separate, to compare their scoring.
17. **The consultant keeps a role** after launch: monitoring, recommendations and facilitation.
18. **Delivery approach: "PACT pilot."** A working client app, built on reusable parts that can grow into the full platform.

---

## 6. Problems and risks I found

**R1. The repository plan is out of date.**
- `PLAN.md`, the playbook, `PACKAGING.md` and `kits/README.md` all use the version 1 phases.
- In version 1, Phase 1 means "build the engine and match VMPI." In v2 and v3, Phase 1 is the prototype, and VMPI parity moves to Phase 2.
- Any agent that follows `AGENTS.md` today reads the wrong plan.

**R2. Scope versus capacity.**
- v1 scope: a JSON kit engine and a Kit Builder in Claude Code. That fits one owner working with agents.
- v2 adds: a visual wizard, a dashboard designer, a library of extensions, several hosts, a local launcher, and analyst and consultant agents.
- v3 adds: pairing, release states, support requests, a coaching workspace, and an evidence chain to outcomes.
- The v2 estimate was 15 to 26 working days, and v2 itself said this was too low.
- **My estimate:** the full v3 scope is probably 2 to 4 times that, so roughly 30 to 100 or more agent working days, plus your review time. This is uncertain. It depends on how many hosts, AI integrations and extensions you approve.
- A Training pilot slice is much smaller: about 10 to 20 days, if the visual wizard and the dashboard designer wait.

**R3. The words "kit" and "project" clash.**
- v1 says "kit." v2 and v3 say "project definition," "template" and "example."
- **Recommendation:** a template is the reusable file in `kits/`. A project is one installed use of a template, with its people and its collections. Keep the folder name `kits/`, and say "template" in all written plans.

**R4. Privacy is harder when two people are paired.**
- Pairing a named observer with a named subject is identified by design.
- VMPI's rule "staff answers never shown to their manager" is the opposite of Training's, where the manager sees the instructor's answers.
- Both must be settings for each project, never one global rule.
- The server must enforce the release point. Today's baseline keeps notes on the device, and has only one dashboard password for everyone.

**R5. Access control.**
- The baseline has one shared password, and no roles.
- v3 needs five or more roles, such as person assessed, reviewer, senior manager, director and consultant, each limited by project, subject and release state.
- This was v1 Phase 4 work, "stronger sign-in." Pairing needs it much earlier.

**R6. The baseline stores no template version.**
- Result codes hold question ids and values, which is good: there is no matching by position.
- They do not hold a template id or version. Old VMPI results must be treated as "VMPI version 1" when brought in.

**R7. Inconsistencies between the sources.**
- Gap threshold: 2 points in the v3 brief, 1 point in the Training decision. See item 6 in section 5.
- Onboarding: ratings allowed in v2, no number scales in the v3 blank test. Both can be true, as two separate tests.
- The brief's file paths, such as `Phase 1/v2/...` and `../../demo/`, point to your local folders. They do not exist in this repository.

**R8. Instruction conflict.** The v3 prompt says to commit and push. `AGENTS.md` and your own rules say to commit only when you ask. I followed `AGENTS.md`.

---

## 7. How I would bring v3 into the codebase

The repository today is Phase 0: plans, the frozen baseline, and a setup check. It has no engine yet. So "bringing v3 in" means planning documents first, then an engine built in that shape.

### Step A. Planning documents (what the v3 prompt asks for)
About half a day of agent time, and then your review.
1. **Archive** the current `PLAN.md` as `pact-private-archive/docs/history/2026-12-05 PLAN v1.md`, and record its checksum.
2. **Bring in v2:** add `pact-private-archive/docs/history/2026-12-14 PACT v2 plan.md` as the dated baseline.
3. **Rewrite `PLAN.md` as a full, standalone v3 plan:** everything from v1 that is still in force, all of v2, the v3 additions, and the Training decisions in neutral terms. It must make sense without these chats.
4. **New documents in `docs/v3/`:**
   - `ARCHITECTURE.md`: the four building blocks (section 7, step B).
   - `TRACEABILITY.md`: each requirement from v1, v2 and Training, where it goes in v3, the test that proves it, and any open decision.
   - `CHANGES-v2-to-v3.md`: sections 3 to 5 of this report.
   - `DECISIONS.md`: section 8 below, with what you decide and the date.
5. **Update** the playbook, `PACKAGING.md`, `kits/README.md` and `README.md` to use the new phase numbers.
6. **Leave untouched:** `pact-private-archive/baseline/`, the VMPI tool, and any code.

### Step B. The shared data model
This builds on the kit design in v1. The current database has one `results` table, holding one coded text per result.

**Template (the reusable file in `kits/<name>/template.json`)**
- Items, each with a stable id, wording, rating descriptions and a display order.
- Answer scales, with points or no points.
- Perspectives, which replace the fixed "anchor role." VMPI says "the newest Service Manager is official." Training says "no single official view."
- Shared items and role-only items.
- Rules as data, each with a plain-language explanation.
- Comparison policy, visibility, release point, privacy floor, and evidence rules.

**Collection and submission**
- Project, event, round, subject or group, respondent role, template version, state, and timestamp.
- States: draft, submitted, locked, released.
- Each answer: item id, plus a value or a missing reason. The reasons are: not sure, skipped, not observed, not applicable, or hidden.
- Evidence is stored separately, with its own permissions.

**Comparison**
- Which submissions were eligible and which were chosen.
- Method, direction, threshold, exclusions with reasons, and rule version.
- Results: performance, alignment and coverage, each with its denominator.

**Finding, action, request and review**
- A finding links to its evidence.
- An action has an owner, a due date, a baseline, a target, a measurement window and a reviewer.
- A reassessment links back to the finding.
- A support request is a tracked item.
- Each review decision is kept, with its reason.

**How the database would grow**
- New tables for each of these blocks.
- The existing VMPI results move in as submissions to "VMPI template version 1."
- Any new behavior stays off when its setting is missing. That keeps old reports exactly as they were.

### Step C. Engine code (only after you approve Step A)
1. **One calculation module**, as `core.js` is today, used by the survey, dashboard, reports, exports and any AI summary. It takes a template and submissions, and returns findings with reasons. It never reads topic words.
2. **Port VMPI first.** Move all topic content into `kits/vmpi/template.json`. Then pass the 14 baseline tests and match the three demo dealers exactly. This is the proof that nothing broke.
3. **Then add the comparison features** behind settings, and test them with `kits/training-example/`. Use fictional data only, with no client names in the engine.
4. **Make the privacy and release checks in the server**, not in the browser.

### Step D. Test fixtures, which also prove reuse
Each one goes in its own folder in `kits/`, with its own expected results:
- `vmpi/`: the 14 scoring tests, the three dealers, and the 30 against 33 questions by stage.
- `wholesale-parts/`: the two-brief dashboard example, and the mixed-source action plan.
- `training-example/`: the eight cases in section 4.9.
- `onboarding-anonymous/`: one round of comments, with no scoring.
- `blank-unseen-topic/`: the topic-independence test.

Tests that apply to the whole engine:
- **Word check:** no template words appear outside `kits/`. This is already planned in v1.
- **Isolation:** switching projects shows nothing from another project.
- **AI off:** the same numbers come out with AI turned off.
- **Round trip:** export, import and roll back give the original version back.
- **Privacy:** small groups, and filters that narrow a group back down to one person, stay hidden.

---

## 8. Decisions for you

**D1. Which plan wins in the repository?**
- My recommendation: v3 replaces v1, and v1 and v2 are kept in `pact-private-archive/docs/history/`.
- Cost: about half a day.
- Risk: none if the archive is kept.

**D2. How much to build first?** Three options:
- **(a) Full v3 platform.**
  - Benefit: one design, done once.
  - Cost: roughly 30 to 100 or more agent days.
  - Failure mode: nothing usable for months.
  - Proved wrong if: the prototype review cuts the module list a lot.
- **(b) "PACT pilot" slice.** The engine, the template file, VMPI parity, Training comparison, release states and the reviewer to-do list. The wizard, the dashboard designer and other hosts wait. **(My recommendation, and the approach you chose on December 16.)**
  - Cost: about 10 to 20 agent days.
  - Failure mode: shortcuts that block the full platform later.
  - Proved wrong if: the topic-independence test needs engine changes.
- **(c) Finish v1 first.** The VMPI engine and Wholesale through the Kit Builder, then add v3.
  - Cost: lowest at the start.
  - Failure mode: reworking the data model later for pairing.
  - Proved wrong if: the Wholesale project does not need pairing at all. In that case (c) is fine.

**D3. Discussion threshold for a gap: 1 point or 2 points?**
- My recommendation: make it a setting, with 1 point as the Training example's value, as you decided.

**D4. Add the 18 Training decisions in section 5 as neutral settings?**
- My recommendation: yes, all of them.

**D5. Words:** "template" in the plans, and `kits/` as the folder name.
- My recommendation: yes.

**D6. Who leads the work: Claude Code (v3) or the GPT team (v2 section 12)?**
- I need your answer on this one. It changes the governance section.

**D7. Can you share the demo folder and the Training article?**
- They are needed for the regression cases the brief asks for.
- The smallest step: upload `demo/` and `LinkedIn/Training-Department/` to the PACT v3 Drive folder.

**D8. Commit and push the planning documents once you have reviewed them?**
- The v3 prompt says yes. `AGENTS.md` waits for you.
- The branch would be `claude_sub-agent/dreamy-newton-x0wn8x`. The commit message would be the one suggested in the prompt.

---

## 9. Facts, assumptions and estimates

**Facts:** quoted or read directly from the v2, v3 and Training documents and from the repository files.

**Assumptions:**
- The Training Google Doc is what the brief calls the "December 17 additions." It is dated December 16, and no other Training file exists in Drive.
- The demo files exist only on your computer.

**Estimates:**
- The day ranges in R2 and D2 are my judgment. No one has tested them.
- v2 itself warned that its own estimates were too low.
