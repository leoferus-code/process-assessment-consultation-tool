# Phase 3 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder.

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

