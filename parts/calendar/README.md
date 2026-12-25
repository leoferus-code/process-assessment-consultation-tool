# Calendar

Puts a task in the person's own calendar. PACT sends nothing by itself.

- **Needs:** `plan` to have something to show. It asks `plan.task` and `plan.owned`. Without an answer it shows nothing.
- **Without this part:** due dates still show in PACT.

## Calculations
- `services.ts`: every address and field name, as data, with where it was read and what isn't certain. A changed address is one line.
- `event.ts`: the file (RFC 5545), the addresses and the private link. An event holds the words, the date and a link back. The shape has no place for more.
- A task for a day is a whole day. A task with a time is 30 minutes, written in UTC, so it is right in every zone.
- The same task keeps its `UID`. Every change raises `SEQUENCE`.

## Names and numbers in the words
People write tasks, and calendars are often shared.
- **The private link never carries the words of a task.** It always says "A task in PACT", with a link. No check can be sure what words tell.
- One event: `tells` notices a name or email address of anyone in the project, an initial such as "J.", and any number, also written out in English. Then the page asks first, with the neutral title already chosen.
- It looks at **everyone** in the project. A warning only for people who were rated would tell who was.
- **What it can't notice:** nicknames, wrong spellings, results without a number, and numbers written out in other languages.

## What the companies describe themselves (read December 25, 2026)
- **Google, one event:** yes, but for the address `/calendar/r/eventedit`. PACT uses `/calendar/render` with the same fields, because others report that it is the one that works on Android. Whole-day events aren't on Google's page.
- **Outlook, personal and work:** no. Found by trying, by others. The work address is the least certain.
- **Apple, one event file:** no page found. Adding a calendar by its address is described.
- **The file:** an open standard. The reminder nine hours into a whole day follows the standard. Not every program may keep it.
- **How often a private link is read:** Microsoft says about 3 hours (personal) or 6 (work), and that it can take more than 24. Google and Apple don't say.
- **Not tried in any real calendar yet.** That is stage 4 of the final test.

## Server actions
- **calendar.look** `{project, task}`: every address, with the task's own words and with the neutral title. Who: whoever `plan.task` answers.
- **calendar.took** `{project, task}` and **calendar.changed** `{project}`: remember which date a person took, to say when it changed.
- **calendar.state**, **calendar.link**, **calendar.cut**: a person's own private link. Shown once. A new one cuts off the old one.

**Doors**
- `GET /calendar/one/<sealed event>/task.ics`: one event. The address holds the event, sealed, and works for 10 minutes. Nothing is saved for it. It is a real address, because an iPhone is expected to open a calendar file best that way. That isn't tried yet.
- `GET /calendar/mine/<key>/tasks.ics`: the private link. Each time, it looks up whose it is, which projects they are still in, and if the plan is on there. A wrong or cut-off key gets "not found".

**What a cut-off can't do:** a calendar keeps what it already read, until it looks again.

## Tables
- `calendar_links`: only a fingerprint of the key. Never in a backup. `project` is empty, because one link holds tasks from every project. People: `person`.
- `calendar_added`: which date somebody took. People: `person`.

## Screens
- **Place it fills:** `task.actions`, "Add to my calendar". The button for this device is first.
- **Page** `#/copy/my-calendar`: the private link, how to add it, and how to cut it off. On an address the internet can't reach, it says so.
