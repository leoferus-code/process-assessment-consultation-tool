# Specification: hosting and updates

**Status:** complete for the Phase 1 gate.
**Source:** decisions D11, D12, D25, D26 and D29, and `docs/v3/ARCHITECTURE.md`, sections 7, 9 and 10.

## 1. How an update reaches a copy

```mermaid
flowchart LR
  I["Input<br/>the public list of releases"] --> D{"Decision<br/>the copy's owner:<br/>update, later or skip"}
  D -- "update" --> O["Output<br/>backup, update, setup check"]
  D -- "later or skip" --> K["Nothing changes"]
  O --> S["Success<br/>old results unchanged,<br/>one step to go back"]
```

**In words:** a copy reads the public list of releases. Its owner decides: update, later, or skip. An update makes a backup first, then runs a setup check. It works when old results are unchanged and going back takes one step.

## 2. The three hosting modes
- The client's own computer or server.
- Hosted by Ricardo, as a separate copy.
- The client's own cloud account.

**The seven steps** are the same in all three. Only the wording changes.
1. Get PACT: download it, make your own copy, or ask the host for one.
2. Open the setup page.
3. Choose where it runs: this machine, the host (after the agreement is signed), or a cloud account.
4. Choose an AI, or carry on without one.
5. Make the first sign-in. It belongs to the client.
6. Pick a sample, or start from scratch.
7. Look at a private preview. Only the client can open it.

**Who does what**
- **Own machine:** the client keeps it running, makes backups, decides who gets in, and decides when to update.
- **Hosted:** the host keeps it running and makes backups. Both decide who gets in. The client decides when to update, and the host does it.
- **Own cloud:** the cloud company keeps it running. The client does the rest.

**Before the preview opens,** PACT checks that there is room, that backups have a place to go, and whether other people can reach it. On an own machine, nobody else can until a safe way in is set up.

**Costs.** PACT is free. The setup page says who else may charge, and never quotes a price it hasn't checked.

## 3. Update notices
- **A notice says four things:** what changes, whether it is a security fix, whether it changes any results, and what is backed up.
- **A security fix** is marked with a sign and words, not only a color.
- **The owner's choices:** update now, later (a reminder in a week), or skip this version. Each says what it does before it is chosen.
- **Skipping a security fix** keeps a warning on the page until the copy is updated.
- **An update** saves a backup, updates, then runs the setup check. Going back is one step.
- **A copy whose engine was edited** is marked "modified", and warns before an update overwrites anything. Not shown in the prototype yet.
- **Settled by D25:** the check sends nothing about the copy, and the owner can turn it off.

## 4. Backup, restore and migration tests
Written now, run for real in Phase 5. Made-up data only.

**What to prepare:** one copy with all four samples, at least one frozen report, one file attached as evidence, one small hidden group, one unreleased pair of forms, and one support request.

**Test 1: restore in the same place**
1. Write down the counts: projects, questions, answers, files, roles and reports.
2. Make a full backup.
3. Change one answer and delete one project.
4. Restore the backup.
5. **Pass:** every count matches step 1, and the changed answer is back as it was.

**Test 2: move between modes.** Run it in each direction between two modes.
1. Make a full backup of the old copy.
2. Set up an empty copy in the new place, on the same PACT version.
3. Load the backup.
4. Connect sign-in, AI and email again. **Pass:** no password or key was inside the backup.
5. Run the five checks below.
6. Switch the old copy off, but keep it for an agreed time.

**The five checks. All must match.**
1. **Questions and rules:** same count, wording and versions.
2. **Answers:** same number, with the same missing reasons.
3. **Files and notes:** every one opens. Private device notes are not in the backup.
4. **Who can see what:** sign in as each role. Each sees the same pages as before. The unreleased pair is still hidden.
5. **Results:** every score, every lead item and every hidden group is the same. The frozen report has its old numbers.

**Test 3: an update that goes wrong.** Stop an update halfway. **Pass:** the copy goes back to the version before by itself, and Test 1's counts still match.

**Test 4: no internet.** Install an update from a downloaded file on a copy with no internet. **Pass:** the same setup check passes.

**Write down for every run:** the date, both modes, the PACT version, the time taken, and anything that didn't match.

## 5. What a hosting agreement must cover (D26)
In plain words, it must say:
- who can see the client's data, and when
- how it is kept safe
- how often it is backed up, and who can restore it
- what happens, and who is told, if something goes wrong
- how the client gets the data back, and when it is deleted, if they leave
- that any AI account is the client's own, and billed to them

Setup stops until both sides have signed. This list is a starting point. **A lawyer should check the real agreement.**

## 5a. Temporary client sites (D44)
A client's own copy, hosted by Ricardo until an agreed end date, then removed. One client, one site, one database. Nothing is shared with another client or with the test site.

**The steps**
1. **Agree in writing** (section 5), with three additions: the end date, what the client receives, and what is removed and when.
2. **Make a separate copy** for the client. Client details stay in the private repository (D28).
3. **Collect** the answers, then close the round.
4. **Hand over the results** in a file that opens without PACT. Offer a sealed backup too, so the client can come back for a follow-up round. Agree who keeps the backup and its key.
5. **The client confirms** in writing that the results open and are complete. Nothing is removed before that. If the end date passes with no confirmation, the site stops collecting, and Ricardo decides what happens next.
6. **Remove the site**, using the checklist below.
7. **Send a removal note:** what was removed, when, what was kept, and who keeps it.

**The removal checklist**
- the program and its web address
- the database
- backups, unless the agreement says who keeps one
- keys, passwords and sign-ins
- stored logs
- downloaded files and copies on any computer

**Be honest about two things**
- **"Removed" may not mean gone at once.** Cloudflare can take a live database back to an earlier point for 7 days on the free plan, and 30 days on the paid plan. Its pages, read on December 22, 2026, did not say whether that also covers a deleted database. Check before writing a promise into an agreement.
- **Whoever runs the hosting can technically reach the data.** Do not promise full anonymity. Say who has access.

**What must exist before the first one**
- the screens (Phase 3)
- a results file that opens without PACT, with hidden groups still hidden
- a way to reset a password
- a way to erase one person's data
- a removal tool or checklist, tested on made-up data
- the written hosting agreement, checked by a lawyer
- an outside security review

**Recommended, not decided**
- **A separate Cloudflare account for client sites.** The live VMPI tool is in the current one. Limits are shared across an account, and a mistake there could reach that tool.
- **A neutral web address** that Ricardo owns.

**Cost.** The paid plan starts at 5 US dollars a month for the whole account, not for each site. Heavy use, a web address and the reviews cost extra.

## 6. Connecting an AI (D29)
**Three choices.** Each one says what leaves PACT and who pays.
- **No AI.** Nothing leaves. Everything works.
- **Own AI account, inside PACT.** A key, or a model on the client's own server. Something leaves only when a person presses the button.
- **The AI app they already pay for.** The app asks PACT, and gets finished results only. The copy must be reachable over the internet, or through a safe tunnel.

**The gate: what may be sent**
- Small groups and unreleased answers are removed first, before any switch is looked at.
- Comments and names start switched off.
- One person's released result is sent only when names are on.
- The client sees the exact list before anything is sent.
- Every request is written down: when, which AI, what kind of information, and who asked. Never the content.

**When it is disconnected,** the key is deleted. **At the monthly limit,** the AI stops and PACT keeps working.

**What was checked about AI apps (December 21, 2026).** Claude accepts custom connectors on every plan, with one on the free plan. The copy has to be reachable from the internet. Larger organizations can use a tunnel instead. For ChatGPT, the sources we found disagree about which plans allow it. Check again before building.

**Still to design (Phase 4):** a comment that contains instructions for the AI must be treated only as text.

## 7. Technology evaluation (D12)
Facts checked on December 21, 2026, on the makers' own pages. Prices and limits change, so check again before Phase 2 starts.

**Recommendation: TypeScript everywhere, React for the screens, and one small server program that runs in two places.**

**The language: TypeScript.** It is JavaScript with checks that catch mistakes before anything runs. In Phase 1, a mistake that broke typing in forms passed every code test. A type check would not have caught that exact one, but it catches many like it.

**The screens: React.**
- *For:* the prototype redraws a whole page on every click, and needs special code to keep the cursor and open sections in place. React does this by itself. Most coding agents know it well.
- *Against:* it adds an install step and regular updates.
- *Other choice:* plain code, as now. It works, but it gets harder to change as the wizard and dashboards grow.

**The calculation service: plain TypeScript, with no React and no host in it.** Every screen, report and AI request uses it. `prototype/src/logic.js` is the starting point.

**The first host: Cloudflare Workers, with its D1 database.**
- Free plan: 100,000 visits a day, 5 million rows read a day, 100,000 rows written a day, and 500 MB for each database.
- Since September 1, 2026, a free database gives errors once it passes a daily limit, until midnight UTC.
- Paid plan: from 5 US dollars a month for the account. It raises the limits, and keeps 30 days of database history instead of 7.
- So: free is fine for trying things out. **Use the paid plan for any real client.**
- R2, the file storage, is needed only when attachments arrive. Leave it out of the first version.

**The second host: a client's own server.**
- The same program runs on Node.js, which now includes a small built-in database (SQLite).
- D1 is also built on SQLite, so most of the database work is shared. That has to be proven by running every test in both places.
- Cloudflare's local copy of D1 is made for development. Nothing we found says it is meant for real use, so it isn't the plan.

**Sign-in.** Use a proven sign-in library, never one we write ourselves. It must work in both places. Choosing it is the first task of Phase 2.

**Rule for all of it:** no screen and no calculation may mention a host. Anything special to one host sits behind a small connector.

**Sources**
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/
- https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
