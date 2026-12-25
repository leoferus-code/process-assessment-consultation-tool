# Coaching: what this step adds

The talk about one round. Each person has their own comment, both share one list of possible causes, and each says how it ended. Ratings never change: nothing here takes one.

- **Needs:** `two-sides`. The shared plan comes from `plan`, through the base. Without it, the talk still works and the page says the plan isn't there.
- **Without this part:** the comparison, findings and plans still work.

This folder may get more files when today's coaching code moves in. `talk.ts` stands by itself.

## Calculations: `talk.ts`
- `comment`: only your own. There is no way to name somebody else's.
- `factor`: the shared list. Only the person who added a cause can take it out. All of them are guesses.
- `end`: "I accept this plan", "I accept this plan, and still see it differently", or "Not yet". The second one shows when the project allows it.
- `standing`: a plan that changed after somebody accepted it isn't accepted any more.
- `isOpen`: closed until the results are released, for everyone, also for those who lead the talk.

## Settings: `modules > coaching > settings`
`guidedQuestions`, `contributingFactors`, `acknowledgment.allowContinuedDisagreement`, `separateComments`, `sharedActionPlan`. The same as today.

## Server actions
Who, for all: both people of a released round, and those who may coach them. Today's `coaching.finding` can write before release. **Stage B should close that too.**
- **coaching.talk** `{collection}`: `{comments, factors, said, standing, questions, factorsToPick, endings}`
- **coaching.comment** `{collection, text, revision}`, **coaching.factor** `{collection, text, on}`, **coaching.end** `{collection, ending, plan}`. Only the people the round is about. The server takes the person from the sign-in. `plan` is the version on the page: if it moved on, the answer is refused.

If a form is opened again, the release is taken back, and the talk closes until the next one. Nothing is deleted.

**Gives other parts:** `coaching.waiting {me, project}`: talks that haven't happened, for the reviewer's list.

## Tables
- `coaching_comments`: `project, collection, person, revision, text, at`. People: `person`. Every version is a row.
- `coaching_factors`: `id, project, collection, person, text, at, gone`. People: `person`.
- `coaching_endings`: `project, collection, person, ending, plan, at`. People: `person`. Every answer is a row, and the newest counts.

## Screens
- **Page** `coaching`, under Act, as in the approved prototype: what to start with, both comments, questions to ask, what might explain it, the plan, and how it ended. Main button: "Save my comment".
