// Made by "npm run parts" from the folders in parts/. Don't edit it by hand.
export const APPS = {
  "ai": () => import("./ai/app.tsx"),
  "briefs": () => import("./briefs/app.tsx"),
  "calendar": () => import("./calendar/app.tsx"),
  "coaching": () => import("./coaching/app.tsx"),
  "dashboard": () => import("./dashboard/app.tsx"),
  "findings": () => import("./findings/app.tsx"),
  "followup": () => import("./followup/app.tsx"),
  "plan": () => import("./plan/app.tsx"),
  "reports": () => import("./reports/app.tsx"),
  "requests": () => import("./requests/app.tsx"),
  "review": () => import("./review/app.tsx"),
  "scores": () => import("./scores/app.tsx"),
  "themes": () => import("./themes/app.tsx"),
  "totals": () => import("./totals/app.tsx"),
  "two-sides": () => import("./two-sides/app.tsx"),
};
