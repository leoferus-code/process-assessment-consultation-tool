# Specification: the template

**Status:** updated in Wave B. "Settled" means the prototype runs it. "To fill" means a later wave fills it in.
**Source:** `docs/v3/MODULARITY.md`. Format name: `pact-template/0.2-draft`.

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

Fields inside each section, with types and limits: to fill (D1, from what the screens turned out to use).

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
- How the owner is warned before a change that alters meaning: to fill (D1).

## 6. Proposed neutral additions
None is in use. Each needs Ricardo's yes at the gate. The list is in `PROGRESS.md`.
