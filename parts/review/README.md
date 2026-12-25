# Reviewer's list, leaders, and requests that keep coming back

- **Needs:** nothing. It asks every other part what is waiting, and shows what it gets. A missing or broken part only means fewer lines.
- **Without this part:** each part still shows its own waiting work.

## Calculations
- `queue.ts`: one line for each thing, the most urgent reason first, then who has waited longest. Every reason stays visible.
- `leaders.ts`: finished work and proven improvement, apart. In percent of the people: how many finished everything agreed, and how many got better at something. Each person counts once.
- `repeats.ts`: the same request from two or more places.

## How the totals protect people
- They go through the engine's `totalsBy` and `mayFollow`, three times: finished, improved, and the difference. A group shows only if it is safe in all three. If the difference were always zero, a reader would know that whoever finished also got better.
- **Tasks are finished one at a time.** So the numbers move on only when enough people changed, in every group (`nextLook`). Until then the earlier ones stay, with their date.
- Leaders get **no** count of late or open tasks, no due date, no task and no name. Each of those can point to one person.
- **How slow that is:** finishing a task only goes one way. So with a smallest group of 2, the numbers move after 4 more people finish, not after 2.
- Requests: only from released rounds, by different people, "at least" and never an exact number, and sorted by question. Rounds count in steps of twice the smallest group, because a round can be about one person. A request shows only when two places can be named. The test tries every way in which 10 people could have asked.
- **Not tested that way:** people who take part in several rounds or places.
- **The price:** in small projects, much stays hidden.

## Settings: `modules > review > settings`
`order`: the reasons in the project's own order.

## Server actions
- **review.queue** `{project}`. Who: `comparisons`, `coaching`, `team-reports` or `plan:manage`, two steps. Every part answers `review.waiting {me, project}` only with what this person may open. Today: `findings`, `plan`, `followup`, `coaching`, `requests` and `two-sides`.
- **review.leaders** `{project}`. Who: `totals`. If `plan` or `followup` can't answer, the earlier numbers stay.
- **review.repeats** `{project}`. Who: `totals` or `coaching`. Everyone gets the same protected answer.

**A new part joins the list** by giving `review.waiting`: `[{ about, title, reason, since?, opens }]`. `reason` is one of `REASONS` in `queue.ts`.

## Tables
- `review_looks`: every look at the totals, one line for each person. No action gives them out. They go into the backup, because without them the first totals after a restore could be compared with the ones somebody remembers. People: `person`.

## Screens
- **Page** `act/review`: "What needs you". **Page** `discover/leaders`: "How plans go".
- **Place it fills:** `home.due`.
