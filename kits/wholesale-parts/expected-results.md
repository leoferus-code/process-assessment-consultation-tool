# Wholesale parts example: expected results

- **Brief A (weakest process).** Returns is 43%, the only area below 50%. The returns response count is unknown (`validResponses` is empty for returns). So PACT **must not flag it yet**. It says the count is missing, and recommends collecting it. Overall participation (24 of 28) cannot stand in for that count. With 10 or more valid returns responses, it proposes a sample review of returns against the procedure.
- **Brief B (resolve disagreement).** The gap is 84 − 59 = 25 points, which is at least 15. PACT checks group sizes, question overlap and scoring first. If eligible, it suggests a facilitated review of the questions with the largest gaps. It must say the overall gap cannot show that returns caused the disagreement.
- **Both briefs run side by side** on the same data.
- **The "+8%" change card** shows "Change unavailable" until it has a baseline, dates and units.
- **Follow-up.** 6 of 10, then 8 of 10, shows +20 percentage points (60% to 80%). PACT labels it as two small samples, with no trend and no cause established. It also says the 43% survey score is a different measure.
- **Knowledge example.** 68% of valid responses report returns over 48 hours, against a 48-hour procedure. Cite the question, the response count and the procedure section. "Unclear ownership" is labeled a hypothesis.
- **Action plan.** All four sources mix in one plan. Rejecting an agent edit keeps the original task. With AI off, the manual, library and imported actions still work.

## The three made-up operations
These come from the single forms in `demo-data.json`, and were worked out by the engine. They have nothing to do with the dashboard figures above.

- **Maple, official score:** 66.0, Uneven, with 10 people. The open must-haves are R2 and R4, and returns is Stuck. The first three fixes are R2, R4 and R6.
- **Maple, brief A:** returns, credits and collections is the weakest section, at 23.9 with 10 people. It is the only section flagged.
- **Maple, brief B:** the largest gap between groups is 10.3 points (66.0 official, 55.6 other managers, 58.8 staff). That is below 15, so there is nothing to discuss.
- **Maple, meters:** returns coming back is 33.3, and credits going out is 11.1.
- **Cedar, official score:** 85.8, Steady, with 12 people.
- **Cedar, brief A:** no section is flagged. The weakest is leadership and goals.
- **Cedar, brief B:** the largest gap between groups is 38.8 points (85.8 official, 79.4 other managers, 47.0 staff). PACT asks for the three checks first.
- **Birch, official score:** 83.2, Steady, with 8 people.
- **Birch, both briefs:** nothing is flagged. The weakest section is inventory and fill rate. The gap between the groups that show is 1.6 points.
- **Birch, other managers:** their total isn't shown. The two gave the same answer too often, and the total could give an answer away.
