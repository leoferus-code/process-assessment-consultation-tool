# Specification: the template

**Status:** complete for the Phase 1 gate. "Settled" means the prototype runs it. "To fill" means a later wave fills it in.
**Source:** `docs/v3/MODULARITY.md`. Format name: `pact-template/0.3`. Files in `pact-template/0.2-draft` are still read.

**Since Phase 2, the full list of settings is `engine/src/shape.ts`.** If this page and that file differ, that file is right.

## 1. What a template does

```mermaid
flowchart LR
  I["Inputs<br/>questions, roles, scales, rules"] --> D{"Decision<br/>does it fit the shared shape?"}
  D -- "yes" --> O["Output<br/>a project PACT can run"]
  D -- "no" --> F["A plain message<br/>beside the setting"]
  F --> I
  O --> S["Success<br/>a new topic needs no new code"]
```

**In words:** the owner's questions, roles, scales and rules go in. PACT checks that they fit the shared shape. If they do, the project runs. If not, PACT says which setting to fix. It works when a new topic needs no change to PACT itself.

## 2. The sections
Every section is optional except the first group. A template never adds its own section.

- **About the template:** `schema`, `id`, `version` (required), `status`, `note`
- **Who and what:** `identity`, `terms`, `organization`, `privacy`
- **What is asked:** `stages`, `scales`, `sections`, `items`, `forms`, `collection`
- **What is worked out:** `measures`, `rules`, `comparison`, `briefs`
- **What people see and do:** `reports`, `actions`, `content`, `modules`

**Fields in use today.** This list was read from the four samples by a script on December 21, 2026. Phase 2 turns it into the validator, with limits.
- **`identity`** (group, 4 of 4 samples): `name` text, `purpose` text, `disclaimer` text.
- **`terms`:** any words the project uses, as text. For example `subject`, `unit`.
- **`organization`** (group, 3 of 4 samples): `roles` list, `perspectives` list, `teams` list.
- **`privacy`** (group, 3 of 4 samples): `anonymous` yes or no, `matchAcrossRounds` yes or no, `minGroup` number, `minGroupStatus` text, `access` list, `notesStayOnDevice` yes or no, `staffTallyMinimum` number, `combineLoneStaff` yes or no, `hideLastLoneResponse` yes or no.
- **`stages`** (list, 1 of 4 samples): `id` text, `label` text, `hidesItemsMarkedHidden` yes or no, `usesAltWording` yes or no, `scoredAs` text.
- **`scales`** (list, 3 of 4 samples): `id` text, `options` list, `default` yes or no.
- **`sections`** (list, 3 of 4 samples): `id` text, `name` text, `order` number, `weight` number.
- **`items`** (list, 4 of 4 samples): `id` text, `type` text, `text` text, `optional` yes or no, `scale` text, `scored` yes or no, `order` number, `section` text, `title` text, `critical` yes or no, `shared` yes or no, `scopes` list, `anchors` group, `fix` text, `mustHave` yes or no, `team` text, `textAt` group, `fixAt` group, `hiddenAt` list, `meters` list.
  - **Added in Phase 3:** `askWhen`, the earlier answer that opens this question: `question` and `answer`, or a list in `all` or `any`.
- **`forms`** (list, 1 of 4 samples): `id` text, `perspective` text, `title` text, `summaryFields` list.
- **`collection`** (group, 2 of 4 samples): `rounds` group, `sequence` list, `lockOnSubmit` yes or no, `blindUntilRelease` yes or no, `scopeSetBy` text, `scopeShownTo` list, `hideOutOfScopeItems` yes or no, `keepRecordOfExcluded` yes or no, `invitation` group, `release` group, `drafts` group, `severalObservers` group, `supportRequests` group, `scopes` list, `scopeMapStatus` text, `cadence` group, `unitFields` list (what describes one place).
- **`measures`** (list, 4 of 4 samples): `id` text, `label` text, `kind` text, `status` text, `over` text, `weightsFrom` text, `max` number, `per` text, `items` list.
- **`rules`** (list, 4 of 4 samples): `id` text, `kind` text, `appliesTo` list, `bands` list, `explain` text, `between` text, `size` text, `levels` list, `status` text, `missing` list, `scope` text, `when` group, `then` group, `where` group, `by` text, `cases` list, `replaces` text, `tiers` list, `ties` list, `unranked` group, `keepAllReasons` yes or no, `useUnrounded` yes or no, `from` group, `pick` text, `enabled` yes or no, `measure` text, `target` text, `keys` list, `keepTop` number.
- **`comparison`** (group, 1 of 4 samples): `method` text, `pairBy` list, `items` text, `numericOnly` yes or no, `direction` group, `consensusRating` text, `reviewerSelectsItems` yes or no, `alwaysVisible` list.
  - **Added in Phase 3:** `observers` group, with `minPeople` number.
- **`scaleMaps`** (list, added in Phase 3): `id`, `fromVersion`, `fromScale`, `toScale`, `values` group, `explain`. What each choice on an older scale means on the new one.
- **`briefs`** (list, 2 of 4 samples): `id` text, `passFail` yes or no, `outputs` list, `label` text, `nextStep` text, `rules` list.
- **`reports`** (list, 2 of 4 samples): `id` text, `type` text, `cards` list. For the type `team-report`: `label`, `team`, `roles` list, `column`, `people` and `work`, all text except `roles`.
- **`actions`** (group, 3 of 4 samples): `owners` list, `example` group, `note` text.
- **`content`** (list, 2 of 4 samples): `id` text, `type` text, `forAnswer` text, `text` text, `steps` list. **Added on December 21, 2026 for VMPI:** `label`, `heading`, `points`, `items`, `section`, `ask`, `units`, `sources`, `rate`, `empty`, `forLevel`, `band`, `detailLabel`, `detail`.
  - Types the prototype shows: `welcome`, `process` (with `detail`), `section-tip`, `definitions`, `starting-number` (optional, never scored), `value-calculator`, `headline` (one for each level), `fix-prefix`, `intro`, `verbatim`. A type that is missing leaves no gap on the page.
- **`sources`** (list, added in Phase 3): `id`, `title`, `kind`, `date`, `status`, `link`, `note`. What the project is based on.
- **`layouts`** (list, added in Phase 3): `id`, `label`, `for` list of roles, `cards` list with `id`, `type`, `size`, `brief`, `by`, `text`, `settings`. How a dashboard is arranged. Each part of PACT brings its own kinds of cards. A kind that isn't in this copy stays in the file, and the dashboard says so.
- **`modules`** (list, 1 of 4 samples): `id` text, `enabled` yes or no, `settings` group, `type` text. An id that this copy has no part for stays in the file, and the owner is told. A part checks its own settings (`docs/v3/PARTS.md`).

## 3. Rule kinds
Every rule has an `id`, a `kind` and one plain sentence in `explain`. It can be switched off with `enabled: false`.

**Settled: run by the prototype**
- **`tier`: what leads.** Conditions: `tiers`, each with a `when`. Effect: the item gets every level it matches, and the most urgent one places it. Ties follow the `ties` list. This is the one priority order (D22).
- **`gap`: differences between two sides.** Conditions: `levels`, by size. Effect: a finding. `missing` names the finding when one side has no number. The direction is always kept.
- **`flag`: things to mark.** Conditions: `when`, or `where` with `cases`. Effect: a finding or a response. `autoAssign: false` means recommend only.
- **`require`: what an answer needs.** Conditions: `cases`, by answer. Effect: evidence or a justification, required or optional.

- **`band`: a score range gets a level.** The unrounded score decides. The first level listed is the best one.
- **`cap`: a condition limits the best level.** Conditions: any item with a given answer, or any team at a given level. The result always says what held it back.
- **`select`: pick one submission.** Conditions: a role. Effect: the newest one is official.
- **`sort`: order a list by several keys.** A key can apply only to some entries (`onlyWhen`).
- **`flag` for a section.** Conditions: a score and a count of valid answers. Three outcomes besides clear: flagged, too few answers, count missing. A missing count never becomes a flag.
- **`gap` between groups.** Conditions: a size in points. `checkFirst` lists what a person confirms before anyone discusses it.

**Not run as a rule kind yet**
- **`suppress`:** hide small groups. The function is settled (see `SPEC-privacy-and-versions.md`). No template uses the rule kind.

## 4. Conditions
**Settled**
- Joining: `all`, `any`.
- About the item: `item`, such as `{ "critical": true }`.
- About the answers: `anyPerspective`, `allPerspectives`.
- About the difference: `gap`, by size.
- Tests: `eq`, `not`, `in`, `gte`, `lte`, `gt`, `lt`.
- An unknown condition stops with an error. It is never skipped quietly.

- About a section: `score`, `validResponses`. About a team or section level: `measure` with `band`.

## 5. Versions, and what changes meaning
- **Same id, no new meaning:** a wording fix.
- **New version:** a change of meaning, points, scale, items or audience.
- Every result records its template id and version.
- **Settled:** two rounds with different questions are compared on the shared questions only. The extra ones are listed apart, and each round keeps its own official score.
- **Before a change that alters meaning,** the owner sees: what will change, which reports keep the old meaning, and that results from before and after can't be compared directly. They confirm, and the version number goes up. A wording fix needs no warning. Not shown in the prototype.

## 6. The five neutral additions (D36), in use since format 0.3
1. **What each role may see.** `privacy.access` has a `may` list beside the sentence, and `whenAllowed` for what the owner can switch on. The words are in `engine/src/permissions.ts`. A role with no line may only fill in its own form.
2. **A label for each priority level:** `label` on each entry in `tiers`.
3. **One shape for sample data:** `pact-sample/0.1`, with `collections`, `responses`, `followUps` and `figures`. See `engine/src/samples.ts`.
4. **What each task-list card counts:** `counts`, with `of` and `where`. If PACT has no records of that kind, the card shows that it isn't known, never 0.
5. **A welcome note:** a `content` entry of the type `intro`. It is shown at the start of every form. The type `welcome` is a full first page.

**Added in Phase 2 (D40):** a question's `type` can be `text`, `rating`, `choice`, `many`, `number` (with `unit`, `min` and `max`) or `date`. An answer choice with no `points` leaves the question out of the score. One worth 0 points counts as 0.

## 7. The checker
- `checkTemplate` gives every problem as a plain sentence, with the place to look. `readTemplate` takes a file whole, or refuses it.
- **A setting PACT doesn't know is refused,** with the likely right word. A spelling mistake can't quietly change a result.
- It checks the basics first. Deeper checks run once the basics are right.
- It refuses anything that loosens a safeguard.
