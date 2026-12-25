# PACT v3 decisions

Ricardo owns every decision here. Each one shows its status, the date, and the recommendation. Decided items record his words where he gave them.

## Decided

**D1. v3 replaces the earlier plans.**
- Decided 2026-12-19. Ricardo: "Reconcile everything into v3. The google drive files and the github code."
- Plan v1 is kept in `pact-private-archive/docs/history/`. The v2 plan and the v1 planning folder stay in Google Drive.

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
- Decided 2026-12-19. Client and manufacturer names are removed from the plan, the docs and the examples. They remain only where they are frozen (`pact-private-archive/baseline/`, `pact-private-archive/docs/history/`) Since D24 made the repository public, `AGENTS.md` names the VMPI folder without the client's name, and Google Drive file ids were removed.

**Recommendations approved, 2026-12-19.** Ricardo: "I reviewed the decisions and agree with the recommendations." That settles D3, D4, D5 and D10 to D17 as recommended:
- D3: the gap trigger is a setting. The Training example uses 1 = discuss, 2 = investigate, 3 = high priority.
- D4: all Training decisions become neutral, optional settings.
- D5: "template" in plans, and `kits/` as the folder.
- D10: sandbox names `pact-sandbox` and `pact-sandbox-db`, after a name-clash check.
- D11: one copy per owner, in their own account.
- D12: evaluate TypeScript, React, Workers, D1, R2 and a portable local server in Phase 1, then confirm at the Phase 1 gate.
- D13: GitHub stays private until the Phase 5 release decision. *Replaced by D24: the repository is public.*
- D14: private, all rights reserved, until a public release. *Replaced by D26: Apache License 2.0.*
- D15 and D16: the proposed Training access, scope map and evidence rules stay as the example's values. The client confirms them.
- D17: the onboarding group minimum is 5, set per project.

The original wording of each is kept below for the record.

## Decided after review

### Phase 4 plan, December 25, 2026

**D47. Ricardo's three answers for Phase 4.** Details: `docs/v3/phase-4/PLAN.md`.
1. **Reminders:** "Keep it simple." The agent's reading: what is due shows on the screen, with no email and no calendar files.
2. **Testing AI:** "pretend ai." No real account or key is used.
3. **Connecting AI:** "build modular. The client adds the AI as they wish either api or subscription. You build the wizard that connects them."
- **This changes D33.** Both doors of D29 are built in Phase 4. The subscription door no longer waits for the first pilot.
- **Facts that D29 didn't have** (checked December 25, 2026): OpenAI now lets open-source apps use a person's ChatGPT Plus or Pro plan, as an early version. Claude offers "Linked billing", which needs more than a subscription. Neither is built in Phase 4. There is a place for both.
- Risk, raised once: what an AI app has read stays in that person's AI account. PACT can't take it back.
- Ricardo gave the one yes for the build on December 25, 2026: "Yes, build it all."

**D48. Calendar buttons.** This changes point 1 of D47. Ricardo: "A button will generate an android calendar event automatic add action. Another button for iOS devices," and "a third button for adding the reminder to outlook." He asked what else to add. The agent recommends a calendar file for any other calendar, and a private link that keeps a calendar up to date. The person still presses Save or Add in their own calendar, because the calendars require it.

**D49. Standing order: modular, down to the base.** Ricardo: "the underlying architecture is robust enough to support all necessary operations with only the base architecture installed and configured," and nothing may disrupt the whole "if one module or many modules malfunction." So the base works alone, every other ability is a separate part, and each part is broken on purpose in the tests.

**D50. Standing order: easy to understand.** Ricardo: "Buttons, sections, content of any kind must be easily comprehensible and/or accompanied by a concise description/how-to/legend." It is checked by the robot and by newcomers.

**D51. How Phase 4 is built and tested.**
- The main agent orchestrates, with up to five helpers. The agent reads this as five at the same time.
- After the gate, Ricardo and the agent do a final test: first a simulated API, then his own subscription. Ricardo asked for a better option than n8n if there is one. The agent recommends a free AI model on his own computer.
- "Your goal is to make no mistakes and for AI to work on the first try of each defined pathway." It is the goal. An outside company's service can't be promised.

### Phase 3, December 25, 2026

Ricardo, after reading the plan and its four open decisions: "Minimize and/or eliminate my involvement. Optimize for automation of the build." The agent applied that as D46. He then answered the four decisions himself (D45).

**D45. Ricardo's four answers for the Phase 3 screens.** Details: `docs/v3/phase-3/PLAN.md`.
1. **Answering in a two-sided comparison:** a private link. Ricardo: "I want minimal to no friction points." The agent's design: the link locks to the first device where the person taps start, so a forwarded link opens nothing. An owner can still require sign-in.
2. **Seeing the released comparison:** "Must sign in."
3. **Act pages:** "They get their own section, tab, etc." The section exists from Phase 3 with help requests in it. Phase 4 adds the rest.
4. **Several observers:** "Both must be available. And when there are more than 2 they should be selectable." Separate and average are both there. He also asked for "gaps, insights, trends, etc., between observers." That part moves from Phase 4 to Phase 3, made with fixed rules, not AI.

**D46. Phase 3 builds itself after one yes.** Automatic checks, a test robot and separate reviewing agents replace Ricardo's reviews on the way.
- **This changes D37.** The first-time owner test is done by newcomer agents in Phase 3. The test with a real person moves to the Phase 5 pilot.
- Risk, raised once: an agent is not a person, so confusing wording may be found late, when it costs more to change.
- Ricardo gave the one yes on December 25, 2026: "Yes, build it all." It also covers pushing to a Phase 3 branch and merging into `main` if the gate passes. Nothing goes online under it.

### Phase 2, December 21, 2026

**D39. Better Auth is the sign-in library.** Ricardo: "Yes, carry on." It sits behind one small connector, so it can be replaced. It answers who a person is. PACT decides what they may see. Comparison, cost and risks: `docs/v3/phase-2/SIGN-IN.md`.

**D40. PACT must work for any subject, and that is tested on every change.** Ricardo: "I need you to be certain that this build remains modular and that it isn't limited to building only what we have templates for. It can be anything."
- Two standing tests: new words give the same results, and made-up projects run from start to finish (`MODULARITY.md`, pass marks 6 and 7).
- Added under this decision: answers as a number, a date, or several choices; and more than two sides in one project.

**D44. Temporary client sites, one separate site per client.** Ricardo, December 22, 2026: "we can build a client a PACT solution, host it for a limited time, give them their results, and remove it." After a critique, he said: "Yes, add it."
- Each client gets their own copy, with its own program, database and address. The private test site is kept for testing, and never holds client data.
- It is a time-limited form of "Hosted by Ricardo" (D25), not a fourth way to host.
- The steps, the removal checklist and what must exist first: `docs/v3/phase-1/SPEC-hosting-and-updates.md`, section 5a. The work is in Phase 5, package 7c.
- This approves the plan only. Each client site still needs Ricardo's yes before it goes online.
- Recommended, not decided: a separate Cloudflare account for client sites, and a neutral web address.

**D43. Small teams stay protected.** When everyone in a team gave the same answer, PACT hides it unless the team is at least twice the smallest size. Ricardo, December 21, 2026: "Yes, keep hiding." He knew that teams of two or three lose about half of their answers in reports. Official scores don't change. It applies to every project.

**D42. Spanish: not before the pilot.** PACT's own words stay in English until then. A project's questions can already be in any language. Relayed from another session of Ricardo's on December 21, 2026: 'Record Spanish as "not before the pilot". Yes.'

**D41. Server privacy, as built in Phase 2.** These follow from D35 and D38. Ricardo can change any of them.
- Group results show only once a round is closed. While it is open, people see how many forms came in, and the official score. Otherwise each new form would show what one person said.
- Totals move on several people at a time, for the same reason.
- A closed round without sides can't be opened again. A new round starts instead.
- The official form must come from a role that gives a name, because everyone sees it alone.
- Owners, and anyone who can see other people's answers, must use two-step sign-in.

### Phase 1 gate, December 21, 2026

Ricardo: "Yes to all eight decisions." Each was approved as recommended in `docs/v3/phase-1/GATE-REVIEW.md`, where the reasons are.

**D30. The prototype's screens are the plan for the real product.** They include the Home cascade, the plain-word help and the Next step on every page. Small changes stay open until Phase 3.

**D31. First version: everything in the prototype except AI.**
- In: forms, scores, comparison, coaching, overview and totals, themes, dashboard questions, action plan, requests, starting from a survey, and uploading questions.
- Later: AI, attachments, scheduled email reports, and a public add-on catalog.

**D32. Hosting order: a cloud account first, then a client's own server.** Copies Ricardo hosts use the cloud version.
- Real clients use Cloudflare's paid plan, from 5 US dollars a month for each account. The free database gives errors once it passes a daily limit (since September 1, 2026).
- Before hosting anyone's data: a written agreement, checked by a lawyer (D26).

**D33. AI order: none until Phase 4.** Then AI inside PACT, with Claude first and room for others. Connecting to a client's own AI app comes after the first real pilot. **This changes the order in D29,** which had it right after. Changed again by D47: both are built in Phase 4.

**D34. Technology. This settles D12.** TypeScript for the code, React for the screens, Cloudflare Workers with D1 as the first host, and the same program on Node.js with SQLite for a client's own server. File storage (R2) waits until attachments are needed. Sign-in uses a proven library, never our own. Comparison: `docs/v3/phase-1/SPEC-hosting-and-updates.md`, section 7.

**D35. Six privacy rules.**
1. The person who releases results can see both forms once both are sent.
2. Reopening a form takes the release back.
3. Themes show "5 or more people", or the project's own minimum, never the exact number.
4. An AI gets one person's result only when names are switched on, and only after release.
5. A project's official result may go to an AI, because it stands for the whole place.
6. When everyone in a group gives the same answer, it shows only if the group is at least twice the smallest size. New: to be built and tested in Phase 2.

**D36. Five neutral additions to the shared template shape.** What each role may see, as data; a label for each priority level; one shape for sample data; what each task-list card counts; and a welcome note. They follow modularity rule 5: built in Phase 2, and tested against every kit. `kits/` has not changed yet.

**D37. Phase 2 can start before the first-time owner test.** The test must be done before Phase 3 begins. Changed by D46: a real person now does it at the start of the Phase 5 pilot. Risk, raised once: confusing wording found late costs more to change.

**D29. Clients bring their own AI, through two doors.**
- Decided 2026-12-22. Ricardo: "I want it to be possible for the client to provide API or subscription based access to their preferred AI platform for dashboard and/or any data analysis work that would benefit from AI." He approved the design below ("Add it to both").
- **Door 1, AI inside PACT.** The client adds an API key, or points PACT at a model on their own server. Built first, in Phase 4.
- **Door 2, PACT inside the client's AI app.** The client connects the AI app they already subscribe to, and asks questions there. Built right after Door 1, read-only to start.
- **Why two doors.** A subscription cannot be used as a key. Checked on the companies' own pages on 2026-12-22:
  - Anthropic does not let other products offer Claude login, or route requests through a user's Claude plan (https://code.claude.com/docs/en/legal-and-compliance).
  - OpenAI bills its API separately from ChatGPT subscriptions (https://help.openai.com/en/articles/8156019-how-can-i-move-my-chatgpt-subscription-to-the-api).
  - Claude accepts custom connectors on every plan, with one on Free (https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp). ChatGPT lists them for Business, Enterprise and Edu (https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta).
  - These rules change often. Check them again before building either door.
- **Risks, raised once:**
  - Private comments could reach an outside company. Sending comments and names is off until the client turns it on.
  - When Ricardo hosts a client's copy, the key must be the client's own and billed to them. Claude usage cannot be resold.
- **What would change the order:** if the first clients have subscriptions but cannot get an API key, Door 2 goes first.
- Full design: `ARCHITECTURE.md`, section 10.

**D28. Standing rule: client builds stay private.**
- Decided 2026-12-19. Ricardo: "Make this a rule for PACT. Client specific build information goes into a private branch."
- GitHub cannot make a branch private, only a whole repository. So the rule uses the private repository: anything specific to one client lives only in `leoferus-code/pact-private-archive`, never on any branch of the public repository.
- Enforced by `AGENTS.md` rule 2, `PLAN.md` section 3, playbook section 10, and `npm run check:privacy`. The check reads the client word list from the private repository, and runs automatically on GitHub for every change.
- The first client study's kit already follows this rule. It is in the private repository.


**D26. The code is free for everyone: Apache License 2.0.**
- Decided 2026-12-19. Ricardo: "I want this code to be available to everyone freely," and chose Apache 2.0.
- Anyone may use, change, host and sell PACT, keeping the copyright and license notices. The license includes a patent grant. It replaces D14 ("all rights reserved").
- A grant under this license cannot be taken back for versions already released.
- Clients who run their own copy need no extra permission. Clients Ricardo hosts still need a written hosting agreement that covers their data: privacy, backups, security and who can see what.

**D27. Public code, private client material.**
- Decided 2026-12-19. Ricardo: "I do not want client specific information to be made public," then chose to keep it in a private repository, rewrite the Training wording, and erase it from history.
- Two repositories:
  - **Public** `process-assessment-consultation-tool`: the engine, neutral examples, plans and wiki.
  - **Private** `pact-private-archive`: the frozen VMPI copy (`baseline/`), the old plans, the client's original Training wording, and a full backup of every branch from before the history was rewritten.
- The Training example now uses neutral wording. Item numbers and rules are unchanged.
- Client details were erased from the public repository's history. Anyone who downloaded it before keeps their copy, and GitHub may hold cached copies until its support team clears them.
- Risk, raised once: a mistake in a future change could put client material back in public. `AGENTS.md` rule 2 forbids copying from the private repository without removing client details.


**D25. One engine, many independent copies.**
- Decided 2026-12-19. Ricardo: "I want there to be one repository from which copies are made. ... Maintenance, upgrades, fixes, all happened on the repo and each one of the copies after they are deployed are notified of the changes and each user is then able to decide what action to take. I will not always be the one controlling the dashboard or have an access to it. There will be clients that will want to take full control of it."
- What it means: see `PLAN.md`, section 4, and `ARCHITECTURE.md`, section 9.
- It replaces the plan's "one installation, switch projects" test with "each example is its own copy," and refines D11.
- **Hosting, added the same day.** Ricardo: "there will be clients that will want to self-host, period. Others may want me to host it, period. Others may host it on the cloud ... we need to be able to accommodate everybody." Every copy can be self-hosted, hosted by Ricardo, or run in the client's own cloud account (`PLAN.md`, section 4a).
- Risks, raised once:
  - **A declined security fix stays unfixed.** Ricardo cannot force an update on a client's copy. Release notes must mark security fixes clearly.
  - **Edits to the engine inside a copy block clean updates.** Clients customize through templates and extensions instead.
  - **Licensing:** see D26.
  - **Hosting for clients makes Ricardo responsible for their data.** It needs a written hosting agreement (D26), backups and a security routine. Self-hosted copies with no internet need another way to learn about updates.


**D23. Adopt the modularity contract.**
- Decided 2026-12-19. Ricardo: "Approve D23 and fix the 53 template problems."
- The five rules in `MODULARITY.md` apply. `npm run check:modularity` must report 0 problems, and that is part of the Phase 2 gate.
- Done the same day: the four templates moved to the shared format `pact-template/0.2-draft`. The check now reports 0 problems. Question wording, points and weights are unchanged, and each kit's changelog says what moved.
- What would prove it wrong: a real topic that cannot be expressed without a template-only section or engine code. If that happens, rule 5 adds a neutral part instead.

**D24. The GitHub repository is public. This replaces D13.**
- Decided 2026-12-19. Ricardo: "The repo is public now and it is staying that way."
- Risk, raised once: the public files include the owner's name, a Windows folder path that names the client, and Google Drive file ids. They stay as they are unless Ricardo asks.
- D14 (license) was later replaced by D26, Apache License 2.0.


**D18. Wholesale source documents.** Decided 2026-12-19. Ricardo: "D18 is just a generic demo. I don't have documents to provide."
- Wholesale Parts is a generic demo example, built from general practice, not a client's documents.
- Its questions are drafted in the Kit Builder interview without source documents, and are labeled as generic and fictional.

**D22. One priority order for every screen.**
- Decided 2026-12-19: option A. Ricardo chose "A."
- The proposed order is the **default on every screen**: critical 1, then critical 2, then a gap of 3 and then 2, then shared low, then a gap of 1. Ties go to the larger gap, then the lower observer rating, then list order. Every reason stays visible.
- **Each client can change the order** for their project. It is a project setting.
- Why: the Training demo picked the lead item two ways, and they disagreed for 4 of 9 paired instructors. See `kits/training-department/regression/priority-cases.md`.

## Open

None, as of 2026-12-21.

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

**D13. GitHub visibility.** *(Replaced by D24.)*
- **Recommendation:** private until the Phase 5 release decision.

**D14. License.** *(Replaced by D26.)*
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


**D38. The full VMPI example is public, with private details removed.**
- Decided 2026-12-21. Ricardo: "Just build it into the demo for now. Anonymize anything that is private so that it can be pushed to git. I just want this build to be available as an example I can show clients."
- He also wants it to become a template for any service department, and for similar investigations. `kits/vmpi/README.md` says how.
- Removed: his email address and name, the manufacturer's name, its event and its contact role. All stores and answers are made up.
- The live VMPI tool was not touched. This is still the prototype, not the engine.

## Data gaps found while reconciling
- **`PACT v2 - Complete guide.html`** (1.5 MB) and **`PACT v2.zip`** (2.2 MB) in the "PACT - v2" folder were not opened. They are too large to read here. I assume the guide is the v2 plan with its visuals, and the zip is the v2 package. If either holds the demo, it may save the upload in D7.
- **Short marketing files were not read:** the LinkedIn video, `Teaser.txt` and `Feed-post.txt`, and the teaser images. None states product requirements.
- **The Drive copies dated December 5** (PLAN, START HERE, Setup Guide, Agent Playbook, and the zip at `54a8f13`) are assumed to match the repository at that commit. The "OLD - first draft" files are superseded.
