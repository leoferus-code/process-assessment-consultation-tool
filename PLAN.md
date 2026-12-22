# PACT v3: Process Assessment and Consultation Tool

**Project plan, version 3. December 19, 2026.**
Owner: Ricardo Gomez. Status: proposed scope, planning only. No engineering or deployment is approved.

This plan stands alone. It replaces:
- `PLAN.md` version 1 (December 5), now in `pact-private-archive/docs/history/2026-12-05 PLAN v1.md`
- the PACT v2 plan (December 14), kept in Google Drive

It brings together every PACT file in Google Drive and every relevant file in this repository:
- plan version 1 and the first brief
- the v1 pitch, the Phase 1 plan and the VMPI review
- the v2 plan, its draft, the visuals and the visual standard
- the LinkedIn article
- the Training Department discovery and its two instruments
- the v3 brief
- the frozen baseline code

Section 15 lists every source, and `docs/v3/TRACEABILITY.md` traces each requirement.

**Companion documents:**
- `docs/v3/ROADMAP.md`: work packages, dependencies, gates and estimates for each phase
- `docs/v3/ARCHITECTURE.md`: the shared data model and services
- `docs/v3/TRACEABILITY.md`: every earlier requirement, where it lives now, and how it is tested
- `docs/v3/CHANGES-v2-to-v3.md`: what changed and why
- `docs/v3/DECISIONS.md`: decisions made and decisions still open
- `docs/v3/MODULARITY.md`: the five rules that keep the engine topic-free, and how to measure them (`npm run check:modularity`)

**Saved examples.** Each implementation built so far is kept in `kits/` as a working example that can be shown, started from and reloaded later. Ricardo decided this on December 19, 2026 (decision D9). See section 12 and `kits/README.md`.

**Scope decision.** On December 19, 2026, Ricardo chose to plan for the **full v3 platform**, not a smaller pilot slice (decision D2). The roadmap still delivers it in five phases, each with its own review gate.

---

## 1. What PACT is

PACT helps a client turn a question into a decision, put the decision into practice, and check whether things got better.

- A first-time owner can do this visually.
- A specialist can bring a custom agent, a GitHub project, or a coded extension.
- They all work on the same project.

**Example.** A parts director asks, "Where do returns get stuck, and what should we try first?"
- She imports a checklist, adds the returns procedure, and asks staff about handoffs.
- PACT shows which answers support a finding, and which facts are still missing.
- She assigns a queue review today, checks unresolved cases next week, and measures results next quarter.
- Another client uses their own copy of PACT, made from the same engine, to gather anonymous onboarding comments without scoring anyone.

**Second example.** A manager observes an instructor, and the instructor rates themselves.
- Each answers alone. Neither sees the other's answers before both submit.
- PACT shows where they agree, where they differ, and in which direction.
- They talk about the differences, agree on a next step, and check it at the next observation.

### The three parts, plus shared services
- **Build:** the owner controls projects, modules, templates, knowledge, questions, analysis, appearance, dashboards, publishing, access and settings.
- **Collect:** people contribute on their phones, or through an interview, observation, checklist, file or data import.
- **Discover:** authorized users examine evidence, compare results, produce reports, plan actions and measure follow-up. The client decides what counts as success.
- **Shared services:** data, permissions, privacy, version history, automation, backups and recovery, used by all three parts.

### Three functions a project can switch on
These are optional. A project can use one, two or all three.
1. **Assessment:** collect independent, comparable information.
2. **Consultation:** investigate findings, coach, and give support.
3. **Continuous improvement:** measure progress, and find opportunities across the organization over time.

---

## 2. Topic independence: the central rule

PACT supports assessment and consultation **on any subject**. No reference project sets the default experience.

**What belongs where:**
- **Shared platform (the engine):** versioning, permissions, validation, configurable collection, analysis, evidence links and history.
- **Project or reusable template (in `kits/`):** subject, terminology, roles, forms, instruments, comparison policies, scoring, decision rules, views and follow-up.
- **Example or test case:** made-up submissions, concrete thresholds, scenarios and expected results.

**What this means in practice:**
- VMPI, Wholesale Parts and Training are **examples**. Each is one template.
- There is no "Training mode," no department-specific authoring path, and no single required assessment sequence.
- Shared requirements are written in neutral words: "perspective," "subject," "reviewer," "item." The template supplies words such as "manager," "instructor," "technician" or "store."
- No client names or topic words appear in the engine. A word check enforces this.
- Older wording about a "Training method" means **one optional way to start: from an existing instrument.**

**Acceptance test for topic independence:**
1. An owner builds a project on a subject PACT has never seen, from a blank definition.
2. They collect anonymous comments once, and report themes. The project uses no profession-specific roles, no number scales, no paired records and no action plans.
3. They then build a separate project with several perspectives and follow-up.
4. Switching between the projects shows no leftover wording, rules or private data.
5. Neither project needs a change to the shared application.

**Modularity contract (approved, D23).** Five rules keep this true as the platform grows: one shape for every template, rules written as data, topic words as values not field names, an engine that never checks which template is running, and new abilities added as neutral parts tested against every kit. See `docs/v3/MODULARITY.md`. `npm run check:modularity` measures it; zero problems is the pass mark.

---

## 3. Boundaries and hard rules

1. **Ricardo leads this project.** The code is free for everyone under the Apache License 2.0 (D26). Client-specific information is never public; it lives in a separate private repository (D27).
2. **The VMPI tool is frozen.** Never edit, rebuild or redeploy anything in the VMPI tool's source folder (its path is in `AGENTS.md`). Never touch its Cloudflare Worker `check`, its D1 database `vmpi-readiness`, or check.vmpireadiness.workers.dev. Reading is fine.
3. **`pact-private-archive/baseline/` is frozen.** It is a reference copy of the VMPI source from December 5, 2026. Never edit it, and never deploy from it. Its deploy settings were removed on purpose.
4. **Own names everywhere.** PACT uses its own Worker, database, address, credentials and deployment targets. Proposed sandbox names: `pact-sandbox` and `pact-sandbox-db` (open decision D10).
5. **No client words in the engine.** Client branding and domain terms live only in templates in `kits/`.
6. **Client builds stay private** (D28). Anything specific to one client lives only in the private repository, never on any branch of the public one. The public repository holds the engine, neutral examples, plans and the wiki. `npm run check:privacy` checks this.
7. **No secrets in git** or in templates. Passwords and API tokens never go in the repository. Each owner sets their own.
8. **Smallest permissions.** When signing in to Cloudflare or GitHub, ask only for what the task needs.
9. **Made-up data only** for design and testing.
10. **AI is optional throughout.** Every essential workflow, calculation and decision works with AI turned off.
11. **VMPI is a usable example.** It contains no client data, so it can be shown and reused as an example (decision D19, 2026-12-19).

---

## 4. One engine, many independent copies (decision D25)

**How PACT is shared.**
- **One repository holds the engine.** All maintenance, upgrades and fixes happen there, and only there.
- **Each project or client gets its own copy,** made from the engine plus a template. A copy has its own web address, its own database and its own owner.
- **A copy stands alone.** It keeps working if every other copy is deleted, and no copy can see another's data.
- **The owner of a copy controls it fully.** That may be a client, with no access for Ricardo. Ricardo controls only the engine repository and his own copies.
- **Copies are told about changes, never changed from outside.** Each release of the engine has a version number and plain-language notes: what changed, whether it is a security fix, and whether it changes any results. A copy's dashboard shows "update available" to its administrator. The administrator chooses to update now, later, or not at all.
- **Updating is one step,** with a backup first and a way back. Old results keep their original versions.
- **The update check sends nothing about the copy** to Ricardo or anyone else. It only reads the public list of releases. The owner can switch it off.
- **Clients customize through templates and extensions,** not by editing the engine. That keeps every copy able to take updates cleanly (`docs/v3/MODULARITY.md`).

## 4a. Choose where each copy runs

**Every client chooses one of three ways to host their copy.** All three use the same engine and the same templates, and get the same updates. Moving between them later is supported (see the migration test below).
1. **Self-hosted.** The client runs the copy on their own computer or server. Nothing depends on Ricardo or on any outside service.
2. **Hosted by Ricardo.** Ricardo runs a separate copy for the client in his own account. It is still that client's copy, with its own database and address. The client still decides on updates, and Ricardo applies them.
3. **The client's own cloud account,** such as Cloudflare. The client owns the account and the bill.

Rules that hold in all three:
- **The engine never assumes one host.** Anything host-specific (database, files, sign-in, scheduled work) sits behind a swappable connection.
- **Self-hosted copies may have no internet.** They can still learn about updates from the release list by email or by downloading the release notes, and they can be updated from a downloaded release package.
- **When Ricardo hosts,** he holds the client's data. That needs a written hosting agreement covering privacy, backups, security and who can see what (D26).
- **A copy Ricardo hosts can be temporary (D44).** It has an agreed end date. The client gets their results, confirms them, and then the site is removed. Each client has a separate site. Details: `docs/v3/phase-1/SPEC-hosting-and-updates.md`, section 5a.


- **Cloudflare is the first hosted option.** Business rules stay independent of the host.
- **Swappable connections** for the database, file storage, sign-in, scheduled work and AI.
- **A portable package** for a laptop, home lab, company server or compatible cloud host. A container can make server installs simpler. A local launcher is the goal for owners who want a guided desktop setup.
- **Migration test:** move made-up data between Cloudflare and a local install. After restore, check the project definitions, responses, source files, permissions and calculations. Credentials are reconnected at the destination. Document what each provider cannot do.
- **Laptop-only installs** need a reachable network path before other people can respond. Default to private local access, and explain availability before publishing.

### Installation steps
1. Download PACT, or create a personal copy.
2. Open the setup wizard.
3. Connect a hosting account, or choose this device or a self-managed server.
4. Connect the client's own AI, or continue with rules only: an API key, a model on their own server, or the AI app they already subscribe to (D29). Check that the provider supports the integration. Explain data sharing and possible charges before turning it on.
5. Create an administrator account.
6. Choose a starter template, or start blank.
7. Publish after checking access, audience and the preview.

The first install includes a readiness check, an explanation of costs, and a private preview. A personal GitHub copy and a downloadable release package both work. Owners can change providers later without rebuilding their projects.

**Deployment model (D11, refined by D25):** each copy runs in its owner's own account. The recommended pattern is one copy per client or project. Ricardo hosting a separate copy for a client is supported (section 4a). A shared service, where many clients sign up to one installation with accounts and billing, is much more work, and stays out of scope until decided.

---

## 5. Build: four ways to start, three ways to work

### Ways to start a project
- **Blank project.**
- **Reusable template.**
- **Guided interview** with an agent.
- **Start with an existing assessment (new in v3).** The owner brings a survey, checklist, policy or rubric, plus the decision they want to make, who takes part, and what success looks like.

**Start with an existing assessment:**
- PACT shows three things apart: the **source wording**, kept exactly as written; the **settings it suggests**; and the **questions still open**.
- Each suggestion sits beside the source text it came from. The owner can edit or reject each one.
- There is a **manual mapping path** that needs no AI. AI suggestions are optional.
- The owner must confirm anything unclear: scales, access rules and publishing.
- The source maps onto the seven wizard steps below. Fields that do not map are listed as unresolved.
- The option is offered after a project is created, or from a template.

### Three ways to work on the same project
- **Visual wizard.** Prebuilt components, settings, sample records, and publish. No code, chat or GitHub needed.
- **Custom agent (the Kit Builder).** Describe the goal and provide documents. The agent proposes a project, and shows changes, open questions, a sample dashboard and privacy checks before approval. It runs in Claude Code inside this repository to start.
- **GitHub.** Start from a template repository, edit the project definition and extensions, run validation, and deploy on your own. A private copy is supported.

All three read and write **the same versioned project definition.**
- A client can start in conversation, refine the dashboard visually, and have a developer extend it from GitHub.
- Custom settings survive every round trip.
- Edits made at the same time are flagged for review.
- Credentials, raw responses and private documents never go into a shared template.

### The seven-step project wizard
The installer creates the environment. The wizard prepares the first collection.

1. **Purpose.** Topic, decision and intended outcome. The client's wording, identity, logo, colors, contact and disclaimer.
2. **Audience.** The unit being studied, teams, roles, stages, perspectives, named or anonymous participation, any official perspective, and who can see what.
3. **Knowledge.** Policies, procedures, manuals, best practices, research, process maps and the owner's experience. Each has a date, access level and approval status. Map steps and handoffs where useful.
4. **Questions.** Write, import or generate questions from chosen sources. Accept, edit or discard each suggestion. Set sections, order, answer options, branching, stage variants, scope variants, required fields, definitions, tips, evidence rules and linked fixes. Mark items as shared by all perspectives, or for one role only.
5. **Analysis.** Choose one or more analysis briefs. Set optional weights, sub-scores, color bands, must-have conditions, critical items, comparison rules and exceptions. Preview each rule's effect on a sample answer.
6. **Dashboard.** Cards, layout, filters, audiences, report formats, feedback and action templates. Preview each audience separately.
7. **Preview and publish.** Simulate different respondents, sparse groups, and good, borderline and poor results where scoring applies. Simulate paired, partial and missing cases where comparison applies. Check phone and shared-report previews. Show the modules turned on, permissions, changes, open issues and a rollback option. The owner approves the questions, rules and release.

**Checks the wizard runs (errors appear next to the setting that caused them):**
- Ids are unique. Every role a question names exists, and every role owns at least one item where roles apply.
- Branches can be reached. Every stage has its wording.
- Every must-have and every critical item has a fix or review rule.
- Scores stay in range, and weights add up to 100% where weights are used.
- Simulated respondents reach every result band where scoring applies.
- Wording stays below a set reading level, with no unsupported claims, banned phrases, or requests for unneeded personal information.
- Comparison settings are complete: shared items, release point, matching rule, aggregation rule for several observers, and privacy floor.
- An accessible alternative is offered wherever drag-and-drop is used.

### Module library and templates
- Tested components can be turned on with a click. Each one states what it needs, its settings, permissions, outputs, supported versions and compatible views. Dependencies show before installation.
- When a component is disabled or replaced, PACT explains which reports are affected, and keeps historical results.
- **Templates** can package modules, questions, approved reusable content, rubrics, dashboards, reports and action playbooks. They can be duplicated, customized, exported and shared without respondents, private assignments, secrets, live access grants or credentials. Private source material is included only with explicit permission.
- Example template subjects: employee engagement, leadership development, training needs, customer experience, operational efficiency, change readiness, process adoption, instructor observation.
- A template catalog is a separate decision from the core requirements.

### Customization by coding agents
- PACT launches with a catalog of tested components.
- Extensions declare their inputs, outputs, permissions and compatible versions.
- When a catalog component falls short, a coding agent can build an isolated extension against made-up data. Example: a returns-aging chart based on a client's categories.
- Before installation, an extension needs tests, a change preview, a permission review, approval and a rollback path.
- Custom work stays separate from the shared application, so upgrades stay manageable.

---

## 6. Collect: make taking part simple

### Ways to collect
- Surveys, interviews, self-assessments, audits, observations, checklists, open feedback, recurring checks, attachments and spreadsheet imports.
- Answer types: choice, rating, number, date, checklist and free text.
- Delivery: web Send, with email as the fallback.
- Paper forms are out of scope (Ricardo, 2026-12-19). Reports can still be printed or saved as PDF.
- **Imports** preview the field mapping, duplicates, invalid rows and source dates before anything is saved.

### The respondent experience
- People open a scoped, revocable collection link. Known details are filled in for them to confirm.
- Beside Start, PACT explains the purpose, time needed, who will see the answers, how long they are kept, and who receives them.
- People see only relevant questions, with clear answer meanings, section counts and overall progress.
- Drafts can resume on the same device where allowed. Where a project allows it, drafts can also resume on another device after sign-in. Drafts can be cleared on a shared device.
- People review their answers and tap Send. PACT confirms delivery, and offers recovery after a failed send.
- Private notes stay on the device. Optional feedback can appear after sending.
- PACT never promises anonymity when the details collected would identify a person.

### What every answer keeps
- The stable question id, the published project version, the questions shown, and the answer value.
- **A missing reason when there is no value.** These stay distinct: not sure, skipped, unanswered, not observed, not applicable, and hidden.
- In VMPI, "Not sure" means the person does not know. It is never counted as disagreement.
- Evidence, such as notes, photos or files, is stored separately, with its own permissions.

### Several perspectives on one subject (new in v3)
Any project can turn this on. A one-source project ignores it.
- **Independent forms.** Each perspective fills in its own form. Items can be **shared** by all perspectives, or **role-only**.
- **Hidden until release.** Submissions stay independent until the project's set release point.
- **Optional order.** A project can require one perspective to submit and lock first.
- **Observation scope.** The first perspective can set the scope, such as a date range, a session, or "classroom only." The next perspective sees that scope, so both rate the same thing. Items outside the scope are hidden, and a record of what was left out is kept.
- **Invitations.** PACT generates the personalized link and an email draft. A person presses Send. Nothing is sent automatically unless a project explicitly allows it.
- **Evidence rules by rating.** A project can require evidence for certain ratings, the same way for every perspective.
- **Support requests.** Where turned on, the person being assessed can raise a request from any item, for example for equipment, help, resources or an investigation. Each request becomes a tracked work item with an owner and status. The requester can see it was received, assigned, approved, declined or completed.
- **Several observers** can assess the same subject. Each observer's submission stays separate. The project must state how they combine. There is no silent default.

### Single-source, qualitative and anonymous collection stays first-class
- A project can collect from one source only, with no scoring, no pairing and no follow-up.
- Anonymous records are never matched across rounds, and identities are never rebuilt from them.

---

## 7. Discover: decide what matters

Every project has an editable **analysis brief**. The client says what decision they face, which evidence counts, and what would justify action. Discover applies that brief to the data they select. The owner can inspect the math, challenge the interpretation, and approve the next step.

Owners can use **descriptive reporting alone**, or turn on comparisons, consultation, actions and outcome checks independently, where the data allows.

### Three controls above the dashboard
- **What are we trying to decide?** Choose or edit an analysis brief.
- **Which data should we use?** One collection, several, all permitted history, or a date range. Add filters.
- **What should we compare?** Add named groups, periods, perspectives or measures. Preview who and what qualifies before running.

Dashboard cards can be moved. Each finding opens its supporting numbers, the client rule that applied, source material, uncertainties and any draft action. Owners can save a comparison, rerun it with new data, or reopen an exact past result.

### Design a dashboard for the reader
- Start with a recommended layout. Add, remove, resize, reorder and configure cards. For each card, choose the measure, grouping, date window, filter, threshold, label and audience. Save several layouts per project.
- **Overview:** participation, counts, scorecards, sub-scores, heatmaps and progress.
- **Investigation:** trends, comparisons, perception gaps, alignment, coverage, themes, sentiment where suitable, handoff maps and possible contributing factors. Hypotheses are labeled, and counterevidence is shown.
- **Decisions:** findings, approved guidance, recommendations, coaching, follow-up questions, action status and reassessment.
- **Communication:** executive summaries, team reports, authorized individual results, printable and PDF reports, data exports, and optional scheduled delivery to approved recipients. Preview exactly what each audience will receive.
- **Work queue (new in v3):** for each reviewer, their open tasks. Examples: drafts in progress, invitations not yet sent, overdue responses, critical findings, open support requests, overdue actions and follow-ups due.

A reader should be able to ask: what happened, where, what might explain it, what to try, and whether it helped. A qualitative project can hide all scores, thresholds and official-role labels.

### One dashboard, two responsible decisions (made-up wholesale parts example)
Overall performance is 72%. Returns is at 43%, delivery at 61% and ordering at 82%. Management scored 84% and staff 59%. Participation was 24 of 28.

- **Client A wants to fix the weakest process.** Their rubric flags areas below 50%, with at least ten valid responses per area. Returns is the only area below 50%. Discover checks the returns response count before flagging it. Overall participation alone cannot prove that count. Once confirmed, PACT proposes reviewing a sample of returns against the approved procedure.
- **Client B wants to settle disagreement before changing a process.** Their rubric calls for discussion when two comparable groups differ by at least 15 points. The gap is 25 points. Check group sizes, question overlap and scoring first. If eligible, suggest a facilitated review of the questions with the largest gaps. The overall gap cannot prove that returns caused the disagreement.

The same evidence can support different priorities, and the client can run both briefs side by side. A change card that says "+8%" needs a baseline, dates and units. Until those exist, it shows "Change unavailable." A valid change between two periods still does not prove a lasting trend.

### Performance, alignment and coverage (new in v3)
Where a project compares perspectives, three measures stay separate.
- **Performance:** how a rating compares with the client's standard.
- **Alignment:** how far apart perspectives are, and in which direction.
- **Coverage:** two separate numbers. The first is the share of people with at least one valid pair. The second is the share of eligible items that were paired. One valid pair does not prove complete coverage.

**Rules for comparing:**
- Pair only compatible, submitted, numeric answers to shared items, in the authorized event and round.
- Never match by display name or list position. Ambiguous duplicates go to a person for review.
- Changed scales or versions need an explicit mapping.
- An average of two different ratings is never shown on its own as the result, because it hides the difference.
- Show the source, direction and size of each difference where it means something.
- Explain why a pair was left out, without showing private content.
- **Agreement is not success.** Two perspectives that both rate a 1 still show a serious problem.
- **No forced agreement.** Original ratings are kept permanently. A disagreement is a finding to investigate. It needs no winner and no agreed third rating.
- The reviewer can choose which differences to examine. Critical items and support requests always stay visible and traceable.
- Shared low ratings are **recommended** for development, not automatically assigned.
- A critical concern from **any** perspective starts a review.
- Results are released only by an authorized person, at the project's release point.
- A person can acknowledge that a discussion happened and still record that they disagree.

### Checking the assessment itself (new in v3)
PACT should be able to find problems with the assessment process, not only with the people being assessed.
- Example: if 20 people consistently disagree with one observer on the same item, that observer's scoring, or the standard, deserves review.
- Many similar support requests across places can point to a problem in the organization, such as equipment, facilities or curriculum, not in a person.

### Levels of assistance
- **Rules only.** PACT calculates the measures, applies the rubrics, and shows approved guidance. No model is needed.
- **Analyst agent.** A client-chosen agent suggests comparisons, summarizes permitted comments, and spots patterns. PACT does the math. Exploratory findings appear apart from pre-chosen tests.
- **Consultation agent.** Given approved findings and knowledge, it drafts options, references, expected outcomes and trade-offs. Proposed priorities stay drafts until approved.
- A client can turn on either agent, both, or neither.
- A client with no rubric can start with a question. The agent proposes a rubric and shows how it would classify examples. Without approval, the analysis is labeled exploratory, with no pass or fail judgments.
- **Every finding shows** an observation, evidence, interpretation, limits and a proposed next step. If evidence is weak, PACT recommends what to collect next. If the model is unavailable, the numbers and rules still work.
- Analysis agents stay separate from coding agents. Each is limited to its project and permissions.

### Bring your own AI (D29)
PACT does the math. The client's own AI explains it, on the client's own account.
- **Door 1, AI inside PACT.** The client adds an API key, or uses a model on their own server. "Explain this" drafts summaries, themes, questions and next steps. A person accepts, edits or rejects each one.
- **Door 2, PACT inside their AI app.** A subscription cannot be used as a key. Instead, the client connects PACT to the AI app they already pay for, and asks questions there. Read-only to start.
- **Always:** small groups and unreleased answers are never sent. Comments and names stay off until the owner turns them on. The owner sees what would be sent, sets a spending limit, and can disconnect at any time.
- When Ricardo hosts a copy, the AI account must be the client's own and billed to them.
- Design and tests: `docs/v3/ARCHITECTURE.md`, section 10.

- **Coaching suggestions** (recommended questions and development activities) are an add-on module. They can come from an approved knowledge library, rules, optional AI, or a mix. The reviewer keeps editorial control.

### Specialist helpers and knowledge
- Optional helpers: a researcher to organize references, an assessment designer to draft questions, an analyst to examine patterns, a consultant to develop options, a planner to propose tasks, and a reviewer to challenge unsupported conclusions. The builder handles configuration or authorized code changes separately.
- Knowledge-based guidance can also use an approved lookup table, without sending anything to a model.
- **Example:** 68% of valid responses say returns sometimes take more than 48 hours, and an approved procedure sets 48 hours. Cite the question, the response count and the procedure section. Unclear ownership is a hypothesis to investigate. A daily queue review is one possible fix. A financial brief asks for real volumes, costs and processing times before estimating savings.

### Build the brief without writing a prompt
Guided questions, a starter rubric, document import, or a conversation with an agent. PACT shows the resulting settings for confirmation.
1. **Purpose.** What decision will this inform? Who will read it?
2. **Measures.** Each measure, denominator, scale, weighting and direction of improvement. How to treat not sure, missing, not observed and not applicable answers.
3. **Evidence.** Approved, dated sources. Whether outside sources are allowed. Flag conflicting or expired guidance.
4. **Rubric.** Thresholds, minimum sample sizes, comparison groups and perspectives, gap levels, trend rules, priorities and tie-breaking. Every rule is explained in everyday words, with a preview.
5. **Limits.** Privacy floors, forbidden conclusions, exclusions, what data may leave the installation, and when a person must review a result. Organization-wide protections apply even if a project asks for less.
6. **Output.** Findings, themes, charts, recommendations, follow-up questions, action plans, or a mix. Who approves publication.

The approved brief is saved as a version. Owners can test changes against the same data without overwriting earlier results.

---

## 8. Select data and compare collections

- **Keeping and selecting are separate.** A client can run a single assessment with no history, or keep several rounds under a stated retention policy. PACT explains what will be kept before collection. Records are never silently deleted when views change.
- **Scope:** one round, chosen rounds, combined responses, all authorized records, or a date range with a time zone. Narrow by location, team, role, perspective, stage, question, answer, topic or source. Show included and excluded counts, with reasons. Allowed drill-down never bypasses privacy rules.
- **As many comparison groups as needed.** Each group has its own filters. Compare each with a baseline, compare all pairs, or compare chosen pairs. Time, location and role can cross in one view. Use a matrix for many groups.
- **Comparison types:** one-to-one (one subject, two perspectives), one-to-many (one subject, several observers), and group to group.
- **Fair comparison.** Detect overlapping groups and repeat submissions. Let the owner choose one response per person per period, or all attempts, where identity allows. Never imply anonymous respondents are the same people across rounds. Keep response-weighted totals apart from equally weighted locations. Explain incompatible measures before combining them. Hide small groups, and results that would reveal them by subtraction, including in agent output and exports.
- **Version changes.** The VMPI review found 30 questions before rollout and 33 after 90 days. Offer a comparison on the shared, equivalent questions, and show the three extra items separately. Keep the original official scores.
- **Many exploratory comparisons.** Disclose how many were examined, and do not present chance patterns as confirmed findings.
- **Two ways to save.** A **frozen report** records the data selection, the question and brief versions, calculation settings, sources and approved narrative, subject to retention and deletion rules. A **live view** refreshes when new data arrives. Each shows its date and label.

---

## 9. Action planning and closing the loop

Start a blank plan in Build, or choose **Create action plan** from one or more findings. The client controls the actions, schedule, fields and review process. Any of these sources can mix in one plan, even within one action:
- **A library.** Single ready-made actions, or a whole playbook. Edit any item, and save client templates without private assignments or records.
- **An agent.** Draft, refine, split into tasks, or suggest milestones and measures, following the client's brief, sources and guardrails. Each suggestion shows its reasoning and proposed changes. The user accepts, edits or rejects each one, without overwriting earlier work.
- **Writing your own.** Type or paste actions, duplicate tasks, and arrange them in any order. The whole workflow works without AI.
- **Importing existing work.** CSV, Excel, or an exported PACT plan. Map columns to standard or custom fields, preview dates and assignments, resolve duplicates, and choose which rows to add or update before saving.

**Timeline.** Add, rename, reorder or remove milestones. Use exact dates, time since a chosen event, recurring check-ins, or an unscheduled list. Mix hours, days, weeks, months and years. Presets include 30-60-90 days, 2-12-24 hours and 1-2-3 years, all editable. Preview deadlines before applying. Dashboard labels follow the client's schedule. Cadence, such as quarterly observations, is set by the client, with completion targets the client can monitor.

**What to track.** Owner, priority, dependencies, status, due date, expected outcome, success measure, evidence, reviewer and follow-up. Owners can be people other than the person assessed, such as a manager, a curriculum team, facilities, or a consultant. Custom fields, approval steps and reminders are supported. Each action's origin and linked findings stay visible. Authorized users can revise the plan, review its history, and compare follow-up with the baseline.

**Coaching workspace (where turned on).** Each perspective keeps its own comments. There is a shared action plan, a list of possible contributing factors, discussion findings, an agreed next step, and a discussion status. Both original ratings stay intact.

**Wholesale example.** Import the returns checklist, pick a standard queue review from the library, type the local escalation rule, and ask an agent to suggest a way to measure progress. Review the queue in two hours, check unresolved cases in seven days, and reassess after three months.

### The evidence chain (strengthened in v3)
- Each finding links to its source evidence. Each action records an owner, due date, baseline, target, measurement window and reviewer.
- A reassessment links a new collection back to the original finding.
- At the checkpoint, repeat the relevant collection or import outcomes. Compare compatible results, review side effects, and decide whether to continue, adjust or stop.
- **Three things are kept apart:** the action was completed; the target was met; there is evidence of improvement.
- A completed action with no new observation stays **outcome unverified.**
- A later report cannot claim a measured change on something the baseline did not record.
- Every review decision is kept with its reason, from the first observation to the outcome decision.

---

## 10. Shared architecture, privacy and operations

Full detail is in `docs/v3/ARCHITECTURE.md`.

**Starting design (to be reviewed in Phase 1):**
- One modular application.
- Evaluate TypeScript and React for the interfaces.
- Versioned JSON for project definitions and templates.
- Cloudflare Workers for the first hosted service, D1 for records, and R2 for documents.
- Scoring, comparison and reporting are independent of provider code. A portable server with a local database and file storage is tested against the same behavior.

**Four shared building blocks (new in v3; reuse existing parts where possible, subject to schema review):**
1. **Project definition:** source version, item ids, wording, rating descriptions, roles and perspectives, comparison policy, visibility, approved rules and template version. Display order is separate from identity.
2. **Collection and submission:** project, event, round, authorized subject or group, respondent role, definition version, submission state and timestamp. Each answer has an item id, a value or a missing reason, and separately permissioned evidence.
3. **Comparison:** eligible submissions, the selection, method, direction, threshold, exclusions and rule version. An explicit aggregation policy for several observers. Group privacy rules apply before any result is released.
4. **Finding and action:** source evidence, owner, due date, baseline, target, measurement window and reviewer. Reassessments link to the original finding. Every review decision and reason is kept.

**One calculation service** is used by the queue, detail views, reports, exports, proposed actions and AI summaries. Results are reproducible, and each shows its reasons and denominators.

**Access.**
- Separate permissions for administration, project editing, analysis, respondent entry, report viewing, action ownership and reviewing.
- Grant the least access needed. Strong sign-in for privileged users.
- The server checks project, audience, subject, release state and group restrictions before anything reaches a browser, agent or export.
- Small groups are checked again after filtering and across totals.
- Leadership sees totals first, and drills down only where permitted.
- Backups and destructive controls stay away from everyday navigation. Destructive actions need confirmation, and admin changes are recorded.
- A browser-only demo with role switching cannot prove production access control.

**Privacy rules are project settings, never one global rule.**
- VMPI's template: managers give a name and staff give only a role. Group views need at least 2 people. One staff member's answers are never shown to their manager.
- An observation template can show each perspective's answers to the other after release, because both people are named by design.

**Data rights and recovery.**
- A privacy notice for each project. Retention settings. Authorized export and deletion. Protected backups and restore tests.
- An audit history with as little personal data as possible.
- Deletion policies also apply to derived reports and expired backups.
- Imports and submissions are validated. Repeated requests are limited. Links can be revoked.
- A setup check explains, in plain words, missing requirements, connectivity, backup health and recovery steps.

**Version control.**
- Past definitions and scores are kept. Wording corrections keep their stable ids.
- Changes to meaning, points, questions, scales or audience create a new version, and broken comparisons are flagged.
- Every result records its template id and version. VMPI results from before this project are treated as VMPI version 1.
- Upgrades are previewed. Back up before migrating, and test a restore before rollout.
- Rolling back a configuration keeps later submissions and their original version links.
- **Legacy definitions:** new behavior stays off when its settings are absent. Old reports and drafts are kept. Export, reimport and rollback are tested against the original version.

---

## 11. What the VMPI reference teaches us

VMPI is one template. Its rules apply only to it.

**What was reviewed.**
- The read-only review opened the live survey at 390 × 844 and visited the four views of the private desktop dashboard. Survey tests used made-up details and stopped before submission. No live records changed.
- Delivery, printed output, backup recovery, full accessibility, scoring parity and server-side enforcement still need their own tests in PACT.

**Behavior to keep in the VMPI template.**
- The survey explains a 10 to 15 minute commitment, a process loop, answer meanings, save-and-resume, personal notes and an explicit Send.
- It asks for store name, dealer code, city and state, video platform, role and stage. The visibility summary comes before participation.
- Store details and the nine-step process belong to this template only.

**Question counts by stage (Technician held constant):**
- Leadership and ownership: 5 before rollout, 5 after 90 days.
- Advisor and customer: 7 and 7.
- Technician and video quality: 5 and 6.
- Parts and estimate: 5 and 5.
- Tools, consent and authorization: 5 and 5.
- Measurement and coaching: 3 and 5.
- **Total: 30 and 33.** The middle stage, under 90 days, is tested too.

**VMPI rules (template settings, not engine rules):**
- Seven participation roles, section weights, role scores, the speed-to-estimate measure, action owners, due dates and status.
- The process diagram, the value-of-one-point calculator, dated guidance, tips, metrics and fixes are all configurable.
- Managers give names, and staff give roles. The newest Service Manager result is the official score.
- Green from 80, Yellow from 50, Red below 50. An open must-have or any Red role keeps the color at Yellow.
- "Not sure" means a knowledge gap, never disagreement.
- Results store question ids and values only, so wording changes don't break old results.

**The four dashboard views to keep:**
1. **Service department:** separates the official perspective from team averages.
2. **Individual results:** needs explicit owner-level permission.
3. **Compare people:** shows stage, version and question differences.
4. **Dealer reports:** printable management, technician, advisor and parts views. Small staff groups are combined where suitable, a lone remaining response is hidden, and staff question tallies under two are suppressed. The separately identified official manager is shown where permitted. Stronger client privacy settings are tested too.

The store list shows the official result, weakest area, open requirements, participation and change.

**What must move out of the code into the VMPI template:** section tips, the nine-step loop diagram, metric definitions, the Exchange note and its date, the value-of-one-point calculator, action plan owners, role group names, the send-to address, the single speed meter, the fixed "Red role blocks Green" rule, and words such as store, dealer, technician, advisor and Service Manager.

---

## 12. Saved examples: demos and starting points

The platform is topic-neutral. The setups built so far are kept as **working examples** (decision D9). Each one is a template in `kits/`, with made-up demo data, expected results, a changelog, and a "how to start from this" guide. Each one can be:
- **demonstrated** with its demo data
- **started from** by copying it to a new folder and changing the copy
- **reloaded later** at any saved version

None of them changes the engine, and none is the default. The catalog and the rules are in `kits/README.md`. To start from one, tell your agent: *"Start a new project from the `<folder>` example in `kits/`. Copy it, then interview me to change it."*

When a new client setup works well, it is saved the same way, with private details removed.

- **VMPI process adoption** (`kits/vmpi/`): section 11. Its data was extracted unchanged from `pact-private-archive/baseline/core.js`.
- **Wholesale Parts operational analysis** (`kits/wholesale-parts/`). A generic demo, with no client and no source documents (D18). It is a skeleton, and its questions are drafted in the Kit Builder interview from general practice.
  - Unit: a dealer's wholesale parts operation.
  - Roles: Parts Director or Manager, Wholesale Manager, General Manager, counter staff, drivers, outside sales representatives, credit and accounts receivable.
  - Sections: leadership and goals; customer accounts and pricing; order taking and accuracy; inventory and fill rate; delivery and logistics; returns, credits and collections.
  - Meters: order fill readiness, and delivery reliability.
  - Process: order, entry, pick, check, deliver, invoice, return or credit, follow-up.
  - Uses both analysis briefs: Client A, the weakest process, and Client B, resolving disagreement. Both run on one collection. Tracks a mixed-source plan through to reassessment.
- **Training perspective comparison** (`kits/training-department/`).
  - The manager and the instructor independently rate the same 18 observable behaviors in 6 areas. 7 of them are critical.
  - The scale is four points, plus "not observed" and "not applicable."
  - The wording and rating descriptions are neutral, written for PACT from a client's two forms. The client's exact wording is kept privately (D27).
  - The sample settings are in `docs/v3/CHANGES-v2-to-v3.md`, section 5. The client approves every threshold.
- **Employee onboarding (anonymous)** (`kits/onboarding-anonymous/`). Collects comments, and optionally ratings, with no required manager score, no traffic lights and no automotive words. Shows a one-time assessment and recurring rounds. Works without pairing or scoring.
- **Blank project on an unfamiliar subject** (`kits/blank-unseen-topic/`): the topic-independence test in section 2.

---

## 13. Delivery roadmap (summary)

Full detail, dependencies and estimates are in `docs/v3/ROADMAP.md`. Every phase ends with a review by Ricardo before the next one starts.

- **Phase 1: Architecture and clickable prototype.** Behavior map, specifications, sample definitions, privacy and versioning design, deployment proposal, and a clickable tour of all three parts. New in v3: prototype "Start with an existing assessment," with time and interventions recorded. Also mock-ups of the perspective-comparison screens.
- **Phase 2: The common foundation.** The four building blocks, validation, modules, permissions and sign-in, versioned submissions, the calculation service, and provider connections. Rebuild VMPI as an isolated template that passes all 14 scoring tests and the report privacy tests, and matches the three generated demo dealers (`pact-private-archive/baseline/online/mockup.mjs`) and the dashboard demo exactly. Prove an unscored project works. Prove the word check passes.
- **Phase 3: Build, collect and explore.** The wizard, the Kit Builder agent, question editor, template and module library, imports, branching, drafts, submissions, dashboard designer, comparisons, simulation and private publishing. The saved examples load as demos. New in v3: manual mapping with optional AI, independent submissions with release points, role previews, and pairing and coverage rules.
- **Phase 4: Knowledge, consultation and action planning.** Approved sources, briefs, optional agents, evidence-linked findings, reports, actions, timelines, reminders and reassessment. New in v3: performance kept apart from alignment, the evidence chain to outcomes, the coaching workspace, support requests, and assessment-quality analytics. Required for the first pilot.
- **Phase 5: Installation, migration and field pilot.** Hosted and self-managed setup, migration, restore, authorization, export, retention, deletion, and accessibility to WCAG 2.2 AA. Release package and guides. Pilot with an independent owner. New in v3: the one-session reuse test, and the three separate readiness results.

**The first pilot includes all five phases.** The sequence only sets the build order.

---

## 14. Release acceptance

Make each example **its own copy, from the same engine version,** without changing the engine.

- **VMPI readiness** reproduces the scoring and stage behavior in section 11. Preview a staff report with one respondent, then two, then filter back to one. Check charts, totals, reports, exports and agent summaries. Rule changes leave earlier reports readable.
- **Wholesale Parts** covers the sections, roles, meters and process in section 12. Run two briefs on one collection, and track a mixed-source plan to reassessment.
- **Training perspective comparison** passes the sample cases in `docs/v3/CHANGES-v2-to-v3.md`, section 5. These include missing evidence, incompatible scales, restricted views, and a completed action whose outcome is still unknown.
- **Employee onboarding** collects comments and ratings without a required manager score, traffic lights or automotive words. It shows a one-time assessment and recurring rounds.
- **Blank unfamiliar subject** passes the topic-independence test in section 2.
- **Isolation:** no copy shows anything from another copy. Within one copy, switching projects shows nothing from another project.
- **Updates:** a copy one version behind shows an update notice, updates in one step with a backup, keeps its results, and can roll back. A copy whose owner declines keeps working.
- **AI off:** every calculation and essential workflow gives identical results with AI turned off. Rejecting a suggestion keeps manual work.
- **Role checks** are repeated after export and restore.

**Owner experience targets. These are not yet validated.**
- Install in under 15 minutes, with hosting ready.
- Create a basic assessment in under 10 minutes, without code.
- An independent owner turns a sample from a client into a reviewable project in one working session. Log the time, corrections, help given, and any code changes.
- Watch the owner add references, change questions, choose analysis, arrange cards, test sample data, publish a private link, explain a recommendation, track actions, and reuse a template.

**Report three results to Ricardo separately:**
1. Can the owner create the project?
2. Can a manager explain a finding and schedule a check?
3. Can leadership tell completed work from proven improvement, without seeing restricted notes?

Then recommend inclusion, revision or deferral, based on the evidence.

---

## 15. Project leadership, records and sources

**Who decides.** Ricardo owns scope, publication and release decisions.

**Who runs the work (decision D6, 2026-12-19).** Claude Code runs most of the work: planning, integration, review, development and GitHub. The GPT models named in v2 are the backup when Claude is not available. Whichever agent works follows the same `AGENTS.md`, playbook and gates: bounded tasks in waves, made-up test data, and a separate review of integration. Clients choose their own runtime providers.

**Visual standard.** Every major feature in plans, guides and public explanations shows its inputs, decision, output and measure of success. Use a diagram, placed beside the text it explains, and run the release check. See `docs/v3/ARCHITECTURE.md`, section 8.

**Records.**
- Every new plan stands alone, and carries forward all active decisions, requirements, examples, tests and gates before adding changes.
- Superseded documents are kept in a dated archive (`pact-private-archive/docs/history/`), with checksums, a change summary and approval status. This supports rollback and audit.
- Credentials and respondent information never go into planning archives.

**Working with Ricardo.**
- He does not write code. He is dyslexic, and he has answers read aloud to him. Use plain words, clear headings and short lists. Avoid dense tables in chat.
- A short instruction means "do it." Raise a real risk once, with evidence, then carry out his decision.
- Do safe, reversible checking before asking.
- For any job over 30 seconds, give a time estimate.
- Commit and push only when he asks.

**Sources merged into this plan:**
- `pact-private-archive/docs/history/2026-12-05 PLAN v1.md`, plan version 1. SHA-256 `d893e8b051b8e33209f2218ad1998d55df8168d907703aee87671aba0ec2a642`.
- `pact-private-archive/docs/history/2026-12-05 Readiness Platform Brief.md`, the first brief. SHA-256 `a2c3949d1ba49a00cbf9c5e0c13a29f5203d34a77dff761e5d9d350531544802`.
- PACT v2 plan, "PACT - v2 Plan and Discover Pitch.md," December 14. Google Drive folder "PACT - v2."
- Training Department discovery, the "PACT - Training Department Build" discovery doc, December 16.
- PACT v3 integration brief and Claude Code prompt, December 19. Google Drive folder "PACT v3."
- v1 product pitch and roadmap, Phase 1 plan, and VMPI review, all December 14. Google Drive folder "PACT - v1."
- v2 pre-consolidation draft, `15deb437`. Google Drive folder "PACT - Planning archive."
- PACT visual standard, the v2 "How it works" visuals, the wholesale dashboard reference image, and the LinkedIn article. Google Drive.
- The client's two Training forms, December 16. Kept privately in the private archive; the public example uses neutral wording (D27).
- The frozen baseline code in `pact-private-archive/baseline/`, inventoried on December 19.
- The Training demo (`demo/`) and the Training article, uploaded to the "PACT v3" Drive folder on December 19. Read on December 19. Their priority logic is captured in `kits/training-department/regression/`.
- `docs/2026-12-19 PACT v3 analysis.md`, the comparison report.
- **Not yet reviewed:**
  - `PACT v2 - Complete guide.html` and `PACT v2.zip`. They were too large to open here.

**Where things live.**
- This folder: the project folder on the owner's computer.
- GitHub (public, D24): https://github.com/leoferus-code/process-assessment-consultation-tool
- Google Drive: the "Process Assessment and Consultation Tool" folder, plus the "PACT - v2," "PACT v3" and "PACT - Planning archive" folders.
- The VMPI tool, read-only: the source folder named in `AGENTS.md`.

**Current decision point.** Review this plan and `docs/v3/DECISIONS.md`. If approved, the first deliverable is the Phase 1 prototype and specification. No implementation, sign-in, infrastructure change or deployment is part of this planning work.
