# Phase 1 progress: hand-over log

Newest first. The next agent starts here, then reads `docs/v3/PHASE-1-BRIEF.md`.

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
