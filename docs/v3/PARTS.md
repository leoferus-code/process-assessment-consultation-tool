# The base and its parts

Status: contract for Phase 4 (decision D49). `MODULARITY.md` keeps topics out of the engine. This page keeps the parts apart.

**The rule:** the base alone is a working PACT. Everything else is a part in `parts/<id>/`. One or many broken parts never disrupt the base or each other.

## What the base is
Accounts, sign-in, projects, templates and versions, the project builder, rounds, links, forms, answers without scores, who may see what, privacy, backups, the log, and the loader for the parts. Also `engine/src`: pure calculations that any part may call.

## What a part is
A folder. Only the first file is required.

```
parts/<id>/
  about.ts     what it is, as data
  server.ts    its actions, tables and doors
  app.tsx      its pages, cards and pieces for other pages, with its words
  style.css    its own styles, if it needs any
  *.ts         its own calculations
  tests/       its own tests
```

`npm run parts` reads the folders and writes the lists `parts/list.*.ts`. Nobody edits those by hand, and `npm run check` fails when they are old. Adding, copying or deleting a part changes nothing else.

```ts
// about.ts
export default { id, name, needs, shows, may, parts, order, has, settings } satisfies PartAbout;
//  name, needs, shows: plain words for the owner        may: the permissions it uses
//  parts: ids it can't work without                     has(kit): does this project have what the part needs?
//  settings(value, kit): problems with its settings, which live in the template under modules[].settings

// server.ts
export default {
  tables: { steps: string[][], own: { <table>: { people?: string[], leaveOut?: string[] } } },
  open(base: Base) { return { actions, gives, doors }; },
} satisfies PartServer;
//  steps: like server/src/tables.ts, only ever added at the end. Table names start with the part's id.
//         Every table has a column "project TEXT NOT NULL". So the base can back it up, restore it, erase it,
//         and move a person's rows ("people" columns), even while the part is broken or gone.
//  leaveOut: columns or whole tables ("*") that open something or are secret. They never go into a backup.
//  actions: { "<id>.<verb>": action } with the same shape as in the base: who, input, check, run, note.
//         "copy: true" marks an action about the whole copy instead of one project.
//  gives: { "<name>": function } that other parts may ask for through the base
//  doors: [{ method, path, open(request) }] for things that aren't PACT's own pages, such as a calendar link.
//         A door checks by itself who is asking.

// app.tsx
export default { pages, cards, slots, words } satisfies PartApp;
//  pages: like PageDef, plus "order"    cards: { type, order, size, open(kit), show(props) }
//  slots: { "<place>": component }  pieces shown inside another page
```

## How parts talk
- **Never by importing each other.** Only from `engine/src`, and from the base's part contract.
- **Server:** `await base.ask("<name>", input)` gives the answer, or `null` when nobody can give it. The one who asks must work with `null`.
- **Screens:** `<Slot name="<place>" about={...} />` shows what every working part put there, and nothing when there is none.

**Places on the screens**
- `home.due`: on a project's first page, what is due or late
- `task.actions`: under a task. `about`: `{ project, task: { id, text, due, dueTime } }`
- `finding.actions`: under a finding. `about`: `{ project, finding: { id, observation, item, collection } }`
- `setup.copy`: on the page about the whole copy, for its owner

## When a part breaks
- **It fails to load, to open or to update its tables:** it is left out. Its pages, cards and actions are gone, and the owner sees which part it is.
- **An action or door fails, or takes longer than its limit (20 seconds, unless the part asks for up to 90):** only that request fails, with "This part isn't working right now. Everything else is fine."
- **A page, card or slot fails while drawing:** only that piece shows the same sentence.
- **A part closes, never opens.** When a part is broken, unknown or switched off, `partOn` is false. Who may see what, the smallest group and release are always decided by the base.
- **What went wrong** goes to the console for the person who runs the copy, and one line without details goes to the project's log.

## The break test
Every part is broken in seven ways: missing, failing at the start, failing on use, never answering, answering nonsense, with damaged data, and present twice. Then several at once. Each time the base's own tests still pass, the other parts still answer, and nobody sees more than before.

## An honest limit
All parts run in one program. A part stuck in an endless calculation can hold up a client's own server.
