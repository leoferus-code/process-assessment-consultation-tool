# VMPI example: expected results (the parity test)

The new engine must give exactly these results with `template.json`. They come from `pact-private-archive/baseline/tests.js`, `pact-private-archive/baseline/online/report.test.js` and `pact-private-archive/baseline/online/mockup.mjs`, which are frozen.

## The 14 scoring tests (`pact-private-archive/baseline/tests.js`)
1. Running 90 days or more, everything "In place": 100, Green, 33 questions.
2. Everything "Partly": 50, Yellow, no Red roles.
3. Everything "Not sure": 0, Red. Every fix starts "Find out".
4. Only A1 "Not yet": section A is 12 of 15, the total is 97, Yellow, and the open must-have is A1.
5. Not started, everything "In place": C6, F2 and F3 are hidden, 30 questions, 100, Green.
6. Only B1 "Not yet": section B is 17.1 of 20, the total is 97, Green.
7. D2, D3 and D4 "Not yet": the total is 80 or more, Parts is Red, so the color is Yellow, and the reason names Parts.
8. Band edges use the unrounded number: 79.96 is Yellow, 80 is Green, 49.99 is Red, 50 is Yellow.
9. A missing answer (D3) blocks the score.
10. Everything "In place" except F1 and A3 "Partly", and A2, B2, C2 and D2 "Not yet": the fix order is F1, C2, A2, D2, B2: must-haves first, then most points lost, then question order.
11. The must-haves are A1, C1, D1, E1, E2 and F1, and the section weights add up to 100.
12. A results code rebuilds the same record, and carries no notes.
13. A code survives email line wraps and reply marks, and a damaged code is refused.
14. Staff codes never carry a name or a plan.

## Report privacy tests (`pact-private-archive/baseline/online/report.test.js`)
- 511 team-size combinations: every staff column has 2 or more people, at most 1 person is hidden, the tallies add up, and nothing leaks.
- Mixed stages: a one-person tally is hidden.
- Averages equal each person's own scores.
- The facts section is the same in every report, HTML is escaped, and the Service Manager's name does not leak.

## Demo stores
- **Three generated dealers** (`pact-private-archive/baseline/online/mockup.mjs`). The answers are seeded (seed 20261203). The engine must give the same scores as the baseline for the same answers.
  - Green: Service Manager target 87, General Manager 90.
  - Yellow: Service Manager 62, General Manager 74.
  - Red: Service Manager 39, General Manager 52.
- **Dashboard demo** (`pact-private-archive/baseline/online/build.js`): "Sample Motors" with 9 results, including two Service Manager attempts. "Example Motors" is at the not-started stage.

## New checks PACT adds for this template
These come from the VMPI review of December 14.
- Changing the stage shows the difference between 30 and 33 questions, and Discover explains it.
- Compare across stages using the shared questions only. The 3 extra questions are shown separately.
- A shared report with one staff response, then two, then a filter back to one, reveals nothing in charts, totals, exports or AI summaries.
- Changing a rule leaves old reports with their original meaning.
- Old live results have no template version. They are read as version 1.0.0.
