// What people paste often has a space, a line end or quotes around it. Anything else that can't be a key is refused here, before a request could repeat it in an error.
// The key itself is sealed by the base, for one purpose: this company at this address. With another company or address in the database it doesn't open, so it can't be sent somewhere else.
export function cleanKey(said: string): string | null {
  const key = said.trim().replace(/^(["'])(.*)\1$/, "$2").replace(/^Bearer\s+/i, "").trim();
  return /^[\x21-\x7e]{1,500}$/.test(key) ? key : null;
}
export const purposeOf = (provider: string, address: string | null) => JSON.stringify(["key", provider, address]);
