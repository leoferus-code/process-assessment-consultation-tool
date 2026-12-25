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
- `decide`: close, adjust or continue, always with a reason. Without enough evidence, it can't be closed.

## Server actions
Who, for all: those who may change the plan the task is in. The reviewer of a task may add a check and decide. The owner of the task sees only that a check was done.
- **followup.read** `{project, task}`: `{answers, checks, decided}`
- **followup.check** `{project, task, met, of, measure, note?, collection?, finding?}`. Numbers from a round are worked out by the server from protected totals, never typed over. `met` and `of` may both be empty: not enough evidence.
- **followup.decide** `{project, task, check, decision, reason}`. Refused if a newer check came in meanwhile.
- **followup.round** `{project, finding, collection}`: links a new round to the finding it goes back to.

**Gives other parts**
- `followup.waiting {me, project}`: checks that are due, and decisions that wait.
- `followup.improved {project}`: per task, if there is evidence of improvement. Only for the server side of `review`.

## Tables. Rows are only added, never changed
- `followup_checks`: `id, project, task, at, by_person, met, total, measure, collection, finding, note`. People: `by_person`.
- `followup_decisions`: `id, project, task, check_id, decision, reason, at, by_person`. People: `by_person`.
- `followup_rounds`: `project, finding, collection, at, by_person`. People: `by_person`.

Reviews saved before Phase 4 stay in `notes`, and show in the history.

## Screens
- **Page** `followup`, under Act: "Did it help?" Main button: "Add what you saw".
- **Place it fills:** `task.actions` on a finished task: "Check if it helped".
- **Legend:** Met, Missed, Not enough evidence, Not checked yet. Better, Worse, The same, Can't compare.
