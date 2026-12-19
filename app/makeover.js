/* Simulator NFL (NFL) /app/ mobile makeover + one-tap sim presets. 2026-12-18 CT, SN-92 (Brandon t542u/t543u/t544u).
   Loaded BEFORE app.js. app.js render() calls NFLMakeover.render(...) when the makeover is on.
   Off switch: open /app/?classic=1 (saved in this browser; /app/?classic=0 turns the makeover back on), or set MAKEOVER_ENABLED = false below.
   The makeover only changes how the screens are drawn. Simulation, trial and member gating are unchanged:
   the Run button keeps data-action="simulate", which the free-trial gate checks. No odds, no probabilities. */
(function () {
  "use strict";
  var MAKEOVER_ENABLED = true; // off switch (NFL, SN-92): false = old layout for everyone
  var LS = "simnfl_classic_layout";
  function on() {
    if (!MAKEOVER_ENABLED) return false;
    try {
      var q = new URLSearchParams(location.search);
      if (q.get("classic") === "1") localStorage.setItem(LS, "1");
      if (q.get("classic") === "0") localStorage.removeItem(LS);
      return localStorage.getItem(LS) !== "1";
    } catch (e) { return true; }
  }
  var enabled = on();
  document.documentElement.classList.toggle("mk", enabled);

  // ---- Track record. Counted from /workspace/nfl-analysis/x_proof_50k_1127/graded_all.csv:
  // 31 finished games, Weeks 10-12; projections from boards built before kickoff, re-simulated at 50,000 sims with the app engine
  // after the games, graded vs ESPN final box scores. Headline rows = offense + combined tackles, projection >= 0.5. Selected results.
  var TRACK = {
    games: 31,
    deadOn: 356,
    calls: [
      ["Saquon Barkley", "Carries", "17", "17", "Wk 11 PIT @ PHI"],
      ["Amon-Ra St. Brown", "Receptions", "7", "7", "Wk 12 CHI @ DET"],
      ["Jordyn Brooks", "Tackles", "9", "9", "Wk 10 MIA @ IND"],
      ["Sam LaPorta", "Receiving yards", "43.9", "44", "Wk 12 CHI @ DET"]
    ]
  };

  var PRESETS = [
    { id: "high", label: "High confidence", sub: "Tightest ranges only" },
    { id: "value", label: "Value spots", sub: "Sim way above their usual" },
    { id: "qb", label: "QB passing", sub: "Yards, completions, attempts" },
    { id: "rb", label: "RB rushing", sub: "Rush yards and carries" },
    { id: "rec", label: "WR / TE receiving", sub: "Yards and catches" },
    { id: "def", label: "Defense tackles", sub: "Total, solo, assisted" },
    { id: "td", label: "Anytime TD", sub: "Top TD projections" },
    { id: "all", label: "Full board", sub: "Every player, by position" }
  ];
  var preset = "all", highPos = "ALL", baselines = null, baselinesState = "idle", ctx = null;

  function loadBaselines() {
    if (baselinesState !== "idle") return;
    baselinesState = "loading";
    fetch("baselines.json?v=sn92", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      baselines = j && j.players ? j : null; baselinesState = "done"; if (preset === "value" && ctx) ctx.render();
    }).catch(function () { baselinesState = "done"; if (preset === "value" && ctx) ctx.render(); });
  }

  function callsHtml(E2) {
    return '<div class="mk-calls">' + TRACK.calls.map(function (c) {
      return '<div class="mk-call"><div class="mk-call-name">' + E2(c[0]) + '<small>' + E2(c[1]) + ' \u00b7 ' + E2(c[4]) + '</small></div>' +
        '<div class="mk-call-nums"><span><small>Proj</small>' + c[2] + '</span><span class="mk-hit"><small>Actual</small>' + c[3] + '</span></div></div>';
    }).join("") + '</div>';
  }
  var COUNT_NOTE = '<p>Pre-kickoff projections, graded vs final box scores, Weeks 10\u201312 (31 games). Boards were built before kickoff and played out 50,000 times per game. "Dead on" means the final number matched the projection exactly. These are selected results, not every projection. Past results do not guarantee future ones.</p>';

  // 2026-12-19 CT (NFL, SN-96): published-board graded record replaces the Weeks 10-12 "dead on" block (those boards were re-simulated after the games).
  // Numbers from record.json (live published pre-kickoff boards W13 12/05, W14 12/12, W15 12/17 SF@LAC, graded vs final ESPN box scores).
  // Off switch: site-config conversionTrust.enabled = false restores the old block.
  var PUB = { games: 28, recWithin: 153, recN: 255, tkWithin: 224, tkN: 469 };
  function publishedRecordOn() {
    var c = window.SIM_SITE_CONFIG && window.SIM_SITE_CONFIG.conversionTrust;
    return !!(c && c.enabled === true);
  }
  function publishedTrackBlock() {
    return '<section class="mk-track" aria-label="Graded record"><div class="mk-kicker">GRADED RECORD</div>' +
      '<div class="mk-big"><b>' + PUB.recWithin + ' of ' + PUB.recN + '</b> receptions projections within 1 catch</div>' +
      '<div class="mk-track-sub">' + PUB.tkWithin + ' of ' + PUB.tkN + ' tackle projections within 1 tackle. ' + PUB.games + ' finished games from the boards we published before kickoff (Weeks 13–15), graded vs final box scores. 50,000 simulations per game.</div>' +
      '<p class="mk-note" style="margin:10px 0 0"><a href="../record.html" style="color:#3ee08f;font-weight:700">See every game, misses included →</a></p></section>';
  }
  function trackBlock(E2, compact) {
    if (publishedRecordOn()) return publishedTrackBlock();
    var h = '<section class="mk-track" aria-label="Track record"><div class="mk-kicker">TRACK RECORD</div>' +
      '<div class="mk-big"><b>' + TRACK.deadOn + '</b> player stats called dead on</div>' +
      '<div class="mk-track-sub">Pre-kickoff projections, graded vs final box scores, Weeks 10\u201312. 50,000 simulations per game.</div>';
    if (!compact) h += callsHtml(E2);
    h += '<details class="mk-more"><summary>' + (compact ? "See called-it results" : "How this is counted") + '</summary>' +
      (compact ? callsHtml(E2) : "") + COUNT_NOTE + '</details></section>';
    return h;
  }

  function presetBar() {
    return '<div class="mk-presets" role="group" aria-label="Simulation presets"><div class="mk-presets-head"><span>Presets</span>' +
      '<button type="button" class="mk-reset" data-mk-preset="all"' + (preset !== "all" ? "" : " disabled") + '>Reset</button>' + '</div><div class="mk-preset-row">' +
      PRESETS.map(function (p) {
        return '<button type="button" class="mk-preset' + (preset === p.id ? " on" : "") + '" data-mk-preset="' + p.id + '" aria-pressed="' + (preset === p.id ? "true" : "false") + '"><b>' + p.label + '</b><small>' + p.sub + '</small></button>';
      }).join("") + '</div></div>';
  }

  function statRow(r, c, extra) {
    var tier = c.tierLabel[r.tier] || r.tier, tc = c.tierClass[r.tier] || "";
    return '<div class="mk-stat"><div class="mk-stat-top"><span class="mk-stat-name">' + c.esc(c.labels[r.stat] || r.stat) + '</span>' +
      '<span class="pill ' + tc + '">' + c.esc(tier) + ' confidence</span></div>' +
      '<div class="mk-nums"><div class="mk-proj"><small>Projection</small><strong>' + c.fmt(r.median) + '</strong></div>' +
      '<div><small>Safe line</small><strong>' + c.fmt(r.line_80) + '</strong></div>' +
      '<div><small>Range</small><strong>' + c.fmt(r.low) + '\u2013' + c.fmt(r.high) + '</strong></div></div>' + (extra || "") + '</div>';
  }

  function playerHead(c, r) {
    return '<div class="mk-player-head"><span class="mk-name">' + c.esc(r.name) + c.statusBadge(c.liveTagFor(r.id)) + '</span><span class="mk-team">' + c.esc(r.team) + ' \u00b7 ' + c.esc(r.pos) + '</span></div>';
  }

  function fullBoard(c, pos) {
    var rows = c.rowsFor(pos, c.results.rows.slice()), h = "";
    if (!rows.length) return '<div class="card empty">' + (pos === "DEF" ? "Defensive stats aren't projected for this game." : "No projections for this position.") + '</div>';
    var ids = [];
    rows.forEach(function (r) { if (ids.indexOf(r.id) < 0) ids.push(r.id); });
    ids = c.playerOrder(ids, rows, pos);
    ids.forEach(function (id) {
      var ps = c.sortStats(rows.filter(function (r) { return r.id === id; }), pos);
      h += '<div class="card mk-card">' + playerHead(c, ps[0]) + statRow(ps[0], c);
      if (ps.length > 1) h += '<details class="mk-more mk-stats"><summary>' + (ps.length - 1) + ' more stat' + (ps.length > 2 ? "s" : "") + '</summary>' + ps.slice(1).map(function (r) { return statRow(r, c); }).join("") + '</details>';
      h += '</div>';
    });
    return h;
  }

  var POS_LABEL = { ALL: "All", QB: "QB", RB: "RB", WR: "WR", TE: "TE", REC: "WR / TE", DEF: "Defense" };
  function posChips(list, current, mk) {
    return '<div class="poschips" role="tablist" aria-label="Position">' + list.map(function (p) {
      return '<button type="button" role="tab" aria-selected="' + (current === p ? "true" : "false") + '" class="poschip' + (current === p ? " on" : "") + '" ' + (mk ? 'data-mk-pos="' : 'data-pos="') + p + '">' + POS_LABEL[p] + '</button>';
    }).join("") + '</div>';
  }

  function isSkill(c, r) { return !c.isDefense(r); }
  function primaryOf(c, r) {
    if (c.isDefense(r)) return r.stat === "combined_tackles";
    if (r.pos === "QB") return r.stat === "pass_yds";
    if (r.pos === "RB") return r.stat === "rush_yds";
    return r.stat === "rec_yds";
  }

  function highConfidence(c) {
    var rows = c.results.rows.filter(function (r) { return r.stat !== "targets" && r.tier === "Tight" && r.median > 0 && !/_td$/.test(r.stat); });
    var f = highPos;
    var view = rows.filter(function (r) {
      if (f === "ALL") return true;
      if (f === "DEF") return c.isDefense(r);
      if (f === "REC") return (r.pos === "WR" || r.pos === "TE") && isSkill(c, r);
      return r.pos === f && isSkill(c, r);
    });
    view.sort(function (a, b) { return ((primaryOf(c, b) ? 1 : 0) - (primaryOf(c, a) ? 1 : 0)) || ((a.width == null ? 9 : a.width) - (b.width == null ? 9 : b.width)); });
    var h = posChips(["ALL", "QB", "RB", "REC", "DEF"], f, true);
    h += '<p class="mk-note"><b>' + view.length + '</b> high-confidence projection' + (view.length === 1 ? "" : "s") + ': the tightest simulated ranges on this board.</p>';
    if (!view.length) h += '<div class="card empty">No high-confidence projections in this group for this game.</div>';
    view.forEach(function (r) { h += '<div class="card mk-card">' + playerHead(c, r) + statRow(r, c) + '</div>'; });
    return h;
  }

  var MIN_USUAL = { pass_yds: 120, completions: 10, pass_att: 15, rush_att: 4, rush_yds: 15, receptions: 1.5, rec_yds: 15, rush_rec_yds: 20, combined_tackles: 3, solo_tackles: 2, assist_tackles: 1.5 };
  function usual(id, stat) {
    if (!baselines) return null;
    var p = baselines.players[id]; if (!p || p[0] < 3) return null;
    var i = baselines.stats.indexOf(stat); if (i < 0) return null;
    return { avg: p[i + 1], games: p[0] };
  }
  function valueSpots(c) {
    loadBaselines();
    if (baselinesState !== "done") return '<div class="card empty">Loading season averages\u2026</div>';
    if (!baselines) return '<div class="card empty">Season averages are not available right now. Try again later.</div>';
    var list = [];
    c.results.rows.forEach(function (r) {
      if (r.stat === "targets" || /_td$/.test(r.stat) || !(r.median > 0)) return;
      var u = usual(r.id, r.stat); if (!u) return;
      var min = MIN_USUAL[r.stat]; if (min == null || u.avg < min) return;
      var ratio = r.median / u.avg;
      if (ratio < 1.25) return;
      if (r.line_80 < u.avg) return;
      list.push({ r: r, u: u, ratio: ratio });
    });
    var best = {};
    list.forEach(function (x) { if (!best[x.r.id] || x.ratio > best[x.r.id].ratio) best[x.r.id] = x; });
    list = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.ratio - a.ratio; }).slice(0, 12);
    var h = '<p class="mk-note"><b>Value spots:</b> players whose simulation, safe line included, lands at least 25% above their own 2026 season average per game (through Week ' + c.esc(baselines.throughWeek) + ').</p>';
    if (!list.length) h += '<div class="card empty">No value spots in this game. The sim is close to everyone\u2019s usual numbers.</div>';
    list.forEach(function (x) {
      var r = x.r, pct = Math.round((x.ratio - 1) * 100);
      var extra = '<div class="mk-usual"><span>Season avg <b>' + (Math.round(x.u.avg * 10) / 10) + '</b></span><span class="mk-up">Sim +' + pct + '% vs usual</span></div>';
      h += '<div class="card mk-card">' + playerHead(c, r) + statRow(r, c, extra) + '</div>';
    });
    return h;
  }

  function anytimeTd(c) {
    var rows = c.results.rows.filter(function (r) { return r.stat === "anytime_td"; });
    if (!rows.length) return '<div class="card empty">Touchdown projections aren\'t available for this game.</div>';
    var val = function (r) { return r.mean != null ? r.mean : r.median; };
    rows.sort(function (a, b) { return val(b) - val(a); });
    rows = rows.filter(function (r) { return val(r) > 0.05; }).slice(0, 12);
    var h = '<p class="mk-note">Top anytime-TD projections: average touchdowns per game across the 50,000 simulations.</p>';
    rows.forEach(function (r, i) {
      h += '<div class="card mk-card mk-td"><span class="mk-rank">' + (i + 1) + '</span><div class="mk-td-body">' + playerHead(c, r) + '</div><div class="mk-proj"><small>Proj TDs</small><strong>' + val(r).toFixed(2) + '</strong></div></div>';
    });
    return h;
  }

  function render(c) {
    ctx = c;
    var E = c.E, g = c.game(), h = "", screen = c.screen;
    if (screen === "games") {
      h = '<div class="mk-title-row"><div><div class="mk-kicker">WEEK ' + c.esc(c.data.week) + '</div><h1>Pick a game</h1></div><span class="mk-count">' + c.data.games.length + ' games</span></div>';
      h += trackBlock(c.esc, false);
      var nowMs = Date.now();
      if (c.NFLBoard.weekState(c.data, nowMs) === "over") h += '<div class="card week-over" role="status"><strong>Week ' + c.esc(c.data.week) + ' is done.</strong> Next week\u2019s games show up here on their own once they are posted.</div>';
      h += '<div class="mk-kicker mk-sec">KICKOFFS \u00b7 CENTRAL TIME</div><div class="games-grid mk-games">';
      h += c.NFLBoard.orderGames(c.data, nowMs).map(function (v) {
        var st = c.NFLBoard.gameState(v, nowMs);
        var tag = st === "played" ? ' <span class="gstate">Played</span>' : st === "live" ? ' <span class="gstate live">In progress</span>' : "";
        return '<div class="card selectable mk-game ' + (v.id === c.gameId ? "selected" : "") + " " + (st === "played" ? "played" : "") + '" data-game="' + c.esc(v.id) + '" role="button" tabindex="0"><div class="mk-game-main"><div class="mk-game-teams"><span class="team">' + c.esc(v.away) + '</span><span class="at">@</span><span class="team">' + c.esc(v.home) + '</span></div><div class="mk-game-sub">' + c.matchShort(v) + ' \u00b7 ' + c.esc(v.kickoffCT) + tag + '</div></div><span class="chev">\u203A</span></div>';
      }).join("") + '</div>';
    } else if (screen === "run") {
      var skillSort = function (a, b) { return ["QB", "RB", "WR", "TE"].indexOf(a.pos) - ["QB", "RB", "WR", "TE"].indexOf(b.pos) || a.name.localeCompare(b.name); };
      var outs = c.players().filter(function (p) { return !c.active(p); }).sort(skillSort);
      var gtd = c.players().filter(function (p) { return c.active(p) && c.liveTag(p); }).sort(skillSort);
      h = '<div class="mk-kicker">WEEK ' + c.esc(c.data.week) + ' \u00b7 ' + c.esc(g.kickoffCT) + '</div><h1 class="mk-match"><span class="match-title">' + c.matchLine() + '</span></h1>';
      if (c.liveMeta && c.liveMeta.at) h += '<div class="live-stamp">' + c.esc(c.NFLLive.formatUpdatedCT(c.liveMeta.at)) + '</div>';
      h += '<div class="card mk-card"><h3>Starting quarterbacks</h3>' + [g.away, g.home].map(function (t) {
        var qbs = g.teams[t].players.filter(function (p) { return p.pos === "QB"; });
        var cur = qbs.find(c.starter) || qbs.find(c.active) || qbs[0];
        return '<div class="qbrow"><div class="qblabel">' + c.esc(c.teamName(t)) + ' <span>' + c.esc(t) + '</span></div><select data-starter-team="' + c.esc(t) + '">' + qbs.map(function (p) { return '<option value="' + c.esc(p.id) + '" ' + (cur && cur.id === p.id ? "selected" : "") + '>' + c.esc(c.qbLabel(p)) + '</option>'; }).join("") + '</select></div>';
      }).join("") + '</div>';
      h += '<details class="card mk-card mk-more mk-roster"><summary>Injuries &amp; roster <small>' + outs.length + ' out' + (gtd.length ? ' \u00b7 ' + gtd.length + ' game-time decision' + (gtd.length > 1 ? "s" : "") : "") + '</small></summary>';
      if (gtd.length) h += '<h3>Game-time decisions</h3><div class="outs">' + gtd.map(function (p) { return '<span class="chip">' + c.esc(p.name) + ' <span>\u00b7 ' + c.esc(p.pos) + '</span>' + c.statusBadge(c.liveTag(p)) + '</span>'; }).join("") + '</div>';
      h += '<h3>Who\'s out</h3>' + (outs.length ? '<div class="outs">' + outs.map(function (p) { return '<span class="chip">' + c.esc(p.name) + ' <span>\u00b7 ' + c.esc(p.pos) + '</span></span>'; }).join("") + '</div>' : '<p class="tiny">Nobody listed as out.</p>');
      h += '</details>';
      h += '' + presetBar();
      h += '<div class="run-cta">' + c.btn(c.busy ? 'Running 50,000 sims\u2026 ' + c.pct + '%' : "Run 50,000 simulations", "simulate", "full", c.busy ? "disabled" : "");
      if (c.busy) h += '<div class="progress"><div style="width:' + c.pct + '%"></div></div>' + c.btn("Cancel", "cancel", "full ghost");
      if (c.results && !c.busy) h += c.btn("See the stats \u2192", "goBoard", "full secondary");
      h += '</div>';
    } else {
      h = '<div class="mk-kicker">' + c.esc(g.away) + ' @ ' + c.esc(g.home) + '</div><h1 class="mk-match">' + (c.results ? c.esc((PRESETS.filter(function (p) { return p.id === preset; })[0] || {}).label || "Player stats") : "Player stats") + '</h1>';
      if (!c.results) h += '<div class="card empty">Run a simulation to see projections, a safe line, and a likely range for each player.</div>' + c.btn("Go to this game", "goRun");
      else {
        if (c.stale) h += '<div class="info warning">The roster changed after this board was built. Run the simulation again to update these numbers.</div>';
        h += presetBar();
        var rows = c.results.rows;
        if (preset === "high") h += highConfidence(c);
        else if (preset === "value") h += valueSpots(c);
        else if (preset === "td") h += anytimeTd(c);
        else if (preset === "qb" || preset === "rb" || preset === "def") h += fullBoard(c, preset === "qb" ? "QB" : preset === "rb" ? "RB" : "DEF");
        else if (preset === "rec") {
          var f = c.posFilter === "TE" ? "TE" : "WR";
          h += posChips(["WR", "TE"], f, false) + fullBoard(c, f);
        } else {
          var chips = ["QB", "RB", "WR", "TE", "DEF"], pf = c.posFilter;
          if (chips.indexOf(pf) < 0) pf = c.defaultPos(rows);
          h += posChips(chips, pf, false) + fullBoard(c, pf);
        }
        h += '<div class="info">These are projections, not guarantees.</div>';
      }
    }
    h += '<p class="build-ver">Simulator NFL ' + c.APP_VERSION + (typeof Android === "undefined" && !/SimulatorNFLApp/.test(navigator.userAgent) ? ' \u00b7 <a class="get-app" href="/android/SimulatorNFL.apk">Get the Android app</a>' : "") + '</p>';
    E("app").innerHTML = h;
    c.syncChrome();
  }

  document.addEventListener("click", function (e) {
    if (!enabled || !ctx) return;
    var b = e.target.closest && e.target.closest("[data-mk-preset],[data-mk-pos]");
    if (!b) return;
    e.preventDefault();
    if (b.dataset.mkPos) { highPos = b.dataset.mkPos; }
    else {
      preset = b.dataset.mkPreset;
      if (preset === "high") highPos = "ALL";
      if (preset === "rec") ctx.setPos("WR");
    }
    if (ctx.screen === "board" || ctx.screen === "run") ctx.render();
    if (ctx.screen === "board") window.scrollTo(0, 0);
  });

  window.NFLMakeover = {
    on: function () { return enabled; },
    render: render,
    preset: function () { return preset; }
  };
})();
