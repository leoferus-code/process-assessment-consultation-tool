# Example: VMPI Readiness Check (process adoption)

**What it is.** The original tool that PACT grew from, saved as a PACT example.
- Each person in a service department answers alone on their phone.
- The newest Service Manager result is the official score.
- Answers are grouped by role.
- PACT gives Green, Yellow and Red, plus fixes.

**Status.** Example and starting point, and the **parity test** for the engine. The live VMPI tool is frozen and is never changed. This folder holds a copy of its data, taken from `pact-private-archive/baseline/core.js`.

## Files
- `template.json`: 6 sections, 33 questions, 7 roles in 4 teams, 3 stages, the speed meter, the page wording, 4 team reports and the plan owners. The bands, the two caps, the official result, the fix order and the team gaps are written as rules. Question wording is unchanged.
- `demo-data.json`: the four made-up stores and their answers.
- `prototype/content/vmpi.json` (outside this folder): the guided tour for the demo.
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
- Teams 25 points or more apart on a question see it differently. From 60 points it is a big gap.

## Show it to a client
Open the prototype (`prototype/dist/index.html`), choose "VMPI Readiness Check" in the Project menu, open Discover and press "Start the tour". It takes seven steps. Every store, person and answer is made up.

## Change it for another service department
Copy this folder first. A real client's copy goes in the private repository (playbook section 10). Then change, in `template.json`:
- **Names:** `identity`, and the words in `terms` (store, dealer code).
- **People:** `organization.roles` and `organization.teams`. Each role says whether it gives a name.
- **Questions and fixes:** `items`. Keep an id if the meaning stays the same, so results can be compared.
- **What matters most:** the section weights, which items are `mustHave`, and the levels in `rules`.
- **Page wording:** `content`. Welcome, process steps, tips, word meanings, the calculator and the headlines.
- **Reports:** `reports`, one for each team. Every role belongs to one report.
- **Plan owners:** `actions.owners`.

## Use it for a similar investigation
The same shape fits any "is this process really in place?" check with several roles: for example express service, parts returns, or appointment booking.
- **Keep:** the answer choices, "Not sure", must-haves, the official role, team reports and the privacy settings.
- **Replace:** sections, questions, fixes, and everything in `content`.
- **Leave out what doesn't fit.** Delete a `content` entry and its part of the page disappears. The same goes for `stages` and for a measure with `items`, such as speed to estimate. No code changes.

## Left out on purpose
- The send-to address, the owner's name and the manufacturer's name.
- The panel about a manufacturer event, and the field for the manufacturer's contact person.
- Results codes, sign-in, and sending over the internet. They belong to the real engine (Phase 2).
