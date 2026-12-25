# How this package is delivered, and a better way forward

## What was asked for
Packages with readme files, so a person and their AI agent can build the system with as little effort as possible.

## Recommendation: one repository is the package
Separate zip "packages" drift out of date. A single repository keeps everything in one place, versioned together.

1. **One entry point for each audience:**
   - People start at `START-HERE.md`, which points to `docs/human/SETUP-GUIDE.md`.
   - Agents start at `AGENTS.md`. Claude Code reads it through `CLAUDE.md`. Codex and Antigravity read it directly.
2. **Matching manuals:** each human step has an agent step in `docs/agents/PLAYBOOK.md`. Update both in the same change.
3. **A setup check, not just reading:** `npm run doctor` tells the person what is ready and what is missing.
4. **Releases for people without GitHub:** each finished phase is tagged (v0.1, v0.2, and so on), and GitHub builds a downloadable zip automatically. The Drive copy holds the same zip.
5. **Markdown, not `.txt`:** GitHub, VS Code and the agents all display Markdown well, and it reads fine as plain text. A `.txt` copy is only needed if someone has no Markdown viewer.

## Next steps that make setup easier (in plan order)
These follow the v3 phase numbers in `docs/v3/ROADMAP.md`.

1. **Phase 2:** the engine, with `npm run build`, `npm test`, `npm run deploy`, and `npm run validate kits/<name>`.
2. **Phase 3, done:** `npm run simulate kits/<name>`, the saved examples loading as demos, and the Kit Builder as an agent skill (`.claude/skills/kit-builder/`), with a plain-Markdown copy in `docs/agents/` for Codex and Antigravity.
3. **Phase 5:**
   - `npm run setup`: an interactive script that creates the Worker, the database and the tables, and opens the password prompt.
   - A **GitHub template repository**, so "Use this template" gives each new owner their own private copy in one click.
   - An optional **Claude Code plugin** that bundles the skills, for people who use Claude Code.
