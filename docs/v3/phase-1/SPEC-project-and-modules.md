# Specification: projects and add-ons

**Status:** complete for the Phase 1 gate. "To fill" marks design work that belongs to Phase 2.
**Source:** `docs/v3/ARCHITECTURE.md`, section 2, and `PLAN.md`, section 5.

## 1. From a project to a decision

```mermaid
flowchart LR
  I["Inputs<br/>project + answers"] --> D{"Decision<br/>which answers count?"}
  D -- "sent, same event, same scale" --> O["Output<br/>findings, each with its reasons"]
  D -- "anything else" --> X["Left out,<br/>with the reason shown"]
  O --> S["Success<br/>checked again at a later round"]
  S --> I
```

**In words:** a project and its answers go in. PACT keeps the answers that were sent, for the same event, on the same scale. It lists what it left out and why. Findings come out with their reasons, and a later round shows whether things changed.

## 2. Project definition
- A project is a template plus the owner's own settings.
- **Three ways to edit it:** the wizard, an AI helper, and GitHub. All three change the same project.
- **Settled:** each change is its own record: which way it was made, which setting, the new value, and a plain sentence. Changes sit on top of the project, so changing something else never loses them.
- **Settled:** an edit from a file is checked first. If it breaks a rule, nothing changes, and the owner sees why in plain words.
- Two people editing at once: to fill (Phase 2 design).

### Starting from an existing survey
- Three lists stay apart: the owner's wording, PACT's suggestions, and the open questions.
- Nothing is used until the owner accepts it. Each suggestion can be accepted, corrected, rejected or undone.
- A guess is labeled as a guess. Every decision is logged with its time.
- A second collection is set up only if the owner says they will ask again.

## 3. Collections
- **Settled fields:** `id`, `label`, `scope`, `submissions`, `released`.
- **Settled:** the first form can set the scope. The second person sees that scope, and how many questions were left out.
- **Settled:** a project can require one form before the other opens.
- Rounds, dates and who may take part: to fill (Phase 2 design).

## 4. Submissions
- **States:** not started, draft, submitted, locked, released.
- **Settled:** only submitted, locked or released answers are ever used. A draft is never read.
- **Settled reasons for leaving one out:** not started; not sent yet; belongs to a different event; uses a different answer scale. The sentences are fixed, so they can't carry private content.

## 5. Answers and missing reasons
- An answer is an item id plus a value, or a missing reason.
- **Missing reasons:** not sure, skipped, unanswered, not observed, not applicable, hidden.
- **Settled:** a missing answer is never a zero and never makes a gap.
- **Settled:** "not observed" and "not applicable" are choices on the form. Unanswered questions are listed before sending, and recorded as unanswered, never as a low score.
- **Settled:** a form can't be sent while a required note is missing.

## 6. Support requests
- **Settled:** a request keeps its item always visible.
- **Settled:** a person can ask for help from a question. The request goes with the form and gets its own status.
- Who handles requests, and their history: to fill (Phase 2 design).

## 7. Findings, actions and reviews
- **Settled:** done, target met, and improved are three separate things.
- **Settled:** with no new visit, the outcome is unverified. With too little evidence, it is inconclusive.
- **Settled:** PACT claims a change only when there is a number from before and after.
- **Settled:** rejecting a suggestion keeps the person's own words.
- **Settled:** one plan mixes imported, ready-made, own and AI-drafted steps. Each step shows its source.
- **Settled:** an import shows new, repeated and empty rows before anything is added.
- **Settled:** a ready-made schedule shows what would change before it is used.
- **Settled:** with AI off, everything else in the plan still works.

## 8. Add-ons (modules)
**Built in Phase 2.** The ready-made parts each have a folder in `parts/` since Phase 4 (`docs/v3/PARTS.md`), and the add-on format is in `engine/src/modules.ts`. When a part is off, its pages refuse, nothing is deleted, and frozen reports still open.

Each one declares, before anyone installs it:
- what it needs
- its settings
- its permissions
- its outputs
- the versions it works with
- its tests, and how to undo it

**Settled on screen:** the owner sees all of these, plus what the add-on can never do, then approves or declines. Removing it is one step.

The file format, and what happens to old reports: to fill (Phase 2 design).

**Module list proposed for the gate**

Always on, in every project:
- questions and forms, with stages and scopes
- drafts, notes and missing reasons
- group privacy and release
- versions and frozen reports
- the summary and the plain-word help on every page

Ready-made, and switched on when a project needs them:
- **Scores:** levels, limits, official result, fixes
- **Two sides:** comparison, what comes first, coloured tiles
- **Coaching:** comments, causes, shared plan
- **Overview and totals:** key numbers, areas, places
- **Themes:** grouped comments, with no scores
- **Dashboard questions:** two or more decisions from the same numbers
- **Action plan:** four sources, schedules, "did it help?"
- **Requests:** help requests, and asking someone for a form
- **Start from a survey**

Later, not in the first version:
- AI connections
- a public catalog of add-ons
- scheduled email reports
- attachments and photos
