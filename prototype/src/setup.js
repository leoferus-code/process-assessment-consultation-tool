// Setup: where a copy runs, its updates, and moving it. All pretend: nothing is installed, and nothing secret is asked for.
import { esc, list, card, quiet, btn, row, option, status } from "./ui.js";

const named = (ctx, v) => esc(v).replaceAll("@host", esc(ctx.setup.host));
const stateOf = kit => (kit.ui.setup ||= { mode: null, at: 0, agreed: false, updates: {}, notices: true, from: null, to: null });

export function copyView(ctx) {
  const { kit, setup: d } = ctx, u = stateOf(kit), m = d.modes.find(x => x.id === u.mode), say = v => named(ctx, v);
  const pick = `<h2 class="big">Where should your copy run?</h2><p class="lead">A copy is your own separate PACT. Your data never mixes with anyone else's. You can move it later.</p>
    <div class="grid wide">${d.modes.map(x => option(say(x.name), `${say(x.plain)}<br><strong>Good:</strong> ${say(x.good)}<br><strong>Hard:</strong> ${say(x.hard)}`, "set-mode", x.id, x.id === u.mode)).join("")}</div>`;
  if (!m) return `${pick}${card("Not sure?", `<p>If nobody on your team looks after computers, start with "${say("Hosted by @host")}" or a cloud account. If your data may never leave the building, choose your own machine.</p>`, "chosen")}`;
  const done = u.at >= 7, needs = m.id === "host" && u.at === 2 && !u.agreed;
  return `${pick}
    <section class="card chosen"><h2>${done ? `${status("good", "Your private preview is ready")}` : `Step ${u.at + 1} of 7`}</h2>
      ${done ? `<p><strong>${esc(kit.template.identity.name)}</strong> is set up. ${say(m.plain)}</p><p>Only you can open it. Nobody has been invited, and nothing has been sent.</p>${row(`<a class="button main" href="${ctx.link("collect", "forms")}">Look at the preview</a>`, btn("Start setup again", "set-step", 0))}`
      : `<p class="big-line">${say(m.steps[u.at])}</p>
        ${needs ? `<h3>What the agreement has to cover</h3>${list(d.agreement.map(esc))}${row(btn("Pretend we both signed it", "set-agree", "", { main: true }))}` : ""}
        ${u.at === 3 ? `<p>You can do this later. PACT works fully without AI.</p><p><a class="button" href="#/${encodeURIComponent(kit.id)}/ai">See the AI choices</a></p>` : ""}${u.at === 4 ? `<p>${status("watch", "This demo never asks for a password.")}</p>` : ""}
        ${u.at === 6 ? `<h3>PACT checks before you open it</h3><ul class="plain">${m.checks.map(([k, x]) => `<li>${status(k, say(x))}</li>`).join("")}</ul>` : ""}
        ${needs ? "" : row(btn(u.at === 6 ? "Pretend to finish" : "Pretend it's done", "set-step", u.at + 1, { main: true }), u.at ? btn("Go back a step", "set-step", u.at - 1) : "")}`}</section>
    <div class="grid wide">${card("All seven steps", `<ol>${m.steps.map((x, i) => `<li>${i < u.at ? status("good", "Done.") : ""} ${say(x)}</li>`).join("")}</ol>`)}
      ${card("Who does what", `<dl>${d.duties.map((x, i) => `<div><dt>${esc(x)}</dt><dd><strong>${say(m.who[i])}</strong></dd></div>`).join("")}</dl>`)}
      ${card("What it costs", `<p>PACT itself is free.</p><p>${say(m.pay)}</p>${quiet("An AI account, if you want one, is separate.")}`)}</div>`;
}

export function updatesView(ctx) {
  const { kit, setup: d } = ctx, u = stateOf(kit), first = d.updates.find(x => !u.updates[x.id]);
  const chosen = { now: ["good", "Updated. A backup was saved first, and the setup check passed."], later: ["watch", "Waiting. PACT will remind you next week."], skip: ["none", "Skipped. PACT won't ask about this version again."] };
  return `<p class="lead">When a new version comes out, PACT tells you. <strong>You decide.</strong> Nobody can change your copy from outside.</p>
    ${u.notices ? `<div class="grid wide">${d.updates.map(x => { const c = u.updates[x.id]; return `<section class="card ${x === first ? "chosen" : ""}"><h2>Version ${esc(x.version)}</h2><p>${x.security ? status("bad", "Security fix. Install this one soon.") : status("none", "New features. Take your time.")}</p>
        <dl><div><dt>What changes</dt><dd>${esc(x.changes)}</dd></div><div><dt>Does it change my results?</dt><dd>${esc(x.results)}</dd></div><div><dt>Is my data safe?</dt><dd>${esc(x.backup)}</dd></div></dl>
        ${c ? `<p>${status(...chosen[c])}</p>${x.security && c !== "now" ? `<p>${status("bad", "The security hole is still open until you update.")}</p>` : ""}${row(btn(c === "now" ? "Go back to the version before" : "Choose again", "set-update", `${x.id}:`))}`
        : `<h3>Your choices</h3>${list(["<strong>Update now:</strong> saves a backup, updates, then checks that all is well. You can go back in one step.", "<strong>Later:</strong> nothing changes. PACT reminds you in a week.", "<strong>Skip this version:</strong> nothing changes, and PACT stops asking about it."])}${row(btn("Update now", "set-update", `${x.id}:now`, { main: true }), btn("Later", "set-update", `${x.id}:later`), btn("Skip this version", "set-update", `${x.id}:skip`))}`}</section>`; }).join("")}</div>` : card("Update notices are off", "<p>PACT won't look for new versions. You can still read the list of versions yourself, or ask for it by email.</p>", "chosen")}
    ${card("Should PACT look for updates?", `<p>It reads a public list of versions. It sends nothing about you or your copy.</p>${row(btn("Yes, look for me", "set-notices", "on", { on: u.notices }), btn("No, I'll check myself", "set-notices", "off", { on: !u.notices }))}`)}`;
}

export function moveView(ctx) {
  const { setup: d } = ctx;
  return `<p class="lead">You can move your copy to a different place, or bring it back from a backup. The steps are the same.</p>
    ${card("The steps, in order", `<ol>${d.move.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`, "chosen")}
    ${card("What to check in the new copy", `<p>All five must match the old copy. If one doesn't, keep using the old copy.</p><dl>${d.move.checks.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>${quiet("This is a written plan. It gets tested for real in Phase 5, with made-up data.")}`)}`;
}

export const setupActs = {
  "set-mode"(ctx, id) { Object.assign(stateOf(ctx.kit), { mode: id, at: 0, agreed: false }); },
  "set-step"(ctx, n) { const u = stateOf(ctx.kit); if (u.mode === "host" && Number(n) > 2 && !u.agreed) return; u.at = Number(n); if (!u.at) u.agreed = false; },
  "set-agree"(ctx) { stateOf(ctx.kit).agreed = true; },
  "set-update"(ctx, arg) { const [id, v] = arg.split(":"); stateOf(ctx.kit).updates[id] = v; },
  "set-notices"(ctx, v) { stateOf(ctx.kit).notices = v === "on"; },
};
