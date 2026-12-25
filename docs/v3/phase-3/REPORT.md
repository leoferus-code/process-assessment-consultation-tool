# Phase 3 report

**December 25, 2026.** Reading this is optional. It says what works, what was left out, the choices that matter, and the proof for each line of the gate.

To look around yourself: `npm run demo`, then open the address it shows. The setup key is `demo`. Everything in it is made up.

## What works
- **Build.** A project from nothing, from a ready template, or from a survey you already use. Seven steps, a preview, and nothing counts until you publish.
- **Collect.** Forms on a phone, without an account. Rounds, links, and a message you send yourself.
- **Discover.** Who to talk to first, both views side by side, several raters, results by group, answers without scores, themes, totals, history, saved reports, and a dashboard you can arrange.
- **Act.** Requests for help, with their status.
- **Setup.** People and what they may see, backups, older results, a log, and erasing.
- **The Kit Builder.** An agent that interviews someone in nine short rounds, and writes the project.

## The choices that matter
1. **A new private link starts empty.** The plan said the draft would be kept. But whoever makes the new link could then read what the person hadn't sent. Moving with the picture code keeps the draft.
2. **Changes count from the next round.** A round keeps the questions and rules it began with.
3. **"A pattern" between raters needs 5 shared people.** "Usually rates higher" means at least 15 percent of the scale. Both are judgment, not measured. An owner can change the 5.
4. **One staff member's own result is never shown to anyone else.** The original VMPI dashboard could do that with the owner's permission.
5. **Totals show only the digits on the screen,** and they wait when a change could show what one person got.
6. **The wholesale parts example has one staff role, not four.** With one person in a role, results would name that person.

## Left out, or not proven
- **No real person has tried it.** Agents did. The test with a real person is at the start of the Phase 5 pilot.
- **No real phone.** Phone size was tested in a computer's browser.
- **No outside security review.** So made-up answers only, for now.
- **The online test site still runs Phase 2.** Updating it needs a Cloudflare sign-in. The new version passed in Cloudflare's local runtime.
- **Sources are a list.** Explaining results with them, the action plan, coaching and AI are Phase 4.
- **In small groups, many totals stay hidden.** That protects people. After a change of scale, totals can stay hidden for a while.
- **Totals are tested, not proven.** Hundreds of thousands of made-up histories gave nobody away. Blank questions, several raters and weighted sections were tested less in the last round.
- **Very large projects:** hundreds of people over many rounds in one project were tested for speed in the calculations, not on a real server.
- **Merging two people's edits** can leave a project with a mistake in it. PACT names the mistake, and it can't be published until it is fixed.

## The gate
1. **Newcomers build a project alone: passed.** Three agents who knew nothing about PACT each finished all three tasks, using only the screens. The wording was improved afterward, and they haven't tried the newest version.
2. **The Training example gives its expected results: passed.** The robot reads every line from the screen (`app/tests/discover.test.ts`).
3. **The round trip loses nothing: passed.** All four examples go out as a file and come back the same (`app/tests/build.test.ts`).
4. **VMPI scores match the original: passed.** The private comparison finds no differences.
5. **No serious finding left: passed.** The final reviewer found 7 serious problems at first. Each round of fixes was checked again, and most rounds found one or two more, nearly all in one place: totals. After eight rounds of fixes, it found nothing serious.

## Time
- **Ricardo:** one yes.
- **The build:** a little under 3 hours on the clock, against a guess of 5 to 12 hours.
