// Made by "npm run parts" from the folders in parts/. Don't edit it by hand.
export const SERVERS = {
  "findings": () => import("./findings/server.ts"),
  "plan": () => import("./plan/server.ts"),
  "themes": () => import("./themes/server.ts"),
};
