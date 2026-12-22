# Specification: projects and add-ons

**Status:** outline, Wave A. "To fill" means a later wave fills it in.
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
- What it holds, and how it differs from a template: to fill (B1, B2).
- Three ways to edit it, and how edits are merged: to fill (B2).

## 3. Collections
- **Settled fields:** `id`, `label`, `scope`, `submissions`, `released`.
- Rounds, dates and who may take part: to fill (B3).

## 4. Submissions
- **States:** not started, draft, submitted, locked, released.
- **Settled:** only submitted, locked or released answers are ever used. A draft is never read.
- **Settled reasons for leaving one out:** not started; not sent yet; belongs to a different event; uses a different answer scale. The sentences are fixed, so they can't carry private content.

## 5. Answers and missing reasons
- An answer is an item id plus a value, or a missing reason.
- **Missing reasons:** not sure, skipped, unanswered, not observed, not applicable, hidden.
- **Settled:** a missing answer is never a zero and never makes a gap.
- How each reason looks on a form: to fill (B3).

## 6. Support requests
- **Settled:** a request keeps its item always visible.
- Status history and owners: to fill (B3, B4).

## 7. Findings, actions and reviews
- **Settled:** done, target met, and improved are three separate things.
- **Settled:** with no new visit, the outcome is unverified. With too little evidence, it is inconclusive.
- **Settled:** PACT claims a change only when there is a number from before and after.
- **Settled:** rejecting a suggestion keeps the person's own words.
- Plans from four sources, and dates: to fill (B5).

## 8. Add-ons (modules)
Each one declares, before anyone installs it:
- what it needs
- its settings
- its permissions
- its outputs
- the versions it works with
- its tests, and how to undo it

Format, approval screen, and what happens to old reports: to fill (B2).

**Module list for the gate:** to fill (D1).
