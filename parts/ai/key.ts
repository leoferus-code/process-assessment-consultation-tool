// The key of the AI account. It is sealed on the server and only opened to send a request. Nothing gives it back.
// It is sealed together with what it is for. If someone changes the company or the address in the database, the key doesn't open, so it can't be sent somewhere else.
const text = new TextEncoder(), base = (b: Uint8Array) => btoa(String.fromCharCode(...b)), bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function lock(secret: string, salt: Uint8Array<ArrayBuffer>) {
  if (secret.length < 32) throw new Error("The secret of this copy is too short to seal a key with.");
  const from = await crypto.subtle.importKey("raw", text.encode(secret), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: text.encode("PACT AI key v1") }, from, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const purpose = (provider: string, address: string | null) => text.encode(JSON.stringify([provider, address]));

export async function seal(secret: string, key: string, provider: string, address: string | null): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), once = crypto.getRandomValues(new Uint8Array(12));
  const shut = await crypto.subtle.encrypt({ name: "AES-GCM", iv: once, additionalData: purpose(provider, address) }, await lock(secret, salt), text.encode(key));
  return ["v1", base(salt), base(once), base(new Uint8Array(shut))].join(".");
}
// Null when it can't be opened: another secret, another address, or damaged. The owner then gives the key again.
export async function unseal(secret: string, sealed: string, provider: string, address: string | null): Promise<string | null> {
  try {
    const [v, salt, once, shut] = sealed.split(".");
    if (v !== "v1") return null;
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(once!), additionalData: purpose(provider, address) }, await lock(secret, bytes(salt!)), bytes(shut!)));
  } catch { return null; }
}
// What people paste often has a space, a line end or quotes around it. Anything else that can't be a key is refused here, before fetch could repeat it in an error.
export function cleanKey(said: string): string | null {
  const key = said.trim().replace(/^(["'])(.*)\1$/, "$2").replace(/^Bearer\s+/i, "").trim();
  return /^[\x21-\x7e]{1,500}$/.test(key) ? key : null;
}
