# Phase 4 progress: hand-over log

Newest first. The next agent starts here, then reads `PLAN.md` in this folder and `docs/v3/PARTS.md`.

## December 25, 2026: the build, steps 1 to 8

**Ricardo said:** "Yes, build it all." This is the one yes in `PLAN.md`, "Before it starts." It does not cover going online, spending money, a real AI account, real client data, or the live VMPI tool.

**How it was built.** One agent led. Three helpers built side by side, each in its own copy and on its own files. The contract between them, `docs/v3/PARTS.md`, was written first. A fourth agent only attacked.

**Built**
- **Step 1, base and parts.** Everything beyond the base is a folder in `parts/`. A part that fails is left out, and the rest keeps working. The break test breaks each part in seven ways, and several at once.
- **Steps 2 to 6.** The parts findings, plan, calendar, followup, coaching and review. Each folder has a README with its actions, tables and who may do what.
- **Steps 7 and 8.** The part ai: Claude, OpenAI, Ollama, another own server, and a pretend AI. The connect wizard. A read-only connection for AI apps, with sign-in through the library (D34, D39).

**Choices made**
- Approving an AI app takes a fresh two-step code. PACT looks up the approval on every request, so cutting off works at once.
- PACT reaches machines on its own network only when the person who runs it switches that on (`ownServer`). A copy made for a client's own server has it on. A copy hosted for somebody else must not.
- Coaching notes and actions wait for release.
- A task's owner sees the task, not the results behind it.
- Plans have their own permission, `plan:manage`. No example gives it to a role, so only owners make general plans.
- Follow-up numbers are typed by a person. Taking them from a new round isn't built.

**The first round of the review:** 19 serious findings. The base had 6, the AI part 6, the action parts 7. None was in what PACT had before Phase 4. Each fix gets a test that fails first.
