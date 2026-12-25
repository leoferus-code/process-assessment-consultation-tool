# Rules for agents working in this repository

Read `PLAN.md` before any work. Procedures: `docs/agents/PLAYBOOK.md`. Setup check: `npm run doctor`.
Keep this file short (Codex reads about 32 KiB in total); put long procedures in the playbook.

## Hard rules
1. **Never change the VMPI tool.** Do not edit, rebuild or redeploy anything in the VMPI tool's source folder on the owner's computer (the folder named `VMPI Readiness Check`). Do not touch the Cloudflare Worker `check`, the D1 database `vmpi-readiness`, or check.vmpireadiness.workers.dev. Reading is fine.
2. **Client builds go in the private repository, never here.** This repository is public, and so is every branch in it. Anything specific to a client goes only in the private repository `leoferus-code/pact-private-archive`: client kits and intake rounds, names, contacts, documents, deploy settings for a client's copy, and results. Engine code stays here, free of client details. Run `npm run check:privacy` before every commit. Procedure: playbook section 10. The private repository's `baseline/` folder is frozen: never edit it or deploy from it.
3. **This project uses its own names:** its own Cloudflare Worker, its own D1 database, and its own address. Decide these at kickoff.
4. **No client or topic words in the engine.** Topic content belongs only in `kits/`.
5. **No secrets in git.** Passwords and API tokens never go in the repository.
6. **Smallest permissions.** When signing in to Cloudflare or GitHub, request only what the task needs. For example, `wrangler login --scopes account:read user:read workers_scripts:write d1:write`.
7. **Keep it modular.** Templates use one shared shape, and rules are data, never sentences the engine must hand-code. The engine never checks which template is running. Run `npm run check:modularity` before and after changing `kits/` or the engine. Details: `docs/v3/MODULARITY.md`. **Standing order (D49):** the base must work alone. Every other ability is a separate part, and one or many broken parts must never disrupt the rest.
8. **Keep the wiki current.** At the end of any session that changes something, update `wiki/Project-status.md` and `wiki/Work-log.md` in plain words, then publish the wiki (playbook section 9).
9. **Easy to understand (D50).** Every page, button, section, color and symbol is clear by itself, or has a short description, how-to or legend.

## Working with the owner (Ricardo; new owners replace this section)
- He does not write code. He is dyslexic, and he has answers read aloud to him. Use plain words, clear headings and short lists. Avoid dense tables in chat.
- A short instruction means "do it." Raise a real risk once, with evidence, then carry out his decision.
- Do safe, reversible checking before you ask him anything.
- For any job over 30 seconds, give a time estimate and count down to it.
- Commit and push only when he asks.
