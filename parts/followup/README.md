# Did it help?

Three questions with three answers: is the task done, was the goal met, is there evidence that things got better. The cause is never claimed.

- **Needs:** `plan`, through `plan.followed`. Without it the page says there is nothing to check yet.
- **Without this part:** plans work. A finished task then says "Nobody has checked if it helped."

## Calculations: `followup.ts`
- `followUp`: the three answers. No check yet is "not checked", never "it helped".
- Without numbers in the goal, everything that was looked at has to be right (4 of 4). With "3 of 4", that share is enough.
- If fewer were looked at than the goal names, there is an answer only when the unseen ones couldn't change it.
- A change needs a starting number and the **same measure**, asked in the same way. Otherwise it says why it can't compare.
- Fewer than 30 before or after is a small sample, and that is said.
- **A look keeps what it was compared with:** the start, the goal and the measure of that moment. Changing them later changes no answer, and the page says so. A new look compares with the new start.
- A start that was written or changed after the work was finished, or after a look, is always pointed out, and the leaders' total doesn't count it.
- `decide`: close, adjust or continue, always with a reason. Without enough evidence, it can't be closed.

## Server actions
Who: those who may change the plan the task is in, and the one asked to check it. The owner of a task gets nothing from this part.
- **followup.list** `{project}`, **followup.read** `{project, task}`
- **followup.check** `{project, task, met?, of?, same?, measure?, collection?, note?, side?}`. Without numbers it means "couldn't tell". `same` says it was the same measure. The words then come from the task, so nobody can type a match. `collection` links the new round, and the finding it goes back to.
- **followup.decide** `{project, task, check, decision, reason, lookOn?}`. `lookOn` is the day to look again, for "Keep going". Once somebody looked and decided, nothing waits until that day, or until the work is finished once more. Refused when a newer look came in meanwhile.

**People type the numbers.** Taking them from a round by itself isn't built. If somebody types a number from a small group of people, PACT can't know that.

**Gives other parts**
- `review.waiting`: looks that are due, and decisions that wait.
- `followup.improved {project, tasks}`: which tasks have evidence. Only for `review` on the server.

## Tables
`followup_checks` and `followup_decisions`. Both only grow. People: `person`.

Reviews saved before Phase 4 stay in `notes`, and can be read with `coaching.read`. They don't show on this page.

## Screens
- **Page** `act/followup`, and one task at `act/followup/<task>`.
- **Places it fills:** `task.actions` under a finished task, and `task.removed`: a task that was taken out keeps its looks and decisions.
- **Place it offers:** `followup.actions`, about `{ project, task: { id, text } }`. Nobody uses it yet.
