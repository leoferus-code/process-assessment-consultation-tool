# Phase 3 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder.

## December 25, 2026: the final review, and the gate

**All five lines of the gate pass.** The proof for each is in `REPORT.md`. Phase 3 goes into `main`, as Ricardo's one yes allows.

**The final review** found 14 problems, 7 of them serious. All are fixed, each with a test. The same reviewer then checked every round of fixes, until nothing serious was left. The later findings were nearly all about totals.

**How totals protect people now** (`engine/src/totals.ts`)
- `mayFollow` decides if new totals may replace the ones people have already seen. `totalsBy` decides what one look may show.
- Beyond counting people, they ask: can a reader work out what somebody got? A sum can be as low or as high as it can get (`givenAway`), or fit only one way because results move in steps (`everyoneCouldDiffer`).
- The server tells the engine what each result could have been: `oneNumber` in `server/src/actions.ts`, with `engine/src/possible.ts`.
- When it can't prove that nobody shows, the earlier totals stay.
- D35 lets a group of at least twice the smallest size show that it agrees. That counts for each end of the scale by itself.
- Averages leave the server with only the digits the screen shows.

**A mistake in our own tests.** Two test files used random numbers that repeated after about 10,000, so they tried the same cases again and again. Use `engine/tests/dice.ts` or the `dice` in `engine/tests/anything.ts`. When you write a random test, first check that it finds the mistake in the old version.

**Not verified**
- A real person, a real phone, and an outside security review.
- The online test site still runs Phase 2. Updating it needs Ricardo's Cloudflare sign-in: `docs/agents/PLAYBOOK.md`.
- The newcomer agents have not tried the wording that was improved after their test.
- Snapshots of totals keep every look. A project with hundreds of people and dozens of looks could come near Cloudflare's limit for one row. Check this before the pilot.

**Next:** Phase 4, when Ricardo says go.

## December 25, 2026: step 6, the Kit Builder, and the first half of step 7

**Built, step 6**
- The Kit Builder: `docs/agents/KIT-BUILDER.md`, and the same text as a skill in `.claude/skills/kit-builder/`. A test fails if they differ.
- `npm run validate kits/<name>`: first what is wrong, then remarks about the wording.
- The wholesale parts example has 30 questions, from a nine-round interview. An agent played the owner. No real person approved it. The record is in `kits/wholesale-parts/INTERVIEW.md`.
- The owner can change what comes first on the list, in the wizard under Analysis.

**The newcomer test, by agents.** Three agents who knew nothing about PACT got only the screens (`tools/newcomer.mjs`). Each had to explain why someone is first on the list, change that rule, and build and publish a project of their own.
- **All three finished all three tasks alone.** A swimming school (38 actions), an animal shelter with two sides (30), and a bakery with scores and two roles (about 45).
- What confused two or more of them is fixed: "What changed" showed the old order after a change, it used computer words, it didn't say when a change starts to count, "gap" and "points apart" meant the same, the choices of a ready-made list didn't show, and a new link pushed the last one off the screen.
- **What this doesn't prove:** agents are not people. The test with a real person is in the Phase 5 pilot.

**A separate reviewer attacked steps 4 and 5** and found 11 problems, 6 of them serious. All are fixed, each with a test in `server/tests/links.ts`, `app/tests/build.test.ts` or `app/tests/edit.test.ts`. The worst: the new page with counts grouped people differently from the team reports, so subtracting one from the other gave one person's answer.

**Known limits**
- In small groups many totals stay hidden. In the wholesale example, that made its owner join four small roles into one.
- A brief counts "not sure" as an answer.

**Next:** the final review, then the gate.

## December 25, 2026: steps 4 and 5, build and explore

**Built, step 4**
- The wizard in seven steps (`app/src/screens/build.tsx`). Each step edits one shared draft (`draft.read`, `draft.save`, `draft.publish`). Two people's changes are put together, and what both changed is shown (`together` in `app/src/edit.ts`).
- Starting from a survey, with fixed rules and no AI (`app/src/survey.ts`). Word, Excel, CSV and pasted lists.
- Preview as each role with made-up answers, add-ons, the project as a file and back, earlier versions.
- A sample add-on is in `docs/samples/`.

**Built, step 5**
- Overview, side by side, between raters, history, results, by group, answers without scores, totals, themes, saved reports and a dashboard to arrange (`app/src/screens/discover.tsx` and `dashboard.tsx`).
- Counts for questions without a score follow the same group rules as team reports (`engine/src/answered.ts`).
- Backup, restore, erase, older results and the log have pages.

**The original VMPI dashboard's jobs (BL-16), one by one**
- Sign-in first: yes. Looks for new results every 30 seconds: yes, on Rounds and Results.
- The list of places with the official result, weakest area, open must-haves, participation and change: yes, on Results. Sorting: yes.
- A link maker: yes, on Rounds. Backup, and bringing in results codes: yes, under Setup.
- The service department view: Results. Compare people: By group. The team reports: By group, one for each group. Print to PDF: yes.
- **Left out on purpose:** one staff member's own results. The server never shows a single staff form to anyone else (D35, D43). Each person sees their own result when they send.

**Choices made**
- A dashboard is saved for everyone as a small new version, without a separate publish step.
- "Usually rates lower" and the like are on "Between raters", which the rated person can't open.
- Reordering uses buttons and a list, not dragging. That works on a phone and with a keyboard.

**A separate reviewer attacked steps 2 and 3** and found 15 problems, 5 of them serious. All are fixed, each with a test in `server/tests/links.ts` or `app/tests/collect.test.ts`. The worst: whoever made a private link and kept it could open the person's form after they had signed in.

**Next:** step 6.

## December 25, 2026: steps 2 and 3, the frame and the forms

**Built, step 2**
- The screens are in `app/`: React, one program, one style sheet. `app/build.mjs` puts them together, and the server hands them out on both hosts (`server/src/pages.ts`). Nothing loads from another site.
- Every sentence of PACT's own is in `app/src/words.ts`. Every page is in the list in `app/src/pages.tsx`, with who may open it.
- The test robot is `app/tests/robot.ts`. It uses the installed Chrome. On every page it checks phone and computer size, tap sizes, labels, contrast and sideways scrolling. Its pictures go to `app/pictures/`, which git ignores.
- `npm run demo` opens PACT on this computer with every example. The setup key is `demo`.

**Built, step 3**
- Private links (D45): `pass.make`, `pass.look`, `pass.start`, `pass.ask`, `pass.renew`. Opening a link uses nothing up. Tapping "Yes, start" ties the form to that device.
- Moving to another device with a picture code: `form.move` and `form.arrive`. Once, within 10 minutes.
- Rounds, shared links, requests for help, people and their roles. One side can be made to send first, and the server enforces it.

**Choices made**
- A new link starts empty. Whoever makes it could open it first, and nobody may read another person's unsent draft.
- Results never show through a link. The owner invites the person by email, and their earlier form follows them to the account.
- Requests for help show to the people who handle them once both sides are in. Otherwise one side would see something of the other early.

**A separate reviewer attacked step 1** and found 13 problems, 5 of them serious. All are fixed, each with a test in `engine/tests/hidden-parts.test.ts`. The worst: a follow-up question could show what one person had said, when it waited for two questions, or when a stage skipped it.

**Next:** step 4.

## December 25, 2026: step 1, the hidden parts

**Built**
- A question can wait for an earlier answer: the setting `askWhen`, in `engine/src/asking.ts`. A question nobody was shown is "hidden". It never lowers a score or counts as a missing pair.
- The checker refuses a question nobody can reach, a circle, and a wait for a later question.
- Several observers: each apart, the average with its spread, and any of them (`engine/src/observers.ts`). The most urgent reason comes from any one observer, so an average never softens a critical answer.
- Between observers: gaps, who rates higher or lower, questions where they often differ, and the trend. It needs 5 people, or the number in `comparison > observers > minPeople`.
- Scale maps and round to round (`engine/src/rounds.ts`). Group to group uses only totals that are already safe to show.
- `npm run simulate kits/<name>`, and examples that open as demos. The made-up stores moved to `kits/vmpi/demo-data.json`.
- `npm run check` runs every check side by side, in about 30 seconds.

**A leak found and closed:** how many people saw a follow-up question tells what they said before it. So in a group, a follow-up shows only when the question before it shows, and neither does a section average that would hint at it.

**Choices made**
- "Usually rates higher" means at least 15 percent of the scale, in two thirds of the people. "Often differ" means a quarter of the scale, for half of the people. These are judgment, not measured.
- Words and dates can't open another question.

**Checked:** every check passes, and the private VMPI comparison finds no differences.

**Next:** step 2.

## December 25, 2026: the build starts

**Ricardo said:** "Yes, build it all." This is the one yes in `PLAN.md`, "Before it starts." It covers building all seven steps, pushing to `phase-3-screens`, and merging into `main` if every line of the gate passes. It does not cover going online, spending money, real client data, or the live VMPI tool.

