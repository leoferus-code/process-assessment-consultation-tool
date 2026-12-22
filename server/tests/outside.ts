// Checks from the outside, for the two programs that run in real life.
import assert from "node:assert/strict";

export const claim = { setupKey: "the-setup-key", email: "k@example.com", name: "K", password: "only-for-these-tests" };
export const secret = "only-for-these-tests-0123456789-abcdef";
export async function outside(ask: (path: string, body: unknown, headers?: Record<string, string>) => Promise<{ status: number; json(): Promise<unknown>; headers: { get(name: string): string | null } }>) {
  assert.equal((await ask("me", {})).status, 401);
  assert.equal((await ask("copy.claim", { ...claim, setupKey: "" })).status, 422);
  assert.equal((await ask("copy.claim", claim)).status, 200);
  assert.equal((await ask("copy.claim", claim)).status, 404);
  const wrong = []; for (let n = 0; n < 7; n++) wrong.push((await ask("auth/sign-in/email", { email: claim.email, password: "a-wrong-password" }, { "x-pact-caller": `1.2.3.${n}`, "x-forwarded-for": `1.2.3.${n}` })).status);
  assert.equal(wrong.at(-1), 429, "Pretending to be many callers must not help");
}
