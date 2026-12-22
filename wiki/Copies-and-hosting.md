# Copies and hosting

## The idea in one sentence
There is **one master** of PACT, and every client gets **their own copy** made from it.

## The master
- The master lives in the GitHub repository.
- All fixes, upgrades and new features are made there, and only there.
- Each finished change is released with a version number and a short note in plain words.

## The copies
- Each client or project gets its own copy, made from the master plus its own template.
- A copy has its own web address, its own data and its own owner.
- **A copy stands alone.** It keeps working even if every other copy is deleted. No copy can see another copy's data.
- **The owner of a copy is in charge of it.** Often that's a client, and Ricardo has no access to it at all.

## Where a copy can run
Each client picks one of three:
1. **On their own computer or server** (self-hosted). It can even run without the internet.
2. **Hosted by Ricardo.** It's still the client's own separate copy. Ricardo runs it for them.
3. **In the client's own cloud account,** such as Cloudflare. The client owns the account and pays the bill.

All three run the same master and get the same updates. A copy can move from one to another later.

## Temporary sites
Ricardo can host a client's copy for a limited time. This is planned, not ready yet.
1. Agree on the end date and the data rules in writing.
2. Make a separate site for that client.
3. Collect the answers.
4. Hand over the results, in a file that opens without PACT.
5. The client confirms that everything is there.
6. Remove the site, and send a note that says what was removed.

The client can also keep a locked backup, to come back later and see whether things improved.

## How updates reach the copies
1. A fix or upgrade is made in the master and released with a note.
2. Each copy's dashboard shows **"Update available,"** with what changed and whether it's a security fix.
3. **The owner decides:** update now, update later, or skip it.
4. Updating takes one step. It makes a backup first, and it can be undone.
5. Old results never change.

Things to know:
- Checking for updates sends **nothing** about the copy to anyone. The owner can switch the check off.
- A copy without internet learns about updates by email or a downloaded note.
- Nobody can change, read or switch off a copy from outside. Not even Ricardo.

## Good to know
- **Clients change their copy through templates, not by changing the master's code.** That keeps updates simple and safe.
- **If an owner skips a security fix, their copy stays unfixed.** Release notes mark security fixes clearly so owners can decide well.
- **PACT is free for everyone** (Apache 2.0), so clients need no permission to run their own copy.
- **For clients Ricardo hosts,** a written hosting agreement covers how he looks after their data.
