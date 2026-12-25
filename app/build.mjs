// Puts the screens together: one page, one program, one style sheet and the letters. Everything comes from this copy itself, nothing from another site.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = f => fileURLToPath(new URL(f, import.meta.url)), FONTS = [["Atkinson Hyperlegible", 400, "atkinson-hyperlegible"], ["Atkinson Hyperlegible", 700, "atkinson-hyperlegible"], ["Barlow", 600, "barlow"]];

// Gives { "/": { type, body, base64? }, ... }. A file whose name holds its fingerprint may be kept by a browser for good.
export async function buildApp({ debug = false } = {}) {
  const { outputFiles } = await build({ absWorkingDir: here(".."), entryPoints: [here("src/main.tsx")], bundle: true, write: false, format: "esm", target: "es2022", jsx: "automatic", minify: !debug, sourcemap: false, legalComments: "eof", logLevel: "error", define: { "process.env.NODE_ENV": debug ? '"development"' : '"production"' } });
  const pages = {}, put = (name, type, bytes, text) => { const path = `/${name.replace(".", `-${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}.`)}`; pages[path] = text ? { type, body: bytes.toString("utf8") } : { type, body: bytes.toString("base64"), base64: true }; return path; };
  let letters = "";
  for (const [name, weight, folder] of FONTS) for (const [part, range] of [["latin-ext", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"], ["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"]]) {
    const at = put(`${folder}-${part}-${weight}.woff2`, "font/woff2", readFileSync(here(`../node_modules/@fontsource/${folder}/files/${folder}-${part}-${weight}-normal.woff2`)));
    letters += `@font-face{font-family:"${name}";font-weight:${weight};font-display:swap;src:url(${at}) format("woff2");unicode-range:${range}}\n`;
  }
  const program = put("pact.js", "text/javascript; charset=utf-8", Buffer.from(outputFiles[0].contents), true), style = put("pact.css", "text/css; charset=utf-8", Buffer.from(letters + readFileSync(here("src/style.css"), "utf8")), true);
  pages["/"] = { type: "text/html; charset=utf-8", body: readFileSync(here("src/index.html"), "utf8").replace("PROGRAM", program).replace("STYLE", style) };
  return pages;
}
