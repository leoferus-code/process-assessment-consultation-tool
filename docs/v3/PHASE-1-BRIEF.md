# Phase 1 brief: architecture and clickable prototype

**For any agent** (Claude Code, Codex, Antigravity, or another) who picks up Phase 1. Written December 22, 2026. Read this whole brief before you change anything.

**Status:** ready to start. Ricardo gives the go-ahead by pasting `docs/v3/PHASE-1-PROMPT.md` into a new session. That prompt also says where to work, where to save, and that the agent may commit and push to its own Phase 1 branch without asking each time. No engineering, sign-in or deployment is approved in this phase.

---

## 1. What Phase 1 is

**Goal:** before any real software is built, show Ricardo how PACT will look and work, and write down how it will be built. He then approves the module list, the hosting targets and the AI connections (the Phase 1 gate in `ROADMAP.md`).

**Two outputs:**
1. **A clickable prototype.** A web page that tours Build, Collect and Discover with made-up data. Nothing is saved to a server, nobody really signs in, and AI and publishing are only shown.
2. **Written specifications.** These cover how a project, a template and an add-on (module) are defined; privacy and versions; hosting and updates; and the shared rule kinds.

**Not in Phase 1:**
- No real engine, database, sign-in or server code.
- No deployment, and no Cloudflare or other accounts.
- No AI calls. AI suggestions are canned text, clearly labeled as such.
- No client material of any kind (see section 3).

---

## 2. Read these first, in this order

1. `AGENTS.md`: the hard rules. Rules 2, 4, 7 and 8 matter most here.
2. `PLAN.md`: the product, especially sections 2 (topic independence), 4 and 4a (copies and hosting), and 5 to 9 (Build, Collect, Discover, actions).
3. `docs/v3/ROADMAP.md`, Phase 1: the ten work packages and the gate.
4. `docs/v3/MODULARITY.md`: the five rules, the shared template shape, and the list of rule kinds.
5. `docs/v3/ARCHITECTURE.md`: the four building blocks, one calculation service, access, and the visual standard (section 8).
6. `docs/v3/DECISIONS.md`: every decision, D1 to D29. None are open.
7. `kits/README.md`, then each example's `README.md` and `expected-results.md`.
8. `kits/training-department/regression/priority-cases.md`: the single priority order (D22) with worked cases.
9. `docs/agents/PLAYBOOK.md`, sections 9 (wiki) and 10 (public and private).

---

## 3. Rules for this phase

**Public repository (D24, D27, D28).** This repository and every branch in it are public.
- Use only the neutral examples in `kits/`. Never copy wording, names, documents or results from the private repository `pact-private-archive`.
- Run `npm run check:privacy` before every commit. It must report all clear.
- If you need the client's original wording to compare against, that work belongs in the private repository, not here.

**Modular (D23).**
- The prototype reads the templates in `kits/` as data. It never checks which template is running, and it contains no topic words such as roles, sections or behaviors in its own code.
- Run `npm run check:modularity` before and after any change to `kits/`. It must report 0 problems.
- If a screen needs something the shared shape can't express, don't add a template-only field. Write it down as a proposed neutral addition (modularity rule 5) for the gate review.

**Made-up data only.** Use the example demo data, or new made-up data. Label every screen "Demo: made-up data."

**One priority order (D22).** Every screen that picks a top item uses the same order:
1. critical 1
2. critical 2
3. a gap of 3, then 2
4. shared low
5. a gap of 1

Ties go to the larger gap, then the lower observer rating, then list order. Every reason stays visible. Use one shared function for it, never one copy per screen. This is the bug found in the old demo.

**Owner.** Ricardo does not write code and has answers read aloud.
- Write for him in plain words, short lists and clear headings.
- Give a time estimate for any job over 30 seconds.
- Commit and push only when he asks. For Phase 1 he has given standing permission for the Phase 1 branch, in `PHASE-1-PROMPT.md`. Merging into `main` still needs his yes.
- Stop and show him the prototype after Wave A, before Wave B.

**Wiki (rule 8).** At the end of each working session, update `wiki/Project-status.md` and add an entry to `wiki/Work-log.md`.

---

## 4. Where the work goes

- `prototype/`: the clickable prototype.
  - `prototype/src/`: plain HTML, CSS and JavaScript. No framework and no installed packages, so anyone can open and review it.
  - `prototype/build.mjs`: a small Node script that reads the chosen kits and writes one self-contained file, `prototype/dist/index.html`. Templates are inlined, so the page works when opened directly from disk, on a computer or a phone.
  - Add `"prototype": "node prototype/build.mjs"` to `package.json` scripts.
  - The prototype is a design tool, not the engine. Phase 2 may throw its code away. Its screens, flows and the shared priority function are what carry forward.
- `docs/v3/phase-1/`: the written specifications (section 6).
- `docs/v3/phase-1/PROGRESS.md`: the hand-over log (section 9). Create it at the start.

**The look (approved by Ricardo on 2026-12-22, from a mockup).** Follow it on every screen.
- **Colors:** page `#020814`, cards `#081329` with a `#1C3157` outline, text `#F2F7FF`, quieter text `#A9BDDD`, main blue `#42AEFF`, attention `#FFC266`, critical `#FF9A8F`.
- **Selected or main card:** a `#17508F` to `#0A1F4A` gradient, a `#42AEFF` outline and a soft blue glow. One per screen.
- **Type:** Barlow (600) for headings and large numbers. Atkinson Hyperlegible for everything else, at 15 px or larger.
- **Shapes:** 20 px corners on cards, and fully rounded buttons and menu items at least 44 px tall.
- **Home graphic:** the project as a hub, joined to Build, Collect, Discover and Act.
- **Say that topics are examples.** The home page states that words such as "instructor" come from the example, not from PACT.

**Why no framework:** Ricardo reviews on any device, and a second agent can take over without an install step. The real interface technology (D12: evaluate TypeScript and React) is decided at the gate, not by the prototype.

---

## 5. Work packages

Each package lists what to build and what "done" means. Numbers match `ROADMAP.md`. Package 10 is already done.

### Wave A: foundations (do first)

**A1. Prototype shell and shared logic.**
- The page frame:
  - a role switcher, clearly labeled "simulated"
  - a project picker that lists each kit as its own copy (D25)
  - the "Demo: made-up data" banner
  - a print view
- Two shared functions, used by every screen:
  - `priority(items, ratings, order)`, implementing D22
  - `suppress(groups, minimum)`, for group privacy
- A small self-test page that runs every case in `kits/training-department/expected-results.md` and `regression/priority-cases.md`, and shows pass or fail.
- **Done when:** the self-test passes every listed case, and the shell loads each of the four templates without template-specific code.

**A2. Specification skeletons.** Create the files in section 6 with their headings. Fill them as the screens settle.

### Wave B: the three parts (can run in parallel once A1 is done)

**B1. Build: "Start with an existing assessment" (package 7).**
- The sample is the **neutral Training example**, not the client's original instruments.
- Show three columns kept apart: the source wording, the suggested settings, and the open questions.
- The owner corrects one mapping, rejects one proposed threshold, and previews each role's form.
- Show a second collection only when the project asks for follow-up.
- Log the time taken and every intervention.
- **Done when:** a reviewer can complete the flow, and the screen shows what was changed and what was rejected.

**B2. Build: one project, three ways (package 3).**
- One project goes from the wizard, to a custom agent (canned suggestions), to GitHub (show the template file and a validation result), and back. Nothing is lost.
- Show a proposed extension and its approval screen: what it needs, its permissions, its tests, and rollback.
- **Done when:** a setting changed in each path is still there after the round trip.

**B3. Collect: phone forms (packages 2 and 8, part).**
- Training example: an observer form and a self-assessment, hidden from each other until release. Include the scope shown to the second person, drafts, and a support request from an item.
- VMPI example: the 30-against-33 question change by stage.
- Onboarding example: anonymous comments with no scores and no colors.
- **Done when:** each form works at 390 × 844 with keyboard and screen-reader labels, and no scores or colors appear on the onboarding form.

**B4. Discover: Training comparison screens (package 8).**
- These screens:
  - the reviewer's home with the work queue
  - side-by-side comparison
  - the coaching workspace, with separate comments, a shared plan, and "acknowledged, still disagree"
  - history
  - the executive view, with totals first
  - consultant setup
- Use the 12-instructor demo program in `regression/demo-program.json`.
- **Done when:** the queue and the comparison page always show the same lead item (D22), and coverage shows both numbers. For example, "9 of 12 instructors paired."

**B5. Discover: wholesale dashboard and plan (packages 1 and 6).**
- Two briefs on the same data.
- "Change unavailable" without a baseline.
- The missing returns count, shown changing the recommendation.
- A plan built from all four sources, with mixed intervals.
- Reject an agent edit and keep the original.
- Repeat the plan with AI off.
- **Done when:** every expected result in `kits/wholesale-parts/expected-results.md` is visible on screen.

**B6. Privacy and VMPI review tests (packages 2 and 9).**
- A staff report with 1, then 2, then filtered back to 1 response, which reveals no individual answer.
- An unscored project shows no empty colors.
- A rule change keeps old reports' meaning, shown as a dated "frozen report."
- A recommendation with no source is flagged.
- **Done when:** all five VMPI review tests can be demonstrated in order.

### Wave C: setup and the first-time owner (after Wave B)

**C1. Installer and copies sketch (package 4, with D25).**
- The seven setup steps for each of the three hosting modes: self-hosted, hosted by Ricardo, and the client's own cloud account.
- The "an update is available" notice, with security fixes marked clearly, and the owner's choice to apply or decline.
- Written migration and restore test steps.
- **Done when:** a reviewer can follow each mode to a private preview.

**C1a. "Connect your AI" screen (D29).**
- Three choices: no AI, an API key (or a model on their own server), and the AI app they already subscribe to.
- What may be shared, with comments and names off by default, and a live preview of what would be sent.
- Everything is simulated. Never ask for, accept or store a real key.
- **Done when:** a reviewer can say, without help, what leaves PACT under each choice.

**C2. First-time owner test (package 5).**
- A person who has not seen PACT explains why one finding appeared, then changes the rule behind it without help.
- Record the time, any help given, and their own words.
- Ricardo chooses the tester. Ask him; never recruit anyone yourself.
- **Done when:** the notes are in `docs/v3/phase-1/owner-test.md`, with no personal details beyond a first name or a label.

### Wave D: gate pack (last)

**D1. Review pack for Ricardo.**
- `docs/v3/phase-1/GATE-REVIEW.md` covers:
  - what was built
  - how to open it
  - a 10-minute guided tour
  - what was tested and what wasn't
  - the decisions he needs to make, each with a recommendation: the module list, the hosting targets, the AI connections, D12 (technology), and any new neutral template fields
- Re-estimate Phases 2 to 5.
- **Done when:** Ricardo can review it read aloud, with no other document open.

---

## 6. Written specifications (in `docs/v3/phase-1/`)

- `SPEC-template.md`:
  - the shared template shape (`pact-template` format) and every section
  - the full list of rule kinds, each with its conditions, effect and `explain`
  - how versions work, and what changes meaning
- `SPEC-project-and-modules.md`:
  - project definition, collections, submissions, states and missing reasons
  - how a module declares its needs, settings, permissions, outputs and versions
- `SPEC-privacy-and-versions.md`:
  - who sees what, the release points, and group suppression after filters
  - export, reimport, rollback, and frozen reports against live views
- `SPEC-hosting-and-updates.md`:
  - the three hosting modes and the update notices (D25)
  - what a hosting agreement must cover (D26)
  - the evaluation for D12
- `owner-test.md` (C2) and `GATE-REVIEW.md` (D1).

Follow the visual standard (`ARCHITECTURE.md`, section 8). For each major feature, show its inputs, decision, output and measure of success, as a diagram beside the text.

---

## 7. Suggested models

- **Lead and design work** (specifications, the shared logic in A1, the gate pack, and reviewing other agents' work): Claude Opus 5.6, run through Claude Code (D6).
- **Bounded screen-building tasks** (B3 to B6, once A1 is done): Claude Sonnet 5.6 is suitable, at about half the price. The lead reviews its work.
- **When Claude isn't available** (D6): a GPT model can continue, following this brief, `AGENTS.md` and the playbook unchanged.
- Whichever model works, the checks in section 8 decide whether the work is done, not the model's own report.

---

## 8. Checks before any commit

Run all three. Each must pass.
- `npm run check:privacy`: all clear.
- `npm run check:modularity`: 0 problems.
- `npm run prototype`, then open `prototype/dist/index.html` and run the self-test page: every case passes.

Also confirm that no file outside `prototype/`, `docs/v3/phase-1/`, `package.json`, `docs/v3/ROADMAP.md` and `wiki/` changed, unless the change is a proposed neutral template field noted for the gate.

Report honestly. Say what you tested on which device, and what you couldn't test, such as real screen readers or real phones.

---

## 9. Hand-over between agents

Keep `docs/v3/phase-1/PROGRESS.md` current. At the end of every session, add:
- **Date and agent.**
- **Done:** packages finished, with the check results.
- **In progress:** what is half done, and where.
- **Next:** the next package to pick up.
- **Blocked:** what needs Ricardo, in one plain sentence each.

**Branches.** Work on the branch your session was given. Never force-push. Merge to `main` only when Ricardo asks.

**Stop and ask Ricardo before:**
- recruiting the first-time owner tester
- adding any field to the shared template shape
- anything that would need an account, a sign-in or a deployment
- anything touching the private repository

---

## 10. Estimate

My judgment, not measured.

| Wave | Agent working days |
|---|---|
| A: shell, shared logic, spec skeletons | 0.5 to 1 |
| B: the six screen packages | 2 to 3.5 |
| C: installer sketch, owner test | 0.5 to 1 |
| D: gate pack, re-estimate | 0.5 |
| **Total** | **3.5 to 6** |

This is in line with the roadmap's 3 to 6 days. Ricardo's review time is extra: about 1 to 2 hours for the gate, plus arranging the first-time owner test.
