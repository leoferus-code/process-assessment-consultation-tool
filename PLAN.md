# Process Assessment and Consultation Tool: project plan

Owner: Ricardo Gomez. Version 1, December 5, 2026.
This plan replaces "Readiness Platform - New Project Brief" from December 5. That brief is kept in `docs/` for its history.

## The new facts this plan is built on

1. **Ricardo owns this.** He built the tool for himself, and he chooses to share it with the client. the client is a user and a client of the tool. It does not own it.
2. **This is its own project.** It has its own folder, its own git repository, its own Cloudflare site and database, and its own Google Drive folder. It shares nothing live with any other project.
3. **The VMPI tool is frozen.** The VMPI Readiness Check (live at check.vmpireadiness.workers.dev, with its source in `the VMPI tool's source folder`) is never changed by this project. We only read it.
4. **This project is the sandbox.** All new building happens here. The VMPI tool is copied in once, as a frozen snapshot, and that copy becomes the starting point.

## Goal

Build a reusable **process assessment and consultation tool**.

- **The framework stays the same:**
  - a survey that each person answers alone, on any device or on paper
  - one-tap Send
  - a private dashboard with a department view, individual results, compare people, and team reports
  - green, yellow and red scoring
  - after-action fixes and coaching
- **The components change for each client and topic:**
  - topic
  - organization, its teams and roles
  - questions
  - sections and weights
  - scoring rules
  - wording and reports
- **An agent, the Kit Builder, interviews the user to set up those components.** The user never edits code.
- **First new topic:** wholesale parts improvements, with its own management structure and roles.
- **Long-term goal:** other people can deploy and use it publicly. It must be easy to use, modular, safe, and accessible.

## How to work with Ricardo

- He does not write code. He is dyslexic, and he has answers read aloud to him. Use plain words, clear headings and short lists. Avoid dense tables in chat.
- A short instruction means "do it." Raise a real risk once, with evidence, then carry out his decision.
- Do safe, reversible checking before you ask him anything.
- For any job over 30 seconds, give a time estimate and count down to it.

## Hard rules

1. **Never change the VMPI tool.**
   - Never edit, rebuild or redeploy anything in `the VMPI tool's source folder`.
   - Never touch its Cloudflare Worker "check," its database "vmpi-readiness," or its address.
   - Reading those files is fine.
2. **New names everywhere.** This project's Cloudflare Worker and D1 database get their own names (proposed: `pact-sandbox` and `pact-sandbox-db`). The `baseline/` snapshot has its database id removed, so it can never be deployed against the VMPI data by mistake.
3. **No the client branding in the engine.** the client- and VMPI-specific content lives only in a kit file, never in the engine.
4. **No secrets in git.** Passwords and API tokens never go in the repository. Each owner sets their own dashboard password.
5. **Ask for the smallest permissions.** When signing in to Cloudflare or GitHub, request only the access needed.

## What we start from

`baseline/` is a frozen copy of the VMPI tool's source as of December 5, 2026. It is reference only: never edited, never deployed.

- **`core.js`:** questions, sections, weights, bands, roles, stages, scoring, the results code
- **`dealer.src.html`:** the survey page
- **`tracker.src.html`:** the older private tracker, which the dashboard reuses for store grouping and the team summary
- **`online/dashboard.src.html`:** the dashboard, with Service department, Individual results, Compare people, and Dealer reports
- **`online/report.js`:** team reports, with group privacy rules
- **`online/worker.js`:** the server, which handles receive, sign in, list, delete, import, and rate limits
- **`build.js`, `tests.js`, `style.css`:** build, the 14 scoring tests, and the look

**What is already modular:** most topic content lives in `core.js`, which both pages share.

**What is still hard-coded and must move into the kit:**
- section tips, the nine-step loop diagram, and the metric definitions
- the Exchange note and its date
- the "value of one point" calculator and the action plan owners
- role group names, the send-to email address, and the single "speed" meter
- the fixed "Red role blocks Green" rule
- words such as store, dealer, technician, advisor, and Service Manager

## Settled decisions (each becomes a setting, with today's value as the default)

- Each person answers alone. One role is the **anchor**, and that role's newest result is the official score.
- Managers give a name. Staff give only a role.
- Notes stay on the device.
- Group views show only groups of 2 or more. One staff member's answers are never shown to their manager.
- Green from 80, Yellow from 50, Red below 50. An open must-have, or any Red role, caps the color at Yellow.
- "Not sure" counts as "does not know," never as a disagreement.
- Results store only question ids and values, so wording changes don't break old results.
- The survey works on any device (phone, tablet, computer) and on paper. A client may choose to limit it to one method. That choice is recorded in the kit.

## The design: engine plus kits

**The engine** is the survey, the dashboard, the reports, the server and the paper forms. It contains no topic words.

**A kit** is one readable, versioned file (JSON) per topic and client. It holds:
1. **Identity:** name, owner, contact, optional approved logo, colors, and the disclaimer line.
2. **Organization:** the unit being measured, its teams and roles, the anchor role, who gives a name, the minimum group size, and the allowed answer methods (default: all).
3. **Stages:** wording for each stage, and questions hidden by stage.
4. **Answer scale:** labels, points and meanings.
5. **Sections:** name, weight (all weights add up to 100), tip and order.
6. **Questions:** id, text and stage variants, owning role, must-have flag, the meters it counts toward, and the fix.
7. **Meters:** any number of named sub-scores.
8. **Rules:** bands, plus color caps that can each be turned on or off.
9. **Content blocks:** welcome text, the process diagram (each step and where it breaks), definitions, and dated extra panels.
10. **Reports:** which audiences get a report, and what each one shows.
11. **Consultation:** fixes, coaching tips, and the after-action plan template.

**Versioning:**
- Every result records its kit id and version.
- Wording edits keep old results valid.
- A new question or new points creates a new version. The dashboard says which version each result used.

## The Kit Builder agent

The Kit Builder is a Claude Code skill inside this repository. It interviews the user in rounds, gives a recommended answer every time, and reads the user's own documents before it asks.

1. **Topic and purpose,** and the source documents
2. **Organization:** the unit, teams, roles, the anchor, naming, and group size
3. **Process map:** the steps and handoffs, and where each one breaks
4. **Sections and weights**
5. **Questions:** drafted from the documents, then accepted, edited or dropped one by one
6. **Scoring and rules,** each explained in one sentence with an example
7. **Wording check:** reading level, plain-language rules, banned claims, and prompts for private data
8. **Preview with made-up organizations** that score Green, Yellow and Red
9. **Publish** to the sandbox, with a change log

**Guardrails it enforces:**
- Every role owns at least one question, and every question's role exists.
- Weights add up to 100. Ids are unique. Every must-have has a fix.
- Every stage has its wording.
- Simulated respondents reach all three colors.
- Questions stay below a set reading level, and none contains a banned phrase.
- The user approves the questions, the scoring, and the publish step.

## Wholesale parts: first draft for the interview

- **Unit:** a dealer's wholesale parts operation.
- **Roles:** Parts Director or Manager (anchor), Wholesale Manager, General Manager, counter staff, drivers, outside sales representatives, credit and accounts receivable.
- **Sections:** Leadership and goals; Customer accounts and pricing; Order taking and accuracy; Inventory and fill rate; Delivery and logistics; Returns, credits and collections.
- **Meters:** Order fill readiness; Delivery reliability.
- **Process steps:** order, entry, pick, check, deliver, invoice, return or credit, follow-up.

## Phases

**Phase 0. Set up the project.**
Folder, git repository, GitHub, Google Drive copy, and the frozen `baseline/` snapshot.
*Done:* the repository exists with this plan and the baseline, and the VMPI tool is unchanged.

**Phase 1. Build the engine and prove it matches.**
- Write the engine from the baseline, with all topic content moved into `kits/vmpi/kit.json`.
- Run the baseline's 14 tests and the three demo dealers through the new engine.
- Deploy to the new sandbox Worker with its own database.

*Done:* every score matches the baseline exactly, and a check finds no VMPI or the client words outside the kit.

**Phase 2. Kit schema, validator and simulator.**
- A written schema for kits.
- A validator that gives plain-language error messages.
- A simulator that makes Green, Yellow and Red sample organizations from any kit.

*Done:* a broken kit is refused with a clear reason, and any valid kit can be previewed with sample data.

**Phase 3. The Kit Builder.**
- The interview skill, which writes a kit and its change log.
- Build the wholesale parts kit through the interview only.

*Done:* the wholesale kit runs in the sandbox with no hand-written code.

**Phase 4. Ready for public use.**
- **Campaign links:** each link carries a token tied to one unit, so strangers can't send fake official results. Links can be revoked.
- **Stronger sign-in:** for example Cloudflare Access with one-time email codes, or passkeys.
- **Several kits:** more than one kit on one deployment.
- **Data rights:** export, delete, a retention setting, and a privacy notice that follows the kit.
- **Accessibility:** WCAG 2.2 AA, on phone, tablet and computer.

*Done:* an outside tester can't send a fake official result, and an accessibility check passes.

**Phase 5. Let others deploy it.**
- A "deploy your own copy" guide.
- A setup script that creates the Worker, the database and the password, then starts the Kit Builder.
- Manuals and brochures generated from each kit.

*Done:* someone new has a working copy in under 30 minutes, using only the guide.

## Decide at kickoff (the first session asks these)

1. **Who deploys it?** One copy per owner, each in their own Cloudflare account (recommended). Or one hosted service with accounts and billing (much more work).
2. **Where does the Kit Builder run?** In Claude Code, inside this repository (recommended to start). Or in a web page with an AI connection (needs an API key and cost controls).
3. **Sandbox names:** the Cloudflare Worker and database names, and the sandbox's web address.
4. **GitHub:** keep the repository private (recommended until Phase 4), or make it public.
5. **License:** private and all rights reserved for now (recommended). Choose an open or commercial license before any public release.
6. **Wholesale source documents** that Ricardo can provide.

## Where things live

- **This folder:** `C:\Users\Ricardo\Desktop\Process Assessment and Consultation Tool\`
- **GitHub:** private repository https://github.com/leoferus-code/process-assessment-consultation-tool
- **Google Drive:** a folder named "Process Assessment and Consultation Tool," holding copies of the plan and documents.
- **The VMPI tool,** read-only: `the VMPI tool's source folder`
