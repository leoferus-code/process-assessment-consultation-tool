# Example: Wholesale parts (operational analysis)

**What it is.** A ready example for a dealer's wholesale parts operation. It finds where the work gets stuck, from the order to the credit, and shows where managers and staff see it differently.

**Status.** Generic and fictional (decision D18). There is no client and there are no source documents. Every question, weight, level and fix is general practice, not a client's and not a standard. **The owner in the interview was played by an agent.** No real person has approved or validated it.

## What is inside
- **30 questions** in six sections: 26 scored, 2 follow-ups and 2 comments. It takes about 8 minutes.
- **Four must-haves:** the VIN check, the check before the truck, paperwork on returns, and one person who checks returned parts.
- **Three levels:** Steady from 80, Uneven from 55, Stuck below 55. An open must-have or a Stuck section keeps the result from being Steady.
- **Official answers:** the Parts Director or Manager. The four meters use only those answers.
- **Two briefs:** the weakest process, and where groups disagree.

## Good to know
- **Staff show as one group.** With small separate groups, PACT often had to hide the totals to protect people. A larger operation can split them again.
- **Two managers beside the official one are a small group.** Their total is often hidden. That means "not known", not "no gap".
- **Always show the level with the gap.** The level comes from one person's answers. In the Cedar sample it says Steady, while staff are 39 points lower.
- **Brief A needs 10 people.** It counts everyone who was asked and sent the form, also those who said "Not part of my work" or "Not sure". A smaller operation never gets this flag.
- **Comments are read by the project's owners.** The first page says that the Parts Director and the Wholesale Manager read them. Make both owners of the project, or change that sentence.

## Files
- `template.json`: the project.
- `demo-data.json`: three made-up operations with single forms, and the made-up dashboard figures.
- `expected-results.md`: what PACT must show. The tests are in `tests/`.
- `INTERVIEW.md`: the nine rounds, in short.
- `CHANGELOG.md`: version history.

## How to start from this example
Say to your agent:

> Start a new project from the Wholesale Parts example in `kits/wholesale-parts`. Copy it to a new folder. If I have documents, read them first. Then interview me to change the questions and set the weights.
