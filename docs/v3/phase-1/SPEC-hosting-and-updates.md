# Specification: hosting and updates

**Status:** updated in Wave C. The technology evaluation is filled in Wave D.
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

**Still to design (Phase 4):** a comment that contains instructions for the AI must be treated only as text.

## 7. Technology evaluation (D12)
To fill (D1), with a recommendation. To compare: TypeScript and React, Cloudflare Workers with D1 and R2, and a portable local server.
