# Process Assessment and Consultation Tool

A reusable tool for assessing how ready a team is for a process change, and for coaching it afterward. Each person answers a short survey on their phone. The owner gets a private dashboard showing where the team agrees and disagrees, a department-wide view, and team reports.

The framework stays the same. The topic, organization, roles, questions, and scoring live in a **kit**, which an agent helps the user build.

- **Owner:** Ricardo Gomez. It is his personal project, and he chooses who to share it with.
- **Status:** planning. The v3 plan is written (December 19, 2026), and Phase 1, the prototype, waits for approval. See [PLAN.md](PLAN.md) and [docs/v3/DECISIONS.md](docs/v3/DECISIONS.md).
- **GitHub (private):** https://github.com/leoferus-code/process-assessment-consultation-tool
- **Google Drive copy:** https://drive.google.com/drive/folders/[removed]
- **Started from:** a frozen copy of the VMPI Readiness Check in [baseline/](baseline/). It is reference only.

**New here?** Open [START-HERE.md](START-HERE.md).

## Folders

- `PLAN.md`: the project plan. Start here.
- `AGENTS.md`: rules for any AI agent working in this repository.
- `baseline/`: the frozen VMPI source. Never edit or deploy it.
- `kits/`: saved examples and starting points (VMPI, Training Department, Wholesale Parts, anonymous onboarding), plus the blank-topic test. See [kits/README.md](kits/README.md).
- `docs/v3/`: the roadmap, architecture, requirements trace, change summary and decisions.
- `docs/history/`: earlier plans, kept for the record.
- `docs/human/SETUP-GUIDE.md`: the manual for people.
- `docs/agents/PLAYBOOK.md`: the matching manual for agents.
- `docs/PACKAGING.md`: how this package is delivered and will grow.
- `tools/doctor.mjs`: the setup check (`npm run doctor`).
- `docs/2026-12-19 PACT v3 analysis.md`: the comparison of v2 and v3.
