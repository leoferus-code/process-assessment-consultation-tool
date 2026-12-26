# Coaching: what this step adds

The talk about one round. Each person has their own comment, both share one list of possible causes, and each says how it ended. Ratings never change: nothing here takes one.

- **Needs:** `two-sides`. The shared plan comes from `plan`, through the base. Without it, the talk still works and the page says the plan isn't there.
- **Without this part:** the comparison, findings and plans still work.

## Calculations: `talk.ts`
- `comment`: only your own. There is no way to name somebody else's.
- `factor`: the shared list. Only the person who added a cause can take it out. All of them are guesses.
- `end`: "I accept this plan", "I accept this plan, and still see it differently", or "Not yet". The second one shows when the project allows it.
- `standing`: a plan that changed after somebody accepted it isn't accepted any more.
- `isOpen`: closed until the results are released, for everyone, also for those who lead the talk.

## Settings: `modules > coaching > settings`
`guidedQuestions`, `contributingFactors`, `acknowledgment.allowContinuedDisagreement`, `separateComments`, `sharedActionPlan`. The same as today.

## Server actions
- **coaching.rounds** `{project}`, **coaching.talk** `{collection}`. Who: both people once the results are out, and those who may coach them.
- **coaching.comment**, **coaching.factor**, **coaching.end**. Who: only the people the round is about. The person comes from the sign-in, never from the page. `coaching.end` sends the `mark` of the plan on the page. If the plan moved on, the answer is refused.
- **coaching.read**, **coaching.finding**, **coaching.action**: from before Phase 4. Writing now waits for the release too. Reading is as it was: those who may coach still see what was saved earlier.

The ratings to start with show only to those who may open the comparison.

If a form is opened again, the release is taken back, and the talk closes until the next one. Nothing is deleted.

**Someone without an account** can't write or answer here. The page says so, and doesn't call the plan accepted by both.

**Gives other parts:** `review.waiting`: talks that haven't ended.

## Tables
`coaching_comments` and `coaching_endings` only grow. `coaching_factors` marks what was taken out. People: `person`.

## Screens
- **Page** `act/coaching`: what to start with, both comments, what might explain it, the plan, and how it ended.
