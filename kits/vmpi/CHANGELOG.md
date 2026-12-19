# Changelog: VMPI example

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
