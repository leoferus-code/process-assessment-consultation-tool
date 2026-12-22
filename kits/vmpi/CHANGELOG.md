# Changelog: VMPI example

## 1.2.0, 2026-12-21
- Moved to the format `pact-template/0.3` (decision D36). Questions, points and rules are unchanged.
- What each role may see is now also a list the engine can use. Earlier results score exactly the same.

## Beside the template, 2026-12-21
- Added `results-code.json`, which says how the original tool writes a results code, and `tests/`, which runs `expected-results.md` on the real engine. The template itself is unchanged.

## 1.1.0, 2026-12-21
- Added the page wording from the original: welcome, process steps, section tips, word meanings, the optional time question, the one-point calculator, and a headline for each color.
- Added the four team reports, the action plan owners, the store fields, and what each role may see.
- Added one rule, `team-gap`: how far apart two teams must be before it counts as a difference.
- Removed the panel about a manufacturer event. The disclaimer no longer names a manufacturer.
- Questions, points, weights, must-haves and fixes are unchanged. Earlier results score exactly the same.

## 1.0.1, 2026-12-19
- File layout moved to the shared format `pact-template/0.2-draft` (decision D23). Questions, points, weights and flags are unchanged.
- Results under 1.0.0 score exactly the same. Nothing about meaning changed.
- Roles and teams now sit under `organization`. Each question names its team by id (for example `manager`).
- Bands, the two caps, the official result and the fix order are now typed rules. Each keeps a plain sentence in `explain`.
- `managersGiveName` and `staffGiveRoleOnly` were removed, because each role's `givesName` already says this.
- The list of content still in the baseline pages moved to `README.md`.

## 1.0.0, 2026-12-19
- Data extracted unchanged from the frozen `pact-private-archive/baseline/core.js` (copied 2026-12-05).
- Version 1.0.0 matches the live tool's results, which carry the "VMPI1" code prefix.
- Content still hard-coded in the baseline pages is listed in `pendingFromBaseline`, and moves here in Phase 2.
