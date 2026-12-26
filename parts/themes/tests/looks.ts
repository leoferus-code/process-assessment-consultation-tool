import type { Looks } from "../../../server/tests/looks.ts";

export default {
  async fill({ ok, people, closed }) { const said = await ok("comments.read", { collection: closed }, people.owner); await ok("themes.save", { collection: closed, themes: [{ label: "SECRET theme", comments: said.slice(0, 4).map((s: { id: string }) => s.id) }] }, people.owner); },
  reads: w => [w.closed, w.open, w.done].flatMap(collection => ["themes.read", "comments.read"].map((n): [string, object] => [n, { collection }])),
  damage: ["UPDATE themes SET said = '{not json', quote = 99"],
} satisfies Looks;
