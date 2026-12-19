/* The intake server. Gives one client the rounds the owner has published, saves the client's
   answers, and shows everything only to the signed-in owner. Contains no topic words:
   the rounds come from a kit, built into kit.gen.js by build.mjs. */
import BUILT from "./kit.gen.js";
import PAGES from "./pages.gen.js";
import { cleanAnswers, missingRequired } from "./rules.js";

const DAY = 86400, SESSION = 12 * 3600, enc = new TextEncoder();
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), {status, headers:{"content-type":"application/json", "cache-control":"no-store", "x-content-type-options":"nosniff", ...headers}});
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(secret, text) { const k = await crypto.subtle.importKey("raw", enc.encode(secret), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]); return b64(await crypto.subtle.sign("HMAC", k, enc.encode(text))); }
/* Compare fixed-length digests, so timing says nothing about the secret. */
async function same(secret, a, b) { const [x, y] = await Promise.all([hmac(secret, a), hmac(secret, b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; }
const CLIENT = BUILT.kit.client.id;
/* The client's link key comes from the owner's password, so there is only one secret to keep. */
const clientKey = env => hmac(env.DASHBOARD_PASSWORD, "client:" + CLIENT + ":" + BUILT.kit.id).then(k => k.slice(0, 32));
async function signedIn(req, env) {
  const m = /(?:^|;\s*)intake=(\d+)\.([\w-]+)/.exec(req.headers.get("cookie") || "");
  return !!m && +m[1] > Date.now() / 1000 && same(env.DASHBOARD_PASSWORD, m[2], await hmac(env.DASHBOARD_PASSWORD, "session" + m[1]));
}
const cookie = (v, age) => ({"set-cookie":`intake=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`});
/* Counts tries per network. The address is scrambled, never stored with answers, and cleared after the window. */
async function tooMany(req, env, what, max, secs) {
  const now = Math.floor(Date.now() / 1000), slot = Math.floor(now / secs), k = (await hmac(env.DASHBOARD_PASSWORD, what + slot + (req.headers.get("cf-connecting-ip") || "local"))).slice(0, 24);
  await env.DB.prepare("DELETE FROM hits WHERE exp < ?").bind(now).run();
  const r = await env.DB.prepare("INSERT INTO hits (k, n, exp) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n").bind(k, (slot + 1) * secs).first();
  return r.n > max;
}
async function body(req, max) { const t = await req.text(); if (t.length > max) throw new Error("That is too large."); const o = JSON.parse(t); if (!o || typeof o !== "object") throw new Error("That could not be read."); return o; }
const published = () => BUILT.rounds.filter(r => r.published);
const publicKit = () => { const k = BUILT.kit; return {id:k.id, version:k.version, name:k.name, owner:k.owner.name, contact:k.client.contact, disclaimer:k.disclaimer || ""}; };
async function drafts(env) {
  const rows = (await env.DB.prepare("SELECT round, data, updated, sent FROM drafts WHERE client = ?").bind(CLIENT).all()).results;
  return Object.fromEntries(rows.map(r => [r.round, {answers:JSON.parse(r.data), updated:r.updated, sent:r.sent}]));
}

async function api(req, env, url) {
  const path = url.pathname;
  if (!env.DASHBOARD_PASSWORD || env.DASHBOARD_PASSWORD.length < 12) return json({error:"This site is not set up yet. The owner's password is missing or shorter than 12 characters."}, 503);
  if (req.method === "POST") {
    const o = req.headers.get("origin"); if (o && o !== url.origin) return json({error:"Not allowed."}, 403);
    if (!/^application\/json/.test(req.headers.get("content-type") || "")) return json({error:"Not allowed."}, 415);
  }
  const is = (m, p) => req.method === m && path === p;
  const keyOk = async k => typeof k === "string" && k.length === 32 && same(env.DASHBOARD_PASSWORD, k, await clientKey(env));

  if (is("GET", "/api/client")) {
    const owner = url.searchParams.get("preview") === "1" && await signedIn(req, env);
    if (!owner && !await keyOk(url.searchParams.get("k"))) return json({error:"This link is not complete. Please use the full link you were sent."}, 401);
    return json({kit:publicKit(), rounds:owner ? BUILT.rounds : published(), saved:await drafts(env), preview:!!owner});
  }
  if (is("POST", "/api/save")) {
    if (await tooMany(req, env, "save", 2000, DAY)) return json({error:"Too many saves from this network today. Your answers are still on this device. Try again tomorrow."}, 429);
    let o; try { o = await body(req, 200000); } catch (e) { return json({error:"That could not be read."}, 400); }
    if (!await keyOk(o.k)) return json({error:"This link is not complete. Please use the full link you were sent."}, 401);
    const round = published().find(r => r.id === o.round); if (!round) return json({error:"That round is not open."}, 400);
    const answers = cleanAnswers(round, o.answers), now = new Date().toISOString();
    if (o.send) {
      const miss = missingRequired(round, answers);
      if (miss.length) return json({error:"Please answer: " + miss.map(q => q.label).join("; ") + "."}, 400);
    }
    const data = JSON.stringify(answers);
    const stmts = [env.DB.prepare("INSERT INTO drafts (client, round, data, updated, sent) VALUES (?, ?, ?, ?, ?) ON CONFLICT(client, round) DO UPDATE SET data = excluded.data, updated = excluded.updated, sent = COALESCE(excluded.sent, drafts.sent)").bind(CLIENT, round.id, data, now, o.send ? now : null)];
    if (o.send) stmts.push(env.DB.prepare("INSERT INTO sends (client, round, kit_version, data, added) VALUES (?, ?, ?, ?, ?)").bind(CLIENT, round.id, BUILT.kit.version, data, now));
    await env.DB.batch(stmts);
    return json({ok:true, saved:now, sent:o.send ? now : null});
  }
  if (is("POST", "/api/login")) {
    if (await tooMany(req, env, "login", 10, 900)) return json({error:"Too many tries. Wait 15 minutes."}, 429);
    let p; try { p = String((await body(req, 1000)).password || ""); } catch (e) { return json({error:"That could not be read."}, 400); }
    if (!await same(env.DASHBOARD_PASSWORD, p, env.DASHBOARD_PASSWORD)) return json({error:"That password is not right."}, 401);
    const exp = Math.floor(Date.now() / 1000) + SESSION; return json({ok:true}, 200, cookie(exp + "." + await hmac(env.DASHBOARD_PASSWORD, "session" + exp), SESSION));
  }
  if (is("POST", "/api/logout")) return json({ok:true}, 200, cookie("", 0));
  if (!await signedIn(req, env)) return json({error:"Please sign in."}, 401);
  if (is("GET", "/api/admin")) {
    const sends = (await env.DB.prepare("SELECT id, round, kit_version, data, added FROM sends WHERE client = ? ORDER BY added").bind(CLIENT).all()).results.map(s => ({...s, data:JSON.parse(s.data)}));
    return json({kit:BUILT.kit, rounds:BUILT.rounds, saved:await drafts(env), sends, link:"/?k=" + await clientKey(env), built:BUILT.built});
  }
  return json({error:"Not found."}, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) {
      const p = url.pathname === "/index.html" ? "/" : url.pathname.replace(/\.html$/, ""), body = PAGES[p];
      const type = p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "text/javascript" : "text/html";
      const res = body == null ? new Response("Not found.", {status:404, headers:{"content-type":"text/plain"}}) : new Response(req.method === "HEAD" ? null : body, {headers:{"content-type":type + "; charset=utf-8", "cache-control":"no-cache"}});
      const h = new Headers(res.headers);
      h.set("x-content-type-options", "nosniff"); h.set("referrer-policy", "no-referrer"); h.set("x-frame-options", "DENY");
      h.set("content-security-policy", "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
      return new Response(res.body, {status:res.status, headers:h});
    }
    try { return await api(req, env, url); } catch (e) { console.error(e); return json({error:"The server had a problem. Your answers are still on this device."}, 500); }
  }
};
