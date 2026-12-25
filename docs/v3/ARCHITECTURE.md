# PACT v3 shared architecture

Companion to `PLAN.md`, section 10. These are **logical requirements**, subject to schema review in Phase 1. Reuse existing parts where possible. Nothing here names a topic.

## 1. The big picture

```mermaid
flowchart TD
  subgraph Build
    T["Template<br/>(kits/&lt;name&gt;/template.json)"] --> PD["Project definition<br/>(versioned)"]
    SRC["Source instrument<br/>(kept word for word)"] -. "map, with manual or AI suggestions" .-> PD
  end
  subgraph Collect
    PD --> COL["Collection<br/>(event, round, subject or group)"]
    COL --> SUB["Submission<br/>(role, perspective, state, version)"]
    SUB --> ANS["Answers<br/>(item id + value or missing reason)"]
    SUB --> EV["Evidence<br/>(separate permissions)"]
    SUB --> REQ["Support requests"]
  end
  subgraph Discover
    ANS --> CALC["One calculation service"]
    CALC --> CMP["Comparison<br/>(selection, rule version, exclusions)"]
    CMP --> FND["Finding<br/>(observation, evidence, interpretation, limits, next step)"]
    FND --> ACT["Action<br/>(owner, due, baseline, target, window, reviewer)"]
    ACT --> RE["Reassessment<br/>(new collection linked to finding)"]
    RE --> DEC["Outcome decision<br/>(met, missed, inconclusive, with reason)"]
  end
  DEC -. "repeat" .-> COL
  PRIV["Privacy and access checks on the server"] --- CALC
  PRIV --- CMP
```

## 2. The four building blocks

### 2.1 Project definition (from a template)
- Holds the source version, item ids, wording, rating descriptions, roles, perspectives, comparison policy, visibility, approved rules and template version.
- **Display order is separate from identity.** Items are always found by id, never by position.
- **Wording edits keep the id.** A change of meaning, points, scale, items or audience makes a new version.
- **Every rule is data,** with a plain-language explanation and an on or off switch. Examples: bands, caps, gap levels, critical rules and evidence rules.
- An **official perspective is optional.** VMPI uses "the newest Service Manager." Training has none.

### 2.2 Collection and submission
- **Collection:** project, event, round, the authorized subject or group, the scope, and the release point.
- **Submission:** collection, respondent role, perspective, definition version, state and timestamp.
- **States:** draft, then submitted, then locked, then released. A project can skip states it does not use.
- **Answer:** an item id, plus either a value or a missing reason. The reasons are: not sure, skipped, unanswered, not observed, not applicable, or hidden.
- **Evidence:** notes, files or photos, with their own permissions. Private device notes are never sent.
- **Support request:** an item id, type, priority, issue, impact, request, owner and status, with its own history.

### 2.3 Comparison
- **Records:** which submissions were eligible, the selection, method, direction, threshold, exclusions with reasons, and rule version.
- **Pairing:** only compatible submitted values on shared items, in the same authorized event and round. Never by display name or list position. Ambiguous duplicates go to a person for review.
- **Several observers:** the project must name an explicit policy for combining them, such as keep separate, newest, or mean with spread.
- **Outputs:** performance, alignment and coverage, each with its denominator.
- **Group privacy** applies before any result leaves the server.

### 2.4 Finding, action and review
- **Finding:** links to its evidence, and shows its observation, evidence, interpretation, limits and next step.
- **Action:** owner, due date, baseline, target, measurement window and reviewer. It can stand alone without a finding.
- **Reassessment:** a new collection linked to the original finding.
- **Review decision:** continue, adjust, stop, close, met, missed or inconclusive, always with a reason. Earlier decisions are never overwritten.

## 3. One calculation service

- **Input:** a project definition plus a selection of submissions.
- **Output:** findings with reasons.
- **Used by** the work queue, detail views, reports, exports, proposed actions and AI summaries.
- **It is deterministic.** The same inputs always give the same outputs, with or without AI.
- **Reason:** the Training demo picked priorities in two places, and got different answers. The baseline already gets this right: `core.js` is shared by the survey and the dashboard, so both always agree.

## 4. Access

| Need | How |
|---|---|
| Least privilege | Separate rights for admin, editing, analysis, respondent entry, report viewing, action ownership and reviewing. |
| Release control | The server will not return another perspective's answers before release. |
| Small groups | Suppress them, and anything that reveals them by subtraction. Check again after filters and across totals, exports and AI output. |
| Leadership | Totals first. Drill down only with permission. |
| Strong sign-in | For privileged users. The baseline has only one shared password, so this is new work in Phase 2. |
| Demos | Browser-only role switching never counts as access control. |

## 5. How the baseline maps to this

| Baseline today | v3 |
|---|---|
| `core.js` constants | `kits/vmpi/template.json`. Extracted on 2026-12-19. |
| `score()` | The first rule set inside the calculation service. It must match the 14 tests. |
| Result code `VMPI1:...` (question id + value, no version) | A submission under VMPI template version 1.0.0. The code format stays readable for imports. |
| D1 table `results(key, code, added)` | Migrated into the submission and answer tables. Keys `id_attempt` are kept as an external reference. |
| `hits` table (rate limits) | Kept as a shared service. |
| One dashboard password, 12-hour cookie | Replaced by role-based sign-in. The 12-character minimum and constant-time check are kept as a floor. |
| `report.js` group rules | VMPI template privacy settings, plus a general group-privacy service. |
| Tracker "official = newest SM" | The template's `official` rule. |
| Action plan (owner, due, status) in the result code | Action records, linked to findings. |

## 6. Versions, migration and rollback
- Every result records its template id and version. Live VMPI results have none, so they are read as `vmpi-readiness` 1.0.0.
- Back up before any migration, and test a restore before rollout.
- Rolling back a configuration keeps later submissions and their original version links.
- Export, then reimport, must give back the same definitions, responses, sources, permissions and calculations.

## 7. Technology (to confirm in Phase 1, decision D12)
- Evaluate TypeScript and React for the interfaces.
- Versioned JSON for definitions.
- Cloudflare Workers, D1 and R2 for the first hosted version.
- A portable server with a local database for self-managed installs.
- Business rules never depend on one provider.

## 8. Visual standard (applies to all plans and guides)
From "PACT - Visual standard," v2 onward. Every major feature is explained with a diagram or connected visuals that show four things:
1. **Inputs:** who provides the information, what is collected, and which approved sources apply.
2. **Decision:** the rule, comparison or human judgment; the path for missing evidence; who can see the data; and who approves action.
3. **Output:** a concrete result, the next action, its owner and the deadline.
4. **Success:** the measure, baseline, follow-up interval and what happens next, with the return path drawn.

**Every release also checks:**
- plain language, with a worked example
- fictional data labeled as fictional
- units, denominators and dates shown
- missing values made explicit
- no claims of cause the data cannot support
- alt text and a caption for each visual
- phone-size legibility, contrast, reading order, and labels that work without color

The first examples are the six v2 visuals in the Drive folder "PACT - v2/Visuals" and the LinkedIn article.

## 9. One engine, many copies (D25)

```mermaid
flowchart LR
  R["Engine repository<br/>(fixes, upgrades, releases)"] --> REL["Numbered release<br/>with plain notes"]
  R -- "engine + template" --> C1["Copy A<br/>client-owned"]
  R -- "engine + template" --> C2["Copy B<br/>Ricardo-owned"]
  REL -. "copy reads the public release list" .-> C1
  REL -. "copy reads the public release list" .-> C2
  C1 --> D1{"Owner decides:<br/>update, later, skip"}
  C2 --> D2{"Owner decides:<br/>update, later, skip"}
```

- **A copy** is a deployment of one engine version plus one or more templates, with its own address, database, sign-in and owner.
- **Each copy records** its engine version, and every result records its template version, so updates never change past results.
- **Releases** are numbered (major.minor.patch). Each release note states, in plain words: what changed, whether it is a security fix, whether it changes any calculation, and what to back up.
- **The update check** reads only the public release list. It sends no data about the copy, and the owner can turn it off.
- **Updating** backs up first, applies the new engine, runs the setup check, and keeps a one-step rollback.
- **Customization** stays in templates and extensions. A copy whose engine has been edited is flagged as "modified," and updates warn before they overwrite anything.
- **No remote control.** The engine repository cannot change, read or switch off a copy.
- **Three hosting modes, one engine:** self-hosted (the client's computer or server, possibly offline), hosted by Ricardo (a separate copy per client in his account), and the client's own cloud account. The same release package installs and updates all three. A copy can move between modes using the export, restore and migration tests in `PLAN.md`, section 4a.

## 10. Bring your own AI (D29)

**Updated by D47:** both doors are built in Phase 4, with a wizard that connects them. The AI is a separate part that can be taken out. See `docs/v3/phase-4/PLAN.md`.

PACT does the math. The client's own AI explains it, on the client's own account. AI is optional, and every calculation gives the same result without it.

```mermaid
flowchart LR
  DATA["Answers, evidence"] --> CALC["Calculation service"]
  CALC --> GATE["AI gate, on the server<br/>(privacy, release, permissions, log)"]
  GATE -- "Door 1: API key or own model" --> MODEL["Client's AI provider"]
  MODEL --> DRAFT["Draft, labeled as AI"]
  DRAFT --> PERSON{"A person accepts,<br/>edits or rejects"}
  APP["Client's AI app<br/>(their subscription)"] -- "Door 2: connector, signed in to PACT" --> GATE
```

**Door 1: AI inside PACT.**
- One neutral connection type with an adapter for each provider, including a model on the client's own server. Templates and screens never name a provider.
- The key is stored encrypted on the server, or in the host's secret store. It is never shown again, never in a template, an export, a log or git.
- The client sets a monthly limit. PACT stops at the limit, and everything else keeps working.
- Uses: explain a finding, group comments into themes, suggest questions to ask, draft next steps, and suggest how to map an existing survey.

**Door 2: PACT inside the client's AI app.**
- PACT offers a connector (the MCP standard). The person signs in to PACT, and the app gets only what that person may see.
- Read-only to start. Tools return calculated results with their counts, rule and version, not raw answers.
- Adding drafts to a plan can come later, and always waits for a person's approval in PACT.
- The copy must be reachable by the AI app: over the internet, or through the provider's secure tunnel where the client's plan has one.

**The AI gate. Both doors go through it, on the server:**
- Small groups and unreleased answers are never sent. No setting can change that.
- Comments and names are off by default. The copy's owner turns each one on.
- The client can preview exactly what would be sent.
- Every request is logged: when, which provider, which kind of information, and who asked. The log does not repeat the content.
- Text written by respondents is treated as information, never as instructions to the AI.

**What the AI may not do:** calculate or change a score, change a rating, a rule or a priority order, release results, or send anything to anyone.

**What every AI answer shows:** the numbers, counts and sources behind it, and that AI wrote it. A statement with no source is flagged.

**Tests:** results are identical with AI off, with each provider, and when a provider fails. Hidden groups stay hidden in both doors. A comment that contains instructions does not change what the AI may do. Removing the connection deletes the key.
