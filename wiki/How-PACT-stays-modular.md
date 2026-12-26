# How PACT stays modular

## The goal
PACT must be able to build **anything for anyone**: a parts department, a school, a clinic, a new-employee survey. All of them use one tool. Only the template changes.

## The danger
That goal breaks slowly, one shortcut at a time. For example, a rule written as an English sentence can't be run by the tool. A developer then writes special code for that one client. After a few of those, the tool only works for the clients it was built around.

## The five rules
1. **One shape for every template.** Every template uses the same sections, so the tool can read any of them.
2. **Rules are written as data, not sentences.** Each rule picks from a short, shared list of rule types, such as "color bands," "cap the color" or "flag a weak area." A plain sentence goes with each rule, so people can read it.
3. **Subject words are values, not labels in the structure.** "Instructor" or "Driver" is written in as an entry. It is never built into the structure.
4. **The tool never asks which template is running.** If behavior differs, a setting says so. Some protections, such as privacy for small groups, apply to every project and can't be switched off.
5. **New abilities are added in neutral words,** tested against every saved example, and approved by Ricardo.

## A base and separate parts
Ricardo's standing order: the base must work alone, and a broken part must never disturb the rest.
- **The base** has the projects, the questions, the answers, who may see what, and the backups.
- **Everything else is a part** in its own folder, such as scores, plans, the calendar or AI.
- **A test breaks every part on purpose,** in seven ways. The rest must keep working, and nobody may see more than before.

## How we know it's working
An automatic check reads every template and reports problems in plain words.
- **December 19, first run:** 53 problems.
- **December 19, after the fix:** **0 problems.** No question wording, points or weights changed.

Any agent can run it with the command `npm run check:modularity`. Agents must run it before and after changing templates or the tool.

## Pass marks before building can move on (Phase 2)
- The check reports 0 problems.
- Adding a new template changes nothing in the tool.
- Removing a template doesn't break the tool.
- A brand-new subject can be set up with no changes to the tool.
