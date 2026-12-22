# Specification: hosting and updates

**Status:** outline, Wave A. Most of it is filled in Wave C.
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

The seven setup steps for each: to fill (C1). Moving between modes: to fill (C1).

## 3. Update notices
- What a notice says, and how a security fix is marked: to fill (C1).
- **Settled by D25:** the check sends nothing about the copy, and the owner can turn it off.

## 4. Backup, restore and migration tests
To fill (C1).

## 5. What a hosting agreement must cover (D26)
To fill (C1). Topics: privacy, backups, security, who can see the data, and what happens at the end.

## 6. Connecting an AI (D29)
To fill (C1a).

## 7. Technology evaluation (D12)
To fill (D1), with a recommendation. To compare: TypeScript and React, Cloudflare Workers with D1 and R2, and a portable local server.
