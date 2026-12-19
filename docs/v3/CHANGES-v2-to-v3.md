# What changed from v2 (and v1) to v3

December 19, 2026. The full requirement-by-requirement list is in `TRACEABILITY.md`.

## 1. What stays the same
- Build, Collect and Discover, plus shared services.
- Three ways to build: wizard, custom agent and GitHub. One versioned definition.
- The seven-step wizard. The five phases and their gates.
- Hosting choices, the migration test, and the install steps.
- Privacy protections, version rules and the time targets. The targets are still unproven.
- VMPI parity, with the 14 tests and the demo dealers.
- The Wholesale and onboarding acceptance cases.
- AI is optional everywhere.

## 2. What v3 adds
1. **Topic independence as the central rule,** with three layers (platform, template, example) and a blank-topic acceptance test.
2. **Start with an existing assessment.** Source wording is kept exactly. Suggestions and open questions are shown apart. There is a manual path.
3. **Several perspectives on one subject.** Independent forms, shared and role-only items, hidden until release, optional matching, and an explicit policy for several observers.
4. **Performance, alignment and coverage** as three separate measures. Coverage is two numbers.
5. **"Not observed"** as a missing reason, and **evidence** with its own permissions.
6. **One calculation service** for every screen and output.
7. **An evidence chain** from observation to outcome decision. Done, target met and improved are kept apart.
8. **Training discovery decisions as neutral options:**
   - submit order
   - scope
   - invitations a person sends
   - release control
   - no forced agreement
   - critical rules triggered by any perspective
   - support requests
   - coaching workspace
   - acknowledgment while still disagreeing
   - evidence rules
   - reviewer work queue
   - assessment-quality analytics
   - totals first for leadership
9. **Saved examples in `kits/`** that can be shown, started from and reloaded: VMPI, Training, Wholesale, onboarding, and the blank-topic test.
10. **A visual standard** for all plans and guides.

## 3. What v3 changes
- **Repository phase numbers.** Plan v1 called engine extraction "Phase 1." v2 and v3 put the prototype first, and the engine with VMPI parity in Phase 2. The Kit Builder is part of Phase 3. Campaign links, accessibility and the deploy guide are in Phase 5.
- **Stronger sign-in moved earlier,** from v1 Phase 4 to Phase 2. Paired perspectives are named by design, so access control cannot wait.
- **The "anchor role"** is now an optional "official perspective." **"Red role blocks Green"** is now a switchable cap. Both keep their VMPI values in the VMPI example.
- **"Kit"** is the folder and file. **"Template"** is the word used in plans.
- **Leadership of the work:** Claude Code runs most of the work, and the GPT models from v1 and v2 are the backup when Claude is not available (D6).
- **Paper forms removed** (D20). Reports can still be printed or saved as PDF.
- **No client names** in plans, docs or examples (D21).
- **Estimates:** a rough 46 to 101 agent days for the full v3 scope, against 15 to 26 in v2. Re-estimate after Phase 1.
- **Install target:** v1 said a working copy in under 30 minutes. v2 and v3 say install in under 15 minutes with hosting ready, and a basic assessment in under 10.

## 4. Conflicts found, and how they were settled
- **Gap trigger.** The v3 brief says 2 points. The Training decision says 1 point means discuss. It is now a setting, and the Training example uses the Training decision (D3).
- **Onboarding.** v2 allowed ratings. The v3 blank-topic test needs no number scale. Both are kept, as two separate tests.
- **"Three demo dealers."** They live in `pact-private-archive/baseline/online/mockup.mjs`, not `tests.js`.
- **Missing paths.** The v3 brief's paths (`Phase 1/v2/...`, `demo/`, `LinkedIn/Training-Department/`) are on Ricardo's computer, not in this repository. He will upload the demo and article (D7).

## 5. Training example: sample policy and test settings
These are proposed test settings. The client approves the thresholds, which perspective carries authority, the priority order and the tie-breaking. The full template is `kits/training-department/template.json`, and the cases are in `kits/training-department/expected-results.md`.

- **Scale:** 4 = Exceeds, 3 = Meets, 2 = Partly meets; coaching needed, 1 = Does not meet, N/O = Not observed, N/A = Not applicable.
- **Gap:** self minus observer. 4 against 2 shows +2, and 2 against 4 shows −2.
- **Gap levels:** 0 aligned, 1 discuss, 2 investigate, 3 high priority. N/O against a number is an evidence gap. N/A against a number is an applicability disagreement.
- **Performance standard:** 3. Both at 4 or above is a shared strength. Both at 2 or below is a shared development need, recommended rather than assigned.
- **Critical items:** 3.1, 4.1, 4.2, 4.3, 5.1, 5.2 and 5.3.
  - 1 = immediate management review
  - 2 = corrective coaching
  - N/O = observation outstanding
  - N/A = justification required
  - Either side can trigger these.
- **Evidence (proposed):** required for 4, 2 and 1. Optional for 3. N/O is optional except on critical items. N/A needs a justification.
- **v3 brief cases:**
  - Critical 1, and the other answer missing: critical review, with no gap number.
  - Both 2 against a minimum of 3: agreement plus coaching need.
  - Both 4: shared strength.
  - 4 and 2, then reversed: direction kept, and both accounts opened.
  - A draft, the wrong scale or the wrong event: pair excluded, with the reason shown.
  - Action done but no new observation: unverified.
  - Next visit 4 of 4, 3 of 4, or not enough evidence: met, missed or inconclusive. The reviewer then closes, adjusts or continues.
  - Overlapping triggers keep every reason.
  - Results are identical with AI off, and a rejected suggestion keeps the manual work.

## 6. Files changed in the repository
- `PLAN.md`: rewritten as the standalone v3 plan.
- `pact-private-archive/docs/history/`: plan v1 and the first brief, moved here with their history kept.
- `docs/v3/`: the roadmap, architecture, this file, the trace and the decisions.
- `kits/`: the catalog and five example folders.
- `README.md`, `START-HERE.md`, `docs/PACKAGING.md`, `docs/agents/PLAYBOOK.md` and `docs/human/SETUP-GUIDE.md`: phase numbers and links updated.
- `AGENTS.md`: rule 4 now reads "No client or topic words in the engine" (D21).
- **Unchanged:** `pact-private-archive/baseline/`, `tools/` and `package.json`.
