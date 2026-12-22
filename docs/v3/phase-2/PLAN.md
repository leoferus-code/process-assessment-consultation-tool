# Phase 2 plan: the common foundation

**Status:** steps 1 to 14 are built. Left: step 15, which needs Ricardo's yes, and his review in step 16.
**Source:** `docs/v3/ROADMAP.md`, Phase 2, and decisions D30 to D38.

## What Phase 2 makes
One engine, with no topic words, that gives the original VMPI scores exactly, keeps real data safely, and lets the right people in. **You won't see new screens.** The real screens come in Phase 3. The prototype stays as the picture of what we are building.

```mermaid
flowchart LR
  A["1 to 4<br/>Scores, templates<br/>and building blocks"] --> B["5 to 8<br/>Database, versions,<br/>sign-in and privacy"]
  B --> C["9 to 13<br/>Add-ons, export,<br/>separate copies"]
  C --> D["14 to 16<br/>Word check, sandbox,<br/>final match"]
  D --> G{"Ricardo's<br/>review"}
```

**In words:** first the scores and templates, then the database, sign-in and privacy, then add-ons and separate copies, then a private test site and the final match. It ends with your review.

## Time
- **My work left: about 2 to 4 hours.** This is my judgment, not measured. The older guess for all of Phase 2 was 6 to 15 hours.
- **Your time: about 2 hours,** in short reviews.
- The largest unknowns are sign-in and server privacy (steps 7 and 8). I would not rush those.

## The steps, in build order
The number in brackets is the package number in the roadmap. "Gate" marks what was added at the Phase 1 gate.

### 1. One calculation service [6]. Built.
- **Done means:** every calculation is in one place, in TypeScript, with no host and no screen code. Screens, reports and exports all use it.
- **Now:** it is in `engine/src`. The prototype uses this same copy, so there are not two versions.
- **Left:** connect exports when they exist (step 12).

### 2. VMPI match, scores and codes [8, first part]. Built.
- **Done means:** the 14 scoring tests and the report privacy tests pass, and the engine gives the same answers as the frozen original.
- **Now:** all 14 pass, including the three about results codes. The private comparison found no differences.
- **The VMPI example already covered:** the wording, team reports, plan owners, and 11 of the 14 tests.
- **Left:** the same match through the real server (step 16).

### 3. Template format and validator [2], with the five neutral additions [Gate, D36]. Built.
- **Done means:** a broken template is refused, with a plain message beside the setting that is wrong. Every kit passes. Adding a kit changes no engine file.
- **The five additions:**
  1. what each role may see, as data
  2. a label for each priority level
  3. one shape for sample data
  4. what each task-list card counts
  5. a welcome note
- **Now:** the checker is `engine/src/check.ts`, and all five additions are in use. Misspelling any setting in any kit is caught.
- **Left:** the server uses the access list in step 7. Until then it is written down, not enforced.

### 4. The four building blocks [1]. Built.
- **Done means:** project, collection with answers, comparison, and finding with action each have one written shape, checked on the way in. All four public kits fit them.
- **Now:** the shapes are in `engine/src/records.ts`, and `server/src/records.ts` saves and reads them.
- **Left:** the made-up VMPI stores are still in the prototype's own shape. They move in step 16, where they are needed.

### 5. Provider connections [7]. Built.
- **Done means:** the database, files, sign-in, scheduled work and AI each sit behind a small connector. The same tests pass on Cloudflare's database and on SQLite. Files and AI are empty slots for now (D32, D33).
- **Now:** the same 17 tests pass on SQLite, and on D1 inside Cloudflare's own local runtime. Sign-in is a slot until step 7.

### 6. Versioned answers [5]. Built.
- **Done means:** every result records its template and version. A rule change never rewrites an old result. The six reasons for a missing answer stay apart.
- **Now:** built. A collection keeps the version it was opened with. The database itself refuses to change a sent answer, an old version or a frozen report.
- Results codes from the live tool are read as version 1.0.0. Bringing them into the database is step 12.

### 7. Sign-in and permissions [4]. Built.
- **Done means:** people sign in through the chosen library, with two-step sign-in for owners. The server decides what each person gets. Tests ask for hidden things directly, not only through a screen, and are refused.
- **The library:** Better Auth (D39). See `SIGN-IN.md`.
- **Now:** every action says who may do it, in `server/src/actions.ts`. A test tries each one as nine kinds of people. A new action without a line in that test fails.

### 8. Privacy on the server, with the same-answer rule [Gate, D35]. Built.
- **Done means:** the six D35 rules run on the server. When everyone in a group gives the same answer, it shows only if the group is at least twice the smallest size. Averages must not give it away either. Several filters used one after another reveal nobody.
- **Decided: keep hiding (D43).** Small teams lose about half of their answers. Measured on the made-up stores, whose teams have 2 or 3 people, 297 of 660 team answers still show. Most team totals are hidden too. Strong stores lose the most, because their people agree more. Official scores don't change, and teams of 4 or more lose nothing.
- The prototype still shows everything, so the VMPI demo is unchanged. The rule works in the real server.

### 9. Add-ons [3]. Built.
- **Done means:** an add-on declares what it needs, its settings and what it produces. Turning it off is safe, and old reports still open.
- **Now:** eight ready-made parts can be switched on and off. An add-on is only data, so there is no program in it to run. Installing or removing one makes a new version of the project.

### 10. Templates carry no private data [12]. Built.
- **Done means:** exporting a template with answers, passwords, assignments or access in the project gives a file with none of them. A test plants each one and looks for it.

### 11. A project with no scores works [9]. Built.
- **Done means:** the onboarding example collects comments and shows themes, with a smallest group of 5, and no score or color anywhere.
- **Now:** it runs through the server from the first form to the themes. No reply holds a score.

### 12. Old behavior stays [11]. Built.
- **Done means:** new features stay off when their settings are missing. Old reports and drafts are kept. Export, bring back and undo give the same results as before.
- **Now:** backup, restore, erase, and bringing in results codes from the original VMPI tool. Older template files are read, and what they didn't say stays closed.
- **A backup is sealed.** It holds single answers, which even an owner may not see. Only a copy with the same backup key can open it. **If that key is lost, the backup is lost.**

### 13. Separate copies from one engine [14]. Built.
- **Done means:** one step makes a copy from the engine and a template. Each copy records its engine version. Two copies run side by side, and a test proves neither can see the other.
- **Now:** `tools/make-copy.mjs` makes a copy for a client's own server or for Cloudflare. It puts nothing online.

### 14. Word check [10]. Built.
- **Done means:** no example words in the engine, and the engine's tests pass with every kit removed.
- **Now:** both are true today, and run on every change. So do the two "any subject" tests (D40).
- **To fix here:** the check finds "store" inside "restore". Fixed on December 21, 2026: a short list of ordinary computer words is left out.

### 15. A private sandbox [13]
- **Done means:** PACT runs on its own Cloudflare names, `pact-sandbox` and `pact-sandbox-db`, with made-up data only.
- **Needs your yes first.** I create no account and publish nothing before that.

### 16. The final VMPI match, and your review [8, last part]
- **Done means:** the three made-up dealers and the dashboard demo match the original through the real server, in both places. Then the gate below.
- **Now:** the match is done on this computer, with SQLite and in Cloudflare's local runtime: 43 results from five made-up places, and no differences. Left: your review.

## The gate
1. Every VMPI score matches the original exactly.
2. The word check finds nothing.
3. The onboarding example runs.
4. A broken template is refused clearly.
5. You approve.

**Not part of Phase 2:** the first-time owner test. It must be done before Phase 3 (D37).

## Checks before every commit
- `npm run check:privacy`
- `npm run check:modularity`
- `npm run check:types`
- `npm test`
- `npm run prototype`

## Where things are
- `engine/src`: the calculations. `engine/tests`: tests with a made-up subject.
- `kits/<name>/tests`: each example's own tests. They read that kit's `expected-results.md`, and fail if a line has no test.
- `kits/vmpi/results-code.json`: how the original writes a results code, as data.
- The private comparison with the original is in the private repository, in `phase-2-match/`.
