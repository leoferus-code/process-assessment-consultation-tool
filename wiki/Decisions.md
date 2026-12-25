# Decisions

Ricardo makes every decision. The full record, with his words, is in `docs/v3/DECISIONS.md`.

**Open decisions:** none, as of December 25, 2026.

## The main decisions, in plain words
- **D1. Version 3 replaces the earlier plans.** Older plans are kept for the record.
- **D2. Plan the full platform,** not a small pilot. Built in five phases, each with a review.
- **D6. Claude Code does most of the work.** GPT is the backup.
- **D9. Keep each setup as a saved example,** so it can be shown, copied and reloaded.
- **D11. One copy per owner,** in their own account.
- **D18. Wholesale Parts is a generic demo.** There are no client documents.
- **D19. VMPI can be shown as an example.** It has no client data.
- **D20. No paper forms.** Reports can still be printed or saved as PDF.
- **D21. No client names** in the plans or examples.
- **D22. One priority order on every screen.** Each client can change it for their project.
- **D23. The modularity contract is approved.** See [How PACT stays modular](How-PACT-stays-modular).
- **D24. The GitHub repository is public.** This replaces D13, which said private.
- **D25. One master, many independent copies.** Fixes happen in the master. Each copy is told about updates, and its owner decides. Copies can be self-hosted, hosted by Ricardo, or run in the client's own cloud. See [Copies and hosting](Copies-and-hosting).
- **D26. PACT is free for everyone,** under the Apache 2.0 license. Anyone may use, change, host and share it. This replaces D14, "all rights reserved."
- **D27. Public code, private client material.** Client names, client documents and the original VMPI copy are kept in a separate private repository, and were erased from the public history. See [Public and private](Public-and-private).
- **D28. Client builds always go in the private repository.** This is a standing rule for every client, checked automatically.
- **D29. Clients bring their own AI.** They can add an API key, or connect the AI app they already pay for. PACT still does all the math, and private answers stay private.

## Decided for Phase 4
- **D47. Three choices for Phase 4,** answered by Ricardo:
  - Reminders stay simple. What is due shows on the screen. D48 adds calendar buttons.
  - AI is tested with a pretend AI, so no real account is used.
  - Clients add their own AI, with an API key or a subscription. PACT has a wizard that connects it.
- **D48. Calendar buttons:** Google, Apple, Outlook and any other calendar.
- **D49. Standing order: modular.** The base works alone. When a part breaks, the rest keeps working.
- **D50. Standing order: easy to understand.** Every button, page and symbol is clear, or has a short explanation.
- **D51. How it is built:** one agent leads, with up to five helpers. Then Ricardo does a final test with a real AI.

## Decided for Phase 3
- **D46. Phase 3 builds itself after one yes.** Automatic checks replace Ricardo's reviews on the way. The test with a real person moves to the pilot, which changes D37.
- **D45. Four choices for the real screens,** answered by Ricardo:
  - People answer through a private link, with no account. The link locks to the first phone or computer that starts the form, so a forwarded link opens nothing.
  - Seeing the results always needs sign-in.
  - Act gets its own section.
  - With several observers, you can see each one, or the average, and pick which ones. A new page shows the gaps and trends between observers.

## Decided at the Phase 1 review
Ricardo said yes to all eight.
- **D44. Temporary client sites.** Ricardo can host a client's copy for an agreed time, hand over the results, and then remove it. Each client gets a separate site. Decided on December 22, 2026, after the review.
- **D43. Small teams stay protected.** When everyone in a small team gives the same answer, it stays hidden.
- **D42. Spanish comes no earlier than the pilot.** Your own questions can already be in any language.
- **D41. Privacy on the server.** Group results show once a round is closed, and owners need two-step sign-in.
- **D40. PACT must work for any subject.** Two tests check this on every change.
- **D39. Better Auth handles sign-in.** It is free and proven. PACT itself decides what each person may see. Decided at the start of Phase 2.
- **D38. The full VMPI example is public,** with private details removed. Decided right after the review.
- **D30. The prototype's screens are the plan** for the real product.
- **D31. The first version has everything in the prototype except AI.**
- **D32. Copies run in a cloud account first,** then on a client's own server. Real clients use the paid plan, from 5 dollars a month.
- **D33. No AI until Phase 4.** Claude comes first, with room for others. Changed by D47.
- **D34. The technology is chosen:** TypeScript, React and Cloudflare. The same program also runs on a client's own server.
- **D35. Six privacy rules,** including a new one for groups where everyone gives the same answer.
- **D36. Five small additions to the shared template,** built in Phase 2.
- **D37. Phase 2 can start before the outside test,** and D46 later moved that test to the pilot.
