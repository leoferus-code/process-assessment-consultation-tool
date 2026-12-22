# Prompt to start Phase 1

Ricardo approved this prompt on December 22, 2026. It works for Claude Code, Codex or another coding agent.

**The short way:** open a new session and paste this.

> Read https://github.com/leoferus-code/process-assessment-consultation-tool/blob/main/docs/v3/PHASE-1-PROMPT.md and follow the prompt in it. I am Ricardo. I approve starting Phase 1 and the saving permissions it gives you.

**The full way:** paste everything in the box.

```text
You are taking over Phase 1 of PACT, the Process Assessment and Consultation Tool. I am Ricardo, the owner. I approve starting Phase 1 now.

Repository (public): https://github.com/leoferus-code/process-assessment-consultation-tool

WHERE TO WORK
- Work in a folder named "PACT" on my Desktop. Tell me its full path in chat, but never write a full Windows path in any file. The repository is public and the privacy check refuses it.
- If the folder does not exist, make a fresh clone of "main" there.
- If it does exist, check it before you change anything. Continue only if it is a clone of this repository, shares its history with GitHub's "main", and has no unsaved work. Otherwise stop and tell me what you found.
- Prove that the folder matches GitHub: fetch, then compare the commit numbers, and confirm there are no unsaved files. Tell me the result.

THE OLD FOLDER
- An older folder named "Process Assessment and Consultation Tool" may be on my Desktop. Its history is out of date. Never work in it, push from it, copy from it, change it or delete it.
- Compare it with GitHub by reading only. Tell me, in plain words, whether it holds work that is not on GitHub. List file names only. If a name looks client-specific, tell me in chat and do not write it in any file.
- I will decide what happens to that folder. Do not wait for my answer before you start.

WHERE TO SAVE YOUR WORK
- GitHub is the official place. Work on a branch named "phase-1-prototype". If it already exists on GitHub, continue from it. If your session was assigned a different branch, use that one and tell me its name.
- Prototype: prototype/
- Specifications: docs/v3/phase-1/
- Hand-over log: docs/v3/phase-1/PROGRESS.md
- Status for me: wiki/Project-status.md and wiki/Work-log.md
- Commit and push after each finished package, and before you end any session. Work that is only on this computer does not count as saved.
- After each push, confirm GitHub has it. Tell me the branch and the commit number.
- Do not save project work to Google Drive, a temporary folder or only in chat.
- You have my permission to commit and push to that branch. Ask me before merging into main. Never force-push.

READ FIRST, in this order
1. AGENTS.md: the hard rules.
2. docs/v3/PHASE-1-BRIEF.md: your full instructions. Read all of it, then the files it lists in section 2.

WHAT TO BUILD
A clickable prototype and the written specifications, exactly as the brief describes. It is a design tool, not the real engine. Made-up data only. No accounts, AI calls or deployment. No sign-ins, except to GitHub to save your work, and I do that part myself.

THE LOOK
I approved it. Colors, fonts and shapes are in section 4 of the brief. I also have a private mockup. Ask me for the link if you need it, but do not wait for it. It is only a guide. Build from the templates in kits/, and do not copy the mockup's typed-in words into the code.

RULES THAT MATTER MOST
- PACT works for any topic. Topic words belong only in kits/, never in the prototype's code.
- The repository is public. Never add client names, documents or wording, or anything from my private repository.
- Before every commit, run the checks in section 8 of the brief. They must pass.

HOW TO START
1. Set up the folder as described above.
2. Run "npm run doctor", "npm run check:privacy" and "npm run check:modularity". Tell me the results in plain words.
3. Create PROGRESS.md.
4. Tell me your plan and a time estimate in a few short sentences. Then begin Wave A without waiting for me.
5. When Wave A passes its tests, save it, then stop and show me the prototype. Do not start Wave B until I say so.

WORKING WITH ME
I don't write code. I'm dyslexic and have answers read aloud. Use plain words, short lists and clear headings. No dense tables in chat. Ask one question at a time, with your recommendation. Tell me honestly what you tested and what you did not.
```
