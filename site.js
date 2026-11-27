/* Simulator NFL public site (2026-11-27 CT). Reads board.json -> sims/<version>.json (precomputed with the app's
   own simulator, 50,000 sims per game by default) and track.json (real grades only). No odds, no payouts, no probabilities. */
(function () {
  "use strict";
  var CFG = window.SIM_SITE_CONFIG || { paywall: {}, ads: {} };
  var preview = (new URLSearchParams(location.search).get("preview") || "").split(",");
  var PAYWALL = !!(CFG.paywall && CFG.paywall.enabled) || preview.indexOf("paywall") >= 0;
  var ADS = !!(CFG.ads && CFG.ads.enabled) || preview.indexOf("ads") >= 0;
  var RAW = "https://raw.githubusercontent.com/fadedflystv-cyber/simulator-nfl-data/main/";
  var TEAMS = { ARI: ["Arizona", "Cardinals", "#97233F"], ATL: ["Atlanta", "Falcons", "#A71930"], BAL: ["Baltimore", "Ravens", "#241773"], BUF: ["Buffalo", "Bills", "#00338D"], CAR: ["Carolina", "Panthers", "#0085CA"], CHI: ["Chicago", "Bears", "#0B162A"], CIN: ["Cincinnati", "Bengals", "#FB4F14"], CLE: ["Cleveland", "Browns", "#311D00"], DAL: ["Dallas", "Cowboys", "#003594"], DEN: ["Denver", "Broncos", "#FB4F14"], DET: ["Detroit", "Lions", "#0076B6"], GB: ["Green Bay", "Packers", "#203731"], HOU: ["Houston", "Texans", "#03202F"], IND: ["Indianapolis", "Colts", "#002C5F"], JAX: ["Jacksonville", "Jaguars", "#006778"], KC: ["Kansas City", "Chiefs", "#E31837"], LA: ["Los Angeles", "Rams", "#003594"], LAC: ["Los Angeles", "Chargers", "#0080C6"], LV: ["Las Vegas", "Raiders", "#000000"], MIA: ["Miami", "Dolphins", "#008E97"], MIN: ["Minnesota", "Vikings", "#4F2683"], NE: ["New England", "Patriots", "#002244"], NO: ["New Orleans", "Saints", "#9F8958"], NYG: ["New York", "Giants", "#0B2265"], NYJ: ["New York", "Jets", "#125740"], PHI: ["Philadelphia", "Eagles", "#004C54"], PIT: ["Pittsburgh", "Steelers", "#101820"], SEA: ["Seattle", "Seahawks", "#002244"], SF: ["San Francisco", "49ers", "#AA0000"], TB: ["Tampa Bay", "Buccaneers", "#D50A0A"], TEN: ["Tennessee", "Titans", "#0C2340"], WAS: ["Washington", "Commanders", "#5A1414"] };
  var LABEL = { pass_yds: "Passing yards", completions: "Completions", pass_att: "Pass attempts", rush_yds: "Rushing yards", rush_att: "Carries", targets: "Targets", receptions: "Catches", rec_yds: "Receiving yards", rush_rec_yds: "Rushing + receiving yards", combined_tackles: "Total tackles", solo_tackles: "Solo tackles", assist_tackles: "Assisted tackles" };
  var ORDER = { QB: ["pass_yds", "completions", "pass_att", "rush_yds", "rush_att"], RB: ["rush_yds", "rush_att", "rec_yds", "receptions", "targets", "rush_rec_yds"], WR: ["rec_yds", "receptions", "targets", "rush_yds"], TE: ["rec_yds", "receptions", "targets"], DEF: ["combined_tackles", "solo_tackles", "assist_tackles"] };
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
      var sep = (i === up && up > 0 && up < gs.length) ? '<h3 class="subhead">Already kicked off</h3>' : (i === 0 && up === 0 ? '<h3 class="subhead">This week\'s games have all kicked off. Next week posts Tuesday.</h3>' : "");
      var st = started(g) ? '<span class="tag done">Kicked off</span>' : '<span class="tag up">Upcoming</span>';
      return sep + '<a class="card game" href="#/game/' + esc(g.id) + '" aria-label="' + esc(tname(g.away) + " at " + tname(g.home) + ", " + kickoffText(g)) + '">' +
        '<div class="row teams"><div class="side">' + badge(g.away) + '<span class="nm">' + esc(nick(g.away)) + '</span></div><span class="at">@</span><div class="side r"><span class="nm">' + esc(nick(g.home)) + "</span>" + badge(g.home) + "</div></div>" +
        '<div class="row meta"><span>' + esc(kickoffText(g)) + "</span>" + st + "</div>" +
        '<div class="row go">See player projections <span aria-hidden="true">→</span></div></a>';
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
    if (PAYWALL) body = '<div class="locked" aria-hidden="true">' + body + "</div>" + paywallBox();
    v.innerHTML = '<div class="gv-top"><a class="back" href="#/">← All games</a></div>' +
      '<div class="matchup"><div class="side">' + badge(g.away, 1) + "<b>" + esc(tname(g.away)) + '</b></div><span class="at">@</span><div class="side">' + badge(g.home, 1) + "<b>" + esc(tname(g.home)) + "</b></div></div>" +
      '<p class="when">' + esc(kickoffText(g)) + (started(g) ? " · Kicked off" : "") + "</p>" +
      '<p class="explain"><b>How to read this:</b> the big number is the median of ' + S.sims.toLocaleString("en-US") + ' simulated games, the middle result. "Typical" is where most simulations landed.</p>' +
      '<div class="chips" role="group" aria-label="Team">' + teamBtns + '</div><div class="chips" role="group" aria-label="Position">' + posBtns + "</div>" +
      '<div class="plist">' + body + "</div>" +
      '<p class="foot-note">Projections from board ' + esc(S.version) + ". Questionable and Doubtful players are tagged; players ruled out are removed.</p>";
  }
  function paywallBox() {
    var pw = CFG.paywall || {}, link = pw.stripePaymentLink;
    return '<div class="paywall" role="region" aria-label="Members only"><span class="ph-label">Placeholder · not active yet</span><h3>Members only</h3><p>Full player projections for every game, every week.</p>' +
      '<p class="price">' + esc(pw.priceText || "") + "</p>" +
      (link ? '<a class="cta" href="' + esc(link) + '" rel="noopener">Join now</a>' : '<span class="cta disabled" aria-disabled="true">Join (coming soon)</span>') +
      (pw.memberLoginUrl ? '<p><a href="' + esc(pw.memberLoginUrl) + '">Already a member? Sign in</a></p>' : "") + "</div>";
  }
  function renderAds() {
    document.querySelectorAll(".ad-slot").forEach(function (el) {
      el.hidden = !ADS;
      if (!ADS) return;
      el.innerHTML = '<span class="ad-label">Advertisement</span>' + ((CFG.ads && CFG.ads.unitHtml) ? "" : '<div class="ad-ph">Ad space</div>');
    });
  }
  function renderTrack(t) {
    if (!t || !t.items || !t.items.length) return;
    $("trackbody").innerHTML = t.items.map(function (it) {
      return '<div class="card track"><div class="big">' + esc(it.value) + '</div><div class="k">' + esc(it.label) + '</div><p class="small">' + esc(it.detail) + "</p></div>";
    }).join("") + '<p class="small">' + esc(t.note || "") + "</p>";
    $("track").hidden = false;
  }
  function route() {
    var m = /^#\/game\/(.+)$/.exec(location.hash);
    var inGame = !!(m && S);
    $("main").hidden = inGame; $("gameview").hidden = !inGame;
    if (inGame) { renderGame(decodeURIComponent(m[1])); window.scrollTo(0, 0); }
  }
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
    if (location.hash === "#games" || location.hash === "#how" || location.hash === "#track" || location.hash === "#faq") { $("main").hidden = false; $("gameview").hidden = true; return; }
    route();
  });
  renderAds();
  (function joinBox() {
    var pw = CFG.paywall || {}, m = pw.priceMonthly, se = pw.priceSeason;
    if (m) { $("p-month").textContent = "$" + m; $("cmp-price").textContent = "$" + m; }
    if (se) { $("p-season").textContent = "$" + se; }
    if (m && se) $("p-value").textContent = "Under $" + Math.max(1, Math.ceil(se / 285)) + " a game on the season plan." + (m < 149.95 / 3 ? " Less than a third of Stokastic's $149.95-a-month NFL Core plan." : "");
    if (pw.stripePaymentLink) { var b = $("joinbtn"), a = document.createElement("a"); a.className = "cta big"; a.href = pw.stripePaymentLink; a.rel = "noopener"; a.textContent = "Join Simulator NFL"; b.replaceWith(a); }
  })();
  getJSON("board.json").then(function (b) { return getJSON("sims/" + b.data.version + ".json"); }).then(function (s) {
    S = s;
    $("weekpill").textContent = "Week " + s.week;
    var c = new Date(s.createdCT);
    $("updated").textContent = "Week " + s.week + " · " + s.games.length + " games · updated " + c.toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
    $("footver").textContent = "Board " + s.version + " · " + s.sims.toLocaleString("en-US") + " simulations per game · stats through " + (s.historyThrough || "last week");
    var ids = {}, dids = {};
    s.games.forEach(function (g) { g.players.forEach(function (p) { ids[p.id] = 1; if (isDef(p)) dids[p.id] = 1; }); });
    $("st-players").textContent = Object.keys(ids).length.toLocaleString("en-US");
    $("st-def").textContent = Object.keys(dids).length.toLocaleString("en-US");
    document.querySelector("#strip li b").textContent = s.sims.toLocaleString("en-US");
    renderGames(); route();
  }).catch(function () {
    $("gamelist").innerHTML = '<div class="card">Could not load this week\'s games. Please refresh the page.</div>';
  });
  getJSON("track.json").then(renderTrack).catch(function () {});
})();
