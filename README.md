# Process Assessment and Consultation Tool

A reusable tool for assessing how ready a team is for a process change, and for coaching it afterward. Each person answers a short survey on their phone. The owner gets a private dashboard showing where the team agrees and disagrees, a department-wide view, and team reports.

The framework stays the same. The topic, organization, roles, questions, and scoring live in a **kit**, which an agent helps the user build.

- **Owner:** Ricardo Gomez.
- **License:** free for everyone under the [Apache License 2.0](LICENSE). Anyone may use, change, host and share it, keeping the copyright and license notices.
- **Client information is never public.** It is kept in a separate private repository.
- **Status:** Phase 4 of 5 is built: you can set up a project, collect answers, see what stands out, make a plan, and check if it helped. AI is optional. Use made-up answers only for now. To look around, run `npm ci`, then `npm run demo`. See [PLAN.md](PLAN.md) and [docs/v3/DECISIONS.md](docs/v3/DECISIONS.md)
- **GitHub (public):** https://github.com/leoferus-code/process-assessment-consultation-tool
- **Google Drive copy:** kept in the owner's Google Drive. It is not public.
- **Started from:** a frozen copy of the VMPI Readiness Check in the private repository `pact-private-archive`, folder `baseline/`. It is reference only.

**New here?** Open [START-HERE.md](START-HERE.md).

## Folders

- `LICENSE` and `NOTICE`: the Apache 2.0 license.

- `PLAN.md`: the project plan. Start here.
- `AGENTS.md`: rules for any AI agent working in this repository.
- `kits/`: saved examples and starting points (VMPI, Training Department, Wholesale Parts, anonymous onboarding), plus the blank-topic test. See [kits/README.md](kits/README.md).
- `parts/`: everything that isn't the base, each in its own folder. `docs/v3/PARTS.md` says how to add, copy or take out one.
- `docs/v3/`: the roadmap, architecture, requirements trace, change summary and decisions.
- Earlier plans are kept for the record in the private repository `pact-private-archive`.
- `docs/human/SETUP-GUIDE.md`: the manual for people.
- `docs/agents/PLAYBOOK.md`: the matching manual for agents.
- `docs/PACKAGING.md`: how this package is delivered and will grow.
- `tools/doctor.mjs`: the setup check (`npm run doctor`).
- `docs/2026-12-19 PACT v3 analysis.md`: the comparison of v2 and v3.
