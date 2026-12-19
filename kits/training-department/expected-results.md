# Training example: expected results

These are the results the engine must give for `demo-data.json` under the example settings in `template.json`. They are proposed test settings. The client approves the thresholds, which perspective carries authority, the priority order and the tie-breaking.

**Gap** = self minus observer. So 4 against 2 is +2, and 2 against 4 is −2.

## Event E1: side-by-side comparison

| Item | Observer | Self | Gap | Expected finding |
|---|---|---|---|---|
| 1.1 Everything ready | 4 | 4 | 0 | Aligned strength. The support request on this item stays visible. |
| 1.2 Clear plan for the session | 3 | 3 | 0 | Aligned |
| 2.1 Clear and on topic | 3 | 3 | 0 | Aligned |
| 2.2 Keeps everyone involved | 2 | 4 | +2 | Investigate. Higher self-rating. Open both accounts. |
| 2.3 Checks understanding | 2 | 3 | +1 | Discuss |
| 2.4 Shows why it matters | 4 | 2 | −2 | Investigate. Lower self-rating. |
| 3.1 Clear start to practice (critical) | 3 | 3 | 0 | Aligned. Meets standard. |
| 3.2 Moves among the groups | 3 | 4 | +1 | Discuss |
| 3.3 Coaches, does not take over | 2 | 2 | 0 | Shared development need. Recommended, not auto-assigned. |
| 3.4 Corrects and explains why | 3 | 3 | 0 | Aligned |
| 4.1 Teaches the whole course (critical) | 3 | 3 | 0 | Aligned |
| 4.2 Confirms each person can do it (critical) | N/O | 4 | none | Evidence gap. Observation outstanding. No number shown. |
| 4.3 Honest completion records (critical) | 3 | 3 | 0 | Aligned |
| 5.1 Leads on safety (critical) | 1 | 4 | +3 | Immediate management review, plus a high-priority investigation. Always visible. |
| 5.2 Stays responsible for the group (critical) | 3 | 3 | 0 | Aligned |
| 5.3 Accurate and honest information (critical) | 4 | 4 | 0 | Aligned strength |
| 6.1 Ends the session well | 3 | N/A | none | Applicability disagreement. Justification required. |
| 6.2 Reports problems to fix | 3 | 3 | 0 | Aligned |

**Coverage for E1:**
- Subjects with at least one valid pair: 1 of 1.
- Eligible shared items paired: 16 of 18. 4.2 and 6.1 are not valid numeric pairs.

**Must not happen:**
- No overall average is shown as the result of the comparison.
- No agreed "third rating" is created.
- Neither submission is visible to the other perspective before the manager releases it.

## Event E2 and follow-up

- **Visit 1, item 3.3:** observer 2, self 4. Gap +2. Investigate, and open both accounts.
- **Action completed, no new observation:** the outcome stays unverified.
- **Visit 2 shows 4 of 4 teams:** target met. The reviewer closes, adjusts or continues.
- **Visit 2 shows 3 of 4 teams:** target missed.
- **Visit 2 has not enough evidence:** inconclusive.
- **Any later report:** it can judge the target. It cannot claim a measured change, because visit 1 did not record how many teams explained a reading.

## The 12-instructor demo program
See `regression/priority-cases.md`.
- Paired instructors: 9 of 12.
- Each instructor's lead item under the proposed single rule.
- The 4 instructors where the demo's two rules disagree.

## Cases from the v3 brief

- **Critical item rated 1, and the second response is missing:** route to critical review, and show no numeric gap.
- **Both rate 2, and the minimum is 3:** show agreement plus a coaching need.
- **Both rate 4:** recognize a shared strength.
- **4 and 2, then reversed:** keep the direction (+2, then −2), and open both accounts.
- **A draft, an incompatible scale, or the wrong event:** exclude the pair, and explain why without showing private content.
- **Overlapping triggers,** for example a critical 1 that also has a gap of 3: keep every reason.
- **AI turned off:** identical results.
- **An AI suggestion is rejected:** the manual work is kept.
