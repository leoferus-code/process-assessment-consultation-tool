# Phase 3 plan: the real screens

**Status:** plan written December 25, 2026. Built the same day. Changed the same day to build itself (D46). Ricardo gave the one yes on December 25, 2026. The gate passed that day: `REPORT.md`. Progress: `PROGRESS.md`.
**Source:** `docs/v3/ROADMAP.md`, Phase 3; `PLAN.md`, sections 5 to 8; and decisions D30 to D46.

## What Phase 3 makes
An owner can build a project, publish it, collect answers and compare results, without code. Phase 2 made the engine and the server. They have no screens. Phase 3 adds them, using the approved prototype as the picture (D30).

```mermaid
flowchart LR
  T{"One yes from<br/>Ricardo"} --> A["1. Hidden parts"]
  A --> B["2. App frame"]
  B --> C["3. Collect"]
  C --> D["4. Build"]
  D --> E["5. Explore"]
  E --> F["6. Kit Builder"]
  F --> G["7. Proof"]
  G --> H["Finished,<br/>one short report"]
```

**In words:** Ricardo says yes once. The agent builds the hidden parts, the app frame, the forms, the project builder, the results, and the Kit Builder agent. Each step must pass its automatic checks before the next one starts. It ends with proof and one short report.

**Why forms come before the builder:** the saved examples already give us finished projects. So real forms can be tested early, before the largest piece is built.

## Before it starts
**From Ricardo: one yes.** It covers all of this, for Phase 3 only:
- building all seven steps without stopping for reviews
- saving and pushing the work to its own branch, `phase-3-screens`, made from `main`
- merging into `main` at the end, only if every line of the gate passes. This also updates the public wiki
- the free building tools the tests need

**It does not cover:** putting anything online, spending money, contacting anyone, using real client data, or touching the live VMPI tool.

**Checked on December 25, 2026**
- All checks pass on the starting point: 329 tests pass, none fail, and 2 are skipped on purpose.
- Git can reach the public and the private repository, so the client word list and the private VMPI comparison can run without Ricardo.
- Chrome and Edge are installed for the screen tests.
- The Cloudflare sign-in has expired. Phase 3 doesn't need it. See step 7.

## Decisions
Answered by Ricardo on December 25, 2026 (D45).

### 1. A private link that locks to one phone
Ricardo wants "minimal to no friction points." So there is no account, no password and no code to type.

**For the person answering**
- Tap the link. The page says "This form is for Maria. Is that you?" Tap **Yes, start**.
- From then on, the form belongs to that phone or computer. They can close it and come back with the same link.
- To move to another device, tap **Continue on another device** and scan the picture code it shows.

**For anyone else who gets the link**
- Once it is in use, the link shows only "This form is already open on another device." No answers and no ratings.
- **It locks on the tap, not when the link is opened.** Email programs often open links by themselves to check them, and that must not use up the link.

**If the real person is locked out,** for example with a new phone, they tap **Ask for a new link**. The owner approves with one tap and sends it. The old device is shut out, and the new link starts empty. **Changed while building:** the draft was to be kept, but whoever makes the new link could then open it and read what the person hadn't sent. Moving with the picture code keeps the draft.

**What is left:** someone could open the link before the right person does and say yes. Then the right person sees that the form is taken and asks for a new link. The owner cancels the first one, and anything written under it is set aside, not counted. An owner who can't accept that risk turns on sign-in for that project.

**After Send,** the form is locked. The link shows only "Sent."

### 2. Seeing the released comparison
The person must sign in. Always, with no setting to turn it off. They stay signed in on their own device, and don't need the second step to see only their own results.

### 3. Act has its own section
Act gets its own place in the menu, beside Build, Collect and Discover. In Phase 3 it holds what already works: requests for help and their status. Phase 4 adds the action plan, coaching and follow-up pages there. No page is shown that doesn't work.

### 4. Several observers of one person
- **Both views are there:** each observer separately, and the average. The reader switches with one tap. Separate comes first.
- **The average always shows** the number of observers and how far apart they were.
- **With more than two observers,** the reader picks which ones to include: any two, several, or all. The page always says who is included.
- **"Between observers" page:** gaps, patterns and trends. See step 5.

## How it runs without Ricardo
**After each step, in this order:**
1. Every automatic check runs, side by side where they don't depend on each other.
2. **A test robot uses the real screens** in a real browser, at phone and computer size. It presses the buttons, fills in forms and compares results. It also runs with the keyboard only, and checks labels, contrast and reading order.
3. **A separate agent tries to break the step,** without being told what the builder expects.
4. Problems are fixed, and each gets its own test.
5. The step is saved and pushed. `PROGRESS.md` says where to continue, so a new session can pick up after any interruption.

**When a choice comes up:** the agent picks the simplest safe option that fits the approved prototype, writes it in `PROGRESS.md`, and keeps going. The final report lists only the choices that matter.

**When something won't work:** after three honest tries, the agent uses a simpler version, or leaves out a part the gate doesn't need, and says so. It never weakens a test, a privacy rule or a score to get past a problem.

**It stops and asks only if:**
- a gate line can't pass without breaking a decision or a privacy rule
- it would cost money, go online, or touch real client data
- access is lost and can't be worked around

## The steps, in build order
The number in brackets is the package number in the roadmap.

### 1. Hidden parts [1, 7, 10]
**What exists:** the checker, the calculations, comparisons of two sides, and sample data in one shape.

**To build**
- A question can depend on an earlier answer. It uses the condition format the templates already have. A question that was never shown is recorded as "hidden," never as unanswered.
- Three kinds of comparison: one to one, one to many, and group to group. Today a comparison reads only one observer, even when a project allows several.
- The calculations between observers, listed in step 5.
- A written mapping between scales that changed. Without one, PACT refuses to compare and says why.
- Made-up answers for any project: good, borderline, poor, very few people, and one side missing. Command: `npm run simulate kits/<name>`.
- Saved examples load as demos, clearly marked as made up. The VMPI stores move out of the prototype's own shape.

**Done means**
- Each line of every `expected-results.md` has an automatic test.
- The checker refuses a question that can never be reached, and conditions that go in a circle.
- The "any subject" tests also cover conditions and the new comparisons.
- The private VMPI comparison still finds no differences.

### 2. The app frame [5, 6]
**What exists:** sign-in, two-step sign-in, invitations and permissions, all on the server. The server has no pages.

**To build**
- The React app (D34), sent by the same server on both hosts. No outside fonts, scripts or trackers.
- First-time setup of a copy, sign-in, two-step sign-in, and accepting an invitation.
- Home, the project switcher, plain-word help, and the Next step button, in the approved look.
- The test robot, with a picture of every page saved for comparison. It also runs on GitHub for every change.
- One shared set of parts: buttons, tiles, messages, waiting and error pages. Every color has a symbol and a word.
- PACT's own sentences are kept in one place, so Spanish can be added later (D42).
- Pages may load now, so the server's page-safety rules must change. They open only what the app needs.

**Done means**
- Someone can go from an empty copy to a signed-in Home without a terminal.
- Each person sees only the pages their role allows. The server still decides. The screen only hides.
- It works at phone size and with the keyboard only. Every button and picture has words a reading tool can speak.

### 3. Collect [4, 5, 8]
**What exists:** drafts, sending, reopening, release, form links and requests for help, all on the server.

**To build**
- The phone form: welcome, who will see the answers, questions, progress, review, Send, and a clear confirmation.
- Drafts that save as you go. A draft moves to another device with the picture code, a new link from the owner, or sign-in. A shared device can be cleared.
- A safe retry when the connection drops. Nothing is sent twice.
- Rounds: open, invite, watch who has answered, close and release. The owner sees counts, never early answers.
- Private links that lock to one device, as in decision 1, with cancel and replace.
- Links and email drafts that a person sends. PACT sends nothing by itself.
- An optional order, so one side sends first. The first side can set what was observed, and the second side sees that.
- Notes required for certain ratings, and requests for help with a status.

**Done means**
- A survey taker reaches the first question with no account, unless the project asks for one.
- Neither side can see the other before release. Tests ask the server directly, not only through the screen.
- A draft started on one device is finished on another.
- A forwarded link opens nothing on a second device. A program that only opens the link does not use it up. Replacing a link empties the draft and shuts out the old device. Each has a test.
- The test robot fills in the Training and onboarding forms at phone size.

### 4. Build [1, 3, 5, 9]
**What exists:** the checker with plain messages, versions, template sharing, and eight parts that switch on and off.

**To build**
- **The wizard, in seven steps:** purpose, audience, knowledge, questions, analysis, dashboard, and publish. Defaults first, with advanced settings tucked away.
- **The knowledge step** keeps a list of sources, with date and approval. Using them to explain findings is Phase 4. Attached files come later (D31).
- **The question editor:** add, reorder, copy and remove. Answer types, conditions, notes and tips. Reordering also works without dragging.
- **Rules and scoring,** with a preview of what each rule does to a sample answer.
- **The template library:** use, copy, export and share.
- **Uploads:** Word, Excel, CSV and text. A preview shows duplicates and problem rows before anything is saved.
- **Start with a survey you have:** the owner's words, PACT's suggestions and the open questions stay apart. This is done by hand, or by fixed rules. AI suggestions wait for Phase 4 (D33).
- **Previews:** each role, a phone, a very small group, and made-up results.
- **Publish:** a list of what changed, whether old results stay valid, and a way back to the last version.
- **Two people editing:** the second is told what changed, and nothing is lost.

**Done means**
- A newcomer agent makes a usable project alone. See step 7.
- A mistake shows beside the setting that caused it, in plain words.
- A project made in the wizard, exported, edited as a file and brought back has lost nothing.
- A sample add-on is installed and removed, and old reports still open.

### 5. Explore [1, 2, 5, 6, 7]
**What exists:** scores, comparisons, totals, themes, small-group privacy and frozen reports, all on the server.

**To build**
- Results for one round, and across rounds.
- Who to talk to first, with the reason for each place in the list.
- Side by side: both ratings, the gap and its direction, notes, and what was left out and why.
- **Between observers,** for reviewers and owners:
  - The gap between observers on each question, biggest first.
  - Whether one observer usually rates higher or lower than the others who saw the same people.
  - Questions where observers often disagree. That can mean the question or the standard is unclear.
  - Whether the gaps grow or shrink from round to round.
  - A plain sentence for each finding, with the numbers behind it. These come from fixed rules, not AI.
- Totals by group, with small groups hidden.
- Themes from comments. A person makes them by hand for now.
- Three controls above the dashboard: what are we deciding, which data, and what to compare.
- A dashboard to arrange: add, move, resize and remove cards, and save more than one layout.
- Each reader's own version, for example a reviewer, a region or an executive.
- Print, save as PDF, and export.
- The VMPI dashboard's jobs, checked one by one against the original (requirement BL-16).

**Done means**
- Coverage always shows as two numbers: people with a valid pair, and items that were paired.
- No average ever shows without the number of observers and how far apart they were. The average of the two sides is never shown as the result.
- "Between observers" compares only people who rated the same person, in the same event and round. A pattern needs at least 5 shared people. The owner can change that number. Below it, the page says "Too early to say."
- It never says which observer is right. The person being rated doesn't see this page.
- Screens, prints and exports use the same protected result. None shows more than another.
- "Unanswered," "not observed" and "not applicable" never look the same.
- The Training example shows exactly its expected results.

### 6. The Kit Builder [2]
**What exists:** the interview steps in `PLAN.md` and the playbook, section 5.

**To build**
- A skill in `.claude/skills/kit-builder/`, and a plain copy in `docs/agents/` for other agents.
- It reads the owner's documents first. Then it asks in rounds, with a recommended answer each time.
- With a real owner, it stops for approval at the questions, the scoring and the publishing. For the made-up example below, a second agent plays the owner.
- It writes the same project file the wizard uses, and runs the same checks.

**Done means**
- The wholesale parts example gets its questions through this interview, labeled as made up (D18).
- That project opens in the wizard with nothing lost.
- Client material never lands in this public repository (D28).

### 7. Proof [all]
- Every automatic check passes on Node.js with SQLite, and in Cloudflare's local runtime.
- **The newcomer test, by agent.** New agents, told nothing about PACT, get only the screens. They do the two tasks in `owner-test.md`, then build a project on a subject of their own. Three runs, and all three must pass. Anything that confuses two of them gets fixed.
- **What that doesn't prove:** an agent is not a person. It can miss what confuses people, and it doesn't tire or have a small thumb. So the test with a real person moves to the Phase 5 pilot, which needs real people anyway.
- A separate reviewer attacks the new screens and links, then checks every fix, including the last ones.
- **The online test site is not part of the gate.** Updating it needs a Cloudflare sign-in that only Ricardo can do. It can wait until he next signs in.
- One short report for Ricardo: what works, what was left out, the choices that matter, and pictures of the main pages. Reading it is optional.

## The gate
The agent checks these, with proof for each in `PROGRESS.md`.
1. All three newcomer agents produce a usable project on their own.
2. The Training example passes its `expected-results.md`.
3. The round trip between the wizard, the Kit Builder and GitHub loses nothing.
4. The VMPI scores still match the original.
5. The separate reviewer has no serious finding left.

If all five pass, the work goes to `main` under the first yes. If any fails, nothing is merged, and Ricardo gets one plain question.

## Not part of Phase 3
- **Phase 4:** AI of any kind inside PACT, the action plan pages in the Act section, reminders, the coaching workspace and the reviewer's work queue.
- **Phase 5:** the test with a real person and a real phone, client sites, password reset, erasing one person's data, protected campaign links, the full accessibility check, and the pilot.
- **Later (D31):** attached files, scheduled email reports, and a public add-on catalog.
- **No real client data.** An outside security review comes first.

## Time
These are judgment, not measured.
- **Ricardo's time: one yes.** Then an optional report of about 10 minutes.
- **Agent work: about 5 to 12 hours.** The links that lock to one device and the observer pages add up to an hour and a half. The Phase 1 review guessed 8 to 18, but Phases 1 and 2 ran faster than their guesses.
  - Step 1: half an hour to 1 and a half hours
  - Step 2, with the test robot: 1 to 2 hours
  - Step 3: 1 to 2 and a half hours
  - Step 4: 1 to 2 and a half hours
  - Step 5: 1 to 2 hours
  - Step 6: 15 to 30 minutes
  - Step 7: 15 minutes to 1 hour
- **What can pause it:** the computer sleeping, the app closing, or the usage limit of Ricardo's AI plan. The work continues from the last saved step.

## Risks
- **No person tries it before Phase 5.** Wording that confuses people may be found late, when changing it costs more. This is the main price of building without reviews. The approved prototype and the newcomer agents lower the risk. They don't remove it.
- **Ricardo's taste isn't checked on the way.** The approved prototype is the guide. Changes to the look can come after.
- **The builder (step 4) is the largest piece.** If it grows, the dashboard's resizing and extra layouts can wait. The gate does not need them.
- **Private links are a new way in.** They lock to one device, and get their own tests and their own attack. The gap that remains is in decision 1.
- **Someone with a shared form link can still answer more than once.** Phase 2 accepted this. Private links fix it only where they are used.

## Rules while building
- Nothing goes online without Ricardo's separate yes. Merging into `main` follows the gate above.
- The live VMPI tool is never touched.
- No subject words in the engine or the screens. The word check must cover the new app folder too.
- Before every commit: `npm run check:privacy`, `npm run check:modularity`, `npm run check:types`, `npm test`, and `npm run prototype`.
- After any change to the calculations: the private VMPI comparison, in the private repository's `phase-2-match/`.
- At the end of each step: update `docs/v3/phase-3/PROGRESS.md` and the wiki. The first builder creates that log.
