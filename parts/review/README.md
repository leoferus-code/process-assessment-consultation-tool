# Reviewer's list, leaders, and requests that keep coming back

- **Needs:** nothing. It asks every other part what is waiting, and shows what it gets. A missing or broken part only means fewer lines, and the page says which ones it couldn't ask.
- **Without this part:** each part still shows its own waiting work.

## Calculations
- `queue.ts`: one line for each thing, the most urgent reason first, then who has waited longest. Every reason stays visible.
- `leaders.ts`: finished work and proven improvement, apart. In percent of the people: how many finished everything agreed, and how many got better at something. Each person counts once.
- `repeats.ts`: the same request from two or more places.

## How the totals protect people
- They go through the engine's `totalsBy` and `mayFollow`, three times: finished, improved, and the difference. A group shows only if it is safe in all three. If the difference were always zero, a reader would know that whoever finished also got better.
- **Tasks are finished one at a time.** So the numbers move on only when enough people changed, in every group (`nextLook`). Until then the earlier ones stay, with their date.
- Leaders get **no** count of late or open tasks, no due date, no task and no name. Each of those can point to one person.
- Requests: only from closed rounds, by different people, "at least" and never an exact number, and sorted by question. A place is named only if enough people there asked, and not when everyone in a small place did.
- **The price:** in small projects, much stays hidden.

## Settings: `modules > review > settings`
`order`: the reasons in the project's own order.

## Server actions
- **review.queue** `{project}`: `{lines, notAsked}`. Who: `comparisons`, `coaching`, `team-reports` or `plans`, two steps. Every part answers only with what this person may open.
- **review.leaders** `{project}`: `{view, from}`. Who: `totals`. Works with `plan.work` and `followup.improved`, and gives only `leadersView` of the last look.
- **review.repeats** `{project}`: `{repeats}`. Who: `totals` or `coaching`. The rest of this person's rights don't matter: everyone gets the same protected answer.

`review.queue` is closed to someone who may only see totals.

## Tables
- `review_looks`: `project, taken, body`. The looks hold who did what, so no action ever gives them out. **A question for the base:** ids of people are inside `body`, as in the base table `snapshots`. After an account moves, they must be replaced in the same way, or the looks start again.

The looks go into the backup, which is sealed, just as `snapshots` do. Without them, the first totals after a restore could be compared with the ones somebody remembers.

## Screens
- **Page** `review`, under Act: "What needs you", with one button on each line.
- **Page** `leaders`, under Discover: two numbers next to each other, with one sentence each.
- **Place it fills:** `home.due`: the first three lines.
- **Legend:** one word and one symbol for each reason.
