# Phase 3 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder.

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

