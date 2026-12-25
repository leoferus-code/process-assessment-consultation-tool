# Action plan

One plan with tasks from four sources: written, from the library, from a file, or an accepted draft. All of it works without AI.

- **Needs:** nothing. It asks `findings`, `calendar`, `followup` and the AI part through the base, and works without each of them.
- **Without this part:** findings and coaching comments still work. Calendar and follow-up have nothing to show, and say so.

## Calculations
- `time.ts`: a plan has one time zone. Exact dates, or so many hours, days, weeks, months or years after a start. Days keep the time on the wall, hours are real hours, and months end on a day that exists. `schedule` shows every new date before it is saved.
- `plan.ts`: the shape of a task, the check, what waits for what, the order, `mergeTask` for two people, drafts, and `forOwner`.
- `library.ts`: ready-made tasks and schedules, as data in the project. The fixes of the questions are in the library too.
- `bring.ts`: rows from CSV or Excel to a preview (`new`, `changed`, `repeated`, `empty`), and the plan as a CSV file.

## Settings: `modules > plan > settings`
- `library`: `{id, text, set?, goal?, after?: {amount, unit}, priority?, needs?, source?, items?}`
- `presets`: `{id, steps, unit}`. Without them, those under `actions`, or 30-60-90 days, 2-12-24 hours and 1-2-3 years.
- `events`: `{id, label}`, the starts a plan can count from.
- `fields`: `{id, label, forOwner?}`, the project's own fields. A task's owner sees one only with `forOwner`.

## Who may do what
- **New permission wanted in the engine:** `plans`, "Make and change action plans". Until a template names it, only owners of the project have it. It needs two steps. A plan about one round also needs reach to that round, and that the round is released.
- **Both people in a coaching talk** may read and change the plan of their own released round, with `own-coaching`, as today.
- **The owner of a task** needs no permission. The task was given to them. They see `forOwner`: no starting number, no finding, no source, no other task.
- **Someone who may only see totals** gets nothing from this part.

## Server actions
- **plan.list** `{project}`: plans this person may open, with counts of open and late tasks.
- **plan.read** `{project, plan}`: `{plan, tasks, library, presets, people, revision}`
- **plan.start** `{project, name, zone, collection?, finding?}`: `{plan}`
- **plan.events** `{project, plan, events, zone, revision}`: changes the starts. Every task that counts from them gets a new date and a higher `revision`, so calendars notice.
- **plan.add** `{project, plan, tasks}` or `{ready, event}`. For advice from a finding: `{finding}`. The server asks `findings.advice`, so advice without a source is refused.
- **plan.save** `{project, task, base, mine, revision}`: `{task, clashes}`. Different fields of two people both stay. For the same field the saved one stays, and mine comes back. `needs` is checked again after merging.
- **plan.status** `{project, task, status, note?}`: also for the owner of the task.
- **plan.move** `{project, task, after}`, **plan.remove** and **plan.restore** `{project, task}`: nothing is deleted.
- **plan.history** `{project, task}`: every earlier version, whole.
- **plan.bring** `{project, plan, add, change}`: takes what `take` made. Checked again on the server.
- **plan.draft** `{project, task, draft, decision}`: a rejected draft changes nothing. An old draft can't replace newer words.
- **plan.mine** `{project}`: my own tasks, as `forOwner`.

**Gives other parts**
- `plan.task {me, project, task}`: `{id, text, day, time, zone, revision, changed, status}`, or `null` if this person may not see it. For the calendar and follow-up.
- `plan.owned {person}`: the same for all dated, open tasks of one person, in projects where they still are a member. For the private calendar link.
- `plan.followed {me, project, task?}`: goal, starting number, measure, `finished` and `lookOn`. Only for those who may read the plan.
- `plan.waiting {me, project}`: late tasks and tasks due soon, for the reviewer's list and `home.due`.
- `plan.work {project}`: per person the number of tasks, finished ones, and groups. Only for the server side of `review`, never for a page.

## Tables
- `plan_plans`: `id, project, collection, name, zone, events, revision, made, by_person`. People: `by_person`.
- `plan_tasks`: `id, project, plan, owner_person, reviewer_person, due, revision, changed, body`. People: `owner_person, reviewer_person`. The ids of people are only in these columns, never in `body`, so moving or erasing a person reaches them. `due` is worked out again at every save.
- `plan_versions`: `project, task, revision, at, by_person, owner_person, reviewer_person, moved, body`. People: `by_person, owner_person, reviewer_person`. Only added to.

Actions saved before Phase 4 stay in `notes` and `history`. `fromSaved` opens them as tasks.

## Screens
- **Page** `plan`, under Act: the tasks, with "Add a task" as the main button. Owner, date, goal and status show. The rest is under "More".
- **Page** `my-tasks`, under Act: what is mine.
- **Places it fills:** `home.due` (due and late), and `finding.actions` ("Put this in a plan").
- **Place it offers:** `task.actions`.
- **Legend:** Late, Today, Soon, Later, Finished, Stopped, Waits for another task.
