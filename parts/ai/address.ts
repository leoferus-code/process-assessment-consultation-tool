// Which address the owner may give for a model on an own server.
// "Private" is this computer or the owner's own network. On the client's own server that is the whole point. On a hosted copy it would let someone reach the host's other machines.
import { AiTrouble } from "./providers/shape.ts";

const NEVER = new Set(["metadata.google.internal", "metadata.goog", "instance-data"]); // where cloud hosts keep their own keys

function four(host: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  return m ? m.slice(1).map(Number) : null; // the URL reader has already turned 0x7f.1 and 2130706433 into this form
}
function kind(host: string): "never" | "private" | "public" {
  const name = host.replace(/\.$/, "").toLowerCase();
  if (NEVER.has(name)) return "never";
  if (name.startsWith("[")) {
    const six = name.slice(1, -1), inside = /^::(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(six);
    if (inside && six !== "::1") { const [a, b] = [parseInt(inside[1]!, 16), parseInt(inside[2]!, 16)]; return kind(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`); }
    if (six === "::1") return "private";
    if (six === "::" || (!/^[23]/.test(six) && !/^f[cd]/.test(six)) || /^fe[89ab]/.test(six) || /^ff/.test(six) || six.startsWith("fd00:ec2:") || /^(64:ff9b|2002):/.test(six)) return "never";
    return /^f[cd]/.test(six) ? "private" : "public";
  }
  const ip = four(name);
  if (ip) {
    const [a, b] = ip as [number, number];
    if (a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || name === "100.100.100.200" || name === "168.63.129.16") return "never";
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b < 128) ? "private" : "public";
  }
  return !name.includes(".") || /\.(svc|local|localhost|lan|home|internal|intranet|corp|private|test|home\.arpa)$/.test(name) ? "private" : "public";
}

// Gives the clean address, or a plain problem. "own": this copy runs on the client's own server.
// A public address must be https. Besides keeping answers secret on the way, this stops a public name that secretly points at a private machine: that machine can't prove it has the name.
export function cleanAddress(text: string, own: boolean): { address: string } | { problem: string } {
  let url: URL; const said = text.trim();
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(said) ? said : `http://${said}`); } catch { return { problem: "This isn't an address. It looks like http://localhost:11434" }; }
  if (!/^https?:$/.test(url.protocol)) return { problem: "The address must start with http:// or https://" };
  if (url.username || url.password) return { problem: "Leave the name and the password out of the address. Put the key in its own box." };
  if (url.search || url.hash) return { problem: "Leave out everything from the ? or the # on." };
  const what = kind(url.hostname);
  if (what === "never") return { problem: "PACT doesn't connect to this address." };
  if (what === "private" && !own) return { problem: "This copy of PACT is hosted online, so it can't use a private address. The AI service needs its own secure address on the internet, or PACT must run on your own server." };
  if (what === "public" && url.protocol !== "https:") return { problem: "Outside your own network, the address must start with https://" };
  const path = url.pathname.replace(/\/+$/, "").replace(/\/(chat\/completions|completions|responses|models)$/, "").replace(/\/+$/, "");
  return { address: `${url.origin}${path || "/v1"}` };
}
// Looked at again each time it is used, so an old or changed setting can't slip through.
export function sureAddress(address: string, own: boolean): string {
  const r = cleanAddress(address, own);
  if ("problem" in r) throw new AiTrouble("unreachable", r.problem);
  return r.address;
}
