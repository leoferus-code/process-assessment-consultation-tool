# Action plan

One plan with tasks from four sources: written, from the library, from a file, or an accepted draft. All of it works without AI.

- **Needs:** nothing. It asks `findings` through the base, and offers places on its pages to others, and works without each of them.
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
- **`plan:manage`**, "Make and change action plans": a permission this part brings. Owners have it. A project file can give it to a role. It needs two-step sign-in.
- **A plan about one round with two sides** opens after release, for those with `coaching` who reach that round, and for both people with `own-coaching`. They share one plan and may all change it. A plan about another round needs `plan:manage` and reach.
- **The owner of a task** needs no permission. They see `forOwner`: the words, the date, the goal in words, the planner's note, their own answer (`reply`), and fields marked `forOwner`. No starting number, no finding, no other task.
- **A round that is opened again** takes its plan along. Until its results are out once more, nobody reads the plan or its tasks: not the coach, not the one asked to check a task, and not the one who does it.
- **Someone who may only see totals** gets nothing from this part.

## Server actions
- For the plan: `plan.list`, `plan.start`, `plan.read`, `plan.events`, `plan.add`, `plan.bring`, `plan.save`, `plan.move`, `plan.history`, `plan.draft`.
- For the owner of a task: `plan.mine`, `plan.status`. For the first page: `plan.due`. `plan.makers` names the roles that may make plans, never people. For a task from a finding: `plan.finding`.
- `plan.save` takes `base`, what the page showed, and `mine`. Different fields of two people both stay. For the same field the saved one stays, and mine comes back in `clashes`.
- `plan.start`, `plan.add` and `plan.bring` take `once`, a key the page makes. The same request with the same key counts once. A key belongs to one person and one plan. When the request behind it was changed, nothing is added, and PACT says what is there already.
- `plan.status` with a note: from the owner of the task it becomes `reply`, and never replaces `note`.
- `plan.events` moves every task that counts from a start, and raises its `revision`, so calendars notice.
- `plan.draft` answers a draft. A rejected one changes nothing. An old one can't replace newer words.

**Gives other parts**
- `plan.task`, `plan.owned`: one dated task, and all open ones of a person. For the calendar.
- `plan.followed`: what following up needs. For those who may change the plan, and the one asked to check a task.
- `plan.forRound`: the shared plan of a talk in short, with a `mark` that changes when what was agreed changes.
- `plan.rests {project}`: which round and findings each task rests on, and the owners' names that were typed. Only for a check on the server before something leaves PACT, never for a page.
- `plan.work`: which person has which tasks. Only people with an account and rights. A typed name is nobody here. Only for `review` on the server, never for a page.
- `review.waiting`: late tasks and tasks due soon.

**Order:** a plan reads by date. Tasks of the same day, and those without a date, keep the order people gave them.

**Clocks:** a plan has one time zone, so "late" is the same for everybody. "My tasks" shows a time on the reader's own clock.

## Tables
- `plan_plans`, `plan_tasks`, and `plan_versions`, which only grows. The ids of people are only in their own columns, so moving somebody to a new account reaches them.

Actions saved before Phase 4 stay in `notes`. When a talk starts its plan, `fromSaved` copies them in as tasks.

## Screens
- **Pages** `act/plan` and `act/my-tasks`. `act/plan/from/<finding>/<round>` makes a task from a finding, also when there is no plan yet: the form opens at once (`plan.blank`), and saving it makes the plan too. `act/plan/<plan>/edit/<task>` opens one task for changing, and `act/plan/<plan>/who/<task>` asks who does a new task and when, `act/plan/round/<round>` opens the plan of a talk.
- **Places it fills:** `home.due`, `finding.actions`, and `findings.end`, where it says who can make a plan.
- **Places it offers:** `task.actions`, `task.removed` under a task that was taken out, and `plan.add` for another way to add tasks, such as a draft from AI. `about`: `{ project, plan, finding, add(tasks) }`.
