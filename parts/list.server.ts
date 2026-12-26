// Made by "npm run parts" from the folders in parts/. Don't edit it by hand.
export const SERVERS = {
  "ai": () => import("./ai/server.ts"),
  "calendar": () => import("./calendar/server.ts"),
  "coaching": () => import("./coaching/server.ts"),
  "dashboard": () => import("./dashboard/server.ts"),
  "findings": () => import("./findings/server.ts"),
  "followup": () => import("./followup/server.ts"),
  "plan": () => import("./plan/server.ts"),
  "reports": () => import("./reports/server.ts"),
  "requests": () => import("./requests/server.ts"),
  "review": () => import("./review/server.ts"),
  "scores": () => import("./scores/server.ts"),
  "themes": () => import("./themes/server.ts"),
  "totals": () => import("./totals/server.ts"),
  "two-sides": () => import("./two-sides/server.ts"),
};
