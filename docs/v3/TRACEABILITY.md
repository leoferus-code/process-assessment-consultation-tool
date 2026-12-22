# PACT v3 requirements trace

Every requirement from every earlier source, where it lives in v3, how it will be proven, and its status.

**How to read this:**
- **Where** points to `PLAN.md` sections (§), `ROADMAP.md` phases (P1 to P5) and packages (P1.7, for example), or `kits/` folders.
- **Proof** is the planned acceptance test. Unless the **Status** column says "checked," nothing here has been tested yet.
- **Status:**
  - **kept:** carried forward unchanged
  - **changed:** carried forward with a change, explained
  - **new:** added in v3
  - **open:** waiting for a decision (D-number)
  - **checked:** verified on 2026-12-19

**Sources:**
- **BR:** first brief, 2026-12-05 (`pact-private-archive/docs/history/`)
- **V1:** plan version 1, 2026-12-05 (`pact-private-archive/docs/history/`)
- **PI:** v1 product pitch and roadmap, 2026-12-14 (Drive "PACT - v1")
- **P1:** Phase 1 plan, 2026-12-14 (Drive "PACT - v1")
- **RV:** VMPI review, 2026-12-14 (Drive "PACT - v1")
- **V2:** v2 plan, 2026-12-14 (Drive "PACT - v2"), plus its pre-consolidation draft (Drive "Planning archive")
- **VS:** Visual standard (Drive)
- **AR:** LinkedIn article and "How it works" visuals (Drive)
- **TR:** Training discovery and the two instruments, 2026-12-16 (client sub-folder of the Drive project folder)
- **V3:** v3 brief and prompt, 2026-12-19 (Drive "PACT v3")
- **BL:** baseline code in the repository
- **DOC:** repository setup guide, playbook and packaging notes

## Boundaries, ownership and working rules

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| BR-01 | Ricardo owns PACT. Clients use it and do not own it. | §3.1 | — | kept |
| BR-02 | Never change the VMPI tool, Worker `check`, D1 `vmpi-readiness` or its address. | §3.2, AGENTS.md | `git status pact-private-archive/baseline/` is clean, and no deploy touches those names | kept. Checked 2026-12-19: baseline unchanged. |
| BR-03 | `pact-private-archive/baseline/` is frozen, reference only, with deploy settings removed. | §3.3 | as BR-02 | kept |
| BR-04 | Confirm VMPI may be reused as an example. | DECISIONS D19 | — | decided 2026-12-19: VMPI holds no client data |
| V1-01 | Own names: proposed `pact-sandbox` / `pact-sandbox-db`. | §3.4, P2.13 | Name-clash check before creating | decided (D10) |
| V1-02 | No client or topic words in the engine. A check fails the build. | §2, §3.5, P2.10 | Automated word check | kept |
| V1-03 | No secrets in git. Each owner sets their own password. | §3.6 | Secret scan; password typed only into a prompt | kept |
| V1-04 | Smallest sign-in permissions (`wrangler login --scopes ...`). | §3.7, PLAYBOOK §4 | — | kept |
| V1-05 | Working with Ricardo: plain words, short lists, time estimates, "do it," commit only when asked. | §15, AGENTS.md | — | kept |
| V1-06 | Kickoff decisions: who deploys, where the Kit Builder runs, names, GitHub visibility, license, wholesale sources. | DECISIONS D10, D11, D13, D14, D18; §5 (Kit Builder in Claude Code) | — | decided (D10, D11, D14, D18; D13 replaced by D24) |
| BR-05 | Name of the platform, and its public address. | Name: PACT. Address: D10. | — | changed. Name settled as PACT. |
| V2-01 | Use made-up records for design and testing. | §3.8, kits/ | No real data in `demo-data.json` | kept |
| V2-02 | Every new plan stands alone. Keep a dated archive with checksums, a change summary and approval status. | §15, pact-private-archive/docs/history/ | Checksums listed in §15 | kept. Checked 2026-12-19. |
| V2-03 | Credentials and respondent information never go in planning archives. | §15 | — | kept |
| V2-04 | Leadership: GPT-6.x team. | §15 | — | changed (D6): GPT models are now the backup when Claude is not available. |
| V3-01 | Ricardo keeps scope, publication and release decisions. Claude Code manages integration, review and GitHub work. | §15 | — | kept (D6): Claude Code runs most of the work. |
| V3-02 | Commit only reviewed planning changes. Never force-push. | DECISIONS D8 | — | decided 2026-12-19 |

## Topic independence and examples

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V3-03 | PACT supports any subject. No reference project sets the default. | §2 | Blank-topic test | new |
| V3-04 | Layers: platform, project or template, example or test case. | §2, ARCHITECTURE §2 | Word check; isolation test | new |
| V3-05 | No Training mode, no department-specific path, no universal sequence. "Training method" means starting from an existing instrument. | §2, §5 | Review of the engine | new |
| V3-06 | Topic-independence test: blank, anonymous, one-time, themes only. Then a second project with perspectives and follow-up. No inherited data, and no app changes. | §2, kits/blank-unseen-topic | Phase 5 test (P5.6) | new |
| D9-01 | Keep each implementation as a saved, working example: a demo and a starting point. | kits/README.md, §12 | Each example has a README, template, changelog and expected results | new. Done 2026-12-19. |
| PI-01 | Example topics: VMPI, wholesale, engagement, leadership, customer experience, operational efficiency, training needs, change readiness. | §5 templates | — | kept |
| V2-05 | Template catalog is decided separately from core requirements. | §5, P5 gate | — | kept |

## Installation and hosting

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-06 | Cloudflare first, with business rules independent of the host. | §4, §10 | Same results on local and hosted | kept |
| V2-07 | Swappable database, files, identity, schedule and AI. | §4, P2.7 | Provider swap test | kept |
| V2-08 | Portable package, container, and a local launcher as a goal. | §4 | — | kept |
| V2-09 | Migration test between Cloudflare and local, with restore checks. Credentials are reconnected. Limits are documented. | §4, P5.1 | Migration test | kept |
| V2-10 | A laptop-only install needs a reachable path. Private by default. | §4 | — | kept |
| V2-11 | Seven installation steps, a readiness check, costs explained, a private preview. | §4 | Phase 5 install test | kept |
| V2-12 | Install in under 15 minutes with hosting ready. | §14 | Timed test | kept. Target, not validated. |
| BR-06 | A new owner has a working copy in under 30 minutes using only the guide. | §14 (now under 15 for install) | Timed test | changed. v2 tightened this to 15 minutes for install. |
| V1-07 | Deploy-your-own guide, and a setup script for Worker, database and password. | P5.3 | Fresh-account test | kept |
| BR-07 | One copy per owner (recommended), or a hosted service. | §4, D11 | — | decided (D11) |
| DOC-01 | Setup guide: computer, accounts, costs (free hosting, domain $10 to $15 a year), time (1 to 2 hours, about 1 hour per kit). | docs/human/SETUP-GUIDE.md | Reviewed in Phase 5 | kept |
| DOC-02 | Playbook outside checks: `/` returns 200, `/dashboard` 200, `/api/results` 401, a wrong password 401, another site 403, a bad code 400. | PLAYBOOK §4 | Run after each deploy | kept |
| DOC-03 | `npm run doctor` setup check. | tools/doctor.mjs | `npm run doctor` | kept |
| DOC-04 | Releases tagged by phase, with a downloadable zip and a Drive copy. | docs/PACKAGING.md | — | kept |

## Build

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-13 | Three ways to build: wizard, custom agent, GitHub. One versioned definition. Round trips keep settings. Simultaneous edits are flagged. | §5 | Round-trip test (P3.9) | kept |
| V1-08 | Kit Builder interview in 9 rounds, with a recommended answer each time, reading the user's documents first. | §5, P3.2, PLAYBOOK §5 | Wholesale built through the interview only, without source documents (D18) | kept |
| V1-09 | Kit Builder checks: roles, weights equal 100, unique ids, must-have fixes, stage wording, simulated runs reach all bands, reading level, banned phrases, approvals. | §5 wizard checks | Validator tests (P2.2) | kept |
| BR-08 | Later edits ("add a question about returns") say whether old results stay valid, preview the change, and publish after approval. | §5, §10 versions | Version tests | kept |
| V2-14 | Seven-step wizard: Purpose, Audience, Knowledge, Questions, Analysis, Dashboard, Publish. | §5 | Prototype (P1), wizard (P3.1) | kept |
| V2-15 | Errors appear next to their setting. Accessible alternative to drag-and-drop. | §5 | Accessibility test | kept |
| V2-16 | Module library: needs, settings, permissions, outputs, versions, dependencies. Safe disable. | §5, P2.3 | Module tests | kept |
| V2-17 | Templates exclude respondents, assignments, secrets and grants. Private sources only with permission. | §5, P2.12 | Export inspection | kept |
| V2-18 | Coding-agent extensions: declared interface, tests, preview, permission review, approval, rollback, kept isolated. | §5, P3.9 | Sample extension install and rollback | kept |
| PI-02 | Build "over a cup of coffee," with defaults and advanced settings tucked away. Possible without GitHub, a terminal, an editor or AI chat. | §5 | 10-minute target | kept |
| P1-01 | Start with choice, text, number and checklist inputs. | §6 | Prototype | kept |
| V3-07 | Start with an existing assessment. Source wording kept exactly, suggestions separate, open questions listed. | §5, P1.7, P3.3 | Phase 1 timed prototype | new |
| V3-08 | Manual mapping path. AI optional. Confirm unclear scales, access and publication. | §5, P3.3 | AI-off test | new |
| V3-09 | Map the source onto the 7 wizard steps. Show unresolved fields, a sample preview and a template round trip. | §5 | Training instruments as the sample | new |
| TR-01 | Treat supplied instruments as starting material. Propose improvements separately for approval. | §5, kits/training-department/source | — | kept as decided 2026-12-16 |
| BR-09 | Optional "why this matters" for each question. | §5 Questions (definitions and tips) | — | kept |

## Collect

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-19 | Many collection types, and many answer types. | §6 | — | kept |
| V2-20 | Printable forms, and controlled entry of paper responses. | — | — | removed (D20). Printable reports stay. |
| BR-10 | Paper forms, fillable PDFs and a returned-form reader. | — | — | removed (D20) |
| BR-11 | Delivery: web Send, with email as the fallback. | §6 | Failed-send recovery test | changed: the fillable PDF fallback is removed (D20) |
| V2-21 | Imports preview mapping, duplicates, invalid rows and dates. | §6 | Import tests | kept |
| V2-22 | Scoped, revocable links. Prefill to confirm. Purpose, time, visibility, retention and recipient beside Start. | §6 | Link tests | kept |
| V1-10 | Campaign links carry a token tied to one unit. Strangers can't send a fake official result. | P5.4 | Outside tester | kept |
| RV-01 | Put the visibility statement beside Start. Offer draft clearing on shared devices. Make the process diagram, unit fields, required roles and scored sections optional. | §6 | Prototype review | kept |
| V2-23 | Resume a draft on the same device, review, Send, confirm, and recovery after a failure. Notes stay on the device. | §6 | Phone tests | kept |
| V2-24 | Keep the stable id, version, items shown and values. Keep not sure, skipped, unanswered, not applicable and hidden distinct. | §6, ARCHITECTURE 2.2 | Data tests | kept |
| V3-10 | Add "not observed," and evidence with its own permissions. | §6 | Training expected results | new |
| V2-25 | Never promise anonymity when the details collected identify a person. | §6 | Wording check | kept |
| V3-11 | Independent forms, shared and role-only items, hidden until a set release point. | §6 | Release-state tests | new |
| V3-12 | Matching is optional. Never by name or position. Duplicates go to a person. | §7 rules | Pairing tests | new |
| V3-13 | Several observers need an explicit aggregation policy. | §6, ARCHITECTURE 2.3 | One-to-many test | new |
| V3-14 | Single-source, qualitative, anonymous and unscored collection stays first-class. Never rebuild identities. | §6 | Onboarding example | new |
| TR-02 | Optional submit order. One perspective submits and locks first. | §6 | Training example | new (as an option) |
| TR-03 | Blind until both submit, or until release. | §6 | Training example | new |
| TR-04 | PACT generates the link and email. A person presses Send. | §6 | Training example | new |
| TR-05 | The first perspective sets the scope, and the other sees it. Out-of-scope items are hidden, with a record kept. | §6 | Training scope test | new. Example values approved; client confirms (D16). |
| TR-06 | Drafts resume across devices, for both people. | §6 | Device test | new |
| TR-07 | Evidence required for some ratings, the same for both perspectives. | §6 | Training example | new. Example values approved; client confirms (D16). |
| TR-08 | Support requests from any item, tracked through received, assigned, approved, declined and completed. | §6 | Training demo E1 | new |
| TR-09 | Several managers can assess the same instructor. | §6 | One-to-many test | new |
| TR-10 | Cadence set by management (quarterly recommended), with completion targets. | §9 | — | new |

## Discover, comparison and analysis

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-26 | Editable analysis brief, and three controls above the dashboard. | §7 | Prototype (P1.1) | kept |
| V2-27 | Movable cards. Each finding opens its numbers, rule, sources, uncertainty and draft action. Save, rerun and reopen. | §7 | — | kept |
| V2-28 | Dashboard designer, saved layouts, and Overview, Investigation, Decisions and Communication cards. | §7 | P3.1 | kept |
| V2-29 | A qualitative project can hide every score, threshold and official label. | §7 | Onboarding example | kept |
| V2-30 | Two-brief wholesale example; "Change unavailable" without a baseline. | §7, kits/wholesale-parts | Wholesale expected results | kept |
| V2-31 | Build the brief without a prompt: purpose, measures, evidence, rubric, limits, output. Saved as a version. | §7 | — | kept |
| V2-32 | Levels of assistance: rules only, analyst agent, consultation agent. Exploratory work labeled. | §7 | AI-off parity | kept |
| PI-03 | Three help levels: owner rules, knowledge-assisted, optional AI. Calculations reproducible, AI output labeled. | §7 | — | kept |
| V2-33 | Every finding shows observation, evidence, interpretation, limits and next step. | §7 | Finding tests | kept |
| V2-34 | Specialist helpers, and knowledge lookup without a model. | §7 | — | kept |
| V2-35 | Select data: retention separate from selection, scope, counts with reasons, privacy-safe drill-down. | §8 | — | kept |
| V2-36 | Many comparison groups, matrix view, fairness rules, suppression by subtraction. | §8 | Privacy tests | kept |
| V2-37 | VMPI 30 against 33: compare the shared questions, show the extras separately. | §8, kits/vmpi | VMPI expected results | kept |
| V2-38 | Disclose the number of exploratory comparisons. | §8 | — | kept |
| V2-39 | Frozen report and live view, each dated and labeled. | §8 | — | kept |
| RV-02 | Label whose perspective each measure shows. Show the manager's answer and the team average separately. | §7, §11 | Report review | kept |
| RV-03 | Show when the question set changed. | §8 | VMPI stage test | kept |
| V3-15 | Performance, alignment and coverage kept separate. | §7 | Training expected results | new |
| V3-16 | Pair only compatible submitted numeric answers to shared items in the authorized event and round. Explicit mappings for changed scales. | §7, §8 | Pairing tests | new |
| V3-17 | Coverage reported as two numbers: people with at least one valid pair, and the share of eligible items paired. | §7 | Training E1: 1 of 1, and 16 of 18 | new |
| V3-18 | One approved rule set for every audience. One calculation service. | §10, ARCHITECTURE 3 | Same result in queue, detail and report | new |
| V3-27 | Capture the demo's differing priority results as regression cases before consolidating. | kits/training-department/regression | 12 instructors; 4 of 9 paired differ | new. Checked 2026-12-19. Single rule decided (D22, option A): default everywhere, client can change. |
| V3-19 | Show source, direction and size of differences. Explain missing evidence. | §7 | Training expected results | new |
| V3-20 | Gap = self minus observer in the Training example. Magnitude sets the trigger. | kits/training-department | Expected results | new. Threshold decided (D3). |
| TR-11 | A disagreement is a finding to investigate. No winner, and no agreed third rating. | §7 | Must-not list in expected results | new |
| TR-12 | Gap levels 0 / 1 / 2 / 3, evidence gap, and applicability disagreement. | kits/training-department | Expected results | new. Decided (D3). |
| TR-13 | The reviewer picks which items to examine. Critical items and requests always stay visible. | §7 | — | new |
| TR-14 | Shared low scores are recommended, not auto-assigned. | §7 | Expected results 3.3 | new |
| TR-15 | Critical rules: 1 = immediate review, 2 = corrective coaching, N/O = outstanding, N/A = justify. Either side triggers. | §7, kits/training-department | Expected results 5.1 | new |
| TR-16 | Agreement is not success: two 1s are still a problem. | §7 | — | new |
| TR-17 | Assessment-quality analytics: observer patterns, and systemic requests. | §7, P4.7 | Made-up 20-instructor case | new |
| TR-18 | Twelve measures over time (performance, self-perception, alignment and the rest). | kits/training-department `measures` (kind over-time) | — | new |
| TR-19 | Reviewer work queue. | §7, P4.6 | — | new |
| TR-20 | Access by role. Instructors see their own released results. The manager sees all. Leadership sees totals first. The consultant oversees. | kits/training-department `access`, §10 | Role tests | new. Example values approved; client confirms (D15). |
| TR-21 | The consultant monitors continuously after launch. | §15 | — | new |

## Action planning and outcomes

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-40 | Four action sources, mixed in one plan or one action. | §9 | P1.6, P4.2 | kept |
| V2-41 | Flexible timeline, mixed units and presets. Labels follow the schedule. | §9 | — | kept |
| V2-42 | Choose fields, custom fields, approvals, reminders, history and baseline comparison. | §9 | — | kept |
| V2-43 | Wholesale example: 2 hours, 7 days, 3 months. | kits/wholesale-parts | Expected results | kept |
| V2-44 | Close the loop: baseline, target, window and owner. Repeat, compare, review side effects, decide. Done is not the same as improved. | §9 | — | kept |
| PI-04 | Each 30-60-90 action has an owner, due date, outcome, measure, status and evidence. | §9 | — | kept |
| AR-01 | Follow-up measures can differ from the survey score (credits within 48 hours, 6 of 10 then 8 of 10). Small samples show no trend and no cause. | kits/wholesale-parts | Expected results | kept |
| V3-21 | Links run from observation, to finding, to action, to reassessment, to outcome decision. Every decision is kept with its reason. | §9, ARCHITECTURE 2.4 | Training E2 | new |
| V3-22 | Keep apart: completion, target met, and evidence of improvement. A completed action without a new observation is unverified. | §9 | Training E2 | new |
| V3-23 | No measured-change claim without a comparable baseline. | §9 | Training E2 note | new |
| TR-22 | Coaching workspace: separate comments, shared plan, contributing factors, findings, next step, status. | §9 | — | new |
| TR-23 | Acknowledgment while still disagreeing. | §9 | — | new |
| TR-24 | Action owners can be other people (manager, curriculum, facilities, consultant). | §9 | — | new |
| TR-25 | Coaching suggestions are an add-on module (library, rules or AI). The reviewer edits. | §7 | — | new |
| TR-26 | History is saved and archived for past-to-present comparison. | §8, §10 | — | new |

## Architecture, privacy and operations

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| V2-45 | One modular app. Evaluate TS, React, Workers, D1, R2 and versioned JSON. Portable server. | §10 | — | decided (D12): evaluate in Phase 1 |
| V2-46 | Data flow: project, then collection, then submission, then analysis, then finding, then action. | §10, ARCHITECTURE | — | kept |
| V3-24 | Four building blocks with the listed fields. Display order separate from identity. | §10, ARCHITECTURE 2 | Schema review (P1, P2.1) | new |
| V2-47 | Access: separated rights, least privilege, strong sign-in, server checks, small-group checks after filtering, destructive controls kept apart. | §10 | Role and privacy tests | kept |
| V1-11 | Stronger sign-in (for example Access email codes or passkeys). | §10, P2.4 | — | changed. Moved from v1 Phase 4 to Phase 2. |
| V2-48 | Data rights: privacy notice, retention, export and deletion, backups and restore tests, audit, deletion applies to derived reports. | §10, P5.1 | Phase 5 | kept |
| V2-49 | Version control: keep the past, stable ids, new versions for changes in meaning, upgrade previews, safe rollback. | §10 | Rollback test | kept |
| V1-12 | Every result records its template id and version. | §10 | Data test | kept. Baseline lacks it, so legacy results are read as 1.0.0. |
| V3-25 | Legacy: new behavior stays off when settings are missing. Old reports and drafts are kept. Export, reimport and rollback are tested. | §10, P2.11 | Compatibility tests | new |
| V1-13 | Several kits on one deployment, each with its own dashboard view. | §14 (one installation) | Multi-project test | kept |
| V1-14 | Accessibility: WCAG 2.2 AA. | P5.2 | Accessibility audit | kept |
| V1-15 | Manuals and brochures generated from each kit. | P5.3 | — | kept |
| VS-01 | Visual standard: inputs, decision, output and success, shown in diagrams, with the release check. | ARCHITECTURE §8 | First-reader test | kept |
| TR-27 | Privacy rules are per project. A paired observation template shows each side's answers after release. VMPI hides staff answers from the manager. | §10 | Both examples | new |
| V3-26 | Browser storage and role switching in a demo cannot prove access control. | §10 | — | new |

## Added after the plan

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| D29-01 | Clients can use their own AI by API key or by subscription, for the dashboard and analysis. | PLAN §7, ARCHITECTURE 10, P4.10, P4.11 | Tests in ARCHITECTURE 10 | new, 2026-12-22 |
| D29-02 | AI never sees small groups or unreleased answers. Comments and names are off by default. | ARCHITECTURE 10 | Privacy tests through both doors | new, 2026-12-22 |

## The VMPI reference (baseline behavior to keep, in the VMPI example)

| ID | Requirement | Where | Proof | Status |
|---|---|---|---|---|
| BL-01 | Scoring: 6 sections (15/20/20/15/15/15), 2/1/0/0 points, section % then points, total, bands 80/50 on the unrounded number. | kits/vmpi | Tests 1 to 8 | kept. Data extracted 2026-12-19. |
| BL-02 | Caps: an open must-have or a Red role turns Green into Yellow, with reasons. | kits/vmpi `rules` (kind cap) | Tests 4 and 7 | kept |
| BL-03 | Stages: "none" hides C6, F2 and F3 and uses the alternative wording. "new" is scored as "run." | kits/vmpi `stages` | Test 5 | kept |
| BL-04 | Fix order (must-haves, then points lost, then order), top 5, and the "Find out first" prefix for Not sure. | kits/vmpi | Tests 3 and 10 | kept |
| BL-05 | A missing answer blocks the score. | engine | Test 9 | kept |
| BL-06 | Result code VMPI1 with a check digest. It survives email wraps. Staff codes have no name or plan. Notes are never sent. Field limits. | engine (import), ARCHITECTURE §5 | Tests 12 to 14 | kept |
| BL-07 | Official = the newest result from any Service Manager. Staff are numbered by arrival. Managers are shown by name. | kits/vmpi `official` | Dashboard demo | kept |
| BL-08 | Report privacy: lone staff are combined, the last lone response is hidden, tallies under 2 show "Not shown," and the Service Manager name does not leak. | kits/vmpi `privacy` | Report tests (511 combinations) | kept |
| BL-09 | Survey: welcome, 10 to 15 minutes, loop graphic, nine-step table, setup fields, stage-switch clearing, two screens per section, tips, definitions, must-have tag, progress nav, private notes (1,000 characters, no names, plates or VINs), optional unscored time-to-estimate. | kits/vmpi README, "Still to move from the baseline", P2.8 | Phase 2 parity review | kept |
| BL-10 | Results: headings by band, READY stamp, why text, the "official comes from the Service Manager" note, speed, role scores, fixes, change since last time. | kits/vmpi | Phase 2 parity review | kept |
| BL-11 | Value-of-one-point calculator, Exchange note until 2027-01-12, disclaimer. | kits/vmpi `datedPanels` | — | kept |
| BL-12 | Manager action plan: owner (6 options), due date, status. Done does not change the score. | kits/vmpi, §9 | — | kept |
| BL-13 | Retake keeps history and plan. Start over asks for confirmation. Restore from a pasted code. | engine | — | kept |
| BL-14 | Online send: store link prefill, sent/changed banner, 20-second timeout, copy/email fallback. | §6 | — | kept |
| BL-15 | Accessibility in the baseline: live announcer, focus on headings, 44 to 48 px targets, light and dark, reduced motion. | P5.2 | — | kept as the minimum |
| BL-16 | Dashboard: sign-in gate, polling every 30 seconds, store list with link builder, sorting, backup and import, four tabs and their content, print to PDF. | §11 | Phase 3 parity review | kept |
| BL-17 | Server: same-origin POST, JSON only, rate limits (send 300 a day per IP, login 10 per 15 minutes), body size limits, constant-time password check, 12-hour HttpOnly cookie, no-store and nosniff headers. | §10 (kept as a floor) | Outside checks DOC-02 | kept |
| BL-18 | Tracker grouping key (uppercase, letters and digits, no leading zeros), compare and team summary rules. | §11 | — | kept |
| BL-19 | Demo sets: three generated dealers (seed 20261203) and the Sample Motors / Example Motors dashboard demo. | kits/vmpi/expected-results.md | Parity | kept. Corrects "three demo dealers": they are in `mockup.mjs`, not `tests.js`. |
| RV-04 | Five first prototype tests (stage change, unscored, 1-2-1 report, rule change, unsupported recommendation). | P1.9 | Phase 1 | kept |

## What was not carried forward, and why
- **The fixed engine rule "any Red role blocks Green."** It is now a switchable cap in the VMPI template. Changed, not dropped.
- **The fixed "anchor role."** It is now an optional "official perspective" setting. Changed, not dropped.
- **The plain overall average in the Training instruments.** It is not used for the comparison, because it hides differences (TR-11). It can still be shown as a descriptive figure where the client wants it.
- **The single critical rule in the Training instruments** ("a 1 on a critical item means follow-up"). It is replaced by the fuller rule set TR-15, as Ricardo chose on 2026-12-16.

- **Paper forms, fillable PDFs and returned-form reading** (V2-20, BR-10). Removed by Ricardo on 2026-12-19 (D20).

Nothing else from the sources was dropped.
