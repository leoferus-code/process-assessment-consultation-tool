// What each page is for, and what its words mean, for someone who has never seen PACT.
// One line is always visible. The meanings open with a tap. No topic words here.
const HELP = {
  "build/survey": ["Bring a survey you already use. PACT suggests how to set it up, and you decide.", [["Accept", "Use the suggestion."], ["Reject", "Don't use it. Nothing is added in its place."], ["Critical", "A question so important that a low answer always gets a review."], ["A guess", "Your survey didn't say, so PACT filled the gap. Check these first."]]],
  "build/ways": ["Change how this project works.", [["Setting", "One choice about how the project works."], ["Group", "People counted together, such as one team."], ["Report", "A page of results you share."]]],
  "build/addon": ["Add something PACT doesn't come with. This one is an example.", [["Add-on", "An extra piece that someone builds for PACT, like an app on a phone."], ["Approve and install", "Turn it on in this project. You can remove it later."], ["Decline", "Leave it out. Nothing changes."]]],
  "collect/forms": ["Fill in a form the way a real person would.", [["Draft", "Started, but not sent. Nobody else can see it."], ["Send", "Hand it in. After that it is locked."], ["Release", "Let both sides see each other's answers."], ["Fill in made-up answers", "Saves you typing in this demo."]]],
  "discover/queue": ["See who to talk to first, and how the whole program is doing.", [["Paired", "Both people sent their form, so there is something to compare."], ["Points apart", "The difference between the two ratings. 4 and 2 are 2 points apart."], ["Critical", "A question so important that a low rating always gets a review."]]],
  "discover/compare": ["See both people's answers to the same question.", [["Release", "Let both people see this page. You can take it back."], ["Points apart", "The difference between the two ratings."], ["Aligned", "Both gave the same rating. That can still mean both rated it low."], ["Discuss, or investigate", "How big the difference is. Investigate is bigger."], ["Evidence gap", "One person couldn't see it happen, so there is nothing to compare."]]],
  "discover/coaching": ["Talk it through, and agree on one next step.", [["Step done", "The work was finished. That doesn't prove it helped."], ["Proven at a new visit", "Someone went back and saw that it worked."], ["What might explain it", "Tap any reasons that fit. They are notes, not blame."], ["We still see it differently", "It is fine to disagree. PACT records it, and nobody has to change a rating."]]],
  "discover/history": ["See how both views changed over time.", [["Round", "One time that people were asked."], ["No gap shown", "One side has no rating, so there is nothing to compare."]]],
  "discover/leaders": ["The big picture, without names.", [["Paired", "Both people sent their form."], ["Hidden", "Too few people to show safely."]]],
  "discover/setup": ["Decide which problems come first.", [["Move up", "Make this kind of problem more important."], ["What this would change", "Who would start with something different. Nothing changes until you save."], ["Use this order", "Save it. Every page follows it."]]],
  "discover/results": ["See how one place is doing.", [["Official result", "The one form that counts as the score. The project says whose."], ["Held back", "The score was high enough, but something important is still missing."], ["Must-have", "Has to be in place, whatever the score."], ["Hidden", "Too few people to show safely."]]],
  "discover/units": ["See every place at once, and which one needs help first.", [["Official score", "The one form that counts for a place. The project says whose."], ["Biggest gap", "The section with the lowest score."], ["Must-haves open", "Things that have to be in place, but aren't yet."]]],
  "discover/differ": ["See where teams in the same place give different answers.", [["Big gap", "One team says it is in place, and another says it isn't."], ["Not sure", "Someone doesn't know. PACT never counts that as disagreement."], ["Joined teams", "Two small teams shown together, so nobody can be picked out."]]],
  "discover/reports": ["One report for each team. The facts are the same. The starting point is that team's own work.", [["Strengths and weak spots", "The best and lowest answers about that team's own work."], ["Seen differently", "Where this team's answers are far from everyone else's."], ["The full facts", "Every score and count. It is the same in every report."]]],
  "discover/review": ["Five promises PACT makes. Try to break them.", [["Stage", "How far along a place is, such as not started or up and running."], ["Filter", "Showing only some of the answers."], ["Frozen report", "Saved as it was that day. It never changes."], ["Live view", "Changes when answers or rules change."]]],
  "discover/dashboard": ["The same numbers can lead to different decisions. Pick your question.", [["Valid answers", "Real answers. Blanks and \"not sure\" don't count."], ["Percentage points", "The plain difference between two percentages. From 59% to 84% is 25 points."], ["Hypothesis", "A possible reason. Nobody has checked it yet."]]],
  "discover/themes": ["What people said, grouped by idea.", [["Theme", "Something several people brought up."], ["Round", "One time that people were asked."], ["Not shown", "Too few people said it, or nobody did. PACT doesn't say which."]]],
  "discover/own": ["Answers to your own project.", [["Hidden", "Too few people have answered to show anything safely."]]],
  "setup/copy": ["Get your own PACT running. This walk-through is pretend.", [["Copy", "Your own separate PACT, with its own data."], ["Server", "A computer that stays on, so others can reach it."], ["Cloud account", "Space you rent on a company's computers, over the internet."], ["Private preview", "A finished copy that only you can open."]]],
  "setup/updates": ["Decide when your copy gets new versions.", [["Version", "One release of PACT, with its own number."], ["Security fix", "Closes a hole that someone could misuse."], ["Backup", "A full spare copy of your data, saved first."]]],
  "setup/move": ["Take your copy somewhere else, or bring it back after a problem.", [["Backup", "A full spare copy of your data."], ["Restore", "Load a backup, so everything is back."]]],
  "ai/connect": ["Decide whether an AI may help, and what it may see.", [["Key", "A long password from an AI company. It lets PACT use your account."], ["Released", "Someone in charge let both sides see the answers."], ["Draft", "Not final. A person still has to say yes."]]],
  "act/plan": ["One list of what to do, who does it, and when.", [["Ready-made", "Steps someone has already written. Pick one to add it."], ["Bring in a file", "Add steps from a list you already have, such as a spreadsheet."], ["Keep mine", "Turn down the AI's wording. Yours stays."], ["Ready-made schedule", "Sets the dates of the first steps for you. You see the new dates first."]]],
  "act/outcome": ["Check whether the plan really helped.", [["Done", "The work was finished. That doesn't prove it helped."], ["Target met", "The result you wanted happened."], ["Can't be claimed", "Nobody measured it before, so nobody can say it changed."]]],
};
export const helpKeys = Object.keys(HELP);

// What to do on each page: one instruction, starting with a verb.
const DO_HERE = {
  "build/survey": "Go through lists 2 and 3. Say yes or no to each suggestion, and answer each question.",
  "build/ways": "Change a setting if you want to. If the project looks right, you can leave everything as it is.",
  "build/addon": "Read what the add-on may do, then approve or decline it. You can also skip this page.",
  "collect/forms": "Choose whose form it is if you are asked. Then start it, answer it, and send it.",
  "discover/queue": "Tap the first person on the list.",
  "discover/compare": "Read the top item on the list, then look at both people's answers.",
  "discover/coaching": "Check the step and the proof, then save the plan.",
  "discover/history": "Look at whether the two views moved closer. This page is only for reading.",
  "discover/leaders": "Look for the place with the most reviews. Tap a place to see only that one.",
  "discover/setup": "Move a line up to see who it would affect. Save it only if you like the result.",
  "discover/results": "Read the score, then the list called \"What to fix first\".",
  "discover/units": "Read the counts at the top. Then open the first one on the list.",
  "discover/differ": "Read the big gaps first. Tap a team to take it out or put it back.",
  "discover/reports": "Pick a team, then read its report before you share it.",
  "discover/review": "Press the buttons in each test and watch what stays hidden.",
  "discover/dashboard": "Pick the question you need to answer. Then read the next step PACT suggests.",
  "discover/themes": "Read what came up most. Tap a round to compare.",
  "discover/own": "Send at least two forms, so there is something to show.",
  "act/plan": "Add or remove tasks until the plan looks right. Mark each one done as you go.",
  "act/outcome": "Read the three answers in order, then decide what happens now.",
  "setup/copy": "Choose where your copy should run, then follow the seven steps.",
  "setup/updates": "Read each notice, then choose now, later or skip.",
  "setup/move": "Nothing to do now. Come back to these steps if you ever move your copy.",
  "ai/connect": "Pick one of the three choices. \"No AI\" is fine.",
};
const READ_ONLY = "Nothing to do here. This page only shows how the project is set up.";

// ---------- Where to go next ----------

// The main path through a project, in order. A page a project doesn't have is skipped. Other pages are extras.
const PATH = [
  ["build/survey", "Check your survey", "Say yes or no to what PACT suggests."],
  ["build/ways", "Check the settings", "See how the project works, and change it if you want."],
  ["collect/forms", "Fill in a form", "See what people will be asked, and answer it yourself."],
  ["discover/units", "See every place", "Find out which place needs help first."],
  ["discover/results", "See the results", "Find out how things are going, and what to fix first."],
  ["discover/differ", "See where teams differ", "Find the questions where teams give different answers."],
  ["discover/reports", "Read the team reports", "Each team gets the same facts, starting from its own work."],
  ["discover/dashboard", "See the numbers", "Pick a question and see what PACT suggests."],
  ["discover/themes", "See what people said", "Read the ideas that came up most."],
  ["discover/own", "See the answers", "Results show here once enough people answer."],
  ["discover/queue", "See the overview", "The most urgent person is at the top."],
  ["discover/compare", "Compare both views", "See two people's answers to the same question."],
  ["discover/coaching", "Plan the talk", "Agree on one next step together."],
  ["act/plan", "Make the plan", "Decide who does what, and by when."],
  ["act/outcome", "Check if it helped", "See whether the work made a difference."],
];
const PAGE_ORDER = ["build", "collect", "discover", "act"];

// here: "page/view". open: the pages this project and role can use. Always returns somewhere to go.
export function nextStep(here, open) {
  const path = PATH.filter(([key]) => open.includes(key)), [page] = here.split("/"), at = path.findIndex(([key]) => key === here);
  const found = at >= 0 ? path[at + 1] : page === "setup" && here !== "setup/move" ? ["ai/connect", "Choose whether to use AI", "Optional. You can say no."]
    : PAGE_ORDER.includes(page) ? path.find(([key]) => PAGE_ORDER.indexOf(key.split("/")[0]) > PAGE_ORDER.indexOf(page)) : path[0];
  const again = path.find(([key]) => key === "collect/forms") || path[0];
  const [key, label, why] = found || [again[0], "Ask again", "Go around once more, to see whether things changed."];
  return { key, label, why };
}
export function nextCard(here, open, link, reading) {
  const n = nextStep(here, open), edit = here === "build/about";
  return `<section class="card next ${reading ? "chosen" : ""}"><h2>${reading ? "What to do next" : "Finished here?"}</h2><p>${n.why}</p><p class="moves"><a class="button main" href="${link(...n.key.split("/"))}">Next: ${n.label}</a>${edit ? `<a class="button" href="${link("build", "ways")}">Change something first</a>` : ""}</p></section>`;
}
export function helpFor(page, view) {
  const key = `${page}/${view}`, [what, words] = HELP[key] || [];
  if (!what) return `<div class="help"><p><strong>What to do.</strong> ${READ_ONLY}</p></div>`;
  return `<details class="help"><summary><span><strong>What this page is for.</strong> ${what}<br><strong>What to do.</strong> ${DO_HERE[key]}</span><span class="more">What do the words mean?</span></summary><dl>${words.map(([w, m]) => `<div><dt>${w}</dt><dd>${m}</dd></div>`).join("")}</dl></details>`;
}
