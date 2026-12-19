# Example: VMPI Readiness Check (process adoption)

**What it is.** The original tool that PACT grew from, saved as a PACT example.
- Each person in a service department answers alone on their phone.
- The newest Service Manager result is the official score.
- Answers are grouped by role.
- PACT gives Green, Yellow and Red, plus fixes.

**Status.** Example and starting point, and the **parity test** for the engine. The live VMPI tool is frozen and is never changed. This folder holds a copy of its data, taken from `baseline/core.js`.

## Files
- `template.json`: 6 sections, 33 questions, 7 people types, 3 stages, bands, caps, and the speed meter. Wording is unchanged. `pendingFromBaseline` lists content that is still hard-coded in the baseline pages and moves here in Phase 2.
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
