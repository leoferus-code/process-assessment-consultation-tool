# Setup guide for people

This guide is for the person who wants their own copy of the Process Assessment and Consultation Tool. You do not need to write code. An AI coding agent does the building. Your job is to provide the accounts and approvals it can't provide itself.

**Status, December 2026:** planning. The v3 plan, the rules, the starting snapshot and the saved examples exist. The reusable engine is not built yet. It comes in Phase 2 (see `PLAN.md` and `docs/v3/ROADMAP.md`). This guide describes the setup the project is building toward. Steps marked *(coming in Phase 5)* will get easier once the setup script exists.

---

## 1. What you are building

- **A survey** that people answer on any device: phone, tablet or computer. They need no account and no app.
- **A Send button** that delivers each person's answers to you.
- **A private dashboard** where you see:
  - a department-wide view
  - each person's answers
  - where people agree and disagree
  - printable team reports
- **A "kit"** that sets the topic, roles, questions and scoring. Your AI agent interviews you to build it. You can start from a saved example, such as VMPI, Training Department, Wholesale Parts or anonymous onboarding, or start blank.

Everything runs on a free hosting account that belongs to you. Your data stays in your account.

---

## 2. Checklist: what you must have

### A computer
- **Windows 10 (version 1809 or newer), Windows 11, macOS 13 or newer, or Ubuntu 20.04 or newer**
- **8 GB of memory recommended.** 4 GB is the minimum for Claude Code.
- **10 GB of free disk space**
- **A steady internet connection**
- **A modern web browser,** such as Chrome, Edge, Safari or Firefox
- **A phone,** for testing the survey the way your staff will use it

### Free software (your agent can help install these)
- **Git:** keeps the project's history. On Windows, install "Git for Windows."
- **Node.js, LTS version 20 or newer:** runs the build and the publishing tool.
- *Optional:* Google Chrome, only if you want to save reports as PDF.

### Accounts you create yourself
An agent is not allowed to create accounts or type passwords for you.

1. **An AI coding agent.** Pick one:
   - **Claude Code** (Anthropic). Needs a paid Claude plan (Pro, Max, Team or Enterprise) or an Anthropic Console account. The free plan does not include it.
   - **Codex** (OpenAI). Needs a ChatGPT plan that includes Codex, or an OpenAI API key. On Windows, OpenAI recommends running it inside WSL.
   - **Antigravity** (Google). Needs a Google account.
2. **GitHub** (free): stores your private copy of the project.
3. **Cloudflare** (free plan): hosts your survey, dashboard and database. The free plan allows 100,000 requests a day, which is far more than surveys need.
4. *Optional:* **Google Drive,** for backup copies of documents.
5. *Optional:* **your own web address,** such as `yourcompany-check.com`. It costs about $10 to $15 a year. Without one, you get a free address ending in `.workers.dev`.

### Costs
- Hosting and database: **free** on Cloudflare's free plan, for normal use.
- AI agent: **your subscription,** at that company's current price.
- Web address: **optional,** about $10 to $15 a year.

### Time
- **First setup:** plan for 1 to 2 hours. Most of it is the agent working while you answer questions and approve sign-ins.
- **Building a new topic kit:** about 1 hour of interview, plus your review.

---

## 3. Before you start: decisions to think about

The agent will ask you these. Your answers don't need to be final.

1. **Topic:** what are you assessing readiness for? For example, video inspections or wholesale parts.
2. **Who takes it:** the teams and roles, and which role gives the official answer (the "anchor").
3. **Privacy:**
   - Do managers give their names? (Recommended: yes.)
   - Do staff give their names? (Recommended: no, just their role.)
4. **Source documents:** playbooks, checklists or process notes the agent can read to draft the questions.
5. **Web address:** the free `.workers.dev` address, or your own.

---

## 4. Step by step

### Step 1. Install Git and Node.js
Download each from its official website and accept the default options. Or ask your agent: "Check whether Git and Node.js are installed, and help me install what is missing."

### Step 2. Install your AI agent
Follow the official instructions for the one you picked:
- Claude Code: https://code.claude.com/docs/en/setup
- Codex: https://developers.openai.com/codex/cli/
- Antigravity: https://antigravity.google/docs

### Step 3. Get the package
- **If the project owner gave you access on GitHub:** ask your agent to "clone the repository" into a folder on your computer.
- **If you were given a zip file:** unzip it into a folder, such as `Documents\Process Assessment Tool`.

### Step 4. Open your agent in that folder
Open the folder in your agent. For Claude Code, start it from that folder. All three agents automatically read `AGENTS.md` in the folder. That file tells them how to do the setup.

### Step 5. Say this to your agent

> Read START-HERE.md and AGENTS.md, then run the setup check and walk me through setup. Ask me before any sign-in, purchase, or public change.

The agent first runs a **setup check** (`npm run doctor`). It lists what is ready and what is missing, in plain words.

### Step 6. Do the steps only you can do
The agent stops and asks you to do these:

1. **Sign in to Cloudflare.** A browser page opens and asks you to approve access. The agent should ask only for what it needs: account read, Workers and D1. If the page lists billing or many other permissions, you can cancel and ask the agent to request fewer.
2. **Sign in to GitHub,** if you're saving your copy there.
3. **Type your dashboard password.** The agent opens a password prompt. Type a password of **12 characters or more**, for example four random words with dashes. Never type it into the chat. Save it in your password manager.
4. **Approve anything public,** such as publishing the site.

### Step 7. Test it yourself
1. Open the survey link on your phone, with Wi-Fi turned off.
2. Answer a few questions, and tap **Send**.
3. Sign in to the dashboard on your computer and find your test.
4. Delete the test.

### Step 8. Send it to real people
On your dashboard, choose **Make a survey link** for each location or team, and send that link. Each link fills in the location's details, so everyone's answers stay together.

---

## 5. Keeping it safe

- **Your keys stay yours.** Never paste passwords, API keys or tokens into the chat. Type them only into the prompt the agent opens.
- **Smallest permissions.** When a sign-in page asks for access, approve only what the task needs.
- **Choose whether your GitHub copy is private or public.** Private is safer to start. If it is public, anyone can read it, so keep names, client details and results out of it.
- **Staff privacy:** staff give only a role. Group views need at least 2 people. In a small team, someone may still guess who answered, so use judgment.
- **No customer data.** The survey tells people not to enter customer names, license plates, VINs or repair order numbers.
- **Backups:** on the dashboard, use **Copy a backup of everything** once a month, and keep the backup somewhere private.

---

## 6. Changing things later

Ask your agent in plain words. For example:
- "Add a question about returns."
- "Rename the Counter team to Front counter."
- "Make Green start at 85."

The agent tells you whether earlier results stay valid, shows you a preview, and publishes after you approve.

---

## 7. When something goes wrong

**"Site can't be reached" right after setup or after a name change.**
Brand-new addresses can take a few minutes to appear, and your home network may remember an old "not found" answer for up to an hour. Try your phone on cellular data. If it works there, wait, or ask the agent to clear your network's saved answer.

**"The dashboard password has not been set up, or is shorter than 12 characters."**
The password is missing or too short. Ask the agent to open the password prompt again, and type a longer one.

**"Too many tries."**
Wait 15 minutes, then sign in again.

**The agent says it is "not logged in" right after you signed in.**
Some agents run commands in a separate shell that can't see your sign-in. Ask the agent to run the command in your own terminal window instead.

**A Send didn't work for a staff member.**
They try again, or switch to cellular data. Their answers stay saved on the phone.

**Something looks wrong on the dashboard.**
Tell the agent exactly what you see. It can check the site from the outside without your password.

---

## 8. Words used in this guide

- **Agent:** an AI assistant that can run commands and edit files on your computer. Claude Code, Codex and Antigravity are agents.
- **Kit:** the file that sets the topic, roles, questions and scoring.
- **Anchor role:** the role whose answers count as the official score, such as the Service Manager.
- **Cloudflare Worker:** the small program that runs your site.
- **D1:** Cloudflare's database, which stores the survey results.
- **Repository:** the project folder, with its full history, stored on GitHub.
- **workers.dev address:** the free web address Cloudflare gives your site.
