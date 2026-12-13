/* The admin panel's page: plain HTML, CSS and JS, no build step and no outside files (the CSP allows only this site).
   Everything shown is put in with textContent, never as HTML, since nicknames and error messages come from users. */

export const HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>LearnTW admin</title><link rel="stylesheet" href="/admin.css"></head>
<body><header><b>LearnTW admin</b><nav id="tabs"></nav><span id="who"></span></header>
<div id="banner" hidden></div><main id="main">Loading…</main><div id="toast" hidden></div>
<script src="/admin.js"></script></body></html>`;

export const CSS = `
:root{color-scheme:light dark;--bg:#f6f3ee;--fg:#1d1b18;--mut:#6b655c;--line:#d8d1c4;--acc:#2f6f5e;--bad:#a8322d;--card:#fffdf9}
@media(prefers-color-scheme:dark){:root{--bg:#141210;--fg:#ece6dc;--mut:#9d968b;--line:#3a352f;--acc:#6cbca4;--bad:#e2706a;--card:#1d1a17}}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
header{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:2}
nav{display:flex;gap:4px;flex-wrap:wrap}nav button{background:none;border:0;padding:6px 10px;border-radius:6px;color:var(--fg);cursor:pointer;font:inherit}
nav button.on{background:var(--acc);color:var(--bg)}#who{margin-left:auto;color:var(--mut);font-size:12px}
main{padding:16px;max-width:1200px}h2{font-size:16px;margin:20px 0 8px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.tile{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px}.tile b{display:block;font-size:22px}.tile span{color:var(--mut);font-size:12px}
table{border-collapse:collapse;width:100%;background:var(--card);border:1px solid var(--line);border-radius:8px}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:12px;color:var(--mut);font-weight:600}
td.n{text-align:right;font-variant-numeric:tabular-nums}.mut{color:var(--mut)}.bad{color:var(--bad)}
.tag{display:inline-block;font-size:11px;padding:0 6px;border-radius:9px;border:1px solid var(--line);margin-right:3px}
.tag.bad{border-color:var(--bad)}button.act,a.act{font:inherit;font-size:12px;padding:3px 8px;margin:2px;border-radius:6px;border:1px solid var(--line);background:var(--card);color:var(--fg);cursor:pointer}
a.act{display:inline-block;text-decoration:none}button.act.bad{color:var(--bad);border-color:var(--bad)}button.act:disabled{opacity:.4;cursor:default}
input[type=search]{font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);width:280px;max-width:100%}
.bar{height:8px;background:var(--acc);border-radius:4px;min-width:1px}.barbg{background:var(--line);border-radius:4px;width:160px}
#banner{background:var(--bad);color:#fff;padding:8px 16px}#toast{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:8px 14px;border-radius:8px;max-width:90vw}
pre{white-space:pre-wrap;font-size:12px;margin:4px 0 0;color:var(--mut)}details summary{cursor:pointer}
.code{font:600 20px ui-monospace,monospace;letter-spacing:1px;padding:12px;background:var(--card);border:2px solid var(--acc);border-radius:8px;display:inline-block;user-select:all}
.wrap{overflow-x:auto}
`;

export const JS = `"use strict";
const $ = (id) => document.getElementById(id);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "cls") el.className = v; else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const fmtN = (n) => (n == null ? "–" : Number(n).toLocaleString());
const fmtB = (n) => (n == null ? "–" : n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : (n / 1e3).toFixed(0) + " kB");
const ago = (t) => { if (!t) return "never"; const s = (Date.now() - t) / 1000; return s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " d ago"; };
const date = (t) => (t ? new Date(t).toLocaleString() : "–");
let ME = { actions: false, graceDays: 7 };

function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 4000); }
async function api(path, body) {
  const opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json", "X-LearnTW-Admin": "1" }, body: JSON.stringify(body) };
  const r = await fetch(path, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
  return j;
}
const main = (...kids) => $("main").replaceChildren(...kids);
const fail = (e) => main(h("p", { cls: "bad" }, String(e.message || e)));

const TABS = { overview: "Overview", users: "Users", recover: "Recover code", usage: "Usage", health: "Health", junk: "Junk", log: "Audit log" };
function tabs(cur) {
  $("tabs").replaceChildren(...Object.entries(TABS).map(([k, v]) => h("button", { cls: k === cur ? "on" : "", onclick: () => (location.hash = k) }, v)));
}
async function show() {
  const t = (location.hash.slice(1) || "overview").split("?")[0];
  tabs(t);
  main("Loading…");
  try { await (VIEWS[t] || VIEWS.overview)(); } catch (e) { fail(e); }
}

const tile = (n, label, cls) => h("div", { cls: "tile" }, h("b", { cls }, n), h("span", {}, label));
const table = (heads, rows) => h("div", { cls: "wrap" }, h("table", {}, h("tr", {}, heads.map((x) => h("th", {}, x))), rows));
const bar = (v, max) => h("div", { cls: "barbg" }, h("div", { cls: "bar", style: "width:" + Math.round((100 * v) / (max || 1)) + "%" }));

const VIEWS = {
  async overview() {
    const o = await api("/api/overview");
    const pct = o.dbBytes ? ((100 * o.dbBytes) / o.dbFreeBytes).toFixed(2) + "% of free 5 GB" : "size shows once deployed";
    main(
      h("div", { cls: "tiles" },
        tile(fmtN(o.users), "accounts"), tile(fmtN(o.google), "with Google"), tile(fmtN(o.code), "with sync code"),
        tile(fmtN(o.activeWeek), "active this week"), tile(fmtN(o.blocked), "blocked", o.blocked ? "bad" : ""),
        tile(fmtN(o.deleted), "deleted, wipe pending"), tile(fmtN(o.errorsWeek), "app errors this week (" + fmtN(o.errorTimesWeek) + " times)", o.errorsWeek ? "bad" : ""),
        tile(fmtN(o.failsWeek), "failed syncs this week", o.failsWeek ? "bad" : ""), tile(fmtB(o.dbBytes), "database, " + pct)),
      h("h2", {}, "Sync"),
      h("p", {}, o.syncPaused ? h("b", { cls: "bad" }, "Sync is PAUSED: apps can pull but not push. ") : "Sync is running. ",
        h("button", { cls: "act" + (o.syncPaused ? "" : " bad"), disabled: !ME.actions, onclick: () => pauseSync(!o.syncPaused) }, o.syncPaused ? "Resume sync" : "Pause sync")),
      h("p", { cls: "mut" }, "Pause during risky database work. Free plan limits: 5 GB storage, 5 million rows read and 100,000 written a day (row counts: Cloudflare dashboard › D1)."),
    );
  },
  async users() {
    const q = new URLSearchParams(location.hash.split("?")[1] || "").get("q") || "";
    const r = await api("/api/users?q=" + encodeURIComponent(q));
    const box = h("input", { type: "search", placeholder: "Search nickname, name, email or id", value: q,
      onkeydown: (e) => { if (e.key === "Enter") location.hash = "users?q=" + encodeURIComponent(box.value.trim()); } });
    main(h("p", {}, box, " ", h("span", { cls: "mut" }, r.users.length + " shown (newest first, up to 200)")), userTable(r.users, true));
  },
  async recover() {
    const p = new URLSearchParams(location.hash.split("?")[1] || "");
    const id = p.get("id");
    if (id) return recoverOne(id);
    const q = p.get("q") || "";
    const box = h("input", { type: "search", placeholder: "Nickname they chose, or account id", value: q,
      onkeydown: (e) => { if (e.key === "Enter") location.hash = "recover?q=" + encodeURIComponent(box.value.trim()); } });
    const r = q ? await api("/api/users?q=" + encodeURIComponent(q)) : { users: [] };
    main(
      h("h2", {}, "Help someone who lost their sync code"),
      h("ol", {},
        h("li", {}, "Still signed in on any device? Then they need no help: Settings › Sync code › Make a new code."),
        h("li", {}, "Otherwise find the account by the nickname they chose (ask them), then open it with Check."),
        h("li", {}, "Ask them what only the owner knows: which books, roughly when they started and last practised, how many days, which devices. Ask first, don't read the answers out."),
        h("li", {}, "Only when it fits: Make a new code and send the code or link privately. The old code stops working.")),
      h("p", {}, box),
      q ? (r.users.length ? table(["Account", "Sign-in", "Created", "Last seen", "Cards", ""], r.users.map((u) => h("tr", {},
        h("td", {}, h("b", {}, u.nickname || u.name || "(no name)"), h("div", { cls: "mut" }, u.id)),
        h("td", {}, u.google && h("span", { cls: "tag" }, "Google"), u.code && h("span", { cls: "tag" }, "code")),
        h("td", {}, date(u.created)), h("td", {}, ago(u.seen)), h("td", { cls: "n" }, fmtN(u.cards)),
        h("td", {}, h("button", { cls: "act", onclick: () => (location.hash = "recover?id=" + u.id) }, "Check")))))
        : h("p", { cls: "mut" }, "No account found.")) : null,
    );
  },
  async usage() {
    const u = await api("/api/usage");
    const maxA = Math.max(1, ...u.perDay.map((d) => d.answers));
    const maxB = Math.max(1, ...u.books.map((d) => d.users));
    main(
      h("h2", {}, "Answers per day (30 days)"),
      table(["Day", "Answers", "", "Learners"], u.perDay.slice().reverse().map((d) => h("tr", {}, h("td", {}, d.day), h("td", { cls: "n" }, fmtN(d.answers)), h("td", {}, bar(d.answers, maxA)), h("td", { cls: "n" }, d.users)))),
      h("h2", {}, "Books"),
      table(["Book", "Learners", "", "Cards with progress"], u.books.map((b) => h("tr", {}, h("td", {}, b.deck), h("td", { cls: "n" }, b.users), h("td", {}, bar(b.users, maxB)), h("td", { cls: "n" }, fmtN(b.cards))))),
      h("h2", {}, "New accounts per day (30 days)"),
      u.signups.length ? table(["Day", "Sync code", "Google"], u.signups.slice().reverse().map((d) => h("tr", {}, h("td", {}, d.day), h("td", { cls: "n" }, d.code), h("td", { cls: "n" }, d.google)))) : h("p", { cls: "mut" }, "None."),
      h("h2", {}, "App versions (last push)"),
      table(["Version", "Accounts"], u.versions.map((v) => h("tr", {}, h("td", {}, v.app === "?" ? "unknown (no push since the admin panel)" : v.app), h("td", { cls: "n" }, v.users)))),
    );
  },
  async health() {
    const [e, f] = await Promise.all([api("/api/errors"), api("/api/fails")]);
    main(
      h("h2", {}, "Failed syncs (14 days)"),
      f.fails.length ? table(["Day", "Route", "Status", "Times"], f.fails.map((x) => h("tr", {}, h("td", {}, x.day), h("td", {}, x.route), h("td", {}, x.status), h("td", { cls: "n" }, x.n)))) : h("p", { cls: "mut" }, "None."),
      h("h2", {}, "App error reports (newest 50)"),
      e.errors.length ? table(["Last seen", "Times", "Version", "Error"], e.errors.map((x) => h("tr", {},
        h("td", {}, ago(x.last_seen)), h("td", { cls: "n" }, x.count), h("td", {}, x.version),
        h("td", {}, h("details", {}, h("summary", {}, x.message), h("pre", {}, x.source + "\\n" + x.browser + "\\nfirst seen " + date(x.first_seen) + "\\n\\n" + x.stack))))))
        : h("p", { cls: "mut" }, "None."),
    );
  },
  async junk() {
    const r = await api("/api/junk");
    const picked = new Set(r.users.map((u) => u.id));
    const btn = h("button", { cls: "act bad", disabled: !ME.actions || !r.users.length, onclick: async () => {
      if (!confirm("Delete " + picked.size + " accounts? They are wiped for good in " + ME.graceDays + " days; until then each can be undone.")) return;
      try { const x = await api("/api/junk/remove", { ids: [...picked] }); toast(x.n + " accounts deleted"); show(); } catch (e) { toast(e.message); }
    } }, "Delete picked");
    main(
      h("p", { cls: "mut" }, "Sync code accounts without Google, over 30 days old, that never stored anything or haven't been used in 180 days. (Empty ones are also removed automatically after 30 days when someone signs up.)"),
      h("p", {}, btn),
      table(["", "Account", "Created", "Last seen", "Cards"], r.users.map((u) => h("tr", {},
        h("td", {}, h("input", { type: "checkbox", checked: true, onchange: (e) => { e.target.checked ? picked.add(u.id) : picked.delete(u.id); btn.textContent = "Delete picked (" + picked.size + ")"; } })),
        h("td", {}, u.nickname || h("span", { cls: "mut" }, "(no nickname)"), h("div", { cls: "mut" }, u.id)), h("td", {}, date(u.created)), h("td", {}, ago(u.seen)), h("td", { cls: "n" }, fmtN(u.cards))))),
    );
    btn.textContent = "Delete picked (" + picked.size + ")";
  },
  async log() {
    const r = await api("/api/log");
    main(table(["When", "Who", "Action", "Account", "Detail"], r.log.map((x) => h("tr", {}, h("td", {}, date(x.at)), h("td", {}, x.admin), h("td", {}, x.action), h("td", { cls: "mut" }, x.user_id || ""), h("td", {}, x.detail || "")))));
  },
};

async function recoverOne(id) {
  const r = await api("/api/users/" + encodeURIComponent(id) + "/recovery");
  const u = r.user, pr = r.practice || {};
  const who = u.nickname || u.name || id;
  const row = (k, v) => h("tr", {}, h("th", {}, k), h("td", {}, v));
  const blockedOrGone = u.deleted || u.blocked;
  main(
    h("p", {}, h("button", { cls: "act", onclick: () => history.back() }, "‹ Back")),
    h("h2", {}, "Check: " + who),
    h("p", { cls: "mut" }, "Ask first, then compare. Opening this is logged."),
    h("div", { cls: "wrap" }, h("table", {}, [
      row("Nickname", u.nickname || "(none)"),
      row("Sign-in", (u.google ? "Google (they can sign in with Google instead) " : "") + (u.code ? "sync code, made " + date(r.codeAt) : "no sync code")),
      row("Account made", date(u.created)),
      row("Books with progress", r.books.length ? r.books.map((b) => b.deck + " (" + fmtN(b.cards) + (b.cards === 1 ? " card)" : " cards)")).join(", ") : "none"),
      row("Practised", pr.days ? fmtN(pr.days) + (pr.days === 1 ? " day, " : " days, ") + fmtN(pr.answers) + " answers, first " + pr.first + ", last " + pr.last : "never"),
      row("Stamps", fmtN(r.stamps)),
      row("Devices signed in", r.devices.length ? h("div", {}, r.devices.map((d) => h("div", {}, d.device + " · " + (d.via || "google") + " · since " + date(d.created_at) + " · last " + ago(d.last_used)))) : "none"),
      row("Status", blockedOrGone ? h("span", { cls: "bad" }, u.deleted ? "deleted" : "blocked") : "ok"),
    ])),
    h("p", {},
      h("button", { cls: "act bad", disabled: !ME.actions || !!u.deleted, onclick: () => act({ id, nickname: u.nickname, name: u.name }, "reset-code", "Make a new sync code for " + who + "? The old code stops working and devices signed in with it are signed out.") }, "Make a new code"),
      ME.actions ? null : h("span", { cls: "mut" }, " (actions are switched off: ADMIN_ACTIONS)")),
  );
}

function userTable(list, withActions) {
  return table(["Account", "Sign-in", "Created", "Last seen", "App", "Cards", "Storage", withActions ? "Actions" : ""], list.map((u) => {
    const email = h("span", { cls: "mut" }, u.email || "");
    const tags = [u.google && h("span", { cls: "tag" }, "Google"), u.code && h("span", { cls: "tag" }, "code"), u.blocked && h("span", { cls: "tag bad" }, "blocked"), u.deleted && h("span", { cls: "tag bad" }, "deleted " + ago(u.deleted))];
    return h("tr", {},
      h("td", {}, h("b", {}, u.nickname || u.name || "(no name)"), " ", u.email ? h("button", { cls: "act", title: "Show the full email (logged)", onclick: async () => { try { email.textContent = (await api("/api/users/" + u.id + "/email")).email; } catch (e) { toast(e.message); } } }, email) : null, h("div", { cls: "mut" }, u.id)),
      h("td", {}, tags, h("div", { cls: "mut" }, u.sessions + " devices")), h("td", {}, date(u.created)), h("td", {}, ago(u.seen)), h("td", {}, u.app || "–"),
      h("td", { cls: "n" }, fmtN(u.cards)), h("td", { cls: "n" }, fmtB(u.used)),
      h("td", {}, withActions ? actions(u) : null));
  }));
}

function actions(u) {
  const off = !ME.actions;
  const b = (label, what, ask, bad, disabled) => h("button", { cls: "act" + (bad ? " bad" : ""), disabled: off || disabled, onclick: () => act(u, what, ask) }, label);
  const who = u.nickname || u.name || u.id;
  return [
    b("New sync code", "reset-code", "Make a new sync code for " + who + "? The old code stops working and devices signed in with it are signed out.", false, !!u.deleted),
    u.google && b("Unlink Google", "unlink-google", "Unlink Google from " + who + "? They then sign in with the sync code only.", false, !u.code),
    b("Sign out everywhere", "signout", "Sign " + who + " out on all " + u.sessions + " devices?", false, !u.sessions),
    u.blocked ? b("Unblock", "unblock", "Unblock " + who + "?") : b("Block", "block", null, true),
    u.deleted ? b("Undo delete", "undelete", "Restore " + who + "?") : b("Delete", "delete", "Delete " + who + " and all their progress? Wiped for good in " + ME.graceDays + " days; until then you can undo it.", true),
    h("a", { cls: "act", href: "/api/users/" + u.id + "/export", download: "", title: "Download everything stored for this account (logged)" }, "Export"),
  ];
}

async function act(u, what, ask) {
  let body = {};
  if (what === "block") {
    const reason = prompt("Block " + (u.nickname || u.name || u.id) + "? They are signed out and can't sign in or sync.\\n\\nReason (for the audit log):");
    if (reason === null) return;
    body = { reason };
  } else if (!confirm(ask)) return;
  try {
    const r = await api("/api/users/" + u.id + "/" + what, body);
    if (r.code) {
      const copy = (t) => navigator.clipboard.writeText(t).then(() => toast("Copied"));
      main(h("h2", {}, "New sync code for " + (u.nickname || u.name || u.id)), h("p", {}, "Shown once: copy it now and send it to them privately. They enter it in Settings › I have a code, or open the link."), h("div", { cls: "code" }, r.code),
        r.link ? h("p", { cls: "mut" }, r.link) : null,
        h("p", {}, h("button", { cls: "act", onclick: () => copy(r.code) }, "Copy code"), " ", r.link ? h("button", { cls: "act", onclick: () => copy(r.link) }, "Copy link") : null, " ", h("button", { cls: "act", onclick: show }, "Done")));
      return;
    }
    toast("Done: " + what);
    show();
  } catch (e) { toast(e.message); }
}

async function pauseSync(on) {
  if (!confirm(on ? "Pause sync? Apps can still pull, but pushes are refused until you resume." : "Resume sync?")) return;
  try { await api("/api/flags", { syncPaused: on }); show(); } catch (e) { toast(e.message); }
}

(async () => {
  try {
    ME = await api("/api/me");
    $("who").textContent = ME.admin;
    if (!ME.actions) { $("banner").textContent = "Read-only: actions are switched off (ADMIN_ACTIONS in wrangler.admin.toml)."; $("banner").hidden = false; }
  } catch (e) { return fail(e); }
  addEventListener("hashchange", show);
  show();
})();
`;
