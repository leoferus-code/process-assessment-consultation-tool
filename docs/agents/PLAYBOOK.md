# Agent playbook: set up and run this system for a person

This is the agent-side match to `docs/human/SETUP-GUIDE.md`. Follow it with Claude Code, Codex, Antigravity, or any agent that reads `AGENTS.md`. Read `AGENTS.md` and `PLAN.md` first. Those rules come before anything in this playbook.

**Status:** planning. The v3 plan is written, and the engine is not built yet. Phase numbers follow `docs/v3/ROADMAP.md`: the prototype is Phase 1, and the engine is Phase 2. Steps that need the engine say "(Phase 2+)." Until then, you can run the preflight check, explain the plan, and show the saved examples in `kits/` from their `expected-results.md`.

---

## 0. How each agent finds the rules

| Agent | Reads | Notes |
|---|---|---|
| Claude Code | `CLAUDE.md`, which imports `AGENTS.md` | Skills can live in `.claude/skills/` later (the Kit Builder). |
| Codex | `AGENTS.md`, merged from `~/.codex/`, the repo root, and the current folder | Reported size limit about 32 KiB in total. Keep `AGENTS.md` short and link out. |
| Antigravity | `AGENTS.md`, `GEMINI.md`, `.agents/rules/*.md` | Reads only the immediate files in `.agents/rules/`. |

Keep `AGENTS.md` short: rules plus links. Put long procedures here.

---

## 1. The human-only line

Stop and ask the person. Never do these yourself:

- create any account (GitHub, Cloudflare, AI subscriptions)
- type a password, API key, token or verification code
- approve an OAuth or sign-in page
- buy anything, such as a domain or a paid plan
- make something public, such as a public repository or a public announcement
- permanently delete data or a deployed site
- accept terms of service

When the person must type a secret, open an **interactive terminal** prompt for them, for example `wrangler secret put DASHBOARD_PASSWORD`. Never ask for it in chat. If they paste a secret in chat anyway, don't repeat it. Tell them to change it.

---

## 2. Preflight

Run `npm run doctor` (or `node tools/doctor.mjs`) from the repository root. It checks:
- the Node.js version
- that git is installed and configured
- that npm works
- that this folder can be written to
- that GitHub and Cloudflare can be reached

Report the result in plain words. Fix what you can, and ask the person about the rest.

---

## 3. Talking to the person

- **Ask how they like to work.** The default is plain words, short lists and clear headings. Avoid dense tables in chat.
- **Before any job over 30 seconds,** give a time estimate.
- **Do safe, reversible checking before you ask** a question. Ask in numbered rounds, and give a recommended answer each time.
- **Report honestly.** Say what you tested, what passed, and what you could not test.
- **Owner-specific preferences** go in the "Working with the owner" section of `AGENTS.md`.

---

## 4. First-time deployment (Phase 2+)

All names must be new and unique to this person. Never reuse the VMPI names (`check`, `vmpi-readiness`).

1. **Install the publishing tool in the project:** `npm install` (wrangler is a dev dependency once Phase 2 adds it).
2. **Sign in with the fewest permissions,** in the person's own interactive terminal:
   `npx wrangler login --scopes account:read user:read workers_scripts:write d1:write`
   - On Windows, write `npx.cmd` instead of `npx` if PowerShell says that running scripts is disabled.
   - The approval page works for only two minutes. Ask the person to be ready first. An older tab ends in "localhost refused to connect".
   - Lesson learned: some agent shells can't see the saved sign-in. If `whoami` says "not logged in" right after a successful sign-in, run Cloudflare commands in the person's terminal instead.
   - Lesson learned: the default `wrangler login` asks for far more access, including billing. Always pass `--scopes`.
3. **Check for name clashes** before you create anything: `wrangler d1 list`, and `wrangler deployments list --name <worker>`. That command returns "does not exist" for a free name.
4. **Create the database:** `wrangler d1 create <name>-db`. Put its id into `wrangler.toml`.
5. **Create the tables:** `wrangler d1 execute <name>-db --remote --file schema.sql`.
6. **Publish:** `wrangler deploy`. Until a password is set, the server refuses all data (it returns 503). That is safe.
7. **The person sets the password:** open `wrangler secret put DASHBOARD_PASSWORD` in their terminal. It must be 12 characters or more. If they make it too short, open the prompt again; the new value replaces the old one.
8. **Verify from the outside** without the password:
   - `GET /` returns 200, and the page contains the Send button
   - `GET /dashboard` returns 200
   - `GET /api/results` returns 401 (not 503)
   - a wrong password returns 401
   - a request from another site returns 403
   - a damaged result code returns 400
9. **Test the round trip:** send one made-up result, confirm it saved (`wrangler d1 execute ... "SELECT key FROM results"`), have the person see it on the dashboard, then delete it, or leave it if they say so.
   - For a copy made with `tools/make-copy.mjs`: `node tools/test-online.mjs <the copy's folder> <kit folder>`. It runs only on an address with the word "sandbox" in it, because it writes made-up data.
10. **Sign out** when setup is done (`wrangler logout`), unless the person wants to keep making changes. The site keeps running.

**New-address DNS trap.** A brand-new `*.workers.dev` name, or a renamed subdomain, can be cached as "not found" by the person's DNS (home routers, Pi-hole, Tailscale) for up to about 30 minutes. Before you call the site broken:
- check it against public DNS (`nslookup <host> 1.1.1.1`)
- test with `curl --resolve <host>:443:<ip>`

If it works there, the site is fine. Clear only that local cache entry, and only with permission.

---

## 5. Building a kit with the person (Phase 3+)

**Start from a saved example when one fits.** See `kits/README.md`. Copy the example to a new folder, and change only the copy. Never edit a saved example to fit one client.

Follow the Kit Builder interview in `PLAN.md`:
1. Topic and purpose
2. Organization
3. Process map
4. Sections and weights
5. Questions
6. Scoring and rules
7. Wording check
8. Preview with made-up organizations
9. Publish

- Read the person's documents before you ask anything.
- Validate with the kit validator. Simulate Green, Yellow and Red sample organizations.
- Get approval at the questions, scoring and publish steps.
- Record every change in the kit's change log, and say whether old results stay valid.

---

## 6. Browser work, if your agent can drive a browser

- Use the person's own signed-in browser only when they ask.
- Typing into some web forms drops characters. Set field values directly, then read them back.
- Never complete a sign-in, a CAPTCHA, or a purchase.

---

## 7. Git and copies

- Commit and push only when the person asks.
- Respect the owner's choice of repository visibility. This project's repository is public (D24), so never commit anything private.
- Use a no-reply commit email (`<id>+<user>@users.noreply.github.com`) so their personal email stays out of the history.
- Never commit `.dev.vars`, `.env`, tokens, or exported results.
- For Google Drive copies, upload the plan as a Google Doc and the project as a zip. Rename old versions as "OLD"; don't delete them.

---

## 8. Done means

- Every check in section 4, step 8, passed against the live site.
- The person has signed in to the dashboard and seen a result.
- The person knows their two links (survey and dashboard) and where their password is stored.
- Your final report lists what is not yet tested, such as real phones, the person's own network, or accessibility tools.

---

## 9. The wiki (for people, not code)

The GitHub Wiki tab is the owner's plain-language guide. It does not depend on branches, so the owner never has to pick one. The master copy is in `wiki/`.

**When:** at the end of any session that changes something.
1. Update `wiki/Project-status.md`: where things stand, what is next, and what needs the owner.
2. Add a dated entry at the top of `wiki/Work-log.md`: what changed, in plain words.
3. Update any other page the change affects, such as `Decisions.md` or `Where-to-find-things.md`.
4. Publish: when the change reaches main, the GitHub automation `.github/workflows/publish-wiki.yml` copies every page in `wiki/` except `README.md` to the Wiki tab. Agent sessions usually cannot push to the wiki themselves. To publish again by hand, run that automation from the Actions tab.

**How to write the pages:** short sentences, clear headings, short lists. No tables, no code, and no branch names except on "Where to find things." Explain any technical word in `Words-explained.md`.

**If publishing fails:** check the "Publish wiki" run on the Actions tab. A wiki with no pages yet cannot be published to: the owner opens the Wiki tab, clicks "Create the first page," and saves it. Pages edited on the website are overwritten by the master copy the next time it publishes, so make lasting edits in `wiki/`.

---

## 10. Working on a client build (public engine, private client)

**The rule (D28).** Anything specific to one client lives only in the private repository `leoferus-code/pact-private-archive`. The public repository, and every branch in it, holds only the engine, neutral examples, plans and the wiki. A GitHub branch cannot be private: only a whole repository can.

**What counts as client-specific:**
- the client's kit or template, and any intake rounds or questions written for them
- names of the client, their business, their people and their contacts
- their documents, and any wording copied from them
- deploy settings for their copy: Worker name, database id, web address, when tied to that client
- results, answers, exports and agreements

**Where each part goes:**
- **Public repository:** engine and app code (in `engine/`, or another folder that the modularity check scans), the shared format, neutral examples in `kits/`, tools, plans and the wiki. All of it must be free of client details.
- **Private repository:** `kits/<client-kit>/` for each client, with the same layout as a public kit, plus `private-words.txt`.

**Steps for a new client:**
1. Attach the private repository to the session (`add_repo`, push access) and clone it beside the public one, at `../pact-private-archive`.
2. Add the client's names, business names and contact names to `private-words.txt` in the private repository first.
3. Create the client's kit in the private repository's `kits/` folder. Commit and push it there.
4. Build or deploy with the engine from the public repository and the kit from the private one. For example, set `KIT=../pact-private-archive/kits/<name>`.
5. If the engine needs a change, make it in the public repository in neutral words, with no client names. Run `npm run check:privacy` and `npm run check:modularity`. Both must report all clear.
6. Commit to the public repository only after both checks pass.

**If client material reaches the public repository:** stop, tell the owner, and do not push anything else. Removing it from the current files is not enough, because history keeps it. Back up to the private repository first, then rewrite the history only with the owner's approval, and coordinate with every other session that works on the repository.
