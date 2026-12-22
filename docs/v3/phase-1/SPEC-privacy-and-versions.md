# Specification: privacy and versions

**Status:** outline, Wave A. "To fill" means a later wave fills it in.
**Source:** `docs/v3/ARCHITECTURE.md`, sections 4 and 6, and `docs/v3/MODULARITY.md`, rule 4.

**Important:** the prototype shows these rules. It does not protect anything. Real protection has to run on a server (Phase 2).

## 1. Before anything is shown

```mermaid
flowchart LR
  I["Inputs<br/>who is asking, what they want"] --> D{"Decision<br/>released? allowed?<br/>group large enough?"}
  D -- "all yes" --> O["Output<br/>the result, with its count"]
  D -- "any no" --> H["Hidden,<br/>with a plain reason"]
  O --> S["Success<br/>nobody can be picked out"]
```

**In words:** PACT looks at who is asking and what they want. It checks three things: is it released, is this person allowed, and is the group large enough. If any answer is no, the result is hidden, with a reason. It works when nobody can be picked out.

## 2. Who sees what
- Templates describe this in sentences today. An engine can't enforce a sentence. See the first proposed addition in `PROGRESS.md`.
- Permissions list: to fill (B4).

## 3. Release points
**Settled in the prototype**
- On a form, each side sees only its own answers until release.
- The role that releases can open the comparison once every side is sent.
- After release, both sides see both.
- **For Ricardo to confirm at the gate:** the second line above.

## 4. Small groups
**Settled in the prototype**
- A group is hidden when it has fewer people than the minimum.
- PACT's own minimum is 2. A template can ask for more, never less.
- A hidden group keeps its name only: no count and no score.
- If hiding one group would let someone subtract to find it, the next smallest is hidden too.
- If everyone together is below the minimum, the total is hidden.
- A filter is refused if it leaves too few people in view, or too few out of it.

**To fill (B6):** charts, exports, AI summaries, and several filters used one after another.

## 5. Versions
- Every result records its template version. A rule change never rewrites an old result.
- **Frozen report:** keeps its data, rules and date. **Live view:** changes as answers arrive. Each shows which it is.
- Screens and wording: to fill (B6).

## 6. Export, bring back, undo
- Exporting and bringing back must give the same questions, answers, permissions and results.
- Undoing a setting keeps later answers and their versions.
- Test steps: to fill (C1).
