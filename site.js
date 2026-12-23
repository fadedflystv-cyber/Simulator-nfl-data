/* Simulator NFL public site (2026-11-27 CT; landing rebuilt around finished-game proof 2026-11-28 CT, NFL; rollback: backups/20261128_1615_CT_NFL_site_redo_proof/rollback.sh). Reads board.json -> sims/<version>.json (precomputed with the app's
   own simulator, 50,000 sims per game by default) and track.json (real grades only). No odds, no payouts, no probabilities. */
(function () {
  "use strict";
  var CFG = window.SIM_SITE_CONFIG || { paywall: {}, ads: {} };
  var preview = (new URLSearchParams(location.search).get("preview") || "").split(",");
  var PAYWALL = !!(CFG.paywall && CFG.paywall.enabled) || preview.indexOf("paywall") >= 0;
  var ADS = !!(CFG.ads && CFG.ads.enabled) || preview.indexOf("ads") >= 0;
  var RAW = "https://raw.githubusercontent.com/fadedflystv-cyber/simulator-nfl-data/main/";
  var TEAMS = { ARI: ["Arizona", "Cardinals", "#97233F"], ATL: ["Atlanta", "Falcons", "#A71930"], BAL: ["Baltimore", "Ravens", "#241773"], BUF: ["Buffalo", "Bills", "#00338D"], CAR: ["Carolina", "Panthers", "#0085CA"], CHI: ["Chicago", "Bears", "#0B162A"], CIN: ["Cincinnati", "Bengals", "#FB4F14"], CLE: ["Cleveland", "Browns", "#311D00"], DAL: ["Dallas", "Cowboys", "#003594"], DEN: ["Denver", "Broncos", "#FB4F14"], DET: ["Detroit", "Lions", "#0076B6"], GB: ["Green Bay", "Packers", "#203731"], HOU: ["Houston", "Texans", "#03202F"], IND: ["Indianapolis", "Colts", "#002C5F"], JAX: ["Jacksonville", "Jaguars", "#006778"], KC: ["Kansas City", "Chiefs", "#E31837"], LA: ["Los Angeles", "Rams", "#003594"], LAC: ["Los Angeles", "Chargers", "#0080C6"], LV: ["Las Vegas", "Raiders", "#000000"], MIA: ["Miami", "Dolphins", "#008E97"], MIN: ["Minnesota", "Vikings", "#4F2683"], NE: ["New England", "Patriots", "#002244"], NO: ["New Orleans", "Saints", "#9F8958"], NYG: ["New York", "Giants", "#0B2265"], NYJ: ["New York", "Jets", "#125740"], PHI: ["Philadelphia", "Eagles", "#004C54"], PIT: ["Pittsburgh", "Steelers", "#101820"], SEA: ["Seattle", "Seahawks", "#002244"], SF: ["San Francisco", "49ers", "#AA0000"], TB: ["Tampa Bay", "Buccaneers", "#D50A0A"], TEN: ["Tennessee", "Titans", "#0C2340"], WAS: ["Washington", "Commanders", "#5A1414"] };
  var LABEL = { pass_yds: "Passing yards", completions: "Completions", pass_att: "Pass attempts", rush_yds: "Rushing yards", rush_att: "Carries", targets: "Targets", receptions: "Receptions", rec_yds: "Receiving yards", rush_rec_yds: "Rushing + receiving yards", combined_tackles: "Total tackles", solo_tackles: "Solo tackles", assist_tackles: "Assisted tackles" };
  var ORDER = { QB: ["pass_yds", "completions", "pass_att", "rush_yds", "rush_att"], RB: ["rush_yds", "rush_att", "rec_yds", "receptions", "targets", "rush_rec_yds"], WR: ["rec_yds", "receptions", "targets", "rush_yds"], TE: ["rec_yds", "receptions", "targets"], DEF: ["combined_tackles", "solo_tackles", "assist_tackles"] };
  /* 2026-11-28 CT NFL (owner t336u): targets are not receptions. Targets are hidden everywhere public; the sim's own projected receptions show instead.
     Off switch: set SHOW_TARGETS = true to bring the targets rows back (or run backups/20261128_1511_CT_NFL_targets_to_receptions/rollback.sh). */
  var SHOW_TARGETS = false;
  if (!SHOW_TARGETS) Object.keys(ORDER).forEach(function (k) { ORDER[k] = ORDER[k].filter(function (s) { return s !== "targets"; }); });
  var POS = [["ALL", "Top players"], ["QB", "QB"], ["RB", "RB"], ["WR", "WR"], ["TE", "TE"], ["DEF", "Defense"]];
  var isDef = function (p) { return !/^(QB|RB|WR|TE|FB)$/.test(p.pos); };
  var grp = function (p) { return isDef(p) ? "DEF" : p.pos === "FB" ? "RB" : p.pos; };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt = function (x) { return Number.isInteger(x) ? String(x) : x.toFixed(1); };
  var tname = function (t) { return TEAMS[t] ? TEAMS[t][0] + " " + TEAMS[t][1] : t; };
  var nick = function (t) { return TEAMS[t] ? TEAMS[t][1] : t; };
  var badge = function (t, big) { return '<span class="tb t-' + esc(t) + (big ? " big" : "") + '" aria-hidden="true">' + esc(t) + "</span>"; };
  var S = null, view = { pos: "ALL", team: "BOTH" };
  /* Members-only gate (staged 2026-11-27 CT, NFL; off unless paywall.enabled). Full projections come from the paywall Worker;
     the public repo only has the schedule teaser. All sales final: there is no refund flow anywhere on the site. */
  var PW = CFG.paywall || {}, API = String(PW.workerUrl || "").replace(/\/$/, ""), TK = "simnfl_member_token";
  var member = { signedIn: false, active: false }, payNote = "";
  /* Cyber Monday 2026 (NFL, added 2026-11-28 CT). Status comes from the paywall Worker /sale (server clock, owner off switch); if it is unreachable or off, nothing shows.
     40% off the first month of Pro Monthly (then the regular monthly price); the season-plan part was dropped 2026-12-18 CT. All sales final. The promo code is applied through the Stripe link (prefilled_promo_code). */
  var SALE = null, saleSkew = 0, saleTimer = 0;
  /* Local preview only (t364u): ?sale_preview=1 on localhost/127.0.0.1 forces the Cyber Monday price UI
     (old monthly price struck, sale first-month price, "40% off, Cyber Monday" badge) without arming the live sale. Never on the public host. */
  function salePreviewOn() {
    try {
      var h = location.hostname;
      return /(?:^|[?&])sale_preview=1(?:&|$)/.test(location.search) && (h === "localhost" || h === "127.0.0.1");
    } catch (e) { return false; }
  }
  function salePreviewData() {
    var end = new Date(Date.now() + 3 * 3600e3).toISOString();
    return { active: true, name: "Cyber Monday", plan: "both", percent: 40, code: "CYBER40", regularPrice: "349", salePrice: "209.40", monthlyRegularPrice: "79", monthlySalePrice: "47.40", now: new Date().toISOString(), startsAt: "2026-11-30T06:00:00.000Z", endsAt: end };
  }
  function saleLoad() {
    if (salePreviewOn() && PW.monthlyLink) { SALE = salePreviewData(); saleSkew = 0; return Promise.resolve(); }
    if (!PAYWALL || !API) return Promise.resolve();
    return fetch(API + "/sale", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.active && j.percent && j.salePrice && j.code) { SALE = j; saleSkew = Date.parse(j.now) - Date.now(); } else SALE = null;
    }).catch(function () { SALE = null; });
  }
  function saleHref(which, extra) {
    var base = PW.monthlyLink;  // 2026-12-18 CT NFL t512u: monthly only
    return base + "?prefilled_promo_code=" + encodeURIComponent(SALE.code) + (extra || "");
  }
  function saleLeft() { var ms = Date.parse(SALE.endsAt) - (Date.now() + saleSkew); if (ms <= 0) return ""; var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000); return "Ends in " + h + "h " + (m < 10 ? "0" : "") + m + "m " + (s < 10 ? "0" : "") + s + "s"; }
  function renderSale() {
    var el = $("salebanner"); clearInterval(saleTimer);
    if (!el) return;
    /* 2026-12-18 CT (NFL, Brandon t512u): the season plan is no longer sold, so the banner only ever offers Pro Monthly. */
    if (!SALE || !PW.monthlyLink || !SALE.monthlySalePrice || member.active || !saleLeft()) { el.hidden = true; return; }
    var mail = member.email ? "&prefilled_email=" + encodeURIComponent(member.email) : "";
    el.innerHTML = '<div class="sb-in"><span class="sb-pct">40% off, Cyber Monday</span><span class="sb-txt"><b>Pro Monthly</b> <s>$' + esc(SALE.monthlyRegularPrice) + "</s> <b>$" + esc(SALE.monthlySalePrice) + "</b> first month, then $" + esc(PW.priceMonthly || "25") + '/month. <span id="sbleft" class="sb-left">' + esc(saleLeft()) + ' (11:59 PM CT tonight)</span></span>' +
      '<a class="cta sb-cta" href="' + esc(saleHref("monthly", mail)) + '" rel="noopener">Pro Monthly</a>' +
      '</div><p class="sb-fine">Discount applied for you at checkout. 40% off your first month of Pro Monthly, then $' + esc(PW.priceMonthly || "25") + '/month. All sales final.</p>';
    el.hidden = false;
    saleTimer = setInterval(function () { var t = saleLeft(), l = $("sbleft"); if (!t) { el.hidden = true; clearInterval(saleTimer); if (S) route(); return; } if (l) l.textContent = t + " (11:59 PM CT tonight)"; }, 1000);
  }
  var tok = function () { try { return localStorage.getItem(TK) || ""; } catch (e) { return ""; } };
  var setTok = function (t) { try { t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK); } catch (e) {} };
  function api(path, opt) {
    opt = opt || {}; var h = { "content-type": "application/json" }; if (tok()) h.authorization = "Bearer " + tok();
    return fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: "include", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  function takeSession(j) { if (j && j.token) { setTok(j.token); member = { signedIn: true, active: !!(j.entitlement && j.entitlement.active), email: j.email, ent: j.entitlement }; } return j; }
  function cleanUrl() { history.replaceState(null, "", location.pathname + location.hash); }
  function memberStart() {
    if (!PAYWALL || !API) return Promise.resolve();
    var q = new URLSearchParams(location.search), first;
    if (q.get("login")) first = api("/verify?token=" + encodeURIComponent(q.get("login"))).then(takeSession).then(function (j) {
      if (!j || !j.token) payNote = "That sign-in link has expired or was already used. Enter your email below for a new one.";
    }, function () { payNote = "We couldn't check that sign-in link. Please try again."; });
    else if (q.get("session_id")) first = api("/claim", { method: "POST", body: { session_id: q.get("session_id") } }).then(takeSession).then(function (j) {
      if (!j || !j.token) payNote = "Payment received. We couldn't sign you in automatically: enter your checkout email below for a sign-in link.";
    }, function () { payNote = "Payment received. Enter your checkout email below for a sign-in link."; });
    else { if (q.get("paid")) payNote = "Payment received. Enter your checkout email below for a sign-in link."; first = Promise.resolve(); }
    return first.then(function () { if (q.get("login") || q.get("session_id") || q.get("paid")) cleanUrl(); return tok() ? api("/me") : { signedIn: false }; })
      .then(function (m) { if (m.signedIn) member = { signedIn: true, active: !!m.entitlement.active, email: m.email, ent: m.entitlement }; else if (tok()) setTok(""); })
      .catch(function () {});
  }
  function memberBar() {
    var el = $("memberbar"), hb = $("hdrsignin"); if (!el) return;
    var plain = !member.signedIn && !payNote;
    if (hb) hb.hidden = !(PAYWALL && plain);
    el.hidden = !PAYWALL || plain;
    if (el.hidden) return;
    if (payNote && !member.signedIn) { el.innerHTML = '<span role="status">' + esc(payNote) + '</span> <button type="button" class="linkbtn" data-act="signin">Sign in</button>'; return; }
    el.innerHTML = '<span>Signed in as ' + esc(member.email) + (member.active ? "" : " · no active plan") + '</span> <a href="' + esc(PW.portalUrl || "#") + '" rel="noopener">Manage subscription</a> <button type="button" class="linkbtn" data-act="code">Sign in another device</button> <button type="button" class="linkbtn" data-act="out">Sign out</button><span id="devcode" class="small" role="status"></span>';
  }

  function getJSON(path) {
    var bust = (path.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now();
    return fetch(path + bust, { cache: "no-store" }).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); })
      .catch(function () { return fetch(RAW + path + bust, { cache: "no-store" }).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }); });
  }
  function kickoffText(g) {
    var d = new Date(g.kickoff);
    return d.toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" }) + " · " +
      d.toLocaleString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }) + " CT";
  }
  var started = function (g) { return Date.now() >= Date.parse(g.kickoff); };

  function renderGames() {
    var gs = S.games.slice().sort(function (a, b) { return (started(a) - started(b)) || (Date.parse(a.kickoff) - Date.parse(b.kickoff)); });
    var up = gs.filter(function (g) { return !started(g); }).length;
    $("gamelist").innerHTML = gs.map(function (g, i) {
      var sep = (i === up && up > 0 && up < gs.length) ? '<h3 class="subhead">Already kicked off</h3>' : (i === 0 && up === 0 ? '<h3 class="subhead">This week\'s games have all kicked off. The next board posts soon.</h3>' : "");
      var st = started(g) ? '<span class="tag done">Kicked off</span>' : '<span class="tag up">Upcoming</span>';
      return sep + '<a class="card game" href="#/game/' + esc(g.id) + '" aria-label="' + esc(tname(g.away) + " at " + tname(g.home) + ", " + kickoffText(g)) + '">' +
        '<div class="row teams"><div class="side">' + badge(g.away) + '<span class="nm">' + esc(nick(g.away)) + '</span></div><span class="at">@</span><div class="side r"><span class="nm">' + esc(nick(g.home)) + "</span>" + badge(g.home) + "</div></div>" +
        '<div class="row meta"><span>' + esc(kickoffText(g)) + "</span>" + st + "</div>" +
        '<div class="row go">' + (PAYWALL && !member.active ? 'Members only · unlock every player' : 'See player projections') + ' <span aria-hidden="true">→</span></div></a>';
    }).join("");
  }
  function statCell(k, v, big) {
    return '<div class="stat' + (big ? " main" : "") + '"><div class="k">' + esc(LABEL[k] || k) + '</div><div class="v">' + fmt(v[0]) + '</div><div class="rng">typical ' + fmt(v[1]) + "–" + fmt(v[2]) + "</div></div>";
  }
  function playerCard(p) {
    var keys = (ORDER[grp(p)] || []).filter(function (k) { return p.stats[k]; });
    Object.keys(p.stats).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    if (!keys.length) return "";
    var tag = p.tag ? ' <span class="tag ' + (p.tag === "Doubtful" ? "dbt" : "q") + '">' + esc(p.tag) + "</span>" : "";
    var snap = p.snap != null ? '<span class="snap">Plays about ' + p.snap + "% of snaps</span>" : "";
    return '<article class="card player"><div class="phead">' + badge(p.team) + '<div><h4>' + esc(p.name) + tag + '</h4><div class="sub">' + esc(nick(p.team)) + " · " + esc(p.pos) + (p.starterQB ? " · Starting QB" : "") + "</div></div></div>" +
      '<div class="stats">' + keys.map(function (k, i) { return statCell(k, p.stats[k], i === 0); }).join("") + "</div>" + snap + "</article>";
  }
  function sortKey(p) { var k = (ORDER[grp(p)] || [])[0]; return p.stats[k] ? p.stats[k][0] : -1; }
  function topPlayers(g) {
    var ps = g.players.filter(function (p) { return view.team === "BOTH" || p.team === view.team; });
    if (view.pos !== "ALL") return ps.filter(function (p) { return grp(p) === view.pos; }).sort(function (a, b) { return sortKey(b) - sortKey(a) || a.name.localeCompare(b.name); });
    var pick = [], take = function (pos, n, minV) { ps.filter(function (p) { return grp(p) === pos && sortKey(p) >= minV; }).sort(function (a, b) { return sortKey(b) - sortKey(a); }).slice(0, n).forEach(function (p) { pick.push(p); }); };
    var per = view.team === "BOTH" ? 2 : 1;
    take("QB", per, 1); take("RB", 2 * per, 10); take("WR", 3 * per, 10); take("TE", per, 10); take("DEF", 2 * per, 3);
    return pick;
  }
  function renderGame(id) {
    var g = S.games.find(function (x) { return x.id === id; });
    if (!g) { location.hash = "#/"; return; }
    var v = $("gameview");
    var teamBtns = [["BOTH", "Both teams"], [g.away, nick(g.away)], [g.home, nick(g.home)]].map(function (t) { return '<button type="button" class="chip' + (view.team === t[0] ? " on" : "") + '" data-team="' + esc(t[0]) + '" aria-pressed="' + (view.team === t[0]) + '">' + esc(t[1]) + "</button>"; }).join("");
    var posBtns = POS.map(function (t) { return '<button type="button" class="chip' + (view.pos === t[0] ? " on" : "") + '" data-pos="' + t[0] + '" aria-pressed="' + (view.pos === t[0]) + '">' + t[1] + "</button>"; }).join("");
    var ps = topPlayers(g);
    var body = ps.length ? ps.map(playerCard).join("") : '<div class="card">No projected players in this group.</div>';
    var locked = PAYWALL && !member.active;
    if (locked) { var js = $("joinslot"); if (js) js.innerHTML = ""; body = paywallBox(); }  /* one sign-in form in the DOM at a time */
    v.innerHTML = '<div class="gv-top"><a class="back" href="#/">← All games</a></div>' +
      '<div class="matchup"><div class="side">' + badge(g.away, 1) + "<b>" + esc(tname(g.away)) + '</b></div><span class="at">@</span><div class="side">' + badge(g.home, 1) + "<b>" + esc(tname(g.home)) + "</b></div></div>" +
      '<p class="when">' + esc(kickoffText(g)) + (started(g) ? " · Kicked off" : "") + "</p>" +
      '<p class="explain"><b>How to read this:</b> the big number is the median of ' + S.sims.toLocaleString("en-US") + ' simulated games, the middle result. "Typical" is where most simulations landed.</p>' +
      (locked ? "" : '<div class="chips" role="group" aria-label="Team">' + teamBtns + '</div><div class="chips" role="group" aria-label="Position">' + posBtns + "</div>") +
      '<div class="plist">' + body + "</div>" +
      '<p class="foot-note">Projections from board ' + esc(S.version) + ". Questionable and Doubtful players are tagged; players ruled out are removed.</p>";
  }
  // 2026-12-19 CT (NFL, SN-96): trust block shown above the plan button. Off switch: site-config conversionTrust.enabled = false.
  var CT_CFG = (window.SIM_SITE_CONFIG && window.SIM_SITE_CONFIG.conversionTrust) || {};
  function trustOn() { return CT_CFG.enabled === true; }
  function trustBlock(prefix) {
    if (!trustOn()) return "";
    var rec = (prefix || "") + (CT_CFG.recordUrl || "record.html");
    return '<ul class="trust-gets" style="margin:8px 0 10px;padding-left:18px;font-size:14px;line-height:1.5">' +
      '<li>Every player in every game: passing, rushing, receiving (receptions and yards) and tackles.</li>' +
      '<li>Median and typical range for every stat, from <b>50,000 simulations per game</b>.</li>' +
      '<li>New board every Tuesday, rechecked Thursday and Saturday for injury and QB news.</li></ul>' +
      '<p class="trust-lines" style="font-size:14px;line-height:1.5;margin:6px 0"><b>Cancel anytime.</b> Canceling stops the next renewal, and you keep access through the end of the month you paid for.<br>' +
      'Launch code <b>' + esc(CT_CFG.promoCode || "KICKOFF10") + '</b>: ' + esc(CT_CFG.promoText || "$10 first month") + ', through ' + esc(CT_CFG.promoEnds || "Dec 27") + '. Enter it at checkout.<br>' +
      'New here? <a href="' + esc((prefix || "") + "app/") + '">Try one game free</a> in the simulator first. &middot; <a href="' + esc(rec) + '">See our graded record</a> (published boards vs final box scores).</p>';
  }
  function finalLine() {
    if (trustOn()) return '<p class="final small">Renews monthly until you cancel. All sales final, no refunds. By purchasing you agree to the <a href="terms.html">Terms</a>.</p>';
    return '<p class="final"><b>All sales final — no refunds.</b> By purchasing you agree to the <a href="terms.html">Terms</a>. Monthly renews until you cancel; canceling keeps access to the end of the paid period.</p>';
  }
  function paywallBox(title, sub) {
    var mailQ = member.email ? "?prefilled_email=" + encodeURIComponent(member.email) : "";
    var mailAmp = member.email ? "&prefilled_email=" + encodeURIComponent(member.email) : "";
    var plan = function (href, name, price) { return href ? '<a class="cta plan" href="' + esc(href + mailQ) + '" rel="noopener"><b>' + esc(name) + "</b><span>" + esc(price) + "</span></a>" : ""; };
    var monthlyPlan = (SALE && PW.monthlyLink && SALE.monthlySalePrice && saleLeft())
      ? '<a class="cta plan sale" href="' + esc(saleHref("monthly", mailAmp)) + '" rel="noopener"><b>Pro Monthly</b> <span class="sb-pct">40% off first month</span><span><s>$' + esc(SALE.monthlyRegularPrice) + "</s> <b>$" + esc(SALE.monthlySalePrice) + "</b> · 40% off your first month, then $" + esc(PW.priceMonthly || "25") + "/month</span></a>"
      : plan(PW.monthlyLink, "Pro Monthly", "$" + (PW.priceMonthly || "25") + " / month");
    /* season plan removed 2026-12-18 CT (NFL, Brandon t512u): Pro Monthly is the only plan. */
    return '<div class="card joinbox" role="region" aria-label="Members only"><h3>' + esc(title || "Members only") + '</h3><p>' + esc(sub || "Full player projections for every game, every week.") + '</p>' +
      trustBlock("") +
      '<div class="plans">' + monthlyPlan + "</div>" +
      finalLine() +
      (member.signedIn ? "" : '<form class="signin" data-form="login" novalidate><label for="lemail">Already a member? Get a sign-in link</label><div class="row"><input id="lemail" type="email" autocomplete="email" required placeholder="you@email.com"><button class="chip" type="submit">Send link</button></div></form>' +
      '<form class="signin" data-form="code" novalidate><label for="lcode">Or enter a code from your other device</label><div class="row"><input id="lcode" inputmode="text" autocomplete="one-time-code" maxlength="9" required placeholder="ABCD2345"><button class="chip" type="submit">Sign in</button></div></form>') +
      '<p class="small" id="pwmsg" role="status">' + esc(payNote) + '</p></div>';
  }
  function say(t, warn) { var m = $("pwmsg") || $("devcode"); if (m) { m.textContent = t; m.classList.toggle("warn", !!warn); } }
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
    var EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (f.dataset.form === "login" && !EM.test($("lemail").value.trim())) { say($("lemail").value.trim() ? "Please enter a valid email address." : "Please enter your email address.", true); $("lemail").focus(); return; }
    if (f.dataset.form === "code" && !$("lcode").value.trim()) { say("Please enter the code from your other device.", true); $("lcode").focus(); return; }
    if (f.dataset.form === "login") api("/login", { method: "POST", body: { email: $("lemail").value.trim() } }).then(function (j) { say(j.message || "Please try again in a minute."); });
    if (f.dataset.form === "code") api("/device-login", { method: "POST", body: { code: $("lcode").value } }).then(function (j) { if (takeSession(j).token) location.reload(); else say("That code didn't work. Codes last 10 minutes."); });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    if (b.dataset.act === "out") { setTok(""); location.reload(); }
    if (b.dataset.act === "signin") { if (location.hash !== "#join") location.hash = "#join"; var jn = $("join"); if (jn && jn.scrollIntoView) jn.scrollIntoView(); }
    if (b.dataset.act === "code") api("/device-code", { method: "POST" }).then(function (j) { say(j.code ? " Code: " + j.code + " (10 minutes)" : " Sign in again first."); });
  });
  function renderAds() {
    document.querySelectorAll(".ad-slot").forEach(function (el) {
      el.hidden = !ADS;
      if (!ADS) return;
      el.innerHTML = '<span class="ad-label">Advertisement</span>' + ((CFG.ads && CFG.ads.unitHtml) ? "" : '<div class="ad-ph">Ad space</div>');
    });
  }
  function renderTrack(t) {
    if (!t || !t.items || !t.items.length || !$("trackbody")) return;  /* 2026-11-28 CT NFL: track section removed from the landing */
    $("trackbody").innerHTML = t.items.map(function (it) {
      return '<div class="card track"><div class="big">' + esc(it.value) + '</div><div class="k">' + esc(it.label) + '</div><p class="small">' + esc(it.detail) + "</p></div>";
    }).join("") + '<p class="small">' + esc(t.note || "") + "</p>";
    $("track").hidden = false;
  }
  function route() {
    var m = /^#\/game\/(.+)$/.exec(location.hash);
    var inGame = !!(m && S);
    $("main").hidden = inGame; $("gameview").hidden = !inGame;
    if (inGame) { renderGame(decodeURIComponent(m[1])); window.scrollTo(0, 0); } else { $("gameview").innerHTML = ""; renderJoin(); }
  }
  /* 2026-11-28 CT NFL: the home page's single join box (plans + sign-in for visitors, quick links for members). */
  function renderJoin() {
    var el = $("joinslot"); if (!el) return;
    if (!PAYWALL) { el.innerHTML = '<div class="card joinbox" role="region" aria-label="This week"><h3>This week\'s board is open</h3><p>Tap any game to see every player\'s projections.</p><a class="cta" href="#games">See this week\'s games</a></div>'; return; }
    if (member.active) {
      el.innerHTML = '<div class="card joinbox" role="region" aria-label="Your membership"><h3>You\'re a member</h3><p>Every player\'s projections for this week are unlocked.</p><div class="member-in">' +
        '<a class="cta" href="#games">Open this week\'s board</a><a class="cta ghost" href="app/">Run the interactive simulator</a></div>' +
        '<p class="small"><a href="' + esc(PW.portalUrl || "#") + '" rel="noopener">Manage subscription</a></p></div>';
    } else if (!el.querySelector(".plans") || el.dataset.sale !== String(!!SALE) || el.dataset.signed !== String(member.signedIn)) {
      el.innerHTML = paywallBox("Join Simulator NFL", "Unlock every player's projections for every game, every week."); el.dataset.sale = String(!!SALE); el.dataset.signed = String(member.signedIn);
    }
    var gh = $("games-hint"); if (gh) gh.textContent = member.active ? "Tap a game to see every player's projections." : "Projections for these games are locked to members. Tap a game to unlock it.";
  }
  /* 2026-11-28 CT NFL: full-size viewer for the finished-game proof cards (links still open the PNG without JavaScript). */
  (function lightbox() {
    var dlg = $("lightbox"), links = [].slice.call(document.querySelectorAll("[data-lb-i]")), cur = 0;
    if (!dlg || !links.length || typeof dlg.showModal !== "function") return;
    function show(i) { cur = (i + links.length) % links.length; var a = links[cur]; $("lbimg").src = a.getAttribute("href"); $("lbimg").alt = (a.querySelector("img") || {}).alt || ""; $("lbcap").textContent = a.dataset.cap || ""; }
    links.forEach(function (a, i) { a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(i); dlg.showModal(); }); });
    dlg.addEventListener("click", function (e) { var b = e.target.closest("[data-lb]"); if (e.target === dlg) { dlg.close(); return; } if (!b) return; if (b.dataset.lb === "close") dlg.close(); else show(cur + (b.dataset.lb === "next" ? 1 : -1)); });
    dlg.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") show(cur + 1); if (e.key === "ArrowLeft") show(cur - 1); });
  })();
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pos],[data-team]");
    if (!b || !S) return;
    if (b.dataset.pos) view.pos = b.dataset.pos;
    if (b.dataset.team) view.team = b.dataset.team;
    var m = /^#\/game\/(.+)$/.exec(location.hash);
    if (m) renderGame(decodeURIComponent(m[1]));
  });
  window.addEventListener("hashchange", function () {
    if (/^#\/game\//.test(location.hash)) { view = { pos: "ALL", team: "BOTH" }; }
    if (/^#(games|how|track|faq|proof|join|follow|home)$/.test(location.hash)) { $("main").hidden = false; $("gameview").hidden = true; $("gameview").innerHTML = ""; renderJoin(); return; }
    route();
  });
  renderAds();
  Promise.all([memberStart(), saleLoad()]).then(function () { memberBar(); renderSale(); renderJoin(); return getJSON("board.json"); }).then(function (b) {
    var pub = getJSON("sims/" + b.data.version + ".json");
    if (!(PAYWALL && API && member.active)) return pub;
    return api("/board").then(function (j) { return j._status === 200 && j.games ? j : pub; });
  }).then(function (s) {
    S = s;
    $("weekpill").textContent = "Week " + s.week;
    var c = new Date(s.createdCT);
    $("updated").textContent = "Week " + s.week + " · " + s.games.length + " games · updated " + c.toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
    $("footver").textContent = "Board " + s.version + " · " + s.sims.toLocaleString("en-US") + " simulations per game · stats through " + (s.historyThrough || "last week");
    renderGames(); route();
  }).catch(function () {
    $("gamelist").innerHTML = '<div class="card">Could not load this week\'s games. Please refresh the page.</div>';
  });
  getJSON("track.json").then(renderTrack).catch(function () {});
})();
