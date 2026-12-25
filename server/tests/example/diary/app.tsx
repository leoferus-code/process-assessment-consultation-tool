import { Card, Shown, useAsk } from "../../../../app/src/part.tsx";
import type { PartApp, Project } from "../../../../app/src/part.tsx";

function Diary({ p }: { p: Project }) { const d = useAsk<{ lines: { line: string }[] }>("diary.read", { project: p.id }); return <Card title="Lines"><Shown from={d}>{x => <p>{x.lines.map(l => l.line).join(", ") || "Nothing yet"}</p>}</Shown></Card>; }
export default {
  pages: [{ id: "act/diary", order: 900, open: p => p.may.includes("diary:write"), next: () => null, show: ({ p }) => <Diary p={p} /> }],
  copyPages: [{ id: "diary", order: 1, open: me => me.keeper, show: ({ arg, link }) => <Card title="Diary settings"><p>Page {arg[0] ?? "one"}</p><a className="button" href={link("two")}>Go to page two</a></Card> }],
  cards: [{ type: "diary-lines", order: 900, open: () => true, show: ({ p }) => <Diary p={p} /> }],
  slots: { "home.due": ({ project }: { project: string }) => <Card title="From the diary"><p className="diary-line">{project.length > 3 ? "Read the diary" : ""}</p></Card>, "setup.copy": () => <Card title="The diary of this copy" />, "account.more": () => <Card title="The diary in an account" /> },
  words: { pages: { "act/diary": { tab: "Diary", what: "A diary for this project.", do: "Read it.", words: [] }, "copy/diary": { tab: "Set up the diary", what: "Settings for the diary.", do: "Look around.", words: [] } }, cards: { "diary-lines": "The diary" } },
} satisfies PartApp;
