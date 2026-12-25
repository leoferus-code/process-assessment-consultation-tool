// The screens, as files the server hands out. They hold no answers and no names: everything on a screen is asked for afterwards, and checked.
export interface Page { type: string; body: string; base64?: boolean }
export type Pages = Record<string, Page>;
// The step that makes a copy puts the screens here (tools/make-copy.mjs).
declare const PACT_PAGES: Pages | undefined;
export const builtIn: Pages = typeof PACT_PAGES === "undefined" ? {} : PACT_PAGES;

// Only this copy's own program, style and letters may load. Nothing from another site, and no other site may show PACT inside a frame.
const SAFETY = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export function pageFor(pages: Pages, path: string, secure: boolean): Response | null {
  const page = Object.hasOwn(pages, path) ? pages[path] : undefined;
  if (!page) return null;
  const body = page.base64 ? Uint8Array.from(atob(page.body), c => c.charCodeAt(0)) : page.body;
  return new Response(body, { headers: { "content-type": page.type, "cache-control": path === "/" ? "no-cache" : "public, max-age=31536000, immutable", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": SAFETY, "cross-origin-opener-policy": "same-origin", "permissions-policy": "camera=(), microphone=(), geolocation=()", ...(secure ? { "strict-transport-security": "max-age=31536000" } : {}) } });
}
