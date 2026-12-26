import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "requests", name: "Requests", needs: "\"People can ask for help\" switched on, in the step Audience", shows: "Requests for help, with their status", may: ["fill-form"], names: ["request", "form.help"], parts: [], order: 80, has: (kit: Template) => kit.collection?.supportRequests?.enabled === true } satisfies PartAbout;
