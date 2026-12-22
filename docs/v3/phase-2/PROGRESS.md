# Phase 2 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder.

## December 21, 2026: first deliverable, by Claude Opus 5.6 in Claude Code

**Done**
- `PLAN.md`: the 14 roadmap packages in build order, with the two gate additions.
- `SIGN-IN.md`: comparison of sign-in libraries. Better Auth is recommended. Not decided yet, and not added to the project.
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

**Waiting for Ricardo**
1. The sign-in library.
2. Whether the private comparison script may be saved in the private repository. Until then it is only on this computer.

**Standing permission, from Ricardo on December 21, 2026:** commit and push to the Phase 2 branch, for all of Phase 2. Merging into `main` still needs his separate yes.

**Next:** step 3 of the plan.
