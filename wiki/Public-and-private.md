# Public and private

## The rule
**The code is free for everyone. Client information is never public.**

**Standing rule (D28): every client build goes in the private repository.** That means the client's kit and questions, names and contacts, documents, the settings for their copy, and their results. GitHub can't make a single branch private, so "private" always means the private repository, never a branch.

## Two repositories
GitHub can't make part of a repository private. Each whole repository is either public or private. So PACT uses two.

**1. Public: process-assessment-consultation-tool**
- The engine (once it's built), the plan, the guides and this wiki.
- The saved examples, in neutral words.
- Anyone can read it, copy it and use it, under the Apache 2.0 license.

**2. Private: pact-private-archive**
- The original VMPI tool, frozen exactly as it was.
- The old plans from December 5.
- The client's original Training forms, word for word.
- A full backup of the public repository from before client details were removed.
- Only Ricardo, and the agents he works with, can see it.

## What counts as client information
- Client and company names, and their people.
- Client documents and their exact wording.
- Work email addresses, and folder paths or file links that name a client.
- Real results and real answers. These never go into either repository. They stay in each copy's own database.

## What was done on December 19, 2026
1. Everything was backed up to the private repository first.
2. The Training example was rewritten in neutral words. Its numbers and rules didn't change.
3. The original VMPI copy and the old plans were moved to the private repository.
4. Client details were erased from the public repository's history.

## How the rule is checked
- An automatic **privacy check** looks for email addresses, Google Drive links, computer folder paths, and client names.
- The list of client names is itself private, so it lives in the private repository. Agents add each new client's names to it when work starts.
- The check runs on GitHub after every change, and agents run it before every save.

## Good to know
- Anyone who downloaded the public repository before December 19 still has their copy. Nobody had forked it.
- GitHub may keep hidden copies of old pages for a while. Its support team can clear them on request.
- Agents must never copy anything from the private repository into the public one without removing client details first. This is rule 2 in the agent rules.

## The license, in plain words
PACT uses the **Apache 2.0** license.
- Anyone may use, change, host and even sell PACT.
- They must keep the copyright and license notices.
- It includes patent protection, so no contributor can later sue users over patents in their contribution.
- This permission can't be taken back for versions already released.
