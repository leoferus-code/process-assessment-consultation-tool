# Phase 1 progress: hand-over log

Newest first. The next agent starts here, then reads `docs/v3/PHASE-1-BRIEF.md`.

## December 21, 2026: the full VMPI example, by Claude Opus 5.6 in Claude Code

**Asked by Ricardo:** build the VMPI handoff into the demo, without private details, so he can show it to clients (D38).

**Done**
- New pages in Discover: all stores, where teams differ, and four team reports. Results now has the headline, the change since last time, speed to estimate and the one-point calculator.
- The form has the welcome text, the process steps, tips, word meanings, must-have marks and the optional time question. After sending, a person sees their own result.
- The action plan has owners and dates, and one plan for each store. There is a seven-step guided tour.
- All wording is data in `kits/vmpi/template.json` 1.1.0. New code: `prototype/src/units.js` and `teams.js`, and `teamColumns`, `tallyOf`, `sumOf` and `columnScores` in `logic.js`. None of it names a topic.

**Changed on purpose from the original**
- **Nobody who gave only a role is shown alone, even to the project owner.** The original's private dashboard compared single people. Here, teams are compared.
- **A named person is not listed alone when their team was joined with one staff member.** Otherwise subtracting would show that staff member's score.
- In the demo a form can be sent with blanks. It then gets no score.

**Check results**
- Self-test 285 of 285. All 14 scoring tests but the three about results codes now run, and so do the report privacy tests.
- Compared with the original's own code, outside this repository: 45,000 random answer sets and about 26,000 team columns, no differences.
- Privacy (with the private word list) and modularity: all clear. 133 screens at 390 and 133 at 1280 wide.
- Fixed an older problem found on the way: "What comes first" could scroll sideways on a phone.

**Not tested:** a real phone, a screen reader, other browsers, and printing on paper.

**Not in the demo:** results codes, survey links for a store, sign-in, backup and import, deleting results. They need the real engine.

## December 21, 2026: Phase 1 approved, recorded by Claude Opus 5.6 in Claude Code

- Ricardo: "Yes to all eight decisions." Recorded as D30 to D37 in `docs/v3/DECISIONS.md`, and in the roadmap.
- The review page in the prototype now shows as approved.
- **Carried forward:** the first-time owner test, before Phase 3 begins.
- **Next:** merge `phase-1-prototype` into `main`, only with Ricardo's separate yes. Then Phase 2, on his go.
- **Blocked:** Phase 2 needs access to the private repository.

## December 21, 2026: upload questions, by Claude Opus 5.6 in Claude Code

**Asked by Ricardo,** for step 3 of "Start from scratch".

**Done**
- "Upload questions" is on step 3 and step 4. It reads Word (.docx), Excel (.xlsx), CSV and plain text, or a pasted list. Code: `prototype/src/upload.js`, with no added packages.
- Nothing is added until the person has checked the list. Lines that don't look like questions, and repeats, start unticked, with the reason. The wording is kept, without its number or bullet.
- If the file has an answer type column, PACT uses it. An unknown type stays "Not decided yet".
- The file is read on the device and is not sent anywhere. Limits: 5 MB and 200 lines. PDF and older Word or Excel files are refused, with what to do instead.
- **"A mix" now works as it says.** Each question has its own answer type on step 4, and it reaches the form.

**Check results:** self-test 267 of 267; privacy (patterns only) and modularity all clear. Tried with real Word and Excel files, a Spanish CSV, a damaged file, an empty one, one over the limit, and a package built to unpack to 60 MB. 86 screens at 390 and 94 at 1280 wide.

**Not tested:** files from Google Docs, Pages or Numbers, and choosing a file on a real phone.

## December 21, 2026: Wave D, the review pack, by Claude Opus 5.6 in Claude Code

**Done**
- `GATE-REVIEW.md`: what was built, a 10-minute tour, what was and wasn't tested, eight decisions with recommendations, and a new estimate for Phases 2 to 5.
- The same document is a page in the prototype, linked at the top of Home. The build reads it, so there is only one copy. Each decision has buttons, and the answers can be copied. They stay in that browser.
- The specifications are complete for the gate. What is left says "to fill (Phase 2 design)".
- The technology comparison (D12) is in `SPEC-hosting-and-updates.md`, section 7, with facts checked on the makers' own pages.
- `ROADMAP.md` points to the new estimate.

**Check results:** self-test 257 of 257; privacy (patterns only) and modularity all clear. The 10-minute tour was followed word for word, by button name. That found two problems, both fixed: two buttons called "Next" during the guided tour, and the tour staying open after switching projects.

**Still open in Phase 1:** the first-time owner test (C2), on hold. Decision 8 asks whether to go on without it.

**Next:** Ricardo's answers to the eight decisions. Then write them into `DECISIONS.md` and the roadmap, and merge to `main` only with his yes.

**Blocked:** waits for Ricardo's review. Phase 2 will need access to the private repository.

## December 21, 2026: the full instructor demo, and hidden samples, by Claude Opus 5.6 in Claude Code

**Asked by Ricardo:** replace the instructor example with his demo, with all of its functions. He saw a mock-up first. He also asked for a hidden switch to hide any sample.

**Done**
- All 43 functions are listed, with where each one is, in `PORT-CHECKLIST.md`.
- People, stories, prompts, the message and the tour are data, in `prototype/content/training-department.json`. **Nothing in `kits/` changed,** and the ratings are the same.
- The demo's own wording and names were not copied. They stay private (D27, D28).
- **Hidden sample panel.** Tap the demo label at the top five times quickly, or press Ctrl + Shift + H. It hides samples from the menu, Home, links and the self-test details. It is not a lock: hidden samples are still inside the page file. To leave a sample out completely, build with only the wanted folders, for example `npm run prototype -- vmpi`.

**How it works**
- `prototype/src/keep.js` keeps changes in the browser, for samples with named people. The tour and the owner test run on a practice copy.
- The build now also runs the self-test on the joined page. A joining mistake had broken typing in forms, and only the real page showed it.

**Check results:** self-test 256 of 256, in the files and in the joined page. Privacy (patterns only) and modularity: all clear. 72 screens at 390 and 72 at 1280 wide, with every section opened. Each group in the checklist was used in the page, including a reload.

**Not tested:** a real email app opening, a real phone, a screen reader, and other browsers.

**The first-time owner test (C2) is on hold.** Ricardo can't have someone else test yet.

**Next:** Wave D, on Ricardo's go. Its review pack should say that C2 has not been run.

## December 21, 2026: every page says what to do next, by Claude Opus 5.6 in Claude Code

**Feedback from Ricardo:** on the Build page "What it says now", nobody could tell what to do next.

**Done**
- Every project page now has one instruction, "What to do", and one "Next" button.
- The main path is one list, `PATH`, in `prototype/src/help.js`. A page a project doesn't have, or a role can't open, is skipped. After the last page it goes around again.
- "What it says now" is now "Summary". It says there is nothing to do there, and puts the next step at the top.
- **Keep this rule for new pages:** add the page to `HELP` and `DO_HERE`. A test fails if a page has no instruction.
- The cascade picture on Home is unchanged.

**Check results:** self-test 234 of 234; privacy (patterns only) and modularity all clear. 72 screens at 390 and 72 at 1280 wide. The Next button was followed from start to finish in all four samples.

**Next:** the first-time owner test, then Wave D.

## December 21, 2026: Home picture is now a cascade, by Claude Opus 5.6 in Claude Code

Ricardo asked for this. The picture on Home starts with "Your project", then steps down through Build, Collect, Discover and Act. It replaces the hub described in section 4 of `PHASE-1-BRIEF.md`. **Use the cascade from now on.** Checked at 390 and 1280 wide. Self-test: 231 of 231.

## December 21, 2026: Wave C, by Claude Opus 5.6 in Claude Code

**Done**
- **C1, setup and copies.** The "Setup" page: seven steps for each of the three hosting modes, ending in a private preview. Hosting by someone else stops until the agreement is signed. "Updates" shows a security fix and a normal update, each with now, later or skip. "Move or restore" lists the steps and the five checks. The written tests are in `SPEC-hosting-and-updates.md`, section 4.
- **C1a, connect your AI.** The "AI" page: three choices, each saying what leaves PACT and who pays. The preview is built from the open project by the real group-privacy rule. No screen has a place to type a key or password.
- **C2, prepared but not run.** The "First-time owner test" page gives two tasks, times them, counts hints and builds the notes. It is linked from Home. The script is in `owner-test.md`.

**Check results**
- Self-test: 231 of 231 checks pass; 11 lines are listed as not tested, with reasons. Privacy (patterns only) and modularity: all clear.
- 72 screens checked at 390 wide and 72 at 1280 wide, plus every setup step in each mode, and the owner test from start to finish.

**Not tested:** a real phone, a screen reader, the "Copy the notes" button on a phone, and a real first-time person.

**Choices made, for Ricardo to confirm at the gate** (adds to the earlier lists)
7. **One person's released result goes to an AI only when names are switched on.** Without that, a result about one person would go out as if it were a group.
8. **A project's official result may go to an AI,** though it comes from one person's form, because it stands for the whole place.
9. **The Discover page that sets the priority order is now called "What comes first",** because "Setup" now means setting up a copy.

**Next:** run C2 with the person Ricardo chooses, put the notes in `owner-test.md`, then Wave D (the gate pack).

**Blocked:** C2 needs Ricardo to choose the tester. Wave D waits for his go.

## December 21, 2026: Ricardo's first review of Wave B, by Claude Opus 5.6 in Claude Code

**His feedback**
- The project menu needs a "New project" choice.
- "Smallest group shown", the AI helper card, and "Make a good edit" were not clear.
- **Standing rule from him:** lay people will use PACT. Before someone picks an option, the screen must say what it does, and how it differs from the others.

**Done**
- "+ New project" is in the project menu. Half-typed answers are kept.
- The page is now called "Change this project". It says most people only need the first way.
- The group setting asks a plain question, and shows made-up teams changing between shown and hidden. The real rule decides which.
- The AI card says it is pretend, how the finished one would work, and what it can never do. It has three sample requests. One is refused on purpose.
- The file card is marked "For developers. You can skip this." Each button says what it will do first.
- Every page now says what it is for, with a "What do the words mean?" list. The words live in `prototype/src/help.js`.

**Check results:** self-test 211 of 211; privacy (patterns only) and modularity all clear. 44 tabs clicked through at 390 and at 1280 wide, with the word lists open.

**Confirmed by Ricardo:** "Save as a file" works in his browser. The file he saved loads back correctly.

**Still not tested:** a real phone, a screen reader, and whether a lay person finds the new wording clear. The first-time owner test (C2) should check that.

**Next:** Wave C, on Ricardo's go.

## December 21, 2026: Wave B, by Claude Opus 5.6 in Claude Code

**Done:** all six packages. Where to find each one (project, then step, then tab):
- **B1, start from a survey:** Instructor observation, Build, "Start from a survey".
- **B2, three ways and add-ons:** every project, Build, "Edit it three ways" and "Add-ons".
- **B3, forms:** every project with questions, Collect, "Forms".
- **B4, comparing two views:** Instructor observation, Discover. Six tabs: Who to talk to first, Side by side, Coaching, History, Totals, Setup.
- **B5, dashboard and plan:** Wholesale parts, Discover, "Dashboard"; and Act, both tabs.
- **B6, privacy and review tests:** VMPI, Discover, "Five review tests". Themes: New employee onboarding, Discover.

**Check results**
- Self-test: 207 of 207 checks pass. Another 11 lines in the example documents are listed on the self-test page as not tested, each with its reason. Most need the private original or the real engine.
- Privacy (patterns only) and modularity: all clear. No topic words in `prototype/src`.
- The logic was broken on purpose in 8 ways. The tests caught 6. One was harmless, because a second check still hides the group. The other showed the order of the people list was untested; a test was added.
- Clicked through in the desktop app's built-in browser: 44 tabs at 390 wide and 62 screens at 1280 wide, plus each main flow. Checked for overflow, small buttons, missing labels, and more than one glowing card.
- Radio answers work with the arrow keys.

**Not tested:** a real phone, a real screen reader, a full keyboard-only pass, Safari or Firefox, paper or PDF output, and the browser's own save step.

**How it is built**
- `prototype/content/<example folder>.json` holds extra made-up material for one example. A value starting with "@" is read from that example's `demo-data.json`, so no figure is typed twice.
- Which tabs appear depends on what the template and data contain, never on which template it is.
- Each screen file exports its views and its actions. `app.js` connects them.

**Choices made, for Ricardo to confirm at the gate** (adds to the Wave A list)
4. **A form can be sent with unanswered questions, but not without a required note.**
5. **Theme counts show as "5 or more people", never the exact number.** An exact count can reveal who did not say it.
6. **Changing the priority order shows its effect first,** and applies to every screen at once.

**Proposed neutral additions** (adds to the Wave A list; nothing changed in `kits/`)
4. Which card counts what, in the reviewer's task list. Today the template only holds the card names.
5. A `welcome note` content type, `intro`, shown at the start of a form.

**Found, for Phase 2**
- If everyone in a visible group gives the same answer, the group's result reveals each person's answer. The current rules don't cover this.
- The mock-up broke priority ties by person. The decided rule (D22) uses question order, so three people appear in a different order from the mock-up.
- "Which answer produces this list" is missing for scoring test 10, so its exact list can't be checked here.

**Next:** Wave C. C1 (setup and updates), C1a (connect your AI), then C2 (the first-time owner test).

**Blocked:** Wave C waits for Ricardo's go. C2 needs Ricardo to choose the tester.

## December 21, 2026: "Start from scratch", by Claude Opus 5.6 in Claude Code

Ricardo asked for this before Wave B, reviewed a pitch and a mock-up, added the "Verbatim by the client" choice, and said "Build it."

**Done**
- A first card on Home, five questions, a review page, and saving to and loading from a file. It covers the plan's "blank project" (`PLAN.md`, section 5), which had no Phase 1 package.
- Code: `prototype/src/start.js` (logic) and `start-screens.js` (screens). Example text is data, in `prototype/content/`.
- A project made here opens in Build, Collect, Discover and Act through the same code as the samples.

**Rules it follows**
- Whatever the person skips stays out of the template and is listed as empty. Nothing is guessed.
- "Verbatim by the client" keeps the words character for character. They never become a setting by themselves. The review page asks a person to choose the matching settings.
- A file loads only if it matches exactly what this screen would write. Damaged or changed files are refused.
- Nothing is stored. The page asks before an unsaved project is closed.

**Check results**
- Privacy (patterns only) and modularity: all clear. Self-test: 140 of 140. The logic was broken on purpose in 5 ways, and all 5 were caught.
- All 960 combinations of choices use only the shared sections, and save and load back the same.
- `tools/check-modularity.mjs` was also run on 30 generated projects: 0 problems.
- Clicked through at 390 and 1280 wide in the desktop app's built-in browser.

**Not tested:** the browser's own save step and "leave this page?" question (the saved contents were checked, not the file landing on disk), a real phone, and a screen reader.

**For the gate:** the client's words are kept in the existing `content` section, with a new content type, `verbatim`. No section or field was added to the shared shape. Phase 2 should confirm the type.

**Next:** Wave B. B1 can reuse the verbatim card for its "source wording" column. B3 supplies the phone form that "See what people will be asked" should open.

**Blocked:** Wave B waits for Ricardo's go.

## December 21, 2026: Wave A, by Claude Opus 5.6 in Claude Code

**Branch:** `phase-1-prototype`, started from `main` at `18754d3`.

**Done**
- **A1, page frame and shared logic.** Code in `prototype/`. Build it with `npm run prototype`, then open `prototype/dist/index.html`.
- **A2, specification outlines.** Six files in this folder. Headings are complete. What Wave A settled is filled in; the rest says "To fill".

**Check results**
- `npm run check:privacy`: all clear. It checked patterns only, because the private word list was not on this computer.
- `npm run check:modularity`: 0 problems.
- `npm run prototype`: 128 of 128 self-test checks pass, and no topic words in `prototype/src`.
- The logic was broken on purpose in 8 ways. The self-test caught all 8. An uncovered line added to the example's document also failed, as it should.

**Tested in the desktop app's built-in browser**
- All 24 screens (4 projects by 6 pages) at 390 and 1280 wide: nothing runs off the side.
- At 390 wide: no text under 15 px, and no button or menu item under 44 px tall.
- Switching project, switching role, an unknown address, and the on-screen print view.

**Not tested**
- A real phone, a real screen reader, a full keyboard-only pass, actual paper or PDF output, and Safari or Firefox.
- The fonts come from Google Fonts. With no internet the page still works, in the device's own fonts.

**In progress:** nothing half done.

**Next:** Wave B, any package. B4 can call `compare()`, `priority()` and `programCoverage()` directly. B6 can call `suppress()` and `filterIsSafe()`.

**Blocked:** Wave B waits for Ricardo to see Wave A and say go.

### How the prototype is put together
- `prototype/src/logic.js`: the shared rules. Screens must call these, never copy them.
- `prototype/src/app.js`, `style.css`, `index.html`: the frame and the look.
- `prototype/tests/run.js`: the self-test. It reads the expected answers out of the example's own documents. It may name example items; `prototype/src` may not.
- `prototype/build.mjs`: reads every template in `kits/`, runs the self-test, checks for topic words, and writes one page. It refuses to build if either fails.

### Choices made, for Ricardo to confirm at the gate
1. **Before release, the releasing role can open the comparison once both sides are sent.** The documents say neither side sees the other before release, and also that the releasing role reviews the comparison and then releases it. Both hold if "side" means the form.
2. **When one side is missing, nothing leads.** A critical answer already sent still goes to review.
3. **PACT's own smallest group is 2.** A template can ask for more, never less. If one small group is hidden, the next smallest is hidden too, so nobody can subtract to find it.

### Proposed neutral additions to the shared template shape (nothing changed in `kits/`)
1. **What a role can see, as data.** `privacy.access[].sees` is a sentence, so an engine can't enforce it. Proposed: a list of permissions beside the sentence.
2. **A short label for each priority level.** The five levels have conditions but no names. The prototype builds the words from the condition. Proposed: an optional `label`.
3. **One shape for demo data.** The two Training demo files differ, and one uses a topic word as a field name. The build adapts them. Proposed: one `collections` list.

### Noticed, not changed
- The Training demo files say template version 0.2.1. The template is now 0.4.0. Its changelog says item numbers and rules did not change, so the prototype compares them as they are.
