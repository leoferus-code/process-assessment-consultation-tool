# Findings

A finding explains itself: what was seen, how many answered, which rule found it, which source it rests on, what is only a guess, and what is missing.

- **Needs:** nothing. It reads results of the parts `scores`, `two-sides` and `briefs` when they are there, through `base.ask`. Without them, findings in words still work.
- **Without this part:** plans still work. They start from nothing, the library or a file.

## Calculations: `finding.ts`
- One neutral shape, `Finding`. Made by `fromBrief`, `fromComparison`, `fromScore`, `fromCount` and `inWords`.
- `state` is `found`, `too-little` or `check-first`. Only `found` says something is so.
- `about` keeps performance, agreement and coverage apart.
- `mayUse`: advice needs a source that is in the project. A project's own rule counts only for what PACT found with it.
- `sourceWarnings`: old (24 months, or `sourceOldAfterMonths`), not approved, no date, unknown. A warning doesn't block.
- **What goes in must already be allowed and safe to show.** The server takes it from the released, protected results. This file is not the privacy check.

## Settings: `modules > findings > settings`
`sourceOldAfterMonths`: a whole number of months.

## Server actions
- **findings.list** `{collection}`. Who: those who may see that kind of result (`comparisons` or `coaching`, or `team-reports`), and the people the round is about. Only after release. PACT's own findings are worked out again each time.
- **findings.save** `{collection, observation, item?, answered?, guess?, next?, source?, where?}`. Who: `coaching` for a round with two sides, `team-reports` for others.
- **findings.source** `{project, finding, source, where?}` and **findings.drop** `{project, finding}`. Who: the same.

- **findings.confirm** `{project, finding, check, on}`. Who: the same. A gap between groups counts only after a person has ticked every check the rule asks for.

**Ratings.** PACT's own findings of a round with two sides show only to those who may open the comparison (`ratingsFor` in `server/src/part.ts`). Others who may coach see only findings in words. A saved finding of PACT's own is as closed.

**Gives other parts**
- `findings.rounds {project}`: which round each finding is from. Only for a check on the server, never for a page.
- `findings.one {me, project, finding}`: one finding in short, or `null` when this person may not see it.
- `findings.keep {me, project, finding}`: the same, and saves one of PACT's own with its numbers. The plan asks this before it takes advice over.
- `review.waiting {me, project}`: advice without a source.

## Tables
- `findings_saved`: can't be changed, only dropped. People: `person`.
- `findings_cites`: sources added later. `findings_checks`: what was confirmed by hand. Both only grow. People: `person`.

Findings saved before Phase 4 stay in the base table `notes`. They show as findings in words.

## Screens
- **Page** `discover/findings`: one card for each question, the three most urgent first. The rule, the version and the source are behind "Why PACT shows this".
- **Card** `findings`: the first three.
- **Places it offers:** `finding.actions` under each finding, and `findings.end` once below them all.
- Without a choice, the round with the most urgent findings opens (`findings.rounds`). Under the choice, the page says how many urgent ones other rounds have.
- PACT's own sentence says why something is here. The project's word for it, and its full rule, wait under "Why PACT shows this".
