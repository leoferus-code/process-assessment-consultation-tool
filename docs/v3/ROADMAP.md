# PACT v3 roadmap

Companion to `PLAN.md`. Scope: the full v3 platform (decision D2, December 19, 2026). Every phase ends with a review by Ricardo. No phase starts until the one before it passes its gate.

**Labels used below:**
- **[v1]**: from plan version 1 (December 5)
- **[v2]**: from the v2 plan (December 14)
- **[TR]**: from the Training discovery (December 16)
- **[v3]**: from the v3 brief (December 19)
- **[RV]**: from the VMPI review (December 14)

```mermaid
flowchart LR
  P1["Phase 1<br/>Architecture and<br/>clickable prototype"] --> G1{"Ricardo<br/>review"}
  G1 --> P2["Phase 2<br/>Common foundation<br/>+ VMPI parity"]
  P2 --> G2{"Review"}
  G2 --> P3["Phase 3<br/>Build, collect,<br/>explore"]
  P3 --> G3{"Review"}
  G3 --> P4["Phase 4<br/>Knowledge, consultation,<br/>actions, outcomes"]
  P4 --> G4{"Review"}
  G4 --> P5["Phase 5<br/>Install, migrate,<br/>field pilot"]
  P5 --> G5{"Release<br/>decision"}
```

---

## Phase 1: Architecture and clickable prototype

**Brief for whichever agent does the work:** `docs/v3/PHASE-1-BRIEF.md`.

**Goal.** Prove the owner journey in writing and in a clickable prototype, before any engineering. Uses made-up data. Account creation, external AI and publishing are only simulated.

**Deliverables:**
- A behavior map of the baseline. Done as a first pass on December 19 (see `TRACEABILITY.md`, rows BL-xx).
- Project, template and module specifications, with the example templates in `kits/` as sample definitions.
- A privacy and versioning design, and a deployment proposal.
- A clickable tour of Build, Collect and Discover.

**Work packages:**
1. [v2] Wholesale dashboard with two briefs, named comparison groups and an evidence view. Show how a missing denominator changes the recommendation.
2. [v2] Made-up VMPI and onboarding data: stage changes, one-time collection, saved history, and unscored feedback. Tighter filters cannot expose a respondent.
3. [v2] One project moves between the wizard, a custom agent and GitHub. Show a proposed extension and its approval screen.
4. [v2][D25] Sketch the seven-step installer for each hosting mode: self-hosted, hosted by Ricardo, and the client's own cloud. Show the update notice, with security fixes marked. Specify the migration and restore tests before choosing host-specific parts.
5. [v2] A first-time owner explains why a finding appeared, and changes the rule without help.
6. [v2] Wholesale plan using all four action sources. Use mixed intervals, reject an agent edit, reopen the plan, and repeat with AI off.
7. [v3] **"Start with an existing assessment."** The owner gives a blank instrument, the decision, the participants and what success means. Show source text, inferred settings and open questions separately. The owner corrects one mapping, rejects a proposed threshold, and previews each role. Show a second collection only for a project that asks for follow-up. Record the time and every intervention. Use the neutral Training example as the sample. The client's original instruments stay in the private repository (D27).
8. [TR] Mock-ups for the perspective-comparison experience: reviewer home and work queue, phone observation form, self-assessment, side-by-side comparison, coaching workspace, history, executive view, and consultant setup.
9. [RV] The five VMPI review tests:
   - the stage change shows 30 against 33 questions
   - an unscored project shows no empty colors
   - a staff report with 1, then 2, then filtered back to 1 response
   - a rule change keeps old meaning
   - a recommendation with no source is flagged
10. Capture the Training demo's differing priority logic as regression cases. **Done 2026-12-19** in `kits/training-department/regression/`. The single rule is decided (D22, option A).

**Gate: passed on December 21, 2026.** Ricardo approved all eight decisions (D30 to D37), including the module list, hosting order, AI order and technology. One item is carried forward: the first-time owner test (package 5) must be done before Phase 3 begins.

**Depends on.** Nothing outstanding. The demo files arrived on 2026-12-19.

---

## Phase 2: The common foundation

**Build order, progress and estimate:** `docs/v3/phase-2/PLAN.md`.

**Goal.** One engine, with no topic words, that reproduces VMPI exactly and runs an unscored project.

**Work packages:**
1. [v3] **Four building blocks:** project definition, collection and submission, comparison, and finding and action. See `ARCHITECTURE.md`.
2. [v1][v2] **Template format and validator.** Errors in plain language, next to their setting. A broken template is refused with a clear reason. The format follows `MODULARITY.md` (D23): one shared shape and a shared list of rule kinds. The saved examples were moved onto it on 2026-12-19. Gate: `npm run check:modularity` reports 0 problems, and adding a kit changes 0 engine files.
3. [v2] **Module management:** dependencies, settings, outputs, and safe disable.
4. [v2][v3] **Permissions and sign-in.** This moved earlier from v1 Phase 4, because paired perspectives are named by design. Roles, release states, and server-side checks. Strong sign-in for privileged users.
5. [v2] **Versioned submissions.** Every result records its template id and version. Missing reasons stay distinct.
6. [v3] **One calculation service** for every screen, report, export and AI summary.
7. [v2] **Provider connections:** database, files, identity, scheduled work and AI, each swappable.
8. [v1][v2] **VMPI parity.**
   - Move all VMPI content into `kits/vmpi/`, Done early, on 2026-12-21: page wording, team reports and plan owners (kit version 1.1.0). Left: results codes and the real server.
   - Pass the 14 scoring tests and the report privacy tests.
   - Match the three generated demo dealers and the dashboard demo.
9. [v2] **An unscored project works.** Use `kits/onboarding-anonymous/`.
10. [v1] **Word check:** no example words appear outside `kits/`.
11. [v3] **Legacy behavior.** New features stay off when their settings are missing. Old reports and drafts are kept. Test export, reimport and rollback against the original version.
12. [v3] **Templates exclude** responses, credentials, private assignments and live grants.
13. [v1] **New sandbox names** (D10). Deploy only to PACT's own Worker and database.
14. [D25] **Copies from one engine.** A build step makes a copy from the engine plus a template. Each copy records its engine version. Build two examples as separate copies, and prove neither can see the other.

**Gate.** Every VMPI score matches the baseline exactly. The word check passes. The onboarding example runs. A broken template is refused clearly.

**Gate: passed on December 22, 2026.** Ricardo: "Yes, approve it." The first-time owner test must still be done before Phase 3 begins.

**Depends on.** D10 (names), and D34 (technology, settled). It also needs access to the private repository for the VMPI match.

**Added at the Phase 1 gate:** choose the sign-in library first. Build the five neutral template additions (D36) and the same-answer privacy rule (D35).

---

## Phase 3: Build, collect and explore

**Before it starts:** one yes from Ricardo. The build then runs on its own (D46). Newcomer agents do the first-time owner test, and the test with a real person moves to Phase 5.

**Build order, automatic checks and estimate:** `docs/v3/phase-3/PLAN.md`.

**Gate: passed on December 25, 2026.** All five automatic lines pass. What works, what was left out, and the proof: `docs/v3/phase-3/REPORT.md`.

**Goal.** An owner can build, publish and collect without code. Comparisons work.

**Work packages:**
1. [v2] Visual wizard, question editor, template and module library, imports, branching, drafts, submissions, dashboard designer, simulation and private publishing.
2. [v1][v2] **Kit Builder** (the custom agent) as a skill in this repository, with a plain copy for other agents. It interviews the owner in rounds, and gives a recommended answer each time.
3. [v3] **Manual mapping, with optional AI suggestions,** for "Start with an existing assessment." Unclear scales, access rules and publishing need confirmation.
4. [v3][TR] **Independent submissions until release.** Optional submit order, locking, observation scope, invitations that a person sends, and drafts that resume on another device.
5. [v3] **Previews:** participant assignments, observer forms, reviewer priorities, regional coverage, executive outcomes, and admin views.
6. [v3] **Access restricted everywhere:** screens, reports, exports and AI summaries.
7. [v3] **Comparison types and rules:**
   - Test one-to-one, one-to-many and group comparisons.
   - Pair only compatible submitted numeric answers to shared items in the right event and round.
   - Use explicit mappings for changed scales.
   - Keep "unanswered," "not observed" and "not applicable" distinct.
   - Report coverage as two numbers.
   - Several observers: separate or average, choose which ones, and see the gaps, patterns and trends between them (D45).
8. [TR] Evidence rules by rating, and support requests as tracked items.
9. [v2] Round trip through the wizard, agent and GitHub without losing settings. Install and roll back a sample extension.
10. **Saved examples load as demos** in the engine. Each `expected-results.md` becomes an automated test.

**Gate.** Newcomer agents each produce a usable project on their own (D46). The Training example passes `expected-results.md`. The round trip loses nothing.

---

## Phase 4: Knowledge, consultation and action planning

**Before it starts:** one yes from Ricardo. **Build order, checks and estimate:** `docs/v3/phase-4/PLAN.md`.

**Gate: passed on December 25, 2026.** All eight automatic lines pass. What works, what was left out, and the proof: `docs/v3/phase-4/REPORT.md`. The final test with Ricardo, with a real AI, comes next.

**Goal.** Findings explain themselves. Actions link to outcomes. All of it works without AI. Required for the first pilot.

**Work packages:**
1. [v2] Approved sources, reusable briefs, deterministic calculations, optional analyst and consultation agents, evidence-linked findings, and audience reports.
2. [v2] All four action sources, custom timelines, reminders and reassessment.
3. [v3] **Performance and alignment kept apart.** Explain missing evidence. Show the source, direction and size of differences. Qualitative findings work without numbers.
4. [v3] **The evidence chain.** Keep apart: action completed, target met, and evidence of improvement. Reassessments link to the finding. Every review decision is kept with its reason.
5. [TR] **Coaching workspace.** Separate comments, a shared plan, contributing factors, and acknowledgment while still disagreeing. Coaching suggestions are an add-on module.
6. [TR] **Reviewer work queue,** and leadership views that show totals first.
7. [TR] **Assessment-quality analytics:** repeated support requests across places. Observer patterns moved to Phase 3 (D45).
8. [v3] **Tests:** conflicting rules, rejected AI suggestions, and a complete manual workflow. Results are identical with AI off.
9. [v2] Block unsupported claims, and flag insufficient evidence.
10. [D29] **Bring your own AI, Door 1:** the AI gate, API keys, a model on the client's own server, spending limits, the preview of what is sent, and the log.
11. [D29] **Bring your own AI, Door 2:** a read-only connector for the client's own AI app. After Door 1, in the same phase (D47).
12. [D47] **The connect wizard:** the client picks an API key, an AI app they already pay for, or a model on their own server. Tested with a pretend AI.

Packages 10 and 11 add a rough 4 to 8 agent days (judgment, not measured), mostly for Door 2.

**Gate.** A complete case runs without a model. The Wholesale plan runs through to reassessment. The Training follow-up cases give met, missed or inconclusive correctly.

---

## Phase 5: Installation, migration and field pilot

**Goal.** Someone new can install and use PACT, and the evidence supports a release decision.

**Work packages:**
1. [v2] Hosted and self-managed setup, private distribution, provider migration, restore, authorization, export, retention and deletion.
2. [v1][v2] **Accessibility to WCAG 2.2 AA:** phones, keyboard, screen readers, readable labels, and signals that do not rely on color.
3. [v1][v2] **Release package:** a plain-language owner guide, the matching agent playbook, setup diagnostics, recovery steps, and a "deploy your own copy" guide. A setup script creates the Worker, database and password.
4. [v1] **Revocable campaign links,** so strangers cannot send fake official results.
5. [v3] **One-session reuse test:** an independent owner turns a sample from a client into a reviewable project. Log the time, corrections, help given and code changes.
6. [v3] **Configure every example on the shared engine** with no changes to the engine: VMPI, Wholesale, Training, onboarding, and a blank new subject. Repeat the role checks after export and restore.
7. [v2] Pilot with an independent owner, and resolve blockers. Start it with the first-time owner test, with a real person on a real phone (moved here by D46).
7a. [D25] **Updates for copies Ricardo cannot reach.** Numbered releases with plain notes, an "update available" notice on each copy's dashboard, a one-step update with backup and rollback, and an off switch for the check. Test it on a client-owned copy that Ricardo has no access to.
7b. [D25] **All three hosting modes** from one release package: self-hosted (including offline), hosted by Ricardo, and the client's own cloud account. Move one made-up copy between two modes and check that its results, versions and permissions survive.
7c. [D44] **Temporary client sites.** One separate copy per client, with an end date. Build what is missing: a results file that opens without PACT, password reset, erasing one person's data, and removal with a checklist. Also needed first: a hosting agreement and an outside security review. Test the whole cycle on made-up data: create, collect, hand over, remove, then return from the sealed backup. Not in the current estimates. Steps: `docs/v3/phase-1/SPEC-hosting-and-updates.md`, section 5a.
8. [v3] **Report three results separately:**
   - Can the owner create the project?
   - Can a manager explain a finding and schedule a check?
   - Can leadership tell finished work from proven improvement?

   Then recommend inclusion, revision or deferral.

**Gate.** Release decision by Ricardo. The template catalog is decided separately.

---

## Estimates (not validated)

**New estimate, December 21, 2026:** Phase 1 took a little over 2 hours on the clock, against a guess of 3.5 to 6 days. The new figures for Phases 2 to 5 are in `docs/v3/phase-1/GATE-REVIEW.md`: about 27 to 65 agent hours, plus about 14 hours of Ricardo's time. They are judgment, not measured. The older figures below are kept for history.

**v1 and v2 preliminary estimate,** in agent working days:
- Phase 1: 1 to 2
- Phase 2: 3 to 5
- Phase 3: 4 to 7
- Phase 4: 4 to 7
- Phase 5: 3 to 5
- **Total: 15 to 26.** v2 said this did not cover the full range of extensions, hosts, comparison rules and action workflows.

**Rough estimate for the full v3 scope** (judgment, not measured):
- Phase 1: 3 to 6
- Phase 2: 10 to 20
- Phase 3: 15 to 30
- Phase 4: 10 to 25
- Phase 5: 8 to 20
- **Total: about 46 to 101 agent days,** plus Ricardo's review time at each gate.
- Bring your own AI (D29) adds a rough 4 to 8 days, for **about 50 to 109** in all.

The biggest factors are:
- the number of hosting targets
- the number of AI integrations
- how many modules are in the first catalog
- how strict the access control needs to be

**Rule (from v2).** Re-estimate every phase after the Phase 1 review, using the approved module list, hosts, model integrations and privacy tests.

## Investment and return: data gaps

You can't work out a return on investment yet. These inputs are missing. Each has the smallest question that would close it:
- **Agent cost per working day.** "Which plan or API budget will run the work, and what is the monthly cap?"
- **Ricardo's review time per gate.** "How many hours a week can you give to reviews?"
- **Hosting cost.** It is likely free on Cloudflare's free tier for a pilot, per the setup guide. Confirm after Phase 1 sets the storage needs.
- **Value per engagement.** "What would one client engagement, such as Training or Wholesale, be worth to you, in fees or time saved?"
- **Number of engagements a year.** "How many clients or departments do you expect to run in the first year?"
