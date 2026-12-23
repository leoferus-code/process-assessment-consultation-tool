# Phase 2 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder.

## December 22, 2026: Phase 2 approved

**Ricardo approved Phase 2:** "Yes, approve it." This is step 16.

**Known and accepted as still open:** the reviewer has not checked its last 4 fixes, the VMPI match has not run on the real Cloudflare, and an outside security review is needed before any real client. The other limits are listed below.

**Merged into `main`** on December 23, 2026, on Ricardo's separate yes: "Proceed."

**Next:** the first-time owner test, before Phase 3 starts (D37).

## December 22, 2026: step 15, the private sandbox, by Claude Opus 5.6 in Claude Code

**Ricardo said yes,** and asked to keep the sandbox when the tests are done. Don't delete it.

**Online now:** the program `pact-sandbox` and the database `pact-sandbox-db`, with made-up data only. Both names were free. The live VMPI tool and its database were not touched.

**Tested on the real Cloudflare:** `node tools/test-online.mjs <the copy's folder> <kit folder> [more kits]`. All 8 groups pass: strangers, two-step sign-in, a two-sided comparison equal to the engine's, backup, erase and restore, comments hidden at 4 people and shown at 5, a scored survey, sign-out, and guessing passwords. Requests took about 0.1 to 0.7 seconds.

**A bug it led to:** Cloudflare starts several copies of the program at once. On an empty database, all of them made the tables, and only one could be first. The others gave an error page. Repeated locally every time, then fixed in `host-cloudflare.ts`, with a test. One error 500 was seen online just after the first publishing. This may have been the cause, but its text wasn't kept, so that is not proven.

**A weak test, now repaired:** the made-up answers skipped questions that use the default scale. So "every kit through the database" compared almost nothing for those kits. It now compares real answers, and passes.

**Where its keys are:** in the main checkout, `Backup/pact-sandbox/`. Git ignores that folder. They are random test keys. Without them the sandbox can't be tested again, only made again.

**Not tested:** which Cloudflare plan the account has, a VMPI match on the real Cloudflare (it passed in the local runtime), many people at once, and a real phone.

**Decided later the same day:** temporary client sites, for Phase 5 (D44).

**Next:** step 16, Ricardo's gate review. Then his separate yes to merge into `main`.

## December 22, 2026: steps 9 to 14, by Claude Opus 5.6 in Claude Code

**Decided by Ricardo:** small teams stay protected (D43). Temporary client sites are in the plan, for Phase 5 (D44).

**Built**
- Step 9: eight ready-made parts that switch on and off, and add-ons that are only data.
- Step 10: sharing a template. It holds back passwords and keys, and asks about emails, phone numbers and private links.
- Step 11: a project without scores, from the first form to the themes.
- Step 12: sealed backups, restore, erasing a whole project, bringing in older results, and reading older template files.
- Step 13: `node tools/make-copy.mjs <new folder> <node or cloudflare> <kit folder>`. It uploads nothing.
- Step 14 was already done.

**Corrected:** the log for step 3 said older template files are still read. Two of the four older samples were refused. Now all four are read.

**VMPI match through the server:** 43 made-up results from the original, five places, no differences in the official scores. It ran on SQLite and in Cloudflare's local runtime. That is most of step 16.

**The reviewer attacked it a third time.** The 6 fixes from last time hold. It found 9 more holes in the new code, 2 of them serious. All 9 are fixed, and each has a test. For example, an owner could have used a move to open a staff member's own form. A fourth look found 4 smaller gaps. Those are fixed and tested too, but the reviewer has not checked those last 4 fixes.

**What follows from those fixes**
- After a restore, nobody but the keeper has any rights, until an owner gives them again. PACT lists who had what.
- After a move, unsent drafts are emptied. Sent forms still count, but can't be opened.
- A round that was open when its backup was made can't go on after a restore.
- Results brought in from another tool never share a round with people's own forms.

**Known limits**
- Someone with a form link can fill in several forms. PACT can't tell, so a small group could be made to look large enough.
- One person's data can't be erased yet, only a whole project.
- After a move, people must be invited again. Their finished rounds follow them.
- A backup is made by hand. There is no schedule yet, and a very large project may not fit in one request.
- When older results come in, their plans, times, names and place details are left out. PACT lists what it left out.

**Next:** step 15, the private sandbox (done, see above).

## December 21, 2026: three answers from Ricardo, relayed by another session

- **Four checks were added to the first-time owner test:** no sign-in for survey takers, a real phone, read aloud, and symbols with words on every color.
- **Spanish comes no earlier than the pilot** (D42).
- **The private comparison script** is saved in the private repository, in `phase-2-match/`, with Ricardo's yes. Run it after any change to the calculations. It must end with no differences.
- **Found while adding the first check:** in a two-sided comparison, both people need an account today. Ricardo's wish is no sign-in for survey takers, unless the project says otherwise. To settle in Phase 3, before the form screens are built.

## December 21, 2026: steps 7 and 8, sign-in and privacy, by Claude Opus 5.6 in Claude Code

**Built**
- **Sign-in** with Better Auth 1.7.31, only in `server/src/sign-in.ts`. Invited people only. Owners, and anyone who can see other people's answers, need two steps. Eight of the library's pages are open, and the rest are shut.
- **Every action has a check** (`server/src/actions.ts`). "It isn't there" and "it isn't yours" look the same from outside.
- **Two programs:** `host-node.ts` and `host-cloudflare.ts`. Everything else is shared.
- **The six privacy rules (D35).** The AI rule is written and tested, but no AI is connected.
- What was decided on the way is D41.

**How it was attacked**
- Every possible set of answers for small teams was tried, to see if a reader could work out what everyone said. Nobody can.
- Totals: 500 random sets of people, and 150 that grow over time. No adding or subtracting finds one person.
- Nine protections were weakened on purpose. The tests caught all nine.
- **A separate reviewer then found 13 holes the tests had missed, 5 of them serious.** It attacked the fixes again and found 6 more, 1 of them serious. All 19 are fixed, and each has a test in `server/tests/door.ts`. The reviewer has not checked the last 6 fixes. For example, someone with only the setup permission could open released answers to a friend.

**Known limits**
- In an anonymous project, one person can answer several times. PACT can't tell, by design. So someone who fills in several forms could make a small group look large enough.
- Totals can stand still for a while, until enough people are new in every group.
- A person's writing style can give them away in a comment.
- There is no password reset by email yet, because no email service is chosen. There is also no way yet to delete a person's data. Both are needed before real clients.

**Not tested:** a real Cloudflare account, a real phone app for the codes, many people at once, and an outside security review. The roadmap's field pilot should not start without that review.

**Waiting for Ricardo:** the small-team question in step 8 of the plan.

**Next:** step 9, add-ons.

## December 21, 2026: steps 4 to 6, and any subject, by Claude Opus 5.6 in Claude Code

**Asked by Ricardo:** steps 4, 5 and 6 in one go, and certainty that PACT isn't limited to the subjects it has templates for (D40).

**Limits found and removed**
- A scored project with a comment question could never get a score.
- "Not applicable" counted as zero points. Now the question is left out. VMPI has no such answer, so its scores are the same.
- A project could have only two sides. Now it can have more, and a comparison looks at the two it names.
- Answers could only be words or one choice. Now also a number, a date, or several choices.
- A rating that relied on the project's default scale was treated as undecided.

**Proof for any subject** (`engine/tests/any-subject.test.ts`)
- New words, same results: all four kits, and 400 made-up projects.
- 1,500 made-up projects, in several alphabets, run from the check to the results.
- What still limits a project is listed in `docs/v3/MODULARITY.md`.

**Built**
- Step 4: the four building blocks as records, each checked on the way in.
- Step 5: connectors in `server/src/ports.ts`. One set of 17 tests runs in both places: SQLite in Node.js, and D1 in Cloudflare's local runtime.
- Step 6: every form keeps its version. A new version that changes meaning must say so in its number. New words need a person to confirm them.
- Two people saving at once: the second is told, and nothing is lost.
- An anonymous project keeps no person and only the day, never the time.

**Also found and fixed:** 30 February was accepted as a due date.

**Not done, and important**
- **`server/src/records.ts` does not check who is asking.** Nothing may be put online before steps 7 and 8.
- Nothing ran on a real Cloudflare account.
- Large projects were not timed. Reading results asks the database once for each form, which should become one request.

**New tools, used only for building:** `miniflare` (Cloudflare's local runtime) and `esbuild`. Neither is part of what a client runs.

**Next:** step 7, sign-in and permissions.

## December 21, 2026: step 3, the template checker, by Claude Opus 5.6 in Claude Code

**Done**
- **Ricardo chose Better Auth** (D39). It is not added yet. That is step 7.
- **The checker:** `shape.ts` lists every setting, and `check.ts` checks what the settings mean together. Each problem has a place and a plain sentence.
- **The five additions (D36)** are in the engine and in every kit that needs them. The format is now `pact-template/0.3`. Older files are still read.
- **Sample data has one shape.** The prototype's build no longer guesses.
- **Kit versions went up by one step.** No question, point, weight or rule changed.

**For Ricardo to look at some time**
- What each role may see is taken from the sentences that were already there. For the Training example, those sentences are still marked "to confirm".
- The onboarding example has a new welcome note. The words are mine.

**Found on the way**
- A misspelled condition on a task card would have shown 0, as if all was done. The checker now refuses it.

**Not done here**
- The prototype still shows and hides pages from its own list. The access list becomes real protection in step 7.
- The demo stores for the VMPI example are still in `prototype/content/vmpi.json`, in the prototype's own shape. They move in step 4.

**Next:** step 4, the four building blocks.

## December 21, 2026: first deliverable, by Claude Opus 5.6 in Claude Code

**Done**
- `PLAN.md`: the 14 roadmap packages in build order, with the two gate additions.
- `SIGN-IN.md`: comparison of sign-in libraries. Better Auth is recommended.
- The calculations moved from `prototype/src/logic.js` to `engine/src`, in TypeScript. `logic.js` now only passes them on, so there is one copy.
- New: results codes (`engine/src/codes.ts`). The format is data, in `kits/vmpi/results-code.json`.
- New: `teamFacts`, everything a team report may show, with no person, name or note in it.
- GitHub now runs every check on every change, with Node.js 24. The oldest version that works is 22.18.

**Changed on purpose**
- An answer that is not on the scale now blocks the score, as in the original. The prototype's old code stopped with an error.
- A score that lands exactly on a line has a tiny allowance for how computers keep fractions, as in the original.
- A staff results code that was tampered with to carry a name or a plan loses both. The original drops only the name.

**Check results**
- Engine and example tests: 111 pass, 2 are listed as covered by the prototype's self-test instead. Those two are about pages.
- Prototype self-test: 285 of 285. Types, modularity, and privacy with the private word list: all clear.
- With every kit removed, the engine's own 15 tests still pass.
- **Compared with the frozen original, outside this repository, with no differences:** 60,000 random answer sets, 2,517 that land exactly on 50 or 80, 4,000 results codes in both directions, 4,000 team mixes, the three made-up dealers (33 people), and the dashboard demo (10 results). A weight changed on purpose was caught, so the comparison works.

**Not tested**
- The prototype was opened in one desktop browser: 20 pages across the four samples, no errors. Not tried on a phone, and not every button was pressed.
- Nothing ran on a real Cloudflare account, and nothing was deployed.

**Standing permission, from Ricardo on December 21, 2026:** commit and push to the Phase 2 branch, for all of Phase 2. Merging into `main` still needs his separate yes.

**Next:** step 3 of the plan.
