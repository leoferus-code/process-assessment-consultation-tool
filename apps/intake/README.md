# Intake website (`pact-intake`)

The first piece of the client-facing builder: a private website where a client answers rounds of questions and sees sample screens. The owner (Ricardo) approves every round before the client can see it.

This is a proof of concept. It is separate from the VMPI tool and from `baseline/`. It uses its own Cloudflare names: the Worker `pact-intake` and the database `pact-intake-db`.

## How it fits the engine

The **engine** (see `PLAN.md`) is the reusable machinery: survey pages, dashboard, reports, server. It holds **no topic words**. A **kit** holds everything about one client and topic: the questions, roles, wording and sample screens. Change the kit and you get a different study, with no code changes.

This intake site is a small engine piece built on that idea:
- `src/` is engine. It knows about rounds, sections, questions, sample screens, saving and sending. It never names a client or a brand. The build refuses to run if a word from the private repo's `private-words.txt` (or "vmpi") gets into `src/`.
- Client content lives in the **private** repo, `pact-private-archive`, at `kits/<name>/intake/round-N.json`. Clone it next to this repo, then build with `node build.mjs ../../../pact-private-archive/kits/<name>` (or set `KIT`).

## Files
- `src/worker.js`: the server. Gives the client only published rounds, saves answers, and shows everything to the signed-in owner.
- `src/rules.js`: checks a round for mistakes, and cleans the answers that come in.
- `src/client.js`: the client's page, with one step per screen, saving as they go, and a read-aloud button.
- `src/admin.js`: the owner's dashboard, with the client's link, every round, and the latest answers and send history.
- `src/ui.js`: shared helpers and the three kinds of sample screen (phone, chart, report).
- `build.mjs`: checks the kit and builds the site into `public/`.
- `test.mjs`: rule tests. `e2e.mjs`: a full run-through in a real browser.
- `schema.sql`: the database tables.

## Where it lives
- Address: https://pact-intake.vmpireadiness.workers.dev (your dashboard is at `/admin`)
- Cloudflare Worker `pact-intake`; D1 database `pact-intake-db` (id in `wrangler.toml`; an id is not a secret)
- The server carries its own pages (built into `src/pages.gen.js`), so a deploy is one upload. This was needed because the cloud session's key-injecting proxy breaks Cloudflare's separate asset-upload step.
- Deploying from a cloud session: set `CLOUDFLARE_API_TOKEN=proxy-injected`, `CLOUDFLARE_ACCOUNT_ID`, `NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt` and `WRANGLER_SEND_METRICS=false` for the command. The real key is added by the proxy.

## Safety
- **One secret, the owner's password** (`DASHBOARD_PASSWORD`, 12 or more characters), set in Cloudflare. It is never put in git.
- **The client's link carries a key made from that password.** Without the key the site shows nothing. Changing the password changes the link.
- **Only published rounds are served** to the client. The owner can preview unpublished ones.
- Answers are cleaned against the round: unknown fields are dropped and text is cut to 4,000 characters. Network addresses are only used, scrambled, to limit tries, and are never stored with answers.
- Every Send is kept as its own row, so there is a full history.

## The approval loop
1. The client answers and taps Send.
2. Claude reads the answers and writes the reply plus the next round, with `"published": false`.
3. Ricardo previews it from the dashboard and approves it.
4. Then set `"published": true` and `"approvedBy": "Ricardo"`, add a line to the kit's `CHANGELOG.md`, and deploy (`npm run deploy`).

## Commands (from this folder)
- `npm install`: once
- `npm test`: build and run the rule tests
- `npm run dev`: run locally (put a test password in `.dev.vars`; that file is never committed)
- `npm run deploy`: build and publish to Cloudflare
