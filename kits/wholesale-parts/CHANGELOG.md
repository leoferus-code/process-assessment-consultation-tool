# Changelog: Wholesale Parts example

## 1.0.1, 2026-12-25
- The two roles that read the group reports, the parts director and the wholesale manager, may now also make action plans. Questions, points and rules are unchanged, so older results score the same.

## 1.0.0, 2026-12-25
- First version with questions: 26 scored, 2 follow-ups that open only after a low answer, and 2 comments.
- Added the answer scale, weights, levels, four must-haves, a fix for every scored question, group reports, the access list, and the wording people see.
- The two empty meters now have questions. Two new meters show returns and credits apart.
- The four staff roles (counter, driver, outside sales, credit) became one role, "Wholesale staff". A role that only one person has would name that person.
- The two briefs, the official role and the process steps are unchanged.
- The sample data has three made-up operations. The dashboard figures are unchanged.
- **Older results:** there are none to protect. Earlier versions had no questions.
- The owner in the interview was played by an agent. See `INTERVIEW.md`.

## 0.3.0, 2026-12-21
- Moved to the format `pact-template/0.3` (decision D36). Questions, points and rules are unchanged.
- The sample figures use the shared shape. The numbers are unchanged.

## 0.2.0, 2026-12-19
- File layout moved to the shared format `pact-template/0.2-draft` (decision D23).
- The two briefs now hold typed rules. Each keeps its original sentence in `explain`.
- The official role is now a rule: the newest Parts Director or Manager result is official (proposed).
- Meters moved to `measures`, the process to `content`, and the action plan example to `actions`.

## 0.1.0, 2026-12-19
- First saved version. A generic demo with no client and no source documents (D18).
