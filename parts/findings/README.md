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
`{project}` is part of every input.

- **findings.list** `{collection?, brief?}`. Who: those who may see that kind of result (`comparisons`, `team-reports` or `totals`), each only their own kind, after release. Gives `{findings: Explained[]}`, PACT's own and the saved ones.
- **findings.save** `{collection?, item?, observation, answered?, guesses, cites, next?}`, or `{from}` for one PACT made. Who: `coaching` for a round of two sides, `team-reports` for others, two steps. The server works a `from` finding out again. It never takes numbers from the page. Gives `{finding}`.
- **findings.source** `{finding, cite}`. Who: whoever may save. Adds a source to the advice. Gives `{usable}`.
- **findings.drop** `{finding}`. Who: whoever may save. It is hidden, and stays on file.

**Gives other parts**
- `findings.one {me, project, finding}`: the finding, or `null` when this person may not see it.
- `findings.advice {me, project, finding}`: the next step, only if it has a source. The plan asks this before it takes advice over.
- `findings.waiting {me, project}`: advice without a source, for the reviewer's list.

## Tables
- `findings_saved`: `id, project, collection, item, made, by_person, body, dropped`. People: `by_person`. A saved finding keeps its numbers and its version. It can't be changed, only dropped.
- `findings_cites`: `id, project, finding, body, by_person, at`. People: `by_person`. Only added to.

Findings saved before Phase 4 stay in the base table `notes`. They show as findings in words.

## Screens
- **Page** `findings`, under Discover: "What stands out, and why". Main button: "Make a plan from this", from the place `finding.actions`.
- **Card** `findings`: the first three, with how many more there are.
- **Place it offers:** `finding.actions`.
- **Legend:** Known, A guess, Something is missing, Check the source.
