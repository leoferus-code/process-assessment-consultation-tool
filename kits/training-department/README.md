# Example: Training Department (instructor observation and self-assessment)

**What it is.** A saved, working example of one PACT setup:
- a manager observes an instructor
- the instructor rates themselves on the same 18 behaviors
- PACT compares the two
- they discuss the differences, agree a next step, and check it at the next observation

**Status.** Example and starting point. It runs in PACT: on Home, press "See it with made-up answers". The coaching plan comes in Phase 4. The template follows the shared format `pact-template/0.3` (`docs/v3/MODULARITY.md`).

**It is one example, not a mode.** Nothing here is built into the engine. Another client can copy this, rename the roles, and use it for any two-perspective review: a coach and a player, an auditor and a site lead, a mentor and a new hire.

## Files
- `template.json`: the template. It holds the 18 behaviors in neutral wording, the rating scale, roles, access, collection rules, comparison rules, critical-item rules, coaching, actions and measures.
- `demo-data.json`: made-up submissions for demonstrations and tests.
- `expected-results.md`: what the engine must show for the demo data.
- `regression/priority-cases.md`: the demo's two priority rules compared on 12 made-up instructors, and the proposed single rule.
- `regression/demo-program.json`: the 12-instructor demo program, for demonstrations and tests.
- `source/README.md`: where the example came from, and what changed. The client's original wording is private.
- `CHANGELOG.md`: version history.

## How to start from this example

**With an agent (Claude Code, Codex, Antigravity).** Say:

> Start a new project from the Training Department example in `kits/training-department`. Interview me to change the roles, items, thresholds and access for my organization. Keep the original as it is.

The agent copies the folder to a new name in `kits/`, then changes only the copy.

**For a demo.** Load `demo-data.json` with the template. On Home, press "See it with made-up answers". You can also walk through `expected-results.md`.

**By hand (GitHub).** Copy the folder, rename `id` in `template.json`, set `version` to `0.1.0`, and edit.

## Settings that still need the client's approval
- Scope map: which items each scope hides. Proposed: "Classroom only" hides the hands-on items, and "Shop only" hides the classroom items.
- Evidence rules by rating.
- What senior managers, directors and the consultant can see.
- Gap levels. Ricardo approved these for the example on 2026-12-16, but the client has not.
- Who carries authority, priority order and tie-breaking.

## Where it shows up in the plan
- `PLAN.md`, sections 6, 7, 9 and 12.
- `docs/v3/TRACEABILITY.md`, rows TR-01 to TR-27.

## Planning notes (not used by the engine)
**Approximate size, from discovery.** Approximate client numbers from discovery.
- Instructors: 20
- Managers: 1
- Senior managers: 1
- Directors: 1
- Locations: 10
- Courses: 15

**Mock-ups wanted for the pitch:**
- Manager's home dashboard
- Mobile observation survey
- Instructor self-assessment
- Side-by-side comparison dashboard
- Interactive coaching workspace
- Historical instructor performance dashboard
- Executive organizational dashboard
- Consultant configuration interface
