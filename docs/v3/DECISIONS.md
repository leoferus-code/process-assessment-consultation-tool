# PACT v3 decisions

Ricardo owns every decision here. Each one shows its status, the date, and the recommendation. Decided items record his words where he gave them.

## Decided

**D1. v3 replaces the earlier plans.**
- Decided 2026-12-19. Ricardo: "Reconcile everything into v3. The google drive files and the github code."
- Plan v1 is kept in `docs/history/`. The v2 plan and the v1 planning folder stay in Google Drive.

**D2. Scope: the full v3 platform.**
- Decided 2026-12-19. Ricardo chose "full v3" over the smaller "PACT pilot" slice.
- Risk, raised once: the rough estimate is 46 to 101 agent days, against 15 to 26 in v2. See `ROADMAP.md`.
- Delivery still runs in five gated phases.

**D8. Commit and push the planning documents.**
- Decided 2026-12-19. Ricardo: "Commit and push." Branch `claude_sub-agent/dreamy-newton-x0wn8x`.

**D9. Keep each implementation as a saved example.**
- Decided 2026-12-19. Ricardo: "Though the platform is topic agnostic, we should keep the particular implementations such as the training department platform as working examples, demos, and starting points. Save these as examples that can be invoked in the future."
- Done in `kits/`: vmpi, training-department, wholesale-parts, onboarding-anonymous, and the blank-topic test.

**Training discovery decisions** (Ricardo, 2026-12-16). These are applied to the Training example, and written as neutral options in the plan:
- the manager submits first
- both forms are blind until submitted
- PACT generates the link and email, and the manager presses Send
- the manager reviews first, and decides when to release
- original ratings are kept, and there is no agreed third rating
- the manager sets the observation scope, and the instructor sees it
- the manager picks which items to examine
- shared low scores are recommended for development, not automatic
- comprehensive critical rules, triggered by either side
- the instructor can raise support requests, which are tracked
- a collaborative workspace with separate comments and a shared plan
- acknowledgment without agreement
- history is archived for comparing past and present
- analytics on the assessment itself
- all 12 measures over time
- the instructor sees only their own released results, and the manager sees all
- several managers can assess the same instructor
- drafts resume across devices, for both people
- treat the instruments as starting material, with improvements proposed separately
- the scope adjusts the form
- evidence rules apply to both sides
- coaching suggestions are an add-on module
- the reviewer gets a dashboard of open tasks
- leadership sees totals first
- the consultant monitors continuously
- the architecture is built to grow from a pilot into the full platform
- high-fidelity mock-ups before engineering

**D6. Who runs the work.**
- Decided 2026-12-19. Ricardo: "Claude Code mostly but GPT when claude isn't available."
- Claude Code runs most of the work. The GPT models named in v2 are the backup.

**D7. Training demo and article.**
- Done 2026-12-19. Ricardo uploaded `demo/` (20 files) and `LinkedIn/Training-Department/` (10 files) to the "PACT v3" Drive folder.
- Phase 1 package 10 is done: see `kits/training-department/regression/priority-cases.md`.

**D19. VMPI as an example.**
- Decided 2026-12-19. Ricardo: "VMPI can be used as an example because it doesn't contain client data."
- Kept in `kits/vmpi/`.

**D20. Remove paper forms.**
- Decided 2026-12-19. Paper forms, fillable PDFs and returned-form reading are out of scope. Printing or saving a report as PDF stays.

**D21. No client names in the plans.**
- Decided 2026-12-19. Client and manufacturer names are removed from the plan, the docs and the examples. They remain only where they are frozen (`baseline/`, `docs/history/`) and in the VMPI folder path in `AGENTS.md`, which agents need in order to avoid that folder.

**Recommendations approved, 2026-12-19.** Ricardo: "I reviewed the decisions and agree with the recommendations." That settles D3, D4, D5 and D10 to D17 as recommended:
- D3: the gap trigger is a setting. The Training example uses 1 = discuss, 2 = investigate, 3 = high priority.
- D4: all Training decisions become neutral, optional settings.
- D5: "template" in plans, and `kits/` as the folder.
- D10: sandbox names `pact-sandbox` and `pact-sandbox-db`, after a name-clash check.
- D11: one copy per owner, in their own account.
- D12: evaluate TypeScript, React, Workers, D1, R2 and a portable local server in Phase 1, then confirm at the Phase 1 gate.
- D13: GitHub stays private until the Phase 5 release decision.
- D14: private, all rights reserved, until a public release.
- D15 and D16: the proposed Training access, scope map and evidence rules stay as the example's values. The client confirms them.
- D17: the onboarding group minimum is 5, set per project.

The original wording of each is kept below for the record.

## Decided after review

**D18. Wholesale source documents.** Decided 2026-12-19. Ricardo: "D18 is just a generic demo. I don't have documents to provide."
- Wholesale Parts is a generic demo example, built from general practice, not a client's documents.
- Its questions are drafted in the Kit Builder interview without source documents, and are labeled as generic and fictional.

**D22. One priority order for every screen.**
- Decided 2026-12-19: option A. Ricardo chose "A."
- The proposed order is the **default on every screen**: critical 1, then critical 2, then a gap of 3 and then 2, then shared low, then a gap of 1. Ties go to the larger gap, then the lower observer rating, then list order. Every reason stays visible.
- **Each client can change the order** for their project. It is a project setting.
- Why: the Training demo picked the lead item two ways, and they disagreed for 4 of 9 paired instructors. See `kits/training-department/regression/priority-cases.md`.

## Open

**D23. Adopt the modularity contract.**
- Raised 2026-12-19, after Ricardo asked that PACT v3 stay modular and able to build anything for anyone.
- What it is: five rules in `MODULARITY.md`, and a check, `npm run check:modularity`.
- What the check found today: 53 problems in the four templates. The engine is not built, so all of them are fixes to files, not code.
- **Recommendation:** adopt it. Make "0 problems" part of the Phase 2 gate. Move the saved examples onto the shared shape in Phase 2, package 2.
- Cost: about 1 to 2 agent days inside Phase 2, already part of "template format and validator."
- What would prove it wrong: a real topic that cannot be expressed without a template-only section or engine code. If that happens, rule 5 adds a neutral part instead.

## Recommendations as originally written (approved)

**D3. Gap that starts a discussion: 1 point or 2?**
- The v3 brief says 2. The Training decision (December 16) says 1 = discuss, 2 = investigate, 3 = high priority.
- **Recommendation:** make it a setting. The Training example uses your December 16 levels, which is what is in `kits/training-department` now.

**D4. Write all Training decisions as neutral, optional settings?**
- **Recommendation:** yes. Applied in `PLAN.md`, following "reconcile everything." Confirm.

**D5. Words: "template" in plans, and `kits/` as the folder name.**
- **Recommendation:** yes. Applied. Confirm.

**D10. Sandbox names.**
- **Recommendation:** Worker `pact-sandbox`, and database `pact-sandbox-db`.
- Check for name clashes before creating anything. Never reuse `check` or `vmpi-readiness`.

**D11. Deployment model.**
- **Recommendation:** one copy per owner, in their own account. This was v1's recommendation, and v2's "personal copy."
- A hosted service with accounts and billing stays out of scope until you decide otherwise.

**D12. Technology stack.**
- **Recommendation:** evaluate TypeScript, React, Workers, D1 and R2, plus a portable local server, in Phase 1. Confirm at the Phase 1 gate.

**D13. GitHub visibility.**
- **Recommendation:** private until the Phase 5 release decision.

**D14. License.**
- **Recommendation:** private, all rights reserved, until a public release. Choose an open or commercial license then.

**D15. Training example: access for senior manager, director and consultant.**
- Proposed: totals first, with drill-down where permitted.
- The client confirms during discovery.

**D16. Training example: scope map and evidence rules.**
- Proposed in `kits/training-department/template.json`. The client approves.

**D17. Onboarding example: group size minimum.**
- Proposed: 5. VMPI uses 2. Set it per project.

**D18. Wholesale source documents.**
- From the v1 kickoff list. Which wholesale documents can you provide for the Kit Builder interview? Examples: checklists, the returns procedure, KPIs.


## Data gaps found while reconciling
- **`PACT v2 - Complete guide.html`** (1.5 MB) and **`PACT v2.zip`** (2.2 MB) in the "PACT - v2" folder were not opened. They are too large to read here. I assume the guide is the v2 plan with its visuals, and the zip is the v2 package. If either holds the demo, it may save the upload in D7.
- **Short marketing files were not read:** the LinkedIn video, `Teaser.txt` and `Feed-post.txt`, and the teaser images. None states product requirements.
- **The Drive copies dated December 5** (PLAN, START HERE, Setup Guide, Agent Playbook, and the zip at `54a8f13`) are assumed to match the repository at that commit. The "OLD - first draft" files are superseded.
