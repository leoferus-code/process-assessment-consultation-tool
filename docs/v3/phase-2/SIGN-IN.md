# Sign-in library: comparison and recommendation

**Status:** approved by Ricardo on December 21, 2026 (D39). It is added to the project in step 7 of the plan.

## Recommendation: Better Auth

It is the only one we found that is actively developed, free, and works in both places PACT must run.

**What it gives us**
- Sign-in with an email and password, two-step sign-in with backup codes, and passkeys.
- Public sign-up can be switched off, so only invited people get in.
- Sign-in records stay in the copy's own database. No outside company sees them.

**What we tried, on this computer only**
- One small program, with the same sign-in code, ran on Node.js with its built-in SQLite, and in Cloudflare's own local runtime with a local D1 database. Version 1.7.31.
- The results were identical in both places: a short password refused, an account made, public sign-up refused, a wrong password refused, a right one accepted, the session recognized, two-step setup started, sign-out worked, and the old session was dead afterward.
- **Not tried:** a real Cloudflare account, a real phone code, passkeys, invitations, password reset, or many people at once.

## Cost
- **The library:** free, under the MIT license.
- **Cloudflare:** a real copy needs the paid plan, from 5 US dollars a month (already decided in D32). The free plan allows 10 thousandths of a second of computing for each request. A sign-in took about 50 in our trial, mostly from scrambling the password safely, so sign-in may fail on the free plan.
- **Email:** invitations and password resets need an email service later. Until one is chosen, an owner can hand over a one-time link.

## Risks, and what we do about them
- **Security fixes come often.** Its November 2026 release fixed 12 problems, one of them critical, in a phone-app part PACT would not use. We pin the exact version, use as few parts as possible, watch its security list, and mark such updates as security fixes for every copy.
- **It has one owner.** Vercel, a Cloudflare competitor, bought it in July 2026. Both say it stays free and works anywhere. That is a statement, not a contract. We keep it behind one small connector, so it can be replaced.
- **Cloudflare's database can't undo a half-finished group of changes for this library.** Its own guide says a password reset could stop partway. We test that case.
- **Its SQLite guide doesn't mention Cloudflare's database.** The support is in the published package, and our trial used it. We keep a test for it in both places.
- **Node's built-in database is still marked as experimental** in the version on this computer. The better-known alternative is `better-sqlite3`. The same connector hides either one.

## The others
- **Auth.js:** gets security and critical fixes only. Its own team recommends Better Auth for new projects.
- **OpenAuth:** still marked beta. It keeps its data in simple key lists, and names no lasting option for a client's own server.
- **Lucia:** discontinued in March 2025. It is now a guide for writing your own, which D34 rules out.
- **Cloudflare Access:** a sign-in gate in front of a site. It depends on Cloudflare, so it can't be the answer for a client's own server with no internet.

## Rule for the build
Better Auth answers one question: who is this person? PACT's own server code decides what they may see. The library's role features are not used for that.

## Sources
- https://better-auth.com/docs/adapters/sqlite.md
- https://better-auth.com/docs/authentication/email-password.md
- https://better-auth.com/docs/plugins/2fa.md
- https://better-auth.com/docs/plugins/passkey.md
- https://better-auth.com/blog/better-auth-joins-vercel
- https://vercel.com/blog/vercel-acquires-better-auth
- https://vercel.com/kb/bulletin/better-auth-november-2026-security-release
- https://github.com/nextauthjs/next-auth/discussions/13252
- https://openauth.js.org/
- https://github.com/anomalyco/openauth
- https://lucia-auth.com/
- https://developers.cloudflare.com/cloudflare-one/policies/access/
- https://developers.cloudflare.com/workers/platform/limits/
