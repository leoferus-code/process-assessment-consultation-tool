# PACT modularity contract

Companion to `PLAN.md`, section 2 (topic independence), and `ARCHITECTURE.md`. Written December 19, 2026.
Status: **approved** (decision D23, December 19, 2026). The automated check is `npm run check:modularity`.

## Why this exists

The plan says PACT works for any subject. That promise breaks quietly, one shortcut at a time:
- A template invents its own section name, so the engine needs code just for that template.
- A rule is written as a sentence, so a developer hand-codes it, often with a check on which template is running.
- A role name becomes a field name, so the next topic needs a new field.

Each shortcut works for one client. Together they turn the engine into a pile of special cases. These rules stop that early, while it is cheap.

## What the first check found (December 19), and what was done

The five saved examples share one format name (`pact-template/0.1-draft`), but not one shape.
- **53 problems** across the four templates. The engine is not built yet, so none of this is in code. It is all fixable in the files.
- **Shape drift.** The same idea sits in different places. Examples:
  - The group-size minimum is `privacy.minGroup` in VMPI, and `participation.minGroup` in onboarding.
  - Color bands are `bands` in VMPI, and `scoring.bands` in onboarding.
  - Roles are `people` plus `roleGroups` in VMPI, and `roles` in Training and Wholesale.
- **Rules written as sentences.** Examples:
  - VMPI: "newest result from any Service Manager is the official score."
  - VMPI fix order: "must-haves first, in question order," then "most points lost."
  - Training priority order: "critical item rated 1 by either side."
  - Wholesale briefs: "Flag areas below 50% with at least 10 valid responses in that area."
- **Role names used as field names.** Training's `access.instructor`, `access.manager`, and `sizing.instructors`.
- **Planning notes inside runtime files.** `sizing`, `mockupsForPitch`, and `pendingFromBaseline` are notes for people, not settings for the engine.
- Two examples have no `CHANGELOG.md`.

None of this was a design fault in the plan. It was normal drift from writing examples before the schema existed.

**Fixed the same day.** Ricardo approved D23, and all four templates moved to `pact-template/0.2-draft`. The check now reports **0 problems**. Question wording, points and weights did not change. Each kit's `CHANGELOG.md` lists what moved.

**Standing order (D49, December 25, 2026):** the base works alone, and one or many broken parts never disrupt the rest. The five rules below keep topics out of the engine. This order also keeps the parts apart. Phase 4, step 1 builds it, with a test that breaks each part on purpose.

## The five rules

### Rule 1. One shape for every template
Every template uses only these top-level sections. Any may be left out. None may be invented.
- **About the template:** `schema`, `id`, `version`, `status`, `note`
- **Who and what:** `identity`, `terms`, `organization` (teams, roles, perspectives, optional official perspective), `privacy`
- **What is asked:** `stages`, `scales`, `sections`, `items`, `forms`, `collection`
- **What is worked out:** `measures`, `rules`, `comparison`, `briefs`
- **What people see and do:** `reports`, `actions`, `content`, `modules`

A new topic fits inside these sections. If it truly does not fit, the shared shape gets a new, neutral section through rule 5. A template never adds its own.

### Rule 2. Every rule is data from one shared list of rule kinds
A rule names its **kind**, its **conditions** and its **effect**. The sentence a person reads goes in `explain`. The engine runs each kind once, the same way for every template.

**Starting list of rule kinds** (Phase 2 confirms it):
- `band`: a score range gets a color or label
- `cap`: a condition limits the best band
- `select`: pick one submission, such as "newest from role X"
- `sort`: order items by a list of keys, with tie-breaks
- `tier`: put items into priority levels by conditions
- `flag`: mark a section, item or group when conditions hold
- `gap`: compare two perspectives on the same item, with levels
- `require`: an answer needs evidence, a fix or a review
- `suppress`: hide a group or value below a size

**Example: VMPI's "any Red role keeps the color at Yellow"**
```json
{ "id": "red-role", "kind": "cap", "enabled": true,
  "when": { "any": { "measure": "role", "band": "red" } },
  "then": { "bestBand": "yellow" },
  "explain": "If any role scores Red, the overall color can be no better than Yellow." }
```

**Example: Wholesale Client A's brief**
```json
{ "id": "weakest-process", "kind": "flag", "scope": "section",
  "when": { "all": [ { "score": { "lt": 50 } }, { "validResponses": { "gte": 10 } } ] },
  "then": { "finding": "weak-area" },
  "explain": "Flag areas below 50%, once that area has at least 10 valid responses." }
```

The same `flag` kind serves a parts manager, a school, or a hospital ward. Only the numbers and words change.

### Rule 3. Topic words are values, never field names
Role names, team names and perspective names are **ids inside lists**, never keys.
- Not this: `"access": { "instructor": {...}, "manager": {...} }`
- This: `"access": [ { "role": "instructor", ... }, { "role": "manager", ... } ]`

The engine can then read access for any organization without knowing its roles.

### Rule 4. The engine never knows which template is running
- No topic or client words in engine code. The word list includes every kit id, role label and term, so it grows with each new kit.
- No code that checks a template's id, a rule's id, or a role's id to decide what to do. If behavior differs, a setting says so.
- **Engine safeguards are not settings.** Some protections apply to every project and cannot be switched off by a template:
  - group privacy floors are checked on the server
  - anonymous records are never matched across rounds
  - pairing never uses display names or list position
  - original ratings are never overwritten
  - AI is never required for a calculation

  A template may make these **stricter**, never looser. The Training example used to say `averageHidesDifference: true`. That only restated a safeguard, so it was removed from the template.

### Rule 5. New abilities arrive as neutral parts, tested against every kit
When a template needs something the engine cannot do:
1. Describe the need in neutral words. "Pair two perspectives by subject and round," not "match the manager to the instructor."
2. Add it as a new rule kind, question type, card, importer or extension. It declares its inputs, outputs, permissions and supported versions (`PLAN.md`, section 5).
3. Run it against **every** saved example, plus the blank-topic test. It must pass all of them, or leave them unchanged.
4. Ricardo approves the addition to the shared list.

## How to measure it (pass marks for the Phase 2 gate)

1. `npm run check:modularity` reports **0 problems** for every kit.
2. The engine word check reports **0 hits**.
3. **Adding a new kit changes 0 engine files.** Check the change that adds it.
4. **Removing any kit folder** leaves every engine test passing, except that kit's own tests.
5. The blank-topic test (`kits/blank-unseen-topic/`) passes with **0 engine changes**.
6. **New words, same results.** Every word that belongs to a project is replaced with nonsense. The results must be identical. Run for every kit, and for 400 made-up projects.
7. **Made-up projects.** 1,500 random subjects, in several alphabets, with random questions, roles, rules and privacy settings, run from the check to the results. A sample of them also runs through both databases.

Numbers 6 and 7 are in `engine/tests/any-subject.test.ts`. They run on GitHub for every change (D40).

Any one of these failing means the engine has started to depend on a topic.

## What a project can be today
**Free choice:** the subject, every word, any language, any number of questions, sections, roles, teams, sides, stages and scopes. Scored or not, named or anonymous, compared or not, once or in rounds.

**Six ways to answer:** words, a rating, one choice, several choices, a number, and a date.

**Limits that remain.** None is about the subject. Each one needs a neutral part (rule 5) before a project can use it:
- One comparison looks at two sides at a time. A project may have more sides. One side may have several observers.
- The overall score is a weighted average of sections. Another way to add up needs a new kind of rule.
- A question can wait for an earlier choice, rating or number. Words and dates can't open another question.
- There is no ranking, table or file upload as an answer.
- PACT's own sentences, such as error messages, are in English only. Spanish comes no earlier than the pilot (D42).

## Who uses this
- **Agents:** run the check before and after any change to `kits/` or the engine. `AGENTS.md` rule 7 points here.
- **The Kit Builder:** writes templates that pass the check, and shows the owner any failure in plain words.
- **Ricardo:** the check's last line is the measure. Zero means modular.
