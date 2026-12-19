# Start here

This package lets you, or anyone you share it with, build their own Process Assessment and Consultation Tool with an AI coding agent: Claude Code, Codex, or Antigravity.

## If you are a person
**For a plain-language guide** to where the project stands, open the **Wiki** tab on GitHub: https://github.com/leoferus-code/process-assessment-consultation-tool/wiki

1. Read [docs/human/SETUP-GUIDE.md](docs/human/SETUP-GUIDE.md). It lists what you need: computer, accounts, costs and time.
2. Open this folder in your AI agent.
3. Say to it:

   > Read START-HERE.md and AGENTS.md, then run the setup check and walk me through setup. Ask me before any sign-in, purchase, or public change.

## If you are an AI agent
1. Read [AGENTS.md](AGENTS.md), then [PLAN.md](PLAN.md), then [docs/agents/PLAYBOOK.md](docs/agents/PLAYBOOK.md).
2. Run `npm run doctor`, and report the result in plain words.
3. Never do the human-only steps listed in the playbook.

## What's in the package
- `START-HERE.md`: this page
- `README.md`: a short overview, with links
- `PLAN.md`: what is being built, in phases (v3)
- `docs/v3/`: roadmap, architecture, requirements trace, changes and decisions
- `AGENTS.md`: rules that every agent reads automatically
- `docs/human/SETUP-GUIDE.md`: the manual for people
- `docs/agents/PLAYBOOK.md`: the matching manual for agents
- `docs/PACKAGING.md`: how this package is meant to grow
- `tools/doctor.mjs`: the setup check (`npm run doctor`)
- The frozen reference copy of the first version (VMPI) is kept in the private repository `pact-private-archive`, not here.
- `kits/`: saved examples you can demo or start from (see `kits/README.md`)
