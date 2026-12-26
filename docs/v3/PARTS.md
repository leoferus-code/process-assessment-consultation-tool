# The base and its parts

Status: contract for Phase 4 (decision D49). `MODULARITY.md` keeps topics out of the engine. This page keeps the parts apart.

**The rule:** the base alone is a working PACT. Everything else is a part in `parts/<id>/`. One or many broken parts never disrupt the base or each other.

## What the base is
Accounts, sign-in, projects, templates and versions, the project builder, rounds, links, forms, answers without scores, who may see what, privacy, backups, the log, and the loader for the parts. Also `engine/src`: pure calculations that any part may call.

## What a part is
A folder. Only the first file is required. The folder's name is the part's id: it starts with a letter, and has only small letters, numbers and single dashes.

```
parts/<id>/
  about.ts     what it is, as data
  server.ts    its actions, tables and doors
  app.tsx      its pages, cards and pieces for other pages, with its words
  style.css    its own styles, if it needs any. They reach only its own pieces
  *.ts         its own words and calculations
  tests/       its own tests, *.test.ts
```

`npm run parts` reads the folders and writes the lists `parts/list.*.ts`. Nobody edits those by hand, and `npm run check` fails when they are old. Adding, copying or deleting a part changes nothing else.

**A small, complete example to copy from:** `parts/themes/`.

### Add a part, step by step
1. Make the folder `parts/<id>/` and write `about.ts`.
2. Add `server.ts` if it saves or works out something, and `app.tsx` if it shows something.
3. Run `npm run parts`. The part is there.
4. Write its tests in `parts/<id>/tests/`, and run `npm run check`.

- **Copy a part:** copy the folder and change the id everywhere in it: in `about.ts`, and in the names of its actions, tables, pages and cards. A copy that keeps the old id or an old name is left out, and the first one goes on working, whatever the copy is called. The lists keep the parts in the order they came, so a new one is always last.
- **Take a part out:** delete the folder and run `npm run parts`. To see first what that does, run `node tools/without.mjs <id>`, or `node tools/without.mjs --each` for every part by itself: it runs every check on a copy without the part. What it saved stays in the database. Backups, erasing and moving a person still include it.
- **Switch a part off in one project:** the owner does that under Build, on the page Parts.

## about.ts
```ts
export default { id, name, needs, shows, may, names, parts, order, has, settings, permissions } satisfies PartAbout;   // type in engine/src/index.ts
```
- `name`, `needs`, `shows`: plain words for the owner
- `may`: the permissions it uses
- `names`, optional: the first words of its action names, besides its own id, which is always one. For example, `["comparison", "history"]`. One whole name also works, such as `"form.help"`. **Every name belongs to one part.** The one that was in the list first keeps it, and a newcomer that wants it is left out with a plain reason. The first words of the base can't be taken.
- `parts`: ids it can't work without
- `order`: a number. Its place in lists, and who is asked first
- `has(kit)`: does this project have what the part needs? It must also answer for an empty project
- `settings(value, kit)`, optional: problems with its settings. They live in the project file under `modules[].settings`
- `permissions`, optional: new permissions, named `"<id>:<what>": { says, own? }`. An owner gets them all, except those with `own: true`, which are about the person themself. The others ask for two-step sign-in. When the part is off or gone, they open nothing. A project file that names them stays valid.

## server.ts
```ts
export default {
  tables: { steps: string[][], own: { <table>: { people?: string[], leaveOut?: string[] } } },   // optional
  open(base: Base) { return { actions, gives, doors }; },                                        // each optional
} satisfies PartServer;   // types in server/src/part.ts
```

**Tables**
- `steps`: like `server/src/tables.ts`, only ever added at the end. Table names start with the part's id and a `_`. A dash in the id becomes a `_` too.
- `own`: every table must be on this list. Otherwise the part is left out.
- **Every table has a column `project TEXT NOT NULL`.** So the base can back it up, restore it, erase it, and move a person's lines, even while the part is broken or gone. For something about the whole copy, `project` is an empty text. Those lines are never in a backup.
- `people`: columns that hold a person's id. When a person gets a new account, those are changed.
- `leaveOut`: columns or whole tables (`["*"]`) that open something or are secret. They never go into a backup. Such a column must be allowed to stay empty.
- **What a step may be:** `CREATE TABLE`, `CREATE INDEX`, `CREATE UNIQUE INDEX`, `ALTER TABLE`, `DROP TABLE`, `DROP INDEX` or `DROP TRIGGER`, on the part's own tables. Triggers only come from `onlyGrows(table, columns)` and `stays(table, column)`. No step changes lines.
- **Afterwards PACT looks at what really stands in the database.** Everything that isn't the part's own must be there letter by letter as before. And each own table:
  - has only TEXT, INTEGER and REAL columns, none that the database works out by itself, and isn't `WITHOUT ROWID`
  - points (`REFERENCES`) only to `projects`, or to a table that comes earlier in `own`
  - has no `CHECK` if one of its columns is left out of a backup. Then the word "check" can't stand in the table at all, also not in a name or a comment
  - doesn't use `AUTOINCREMENT`. `INTEGER PRIMARY KEY` numbers the lines without it
- All new steps, the list and these rules are saved together. If one rule isn't kept, nothing is saved, what the base knew about the part before still counts, and the console says which rule it was.
- **Before a part is released,** put everything in clean first steps. **After that,** steps are only added at the end.
- **To rebuild a table later:** make the new one in a new step, under another name, and add both to `own`. Let the part copy the lines itself, for one project at a time, when that project is next used, and let it read from both until then. In a later version, a step with `DROP TABLE` takes the old one away.
- PACT adds a rule of its own to every table: a line can't be saved for a project that is gone.
- For a table that only grows, use `onlyGrows(table, columns)`. For one column that a later step added, `stays(table, column)`. Leave the `people` columns out of it.
- A backup that holds lines of a part this copy doesn't have says so. Nothing is brought back until the owner chooses to go on without them.

**Actions:** `"<id>.<verb>": action({ who, input, check, run, note })`, the same shape as in the base.
- `check` says who may do it, and gives `run` what it works with. It uses `base.may`, `base.mayFor` and the others.
- The base must know which project it is about, to see if the part is on. It looks for `c.project` or `project` in what `check` gave, then for `project`, `collection` or `form` in the input.
- `copy: true`: about the whole copy instead of one project. Then `check` asks for `base.keeperOnly`, or something as strict.
- `evenOff: true`: still answers after the owner switched the part off, for reading what was saved before.
- `limit`: seconds it may take, up to 90. Without it, 20.
- Work that is stopped for taking too long may still finish. The log then says so. It can't write into a project that was erased in the meantime.
- The base sees to the shape of the input, the time limit, the log line and the errors.

**Gives:** `{ "<name>": input => answer }`, what other parts may ask for through the base. A part that is switched off isn't asked, unless it says `{ evenOff: true, give: input => answer }`, for what was saved before.

**Doors:** `[{ method, path, open(request), limit? }]`, for addresses that aren't PACT's own screens, such as a calendar link or a connection from an AI app.
- `method`: GET, POST, DELETE or OPTIONS. `path`: `/<id>`, `/<id>/...` or `/.well-known/...`. A `*` at the end stands for the rest.
- **A door checks by itself who is asking,** with a key, or with `await base.whoIs(request)`. It must never change something only because a browser is signed in, because another site can send that browser there.
- A door can't sign anybody in. Cookies in its answer are taken out. Without its own headers, the answer is never kept and can't run anything.
- The whole answer is read first and sent at once, inside the time limit, up to 25 MB. So it can't stay open to send more later.
- `set-cookie`, `clear-site-data` and `service-worker-allowed` are taken out.

**What a part is handed is its own copy, and can't be changed:** the project file, the round, the person, the request, and what `base` gives. The same goes for the screens. To change something, make a copy first (`structuredClone`), and save it with `base.records`.

**What `base` offers** is written out, with comments, in `server/src/part.ts`: the database and records, who may do what, plain refusals, names, the smallest group, time and keys, `seal` and `unseal` for secrets, and `ask`.

**Three that need care**
- `act(me, name, input)`: does an existing action as this person, with the same checks. Only for a person who asked for it themself just now: they pressed something, or an app they said yes to did, and that yes was looked up for this very request. Never for work in the background.
- `apps(how)`: lets in programs outside PACT that a person says yes to. The sign-in library does the work, and it starts only when a part asks. `enter` looks up the yes on every request, so cutting an app off works at once.
- `ownServer`: may this copy reach the network it runs on? No, until the person who runs the program says so.

## app.tsx
```ts
export default { pages, copyPages, cards, slots, words } satisfies PartApp;   // everything from app/src/part.tsx
```
- `pages`: `{ id: "<step>/<name>", order, open(p), show(props), path?, next? }`. Steps: build, collect, discover, act, setup.
  - `path: true`: this page is on the main way through a project. That is build, collect, discover, act, and then the next round.
  - `next(p)`: where "Finished here?" leads. A page id counts if this person can open that page. `null` means no such box. Without it, the main way decides.
- `copyPages`: pages outside any project, at `#/copy/<id>`. `{ id, order, open(me), show({ me, arg, link }), brief? }`. `brief(arg)`: true when the question should come first, with the help as one closed line under it
- `cards`: `{ type, order, size?, open(kit, on), show(props), kinds? }`. A new type needs nothing else. A card fetches its own numbers. Several cards that ask for the same thing at the same moment cause one request.
- `slots`: `{ "<place>": component }`, or `{ show, open?(about), order? }`. Pieces shown inside another page.
- `words`: `{ pages: { "<step>/<name>": PageWords, "copy/<id>": PageWords }, cards: { "<type>": title } }`. Every page and card must have its words here. Keep the part's other sentences in its own file too.
- A dashboard card that no part brings stays in the project, and says that it isn't available here.

## How parts talk
- **Never by importing each other.** Only from `engine/src`, `server/src/part.ts` and `app/src/part.tsx`.
- **Server:** `await base.ask("<name>", input)` gives the first answer, or `null` when nobody can give it. `base.askAll` gives every answer. The one who asks must work with nothing. Every answer becomes plain data on the way, and may take 3 seconds. Ask for more with `{ seconds }`. All parts are asked at the same moment.
- **Too slow isn't the same as "nobody knows".** `base.ask(name, input, { late: part => ... })` hears the name of a part whose answer didn't come in time. Then say on the screen what is missing, with "Try again" (`TooSlow` in `app/src/part.tsx`). Never show a smaller or older number without a word.
- **When a missing answer would do harm**, use `{ missed: id => ... }`. It hears every part that should have answered and didn't: too slow, failed, or left out at the start although its `about.ts` says `knows: ["<name>"]`.
- A question that a part didn't answer in time three times in a row, for one project, isn't asked there again for half a minute. It counts as too slow. Everything else goes on.
- **Screens:** `<Slot name="<place>" about={...} />` shows what every working part put there, and nothing when there is none.

- A page may also ask for another part's action by its name. It must still work when the answer is no.

**What the parts give each other on the server today**
- `form.read`: more for a person's own form page. Input: `{ project, round, form }`. Answer: `{ may?: { <what>: true or false }, ... }`. It can't replace anything the base says there, and has 1.5 seconds
- `names.known`: names of people that somebody typed in this part, now or before. **Every part with a field for a name that isn't just the id of a person must give this**, or that name can go to an AI. Input: `{ project }`. Answer: `{ part: "<id>", names: [...] }`, with `evenOff: true`, and `knows: ["names.known"]` in `about.ts`. When a part that gives it doesn't answer, no text goes to an AI while names are off
- `report.<kind>`: what a saved report holds. Input: `{ project, round }`

**Places on the screens**
- `home.always`: on Home, under what is always true. One quiet line. `about`: `{}`
- `home.due`: on a project's first page, what is due or late. `about`: `{ project }`
- `task.answer`: under a finished task, if it helped. Without a part, PACT says that finished isn't proof. `about`: `{ project, task: { id } }`
- `mine.more`: under a person's own tasks. `about`: `{ project }`
- `task.actions`: under a task. `about`: `{ project, task: { id, text, due, dueTime } }`
- `findings.end`: once, below everything that stands out in a round. `about`: `{ project, collection }`
- `finding.actions`: under a finding. `about`: `{ project, finding: { id, observation, item, collection } }`
- `setup.copy`: on the page about the whole copy (`#/copy`), for its owner. They get there from their account, and from Setup
- `account.more`: on a person's own account page. `about`: `{}`
- `draft.actions`: under a draft that AI wrote. `about`: `{ project, finding, draft: { text, why } }`
- `build.dashboard`: the step Dashboard while a project is set up. `about`: `{ t, edit }`
- `form.question` and `form.sent`: under a question, and after sending. These people often have no account. `about`: `{ q, form, access, call }`, and `{ form, access }`. What the server gave for `form.read` is in `form`
- `compare.next`: under two answers side by side, what comes after reading them. `about`: `{ collection, released }`
- `result.keep`: on a page with results. `about`: `{ collection, kind, name }`
- `report.<kind>`: draws a saved report. `about`: `{ t, id, result }`
- `preview.results`: the results of made-up answers, before a project is published. `about`: `{ t, sample }`
- `answers.instead`: says that a part shows these answers itself, so the plain page isn't needed. `about`: `{ t }`

## When a part breaks
- **It fails to load, to open or to update its tables, or takes more than 5 seconds to start:** it is left out. Its pages, cards and actions are gone. The owner sees which part it is, on the page Parts and on the page about this copy (`broken` in `project.read` and `copy.about`: id, name when known, and a plain reason).
- **An action or door fails, or takes longer than its limit:** only that request fails (503), with "This part isn't working right now. Everything else is fine." If it was too slow, it says that instead.
- **A page, card or slot fails while drawing, or never finishes:** only that piece shows the same sentence.
- **A part closes, never opens.** When a part is broken, unknown or switched off, `partOn` is false. Who may see what, the smallest group and release are always decided by the base.
- **A mistake outside any request,** such as a forgotten `await` or a timer: on a client's own server, PACT writes it to the console, names the part on the page about this PACT, and goes on. A fault of the base itself still stops the program there, so it is seen. Cloudflare writes such a mistake to its log and goes on by itself.
- **What went wrong** goes to the console for the person who runs the copy, and one line without details goes to the project's log, at most once an hour.

## The break test
Every part is broken in seven ways: missing, failing at the start, failing on use, never answering, answering nonsense, with damaged data, and present twice. Then several at once. Each time the base's own tests still pass, the other parts still answer, and nobody sees more than before.

The test is `server/tests/break-parts.test.ts`, with the faults in `server/tests/breaking.ts`. A shorter one in a real browser is `app/tests/break.test.ts`. It compares every answer to every person, errors and numbers too, letter by letter with the answer of a sound PACT. A part that is broken, or needs a broken one, may only say no, in PACT's own sentence. Only what a broken part brings itself may be missing. The test also plants faults on purpose, and shows that it finds them.

**What a new part needs in the tests**
1. **`parts/<id>/tests/looks.ts`,** when it has actions or doors. It says how to fill in data, every way to look at it, which doors to open, and how to damage what is saved. The break test finds it by itself, and **fails when an action or a door is looked at by nobody,** or when everybody who looks sees nothing. The shape is `Looks` in `server/tests/looks.ts`, with a comment for each line. A complete example with a door, tables and permissions: `server/tests/example/diary/looks.ts`.
2. Its own tests in `parts/<id>/tests/`. They say who may use each action, tried by every kind of person.
3. A made-up line in each of its tables: `server/tests/rehearse.test.ts` does that by itself. If it can't, make the table simpler.
4. If tests outside its folder use it: a line in `server/tests/needs.ts`, so they are skipped when the part is taken out.

An action or a door that gives something else each time, such as a new key, can't be compared. Name it under `changes` with what it does, and cover it in the part's own tests. The test also reports names there that no longer exist.

**When an answer is put together from other parts,** it may change while one of those is broken. Say so in `looks.ts`: `less` when something may be missing, or `differ` for anything more precise. Be strict: whatever `differ` lets through, the test can't see.

`server/tests/example/diary` is an example part that uses everything in this contract.

A test gives its own list of parts: `files` for the server (`openDoor`, `startNode`), and `lists` for the screens (`buildApp`).

Tests outside a part that use it are skipped when its folder is gone (`server/tests/needs.ts`).

## An honest limit
- All parts run in one program. A part stuck in an endless calculation can hold up a client's own server.
- A part that is stopped for taking too long may still finish its work later. So an action that changes something does it in one `db.batch`, at the end. The person was told that it failed, so trying again must do no harm.
- A part is trusted code: it can reach the whole database. The contract keeps mistakes apart. It doesn't keep out somebody who means harm.
