# Calendar

Puts a task in the person's own calendar. PACT sends nothing by itself.

- **Needs:** `plan` to have something to show. It asks `plan.task` and `plan.owned`. Without an answer it shows nothing.
- **Without this part:** due dates still show in PACT.

## Calculations
- `services.ts`: every address and field name, as data, with where it was read and what isn't certain. A changed address is one line.
- `event.ts`: the file (RFC 5545), the addresses and the private link. An event holds the words, the date and a link back. The shape has no place for more.
- A task for a day is a whole day. A task with a time is 30 minutes, written in UTC, so it is right in every zone.
- The same task keeps its `UID`. Every change raises `SEQUENCE`.

## Names and results in the words
People write tasks, and calendars are often shared.
- `tells` notices a name or email address of anyone in the project, a percentage, and counts such as "3 of 4".
- It looks at **everyone** in the project. A warning only for people who were rated would tell who was.
- One event: the page asks first, with "Use a neutral title" as the main button.
- The private link: nobody is there to ask, so it always takes the neutral title, "A task in PACT".
- **What it can't notice:** nicknames, initials, wrong spellings, and results written in words. False alarms happen too, for names that are also words.

## What the companies describe themselves (read December 25, 2026)
- **Google, one event:** yes, but for the address `/calendar/r/eventedit`. PACT uses `/calendar/render` with the same fields, because others report that it is the one that works on Android. Whole-day events aren't on Google's page.
- **Outlook, personal and work:** no. Found by trying, by others. The work address is the least certain.
- **Apple, one event file:** no page found. Adding a calendar by its address is described.
- **The file:** an open standard. The reminder nine hours into a whole day follows the standard. Not every program may keep it.
- **How often a private link is read:** Microsoft says about 3 hours (personal) or 6 (work), and that it can take more than 24. Google and Apple don't say.
- **Not tried in any real calendar yet.** That is stage 4 of the final test.

## Server actions
- **calendar.look** `{project, task}`: `{title, tells, neutral, day, time, zone}`. Who: whoever may see the task (`plan.task`).
- **calendar.event** `{project, task, service, neutral}`: `{address}`, or `{file, link}` for a file. The link is a door that works for 10 minutes, because an iPhone opens a calendar file best from a real address. The server makes the event from the task. It takes no words from the page.
- **calendar.link** `{}`: `{address}`, shown once. Who: anyone signed in, for their own tasks. A new link cuts off the old one. Works for the whole copy (`copy: true`).
- **calendar.cut** `{}`: cuts the link off at once. **calendar.state** `{}`: whether there is one, and when it was last read.

**Doors**
- `GET /calendar/<key>.ics`: the private link. Each time, it checks that the link is open and that the person still is in each project. A wrong or cut-off key gets the same "not found".
- `GET /calendar/one/<key>.ics`: one event, for 10 minutes.

**What a cut-off can't do:** a calendar company keeps what it already read, until it looks again.

## Tables
- `calendar_links`: `project, person, key, made, read_at, closed`. People: `person`. `leaveOut: "*"`, because a key opens something. Only a fingerprint is kept.
- `calendar_once`: `project, key, ends, person, body`. People: `person`. `leaveOut: "*"`.

**A question for the base:** a link covers all of a person's projects, and every table needs a project. Proposed: one row for each project, all with the same fingerprint. Then erasing a project takes only its own row.

## Screens
- **Place it fills:** `task.actions`, "Add to my calendar". The button for this device is first, and the others stay visible. Under each: what will happen, and that the person presses Save.
- **Page** `my-calendar`, under Setup: the private link, how to add it, and how to cut it off. On a copy without an address on the internet, it says why it can't work.
