# Phase 1 review

**Approved by Ricardo on December 21, 2026: yes to all eight decisions.** They are recorded as D30 to D37 in the decision list. The text below is kept as he read it.

For Ricardo. December 21, 2026. You can have this read aloud. You don't need any other document.

## The short version

Phase 1 is finished, except for one test that needs an outside person. You have a clickable prototype and written specifications. Nothing real has been built yet: no accounts, no server, no AI.

I recommend that you approve Phase 1 and move to Phase 2. There are eight decisions below. Each has my recommendation, so you can say yes to all eight, or stop at any one.

## What was built

- **Start:** begin from scratch with five questions, upload questions you already have, open a sample, or load a saved project.
- **Build:** bring in a survey you already have, change settings, and approve add-ons.
- **Collect:** forms made for a phone, with each side hidden from the other until release.
- **Discover:** an overview, two views side by side, a coaching plan, scores, themes, and a dashboard that answers two different questions.
- **Act:** one plan from four sources, and an honest look at whether it helped.
- **Setup:** where a copy runs, updates, and moving a copy.
- **AI:** three choices, and the exact list of what would be sent.
- **Your full instructor demo,** with made-up people, a guided tour and a coaching plan.
- **Written specifications** for templates, projects, privacy and hosting.

## How to open it

This review is also inside the prototype, with buttons for each decision. It is linked at the top of Home.

1. Open the folder named PACT on your Desktop.
2. Open the folder named prototype, then the one named dist.
3. Open the file named index. It opens in your browser.

It should also work without the internet, with plainer lettering. That was not tested.

## A 10-minute tour

1. **Home, 1 minute.** Press "Start from scratch", then "Fill in an example". Look at what is empty, left out, and still to decide.
2. **The instructor sample, 3 minutes.** Choose it in the Project menu. Open Discover and press "Start the tour". Follow the seven steps with the buttons at the bottom.
3. **What comes first, 1 minute.** Still in Discover, open "What comes first". Move a line up and see who it would affect. Don't save it.
4. **The dashboard, 1 minute.** Choose the wholesale sample and open Discover. Change how many people answered, and watch the advice change.
5. **Privacy, 2 minutes.** Choose the VMPI sample. Open Discover, then "Five review tests". In test 3, press each button and watch what stays hidden.
6. **AI, 1 minute.** Open the AI page. Choose "Your own AI account". Read what would be sent.
7. **The self-test, 1 minute.** Open "Self-test". Every check should pass.

## What was tested

- 267 automatic checks, on the code and again on the finished page. The scoring matches the VMPI example's own list for ten of its fourteen tests.
- The rules were broken on purpose many times, to prove the checks notice. Where they didn't, a check was added or a second safeguard was confirmed.
- Every page was opened at phone size and desktop size, in one browser.

## What was not tested

- **Nobody outside has used it.** The first-time owner test is ready, but on hold.
- **No real phone, no screen reader, and no other browser.** Only one browser, at two sizes.
- **No printing on paper,** and no real email app.
- **Four VMPI scoring tests,** and its report privacy tests. They need the private original, so they belong to Phase 2.
- **Nothing about real security.** The prototype only shows how privacy will work. It doesn't protect anything.
- **The private list of client words was not on this computer,** so the privacy check looked for patterns only.

## Decisions for you

### Decision 1: Are the screens right?

These screens become the plan for the real product.

**I recommend:** yes. You shaped them yourself as we went. Small changes stay cheap until Phase 3.

**If you say no:** tell me which page, and I'll change it before anything real is built.

### Decision 2: Which parts go in the first version?

**I recommend:** everything in the prototype except AI. That means forms, scores, comparison, coaching, overview, themes, dashboard questions, action plan, requests, and starting from a survey. AI, attachments, scheduled emails and a public add-on catalog come later.

**Why:** every sample needs these parts, and none of them needs AI.

**The other choice:** start with only what one client needs. That is faster, but you would have less to show.

### Decision 3: Where should copies run first?

**I recommend:** a cloud account first, then a client's own server. Copies you host yourself use the cloud version, so they come free with it.

**Cost:** PACT is free. Cloudflare has a free plan, but since September its free database stops with errors after a daily limit. For real clients, use the paid plan, from 5 dollars a month for each account.

**Before you host anyone's data:** you need a written agreement, checked by a lawyer.

### Decision 4: Which AI connections, and when?

**I recommend:** none until Phase 4. Then build the "Explain this" button first, with Claude as the first AI, made so others can be added. Connect to people's own AI apps after the first real pilot.

**Why:** PACT has to work fully without AI. The rules for AI apps also keep changing. Claude allows this kind of connection on all its plans today. For ChatGPT, the sources I found disagree.

### Decision 5: What should it be built with?

**I recommend:** TypeScript for the code, React for the screens, and Cloudflare for the first host. The same program would also run on a client's own server.

**What this means for you:** nothing you will see. It makes the product easier for any agent to continue, and it avoids being tied to one company.

### Decision 6: Are these privacy rules right?

- The person who releases results can see both forms once both are sent.
- A release is taken back if a form is reopened.
- Themes show "5 or more people", never the exact number.
- An AI sees one person's result only if names are switched on.
- A project's official result may go to an AI, because it stands for the whole place.
- New: if everyone in a group gives the same answer, it shows only when the group is at least twice the smallest size. Otherwise the result gives everyone away.

**I recommend:** yes to all six. The last one is new, and gets built and tested in Phase 2.

### Decision 7: May I add five small fields to the shared template?

They fix gaps the prototype found. Each one works for any subject:
- what each role may see, as a list instead of a sentence
- a short name for each level in "what comes first"
- one shape for sample data
- what each card in a task list counts
- a welcome note at the start of a form

**I recommend:** yes. Without the first one, the real product can't enforce who sees what.

### Decision 8: Move on without the outside test?

**I recommend:** yes, start Phase 2 now. But run the first-time owner test before Phase 3 begins. Phase 2 builds the parts nobody sees, so the test can't change much of it. Phase 3 builds the screens, and there it matters.

**The risk:** you found several confusing spots yourself, and a newcomer would likely find more. The later we learn that, the more it costs to change.

## New estimate for Phases 2 to 5

These are my judgment, not measured. Two kinds of time matter: mine, and yours.

**What we learned:** Phase 1 was guessed at 3 and a half to 6 working days. It took a little over 2 hours on the clock, including your reviews. The later phases won't go that fast. They have real sign-in, real data and real security, and mistakes there cost more.

- **Phase 2, the foundation:** 6 to 15 hours of my work. About 2 hours of yours.
- **Phase 3, the real screens:** 8 to 18 hours of mine. About 4 hours of yours.
- **Phase 4, advice, actions and AI:** 8 to 20 hours of mine. About 3 hours of yours.
- **Phase 5, installing and a real pilot:** 5 to 12 hours of mine. About 5 hours of yours.

**In total:** about 27 to 65 hours of my work, and about 14 of yours.

**The calendar will be longer than that.** The pilot has to wait for real people, and a security review and a lawyer take their own time. I can't estimate those.

**The old plan** said 50 to 109 agent days for everything.

**Still unknown:**
- what your AI plan costs per month for this much work
- what one client would be worth to you
- how many clients you expect in the first year

## What happens after you decide

1. I write your decisions into the plan.
2. With your yes, I merge Phase 1 into main. The wiki then updates by itself.
3. Phase 2 starts when you say go. Its first tasks are the sign-in choice and the exact match with the VMPI scores. For that I need access to your private repository.
