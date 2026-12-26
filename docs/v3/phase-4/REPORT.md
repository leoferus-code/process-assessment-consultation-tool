# Phase 4 report

**December 25, 2026.** Reading this is optional. It says what works, what was left out, the choices that matter, and the proof for each line of the gate.

To look around yourself: `npm run demo`, then open the address it shows. The setup key is `demo`. Everything in it is made up.

## What works
- **A base and separate parts.** Everything beyond the base is a part in its own folder. When a part breaks, the rest keeps working, and the page says so.
- **What stands out.** One short card for each question, the most urgent first, with a next step.
- **Plans.** Write a task, take a ready-made one, paste a list, bring in a file, or accept a draft from AI. Dates, or check points of your own.
- **Calendar.** Buttons for Google, Apple, Outlook and any other calendar, and a private link that keeps a calendar up to date.
- **Did it help?** Three separate answers: the work is done, the goal was met, and something got better.
- **The talk.** Two people write their own comments, share one plan, and may still see it differently.
- **What needs you.** One list, the most urgent first.
- **AI, if the client wants it.** With an API key, a model on their own computer, or the AI app they already use. A wizard connects it, one question on each page. PACT works the same without it.

## The choices that matter
1. **AI apps can only read,** and approving one takes a fresh two-step code.
2. **Names and comments start off for AI,** apart for AI inside PACT and for AI apps. Small groups and unreleased results never leave PACT.
3. **While names are off, every word of a known person's name is taken out of what goes to an AI,** also in the project's own texts. Ordinary words can go with it. Texts in other alphabets that may hold a name stay in PACT whole.
4. **Leaders see words, not numbers,** about how plans go: "A few, or nobody", "About half", "Most, or everybody". They change once a month. In a small project they can stop for good when somebody leaves.
5. **Repeated requests for help show only to people who may read those requests.** The plan had them for leaders too, but that could show who asked.
6. **The private calendar link always says "A task in PACT",** never the words of the task.
7. **Coaching notes wait for release.** Before, a coach could write one earlier.

## Left out, or not proven
- **No real AI has answered yet.** The connections follow the companies' published formats, and the real Claude Code signed in once. The final test with Ricardo comes next.
- **No real calendar, phone or person.** Newcomers were agents.
- **Nothing went online.** The test site still runs Phase 2.
- **PACT can't find every name in a text.** Nicknames, descriptions and rare spellings get through. The page says so where comments are switched on.
- **Follow-up numbers are typed by a person.** Taking them from a new round isn't built.
- **One program runs all parts.** A part stuck in an endless calculation can hold up a client's own server.
- **Some older pieces still sit in shared files,** such as tables that old backups need, and the page that sets up scores.
- **No outside security review.** So made-up answers only, for now.

## How it was checked
- A separate reviewer attacked every area, then the joined whole. It found about 30 serious problems in new code along the way. All are fixed, each with a test. On the final version it found none.
- Six newcomer agents used only the screens. The first three found real faults that no test had caught. The second three did every task alone.
- The test that breaks parts fails when any page's data or any door of a part is not looked at.

## The gate
1. **A complete case runs from finding to follow-up without AI: passed.** `server/tests/acting.ts`, on both databases. The reviewer and six newcomers did it too.
2. **The wholesale plan runs through to its second check: passed.** `parts/plan/tests/kit-through.test.ts`, with that example's own dates.
3. **The Training cases say met, missed or not enough evidence: passed.** `parts/followup/tests/followup.test.ts` and `kits/training-department/tests/`.
4. **Results are identical with AI on, off, failing or taken out: passed.** `parts/ai/tests/cases.ts`.
5. **The base works alone, and the break test passes for every part: passed.** `server/tests/break-parts.test.ts` and `app/tests/break.test.ts`. All checks also pass with each of the fifteen parts taken out: fourteen on commit 680c5e8, and scores on ad02a06, which changes one test file.
6. **Newcomers finish their case alone, and one connects the pretend AI both ways: passed.** In the first group, one task was not finished. The second group finished everything. No button was misread by two of them. Small fixes after that were tested by the robot, not by new newcomers.
7. **VMPI scores match the original: passed.** The private comparison finds no differences.
8. **The reviewer has no serious finding left: passed.**

## Time
- **Ricardo:** one yes.
- **The build:** about 7 and a half hours on the clock, against a guess of 4 to 8 hours. The first full version stood after about 2 and a half hours. The rest was attacking, fixing and trying it out.
