# Kits: saved examples and starting points

PACT's engine is topic-neutral. Everything about a subject lives here, as a **template** in its own folder.

The implementations built so far are kept as **working examples**. Each one can be:
- **demonstrated:** shown with its made-up demo data
- **started from:** copied, then changed for a new client
- **reloaded:** brought back later, exactly as saved, because each is versioned

They are examples, not modes. The engine never assumes any of them.

## The saved examples

| Folder | What it shows | Status |
|---|---|---|
| `vmpi/` | Process adoption. Several places, several roles, one official role, must-haves, Green/Yellow/Red, fixes, team reports. | Complete, with page wording, four made-up stores and a guided tour. Parity test. |
| `training-department/` | Two perspectives on one subject. Blind manager observation and instructor self-assessment, gaps, coaching, follow-up. | All 18 behaviors and rating descriptions, in neutral wording (the client's originals are private), plus the 12-instructor demo and its priority regression cases. Settings partly proposed. |
| `wholesale-parts/` | Operational analysis. Weakest process, management against staff, two briefs, a mixed-source action plan. | 30 questions, written in a Kit Builder interview with a made-up owner. Generic and fictional. |
| `onboarding-anonymous/` | Anonymous, qualitative, unscored, one-time or recurring. | Skeleton, with example questions. |
| `blank-unseen-topic/` | Not a template. The topic-independence test. | Test procedure. |

## How to call up an example

**Start a new project from one.** Say to your agent:

> Start a new project from the `<folder>` example in `kits/`. Copy it to a new folder named for my project, then interview me to change it. Keep the original as it is.

**Show a demo.** Run `npm run demo`, sign in, and press "See it with made-up answers" on Home. `npm run simulate kits/<name>` tries it without a screen.

**Bring one back later.** Every example has a version number and a `CHANGELOG.md`. To use an older version, check it out from git history by version.

## Rules for this folder
- **No client builds here.** This folder is public. A kit built for a real client goes in the private repository (D28, playbook section 10). Only neutral examples belong here.
- **Never change a saved example to fit one client.** Copy it first. Change the original only to improve the example itself. Record that in its changelog and raise the version.
- **Made-up data only** in `demo-data.json`. No real people, customer records or results.
- **No secrets** and no live access grants.
- **Each folder has:** `README.md` (what it is, and how to start from it), `template.json`, `CHANGELOG.md`, and where they exist, `demo-data.json`, `expected-results.md` and `source/`.
- **Template format:** `pact-template/0.3`. Every setting is listed in `engine/src/shape.ts`. Sample data uses `pact-sample/0.1`.
- **Template check:** run `npm test`. It checks every kit here, and says in plain words what to fix.
- **Modularity check:** run `npm run check:modularity`. It lists anything that would force the engine to know about one topic. The rules are in `docs/v3/MODULARITY.md`.

## Adding a new example
When a new client setup works well, save it as an example:
1. Copy the project's template here with a neutral folder name.
2. Remove anything private.
3. Add made-up demo data and expected results.
4. Write the README: what it is, how to start from it, and what still needs approval.
5. Add it to the table above.
