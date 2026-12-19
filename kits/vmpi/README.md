# Example: VMPI Readiness Check (process adoption)

**What it is.** The original tool that PACT grew from, saved as a PACT example.
- Each person in a service department answers alone on their phone.
- The newest Service Manager result is the official score.
- Answers are grouped by role.
- PACT gives Green, Yellow and Red, plus fixes.

**Status.** Example and starting point, and the **parity test** for the engine. The live VMPI tool is frozen and is never changed. This folder holds a copy of its data, taken from `pact-private-archive/baseline/core.js`.

## Files
- `template.json`: 6 sections, 33 questions, 7 roles in 4 teams, 3 stages, and the speed meter. The bands, the two caps, the official result and the fix order are written as rules. Wording is unchanged.
- `expected-results.md`: the 14 scoring tests, the report privacy tests, and the demo stores.
- `CHANGELOG.md`: version history.

## How to start from this example
Say to your agent:

> Start a new project from the VMPI example in `kits/vmpi`. Keep the scoring rules, and change the topic, roles and questions for my process.

This is a good starting point for any **process adoption** check: several roles, an official result from one role, must-haves, and fixes.

## Rules that belong to this template only
- Managers give a name, and staff give only a role. Group views need 2 or more people. Notes stay on the device.
- Green from 80, Yellow from 50, Red below 50.
- An open must-have, or any Red role, keeps the color at Yellow.
- "Not sure" counts as a knowledge gap, never as disagreement.
- The newest result from any Service Manager is official.

## Still to move from the baseline (Phase 2)
This content is still hard-coded in the baseline pages. It moves into `template.json` in Phase 2, package 8.
- Section tips (dealer.src.html 48-55)
- Definitions panel (56-60)
- Nine-step loop and how each step breaks (61-71)
- Welcome text and six-step loop graphic (73-84)
- Setup fields: store, dealer code, city/state, video platform (86-92)
- Time-to-estimate field, optional and unscored (106)
- Value-of-one-point calculator (119-122, 134)
- Exchange note text (135)
- Action plan owner list (139)
- Send-to address (core.js 32; not copied into the repository plan)
- Report audiences and team map (online/report.js 4-5)
- Dashboard labels: Service department, Dealer reports (online/dashboard.src.html)
