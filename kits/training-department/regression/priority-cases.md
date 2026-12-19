# Training example: priority regression cases

**Why this exists.** The v3 brief: "The dashboard and individual view currently select priorities separately. Capture differing results as regression cases before consolidating the logic." This is Phase 1, package 10.

**Source.** The Training demo uploaded to the "PACT v3" Drive folder on 2026-12-19: `demo/dashboard.js`, `demo/app.js`, `demo/data.js` and `demo/rubric.js`. The demo's rubric used the client's original wording, which is now kept privately (D27). The item numbers match `../template.json`, so these cases still apply. The data is in `demo-program.json`, with names replaced by labels.

**How these results were produced.** Both demo rules were run exactly as written, on the demo data, on 2026-12-19. This was a check that was actually run, not a planned test.

## The two rules in the demo

**Dashboard coaching queue** (`dashboard.js`):
- An item qualifies if it is critical and either side rated it 1, or the observer rated it 1 or 2, or the self-rating is 1, or the gap is 2 or more.
- The top item is chosen in this order: critical with a 1 first, then any observer 1, then the largest gap.
- The gap is measured without direction, and only when both forms are submitted.

**Comparison page** (`app.js`):
- The top item is the **first** critical item, in list order, where either side rated 1.
- If there is none, it is the largest gap, with ties going to the lower observer rating.
- The gap keeps its direction (self minus observer).

## Results: where they disagree

| Instructor | Dashboard picks | Comparison page picks | Single rule picks (D22) |
|---|---|---|---|
| I1 | 6.2, both rated 1 | 3.3, self 4, observer 2 | **3.3**, gap +2 |
| I2 | 4.1 critical, self 2, observer 1 | 3.1 critical, both 1 | **4.1** critical |
| I3 | 6.2, self 2, observer 1 | 5.3, self 4, observer 2 | **5.3** critical, observer 2 |
| I4 | 5.3 critical, both 1 | 5.3 critical, both 1 | **5.3** critical |
| I5 | 5.1 critical, self 3, observer 1 | 4.3 critical, both 1 | **5.1** critical, gap +2 |
| I6 | 3.1 critical, both 1 | 3.1 critical, both 1 | **3.1** critical |
| I7 | 4.2 critical, both 1 | 4.2 critical, both 1 | **4.2** critical |
| I8 | 5.1 critical, self 1, observer 2 | 5.1 critical, self 1, observer 2 | **5.1** critical |
| I9 | 3.1 critical, both 1 | 3.1 critical, both 1 | **4.1** critical, self 1, observer 3 |
| I10 | not in queue: observation is a draft | "waiting for both" | waiting for both |
| I11 | not in queue: self-assessment is a draft | "waiting for both" | waiting for both |
| I12 | not in queue: nothing started | "waiting for both" | waiting for both |

**The two demo rules disagree for 4 of the 9 paired instructors:** I1, I2, I3 and I5.
- **I1** is the article's own example, "Coaches, does not take over," 4 against 2. The comparison page leads with it. The dashboard leads with 6.2 instead.
- **I5** is the eye-protection incident. The dashboard leads with the safety item, 5.1. The comparison page leads with 4.3, only because 4.3 comes first in the list.

**Program figures the engine must reproduce:**
- Paired instructors: **9 of 12.** This matches the article's "nine of twelve."
- I10, I11 and I12 are not paired, and are listed as waiting.

## The single rule (decided 2026-12-19, D22 option A)

This is the default on every screen. Each client can change it for their project.

This applies the December 16 decisions. Every reason stays visible. The rule only chooses which item leads.

1. **Critical item, either side rated 1.** Immediate review.
2. **Critical item, either side rated 2.** Corrective coaching.
3. **Gap of 3, then gap of 2.** Investigate.
4. **Both rated 2 or below.** Shared development need, recommended rather than assigned.
5. **Gap of 1.** Discuss.

**Ties within a level:** larger gap first, then lower observer rating, then list order.

**N/O against a number, and N/A against a number,** are listed as evidence gaps and applicability disagreements. They are not ranked.

**What changes from the demo:**
- I1 leads with 3.3, the disagreement, instead of a shared low score.
- I5 leads with the safety item.
- I9 leads with 4.1, where self 1 and observer 3 disagree, instead of 3.1, where both agree on 1. Both stay flagged.

## Other findings in the demo, recorded for the engine
- **Averages.** The demo dashboard shows averages out of 4, and a "mean absolute gap." These are fine as descriptive program figures. They must never replace the item-level comparison, and the absolute gap loses direction, so the comparison keeps the signed gap.
- **Plan status mixes ideas.** The demo's plan status is Planned, In progress, Verified, or Needs another observation. v3 keeps three things apart: action completed, target met, and evidence of improvement. "Verified" needs a new observation behind it.
- **Demo-only shortcuts.** Role switching and browser storage are simulated. They do not count as access control.
- **Coverage.** The demo dashboard reports paired instructors. The engine also reports the share of eligible items paired, as a second number.
