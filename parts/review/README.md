# Reviewer's list, leaders, and requests that keep coming back

- **Needs:** nothing. It asks every other part what is waiting, and shows what it gets. A missing or broken part only means fewer lines.
- **Without this part:** each part still shows its own waiting work.

## Calculations
- `queue.ts`: one line for each thing, the most urgent reason first, then who has waited longest. Every reason stays visible.
- `leaders.ts`: finished work and proven improvement, apart. Each person counts once.
- `repeats.ts`: the same request from at least two people in at least two places.

## How the totals protect people
Two words about the whole project: "A few, or nobody", "About half", "Most, or everybody". No teams, no counts, no percentages. The reader may know the rule and every earlier page.
- **People come in only in groups** of twice the smallest group and two more, and stay in, also when they leave. So nobody can be subtracted.
- **The numbers move on once a month,** with the first look. That depends only on the calendar. So whether they moved says nothing about when somebody finished.
- **The words leave room.** The lowest and the highest always fit several numbers of people.
- **When too few are left, the words stop for good.** Whoever has no task any more keeps their last place and can't change it. So a change could point at the few who stayed. In each group that came in together, there must still be as many people with tasks as it takes to come in, and at least half of the group. One of them may be the reader. When one group falls below that, both words stay as they are, and the page says so. It depends only on who has tasks, never on how anybody did. It stays that way when people come back, or when new people join. For a group of the smallest possible size, one person who leaves is enough.
- In a group that came in together, nobody differs from the others in anything these pages show. So what can be worked out is true for the whole group or for nobody. That a group agrees may show when it is at least twice the smallest group (D35).
- **How it is tested:** `tests/leaders.test.ts` tries every way in which up to 12 people could finish over two and three looks, about 3 million for the largest, also with a reader who has tasks too. It finds four leaks that were put there on purpose. One of them is a number that stays until enough people have changed. It also tries 120 made-up projects in which people leave and come back, with one word and with both, and with a reader who has tasks. The way it was before gives people away in the same projects.
- **Not covered:** what a reader knows from somewhere else about when one person finished.

**Requests that keep coming back** show only to people who may read those requests themselves. For others, a line that shows up or goes away could point at one person.

## Settings: `modules > review > settings`
`order`: the reasons in the project's own order.

## Server actions
- **review.queue** `{project}`. Who: `comparisons`, `coaching`, `team-reports` or `plan:manage`, two steps. Every part answers `review.waiting {me, project}` only with what this person may open. `slow` names the parts that took too long, and the page says so. Today: `findings`, `plan`, `followup`, `coaching`, `requests` and `two-sides`.
- **review.leaders** `{project}`. Who: `totals`. If `plan` or `followup` can't answer, the earlier numbers stay.
- **review.repeats** `{project}`. Who: `coaching`. It asks `requests.read`, which gives only what this person may read.

**Something behind a part was too slow?** Then its answer to `review.waiting` holds `{ slow: "<name of that part>" }` next to the lines it does know.

**A new part joins the list** by giving `review.waiting`: `[{ about, title, reason, since?, due?, opens }]`. `since` is when it began to wait, `due` the day something has to be done. `reason` is one of `REASONS` in `queue.ts`.

## Tables
- `review_people`: what the numbers were worked out from this month, one line for each person. No action gives a line out. In the backup. People: `person`.
- `review_months`: the day of the last numbers, and if they stay as they are for good.

## Screens
- **Page** `act/review`: "What needs you". **Page** `discover/leaders`: "How plans go".
- **Place it fills:** `home.due`.
