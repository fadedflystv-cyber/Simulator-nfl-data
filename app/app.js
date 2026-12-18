globalThis.NFL_BOARD_CONFIG = { "sources": ["https://simulatornfl.pages.dev/board.json", "https://raw.githubusercontent.com/fadedflystv-cyber/Simulator-nfl-data/main/board.json", "https://raw.githubusercontent.com/fadedflystv-cyber/simulator-nfl-data/main/board.json", "https://cdn.jsdelivr.net/gh/fadedflystv-cyber/Simulator-nfl-data@main/board.json", "https://cdn.jsdelivr.net/gh/fadedflystv-cyber/simulator-nfl-data@main/board.json", "https://simulator-nfl.netlify.app/board.json"], "enabled": true };
(function(root) {
  const TEAM = { JAC: "JAX", WSH: "WAS", LAR: "LA", ARZ: "ARI", SD: "LAC", OAK: "LV", STL: "LA", GNB: "GB", KAN: "KC", NWE: "NE", NOR: "NO", SFO: "SF", TAM: "TB", LVR: "LV", PHX: "ARI" };
  const ESPN_TEAMS = { 1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET", 9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LA", 15: "MIA", 16: "MIN", 17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC", 25: "SF", 26: "SEA", 27: "TB", 28: "WAS", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU" };
  const espnTeamAbbr = (id) => ESPN_TEAMS[String(id)] || "";
  const normTeam = (t) => {
    if (!t) return t;
    t = String(t).toUpperCase();
    return TEAM[t] || t;
  };
  const normName = (s) => String(s || "").toLowerCase().replace(/\./g, "").replace(/[’']/g, "").replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "").replace(/[^a-z0-9]/g, "").trim();
  const PRI = { roster: 1, injury: 2, official: 3 };
  function parseCsv(text) {
    const rows = [];
    let i = 0, field = "", row = [], q = false;
    if (!text) return [];
    if (text.charCodeAt(0) === 65279) text = text.slice(1);
    while (i < text.length) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else q = false;
        } else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else field += c;
      i++;
    }
    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }
    if (!rows.length) return [];
    const headers = rows[0];
    return rows.slice(1).map((r) => {
      const o = {};
      headers.forEach((h, i2) => {
        var _a;
        return o[h] = (_a = r[i2]) != null ? _a : "";
      });
      return o;
    });
  }
  function espnAthleteId(athlete) {
    if (!athlete) return "";
    if (athlete.id) return String(athlete.id);
    const links = athlete.links || [];
    for (const L of Array.isArray(links) ? links : []) {
      const href = L.href || L;
      const m = String(href).match(/\/id\/(\d+)/);
      if (m) return m[1];
    }
    return "";
  }
  function officialInactiveComment(comment) {
    return /^inactive[.!?]?$/i.test(String(comment || "").trim());
  }
  function normInjuryStatus(status) {
    return String(status || "").toLowerCase().replace(/[_-]+/g, " ").trim();
  }
  function injuryIsOut(status) {
    const s = normInjuryStatus(status);
    return s === "out" || s === "injured reserve" || s === "ir" || s === "pup" || s === "physically unable to perform" || s === "non football injury" || s === "nfi" || s === "suspended" || s === "inactive" || s === "reserve/pup" || s === "reserve/nfi" || s === "reserve/sus" || s === "reserve/ir" || s === "reserve ir" || s === "reserve pup" || s === "reserve nfi";
  }
  function injuryTag(status) {
    const s = normInjuryStatus(status);
    if (s === "doubtful" || s === "d") return "Doubtful";
    if (s === "questionable" || s === "q") return "Questionable";
    return "";
  }
  function rosterRowIsOut(row) {
    const st = String(row.status || "").toUpperCase();
    const abbr = String(row.status_description_abbr || row.statusAbbr || "").toUpperCase();
    if (["RES", "INA", "RET", "CUT", "EXE", "TRD", "TRT", "DEV"].includes(st)) return true;
    if (/^(I01|I02|R01|R02|R04|R05|R40|R48|R49|P01|P02|P03|P06|P07)/.test(abbr)) return true;
    return false;
  }
  function setEntry(map, id, patch, pri) {
    if (!id) return;
    const cur = map[id];
    if (cur && (cur.pri || 0) > pri) {
      if (patch.team && !cur.team) cur.team = normTeam(patch.team);
      if (patch.espnId && !cur.espnId) cur.espnId = patch.espnId;
      return;
    }
    if (cur && cur.out && !patch.out && (cur.pri || 0) >= pri) {
      const curSrc = String(cur.source || "");
      const newSrc = String(patch.source || "");
      const staleInjury = !cur.rosterOut && curSrc.indexOf("nflverse-injuries") >= 0 && newSrc.indexOf("espn") === 0;
      if (!staleInjury) {
        if (patch.team && !cur.team) cur.team = normTeam(patch.team);
        return;
      }
    }
    const next = Object.assign({}, cur, patch, { pri });
    if (next.team) next.team = normTeam(next.team);
    if (next.out) next.tag = "";
    else if (!next.tag) next.tag = "";
    map[id] = next;
  }
  function latestRosterRows(rows, week) {
    if (!rows || !rows.length) return [];
    let w = week != null ? Number(week) : 0;
    const weeks = rows.map((r) => Number(r.week || 0)).filter((n) => n > 0);
    if (!w && weeks.length) w = Math.max.apply(null, weeks);
    const atWeek = rows.filter((r) => Number(r.week || 0) === w);
    return atWeek.length ? atWeek : rows;
  }
  function addNflverseRoster(map, rows, week) {
    const latest = latestRosterRows(rows, week);
    let n = 0;
    for (const r of latest) {
      const id = r.gsis_id || r.gsisId;
      if (!id) continue;
      const out = rosterRowIsOut(r);
      setEntry(map, id, {
        team: r.team,
        name: r.full_name || r.football_name,
        pos: r.position || r.depth_chart_position,
        espnId: r.espn_id || "",
        sleeperId: r.sleeper_id || "",
        out,
        rosterOut: !!out,
        reason: out ? "Roster: " + (r.status_description_abbr || r.status || "unavailable") : "On roster",
        status: r.status,
        source: "nflverse-roster"
      }, out ? PRI.injury : PRI.roster);
      n++;
    }
    return n;
  }
  function addNflverseInjuries(map, rows, week) {
    if (!rows || !rows.length) return 0;
    const weeks = rows.map((r) => Number(r.week || 0)).filter((n2) => n2 > 0);
    const w = week != null ? Number(week) : weeks.length ? Math.max.apply(null, weeks) : 0;
    const have = rows.some((r) => Number(r.week || 0) === w);
    const use = have ? w : weeks.length ? Math.max.apply(null, weeks) : 0;
    let n = 0;
    for (const r of rows) {
      if (use && Number(r.week || 0) !== use) continue;
      const id = r.gsis_id;
      if (!id) continue;
      const st = r.report_status || "";
      const out = injuryIsOut(st);
      const tag = injuryTag(st);
      if (!out && !tag) continue;
      setEntry(map, id, {
        team: r.team,
        name: r.full_name,
        pos: r.position,
        out: !!out,
        tag: out ? "" : tag,
        reason: st + (r.report_primary_injury ? " \xB7 " + r.report_primary_injury : ""),
        status: st,
        source: "nflverse-injuries"
      }, PRI.injury);
      n++;
    }
    return n;
  }
  function addEspnInjuries(map, json, nameIndex) {
    let n = 0;
    const teams = json && json.injuries || [];
    for (const tm of teams) {
      const team = normTeam(tm.displayName && tm.team && tm.team.abbreviation || tm.displayName);
      for (const r of tm.injuries || []) {
        const a = r.athlete || {};
        const teamAbbr = normTeam(a.team && a.team.abbreviation || team);
        const espnId = espnAthleteId(a);
        const name = a.displayName || ((a.firstName || "") + " " + (a.lastName || "")).trim();
        const official = officialInactiveComment(r.shortComment);
        const out = official || injuryIsOut(r.status);
        const tag = !out && injuryTag(r.status) || "";
        if (!out && !tag && normInjuryStatus(r.status) !== "active") continue;
        const reason = official ? "Official inactive" : (tag || r.status || "Active") + (r.details && r.details.type ? " \xB7 " + r.details.type : "");
        const patch = { team: teamAbbr, name, espnId, out: !!out, tag: out ? "" : tag, reason, status: official ? "Inactive" : r.status || "", source: official ? "espn-official" : "espn-injuries" };
        const pri = official ? PRI.official : PRI.injury;
        const id = nameIndex && nameIndex.get(normTeam(teamAbbr) + "|" + normName(name)) || null;
        const key = id || (espnId ? "espn:" + espnId : null);
        if (!key) {
          if (name && teamAbbr) setEntry(map, "name:" + normTeam(teamAbbr) + "|" + normName(name), patch, pri);
          n++;
          continue;
        }
        setEntry(map, key, patch, pri);
        n++;
      }
    }
    return n;
  }
  function addEspnTeamRoster(map, json, nameIndex) {
    let n = 0;
    const teamAbbr = normTeam(json && json.team && (json.team.abbreviation || json.team.abbrev));
    const groups = json && json.athletes || [];
    for (const grp of groups) {
      for (const p of grp.items || []) {
        const pos = p.position && p.position.abbreviation || "";
        const name = p.displayName || p.fullName || "";
        const espnId = String(p.id || "");
        const st = p.status && (p.status.name || p.status.abbreviation || p.status.type) || "";
        const inj = p.injuries && p.injuries[0] && p.injuries[0].status || "";
        const ps = String(st).toLowerCase();
        const practice = /practice/.test(ps);
        const official = officialInactiveComment(p.injuries && p.injuries[0] && p.injuries[0].shortComment || "");
        const out = official || practice || injuryIsOut(inj);
        const tag = !out && injuryTag(inj) || "";
        const id = nameIndex && nameIndex.get(normTeam(teamAbbr) + "|" + normName(name)) || null;
        const key = id || (espnId ? "espn:" + espnId : null);
        if (!key) continue;
        const reason = official ? "Official inactive" : out ? injuryIsOut(inj) ? inj : practice ? "Practice squad" : "Out" : tag || "On roster";
        setEntry(map, key, {
          team: teamAbbr,
          name,
          pos,
          espnId,
          out,
          tag: out ? "" : tag,
          reason,
          status: official ? "Inactive" : inj || st,
          source: official ? "espn-official" : "espn-roster"
        }, official ? PRI.official : out || tag ? PRI.injury : PRI.roster);
        n++;
      }
    }
    return n;
  }
  function addOfficialDidNotPlay(map, entries, teamAbbr, nameIndex) {
    let n = 0;
    for (const e of entries || []) {
      if (e.didNotPlay !== true) continue;
      const name = e.displayName || "";
      const espnId = String(e.playerId || espnAthleteId(e.athlete) || "");
      const id = nameIndex && (nameIndex.get(normTeam(teamAbbr) + "|" + normName(name)) || nameIndex.get("espn:" + espnId)) || null;
      const key = id || (espnId ? "espn:" + espnId : "name:" + normTeam(teamAbbr) + "|" + normName(name));
      setEntry(map, key, {
        team: teamAbbr,
        name,
        espnId,
        out: true,
        tag: "",
        reason: "Official inactive",
        status: "Inactive",
        source: "espn-gameroster"
      }, PRI.official);
      n++;
    }
    return n;
  }
  function addSleeper(map, players2, nameIndex) {
    let n = 0;
    if (!players2 || typeof players2 !== "object") return 0;
    const list = Array.isArray(players2) ? players2 : Object.keys(players2).map((k) => players2[k]);
    for (const p of list) {
      if (!p) continue;
      const team = normTeam(p.team);
      if (!team) continue;
      const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || p.full_name || "";
      const gsis = p.gsis_id || p.gsisId || "";
      const espnId = p.espn_id ? String(p.espn_id) : "";
      const st = p.status || "";
      const inj = p.injury_status || "";
      const rosterOut = /injured reserve|practice squad|inactive|cut|retired|suspended/i.test(st);
      const out = injuryIsOut(st) || injuryIsOut(inj) || rosterOut;
      const tag = !out && (injuryTag(inj) || injuryTag(st)) || "";
      const id = gsis || nameIndex && nameIndex.get(team + "|" + normName(name)) || null;
      const key = id || (espnId ? "espn:" + espnId : null);
      if (!key) continue;
      setEntry(map, key, {
        team,
        name,
        pos: p.position || p.fantasy_positions && p.fantasy_positions[0],
        espnId,
        sleeperId: p.player_id,
        out,
        rosterOut: !!rosterOut,
        tag: out ? "" : tag,
        reason: out ? inj || st || "Unavailable" : tag || "On roster",
        status: inj || st,
        source: "sleeper"
      }, out || tag ? PRI.injury : PRI.roster);
      n++;
    }
    return n;
  }
  function buildNameIndex(bundlePlayers) {
    const idx = /* @__PURE__ */ new Map();
    for (const p of bundlePlayers || []) {
      if (p.id && p.team && p.name) idx.set(normTeam(p.team) + "|" + normName(p.name), p.id);
      if (p.espnId) idx.set("espn:" + String(p.espnId), p.id);
    }
    return idx;
  }
  function resolveTempKeys(map, nameIndex) {
    for (const key of Object.keys(map)) {
      if (!key.startsWith("name:") && !key.startsWith("espn:")) continue;
      const e = map[key];
      let id = null;
      if (key.startsWith("espn:")) id = nameIndex.get(key);
      if (!id && e.team && e.name) id = nameIndex.get(normTeam(e.team) + "|" + normName(e.name));
      if (!id && e.espnId) id = nameIndex.get("espn:" + e.espnId);
      if (id) {
        setEntry(map, id, e, e.pri || PRI.injury);
        delete map[key];
      }
    }
  }
  function buildOverlay(input) {
    const map = {};
    const nameIndex = input.nameIndex || buildNameIndex(input.bundlePlayers || []);
    const week = input.week, notes = [];
    if (input.rosterRows && input.rosterRows.length) {
      notes.push("nflverse-roster:" + addNflverseRoster(map, input.rosterRows, week));
    }
    if (input.sleeperPlayers) {
      notes.push("sleeper:" + addSleeper(map, input.sleeperPlayers, nameIndex));
    }
    if (input.injuryRows && input.injuryRows.length) {
      notes.push("nflverse-injuries:" + addNflverseInjuries(map, input.injuryRows, week));
    }
    if (input.espnTeamRosters) {
      let n = 0;
      for (const ros of input.espnTeamRosters) n += addEspnTeamRoster(map, ros, nameIndex);
      notes.push("espn-roster:" + n);
    }
    if (input.espnInjuries) {
      notes.push("espn-injuries:" + addEspnInjuries(map, input.espnInjuries, nameIndex));
    }
    if (input.didNotPlay) {
      let n = 0;
      for (const block of input.didNotPlay) n += addOfficialDidNotPlay(map, block.entries, block.team, nameIndex);
      notes.push("espn-official:" + n);
      if (n > 0) {
        const teams = new Set(input.didNotPlay.map((b) => normTeam(b.team)).filter(Boolean));
        for (const id of Object.keys(map)) {
          const e = map[id];
          if (!e || e.out || !e.tag) continue;
          if (teams.has(normTeam(e.team))) {
            e.tag = "";
            e.reason = "Active";
          }
        }
      }
    }
    resolveTempKeys(map, nameIndex);
    return { overlay: map, notes };
  }
  function bundlePlayersFromData(data2) {
    const out = [];
    if (!data2 || !data2.games) return out;
    for (const g of data2.games) {
      for (const t of Object.keys(g.teams || {})) {
        for (const p of g.teams[t].players || []) out.push(p);
      }
    }
    return out;
  }
  function bundleIndex(data2) {
    const idx = {};
    for (const p of bundlePlayersFromData(data2)) {
      if (p.id && !idx[p.id]) idx[p.id] = p;
    }
    return idx;
  }
  function applyLiveToGame(game2, overlay, index) {
    const clone = JSON.parse(JSON.stringify(game2));
    const teams = [clone.away, clone.home];
    const used = /* @__PURE__ */ new Set();
    if (!clone.teams) clone.teams = {};
    for (const t of teams) {
      if (!clone.teams[t]) clone.teams[t] = { players: [] };
      const list = clone.teams[t].players || (clone.teams[t].players = []);
      for (const p of list) {
        const o = overlay[p.id] || p.espnId && overlay["espn:" + p.espnId];
        if (!o) continue;
        used.add(p.id);
        const liveTeam = o.team ? normTeam(o.team) : t;
        if (liveTeam !== t) {
          p.active = false;
          p.liveReason = "Moved to " + liveTeam;
          p.liveTag = "";
        } else if (o.out) {
          p.active = false;
          p.liveReason = o.reason || o.status || "Out";
          p.liveTag = "";
        } else {
          p.active = true;
          p.liveReason = o.reason || "Active";
          p.liveTag = o.tag || "";
        }
      }
      for (const id of Object.keys(overlay)) {
        const o = overlay[id];
        if (!o || !o.team || normTeam(o.team) !== t || o.out) continue;
        if (id.startsWith("name:") || id.startsWith("espn:")) continue;
        if (list.some((p) => p.id === id)) continue;
        const src = index[id];
        if (!src) continue;
        const np = JSON.parse(JSON.stringify(src));
        np.team = t;
        np.active = true;
        np.starter = false;
        np.liveReason = o.reason || "Added from live roster";
        np.liveTag = o.tag || "";
        list.push(np);
      }
    }
    return clone;
  }
  function formatUpdatedCT(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }).format(d);
    return "Updated " + parts;
  }
  function diffOverlay(prev, next, bundle) {
    const changes = [];
    const ids = /* @__PURE__ */ new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
    const byId = {};
    for (const p of bundle || []) byId[p.id] = p;
    for (const id of ids) {
      if (id.startsWith("name:") || id.startsWith("espn:")) continue;
      const a = prev && prev[id], b = next && next[id];
      const wasOut = !!(a && a.out), nowOut = !!(b && b.out);
      const wasTeam = a && a.team, nowTeam = b && b.team;
      const name = b && b.name || a && a.name || byId[id] && byId[id].name || id;
      const team = nowTeam || wasTeam || byId[id] && byId[id].team || "";
      const pos = b && b.pos || byId[id] && byId[id].pos || "";
      if (wasOut !== nowOut || wasTeam && nowTeam && normTeam(wasTeam) !== normTeam(nowTeam)) {
        changes.push({ id, name, team, pos, from: a ? { out: wasOut, team: wasTeam, reason: a.reason } : null, to: b ? { out: nowOut, team: nowTeam, reason: b.reason, source: b.source } : null });
      }
    }
    return changes;
  }
  const urls = {
    espnInjuries: "https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries?limit=2000",
    espnTeamRoster: (id) => "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/" + id + "/roster",
    espnGameRoster: (eventId, teamId) => "https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/" + eventId + "/competitions/" + eventId + "/competitors/" + teamId + "/roster?limit=200",
    nflverseRoster: (year) => "https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_" + year + ".csv",
    nflverseInjuries: (year) => "https://github.com/nflverse/nflverse-data/releases/download/injuries/injuries_" + year + ".csv",
    sleeper: "https://api.sleeper.app/v1/players/nfl"
  };
  const api = { normTeam, normName, parseCsv, espnAthleteId, officialInactiveComment, injuryIsOut, injuryTag, rosterRowIsOut, latestRosterRows, buildNameIndex, buildOverlay, bundlePlayersFromData, bundleIndex, applyLiveToGame, formatUpdatedCT, diffOverlay, urls, PRI, espnTeamAbbr };
  root.NFLLive = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
(function(root) {
  const GAME_LENGTH_MS = 4 * 36e5;
  const cfg = root.NFL_BOARD_CONFIG || {};
  const DEFAULT_SOURCES = ["https://simulatornfl.pages.dev/board.json", "https://raw.githubusercontent.com/fadedflystv-cyber/Simulator-nfl-data/main/board.json", "https://raw.githubusercontent.com/fadedflystv-cyber/simulator-nfl-data/main/board.json", "https://cdn.jsdelivr.net/gh/fadedflystv-cyber/Simulator-nfl-data@main/board.json", "https://cdn.jsdelivr.net/gh/fadedflystv-cyber/simulator-nfl-data@main/board.json", "https://simulator-nfl.netlify.app/board.json"];
  const sources = Array.isArray(cfg.sources) && cfg.sources.length ? cfg.sources.slice() : DEFAULT_SOURCES.slice();
  const enabled = cfg.enabled !== false;
  const CHECK_EVERY_MS = cfg.checkEveryMs || 3 * 36e5;
  const t = (s) => {
    const v = Date.parse(s);
    return Number.isFinite(v) ? v : NaN;
  };
  const kickoffs = (d) => (d && d.games || []).map((g) => t(g.kickoff)).filter(Number.isFinite).sort((a, b) => a - b);
  const created = (d) => {
    const v = t(d && d.createdCT);
    return Number.isFinite(v) ? v : 0;
  };
  function isUsableBoard(d) {
    return !!(d && Array.isArray(d.games) && d.games.length && Number(d.season) >= 2026 && Number(d.week) >= 1 && Number(d.week) <= 22);
  }
  function rank(b) {
    return [Number(b && b.season) || 0, Number(b && b.week) || 0, created(b)];
  }
  function isNewer(a, b) {
    if (!a) return false;
    if (!b) return true;
    if (a.version && b.version && a.version === b.version) return false;
    const ra = rank(a), rb = rank(b);
    for (let i = 0; i < 3; i++) {
      if (ra[i] !== rb[i]) return ra[i] > rb[i];
    }
    return false;
  }
  function gameState(g, now) {
    const k = t(g.kickoff);
    if (!Number.isFinite(k)) return "upcoming";
    if (now < k) return "upcoming";
    if (now < k + GAME_LENGTH_MS) return "live";
    return "played";
  }
  function weekState(d, now) {
    const ks = kickoffs(d);
    if (!ks.length) return "over";
    if (now < ks[0]) return "upcoming";
    if (now >= ks[ks.length - 1] + GAME_LENGTH_MS) return "over";
    return "inprogress";
  }
  function orderGames(d, now) {
    const gs = (d && d.games || []).map((g, i) => ({ g, i, s: gameState(g, now), k: t(g.kickoff) }));
    const w = (x) => x.s === "played" ? 1 : 0;
    gs.sort((a, b) => w(a) - w(b) || (a.k || 0) - (b.k || 0) || a.i - b.i);
    return gs.map((x) => x.g);
  }
  function pickDefaultGame(d, now) {
    const gs = d && d.games || [];
    if (!gs.length) return null;
    const live = gs.filter((g) => gameState(g, now) === "live").sort((a, b) => t(a.kickoff) - t(b.kickoff));
    const up = gs.filter((g) => gameState(g, now) === "upcoming").sort((a, b) => t(a.kickoff) - t(b.kickoff));
    return (up[0] || live[0] || gs[0]).id;
  }
  function selectBoard(boards, now) {
    const list = (boards || []).filter((b) => b && b.games && b.games.length);
    if (!list.length) return null;
    const live = list.filter((b) => weekState(b, now) !== "over");
    if (live.length) {
      live.sort((a, b) => {
        const ra = rank(a), rb = rank(b);
        return ra[0] - rb[0] || ra[1] - rb[1] || rb[2] - ra[2];
      });
      const wk = live[0];
      const same = live.filter((b) => b.season === wk.season && b.week === wk.week).sort((a, b) => created(b) - created(a));
      return same[0];
    }
    return list.slice().sort((a, b) => {
      const ra = rank(a), rb = rank(b);
      for (let i = 0; i < 3; i++) if (ra[i] !== rb[i]) return rb[i] - ra[i];
      return 0;
    })[0];
  }
  function parseManifest(text, manifestUrl) {
    const m = typeof text === "string" ? JSON.parse(text) : text;
    if (!m || m.schema !== 1 || !m.data || !m.model) throw Error("bad board manifest");
    if (!(Number(m.season) >= 2026) || !(Number(m.week) >= 1 && Number(m.week) <= 22)) throw Error("bad board week");
    const hex2 = /^[a-f0-9]{64}$/i;
    const out = { schema: 1, season: Number(m.season), week: Number(m.week), version: String(m.data.version || ""), createdCT: m.createdCT || "", firstKickoff: m.firstKickoff || "", lastKickoff: m.lastKickoff || "" };
    for (const k of ["data", "model"]) {
      const e = m[k];
      if (!e.url || !hex2.test(e.sha256 || "") || !e.version) throw Error("bad board entry " + k);
      let url = String(e.url);
      try {
        url = new URL(url, manifestUrl).toString();
      } catch (_) {
      }
      if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) throw Error("board url must be https");
      out[k] = { url, sha256: String(e.sha256).toLowerCase(), version: String(e.version) };
    }
    return out;
  }
  function shouldCheck(lastCheck, d, now) {
    if (!enabled) return false;
    if (!lastCheck) return true;
    const gap = now - lastCheck;
    if (weekState(d, now) === "over") return gap >= 30 * 6e4;
    return gap >= CHECK_EVERY_MS;
  }
  const api = { GAME_LENGTH_MS, sources, enabled, CHECK_EVERY_MS, isUsableBoard, isNewer, gameState, weekState, orderGames, pickDefaultGame, selectBoard, parseManifest, shouldCheck, rank };
  root.NFLBoard = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
"use strict";
let data, model, workerBlobUrl, screen = "games", gameId, mode = 5e4 /* 2026-12-18 CT NFL SN-92: 50,000 sims per game (was 10,000) */, results = null, runMs = 0, busy = false, pct = 0, worker, stale = false, posFilter = "WR", pendingCapture = null, pendingScreen = null;
const E = (id) => document.getElementById(id), esc = (s) => String(s != null ? s : "").replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x]), get = (k, d) => {
  var _a;
  try {
    return (_a = JSON.parse(localStorage.getItem(k))) != null ? _a : d;
  } catch (e) {
    return d;
  }
}, save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let overrides = get("overrides", {}), reports = get("reports", {}), lastPull = get("lastPull", null), qbOverrides = get("qbOverrides", {}), liveOverlay = get("liveOverlay", {}), liveMeta = get("liveMeta", null), requests = /* @__PURE__ */ new Map(), seq = 0, gameCache = null, gameCacheKey = "", pullBusy = false;
const APP_VERSION = "1.0.0";
const labels = { targets: "Targets", receptions: "Receptions", rec_yds: "Receiving Yards", rush_att: "Carries", rush_yds: "Rushing Yards", rush_rec_yds: "Rushing + Receiving Yards", pass_att: "Pass Attempts", completions: "Completions", pass_yds: "Passing Yards", solo_tackles: "Solo Tackles", assist_tackles: "Assisted Tackles", combined_tackles: "Total Tackles" };
const tierLabel = { Tight: "High", Medium: "Medium", Wide: "Low", Unrated: "Not rated" };
const tierClass = { Tight: "High", Medium: "Medium", Wide: "Low", Unrated: "Unrated" };
const teamNames = { ARI: "Arizona", ATL: "Atlanta", BAL: "Baltimore", BUF: "Buffalo", CAR: "Carolina", CHI: "Chicago", CIN: "Cincinnati", CLE: "Cleveland", DAL: "Dallas", DEN: "Denver", DET: "Detroit", GB: "Green Bay", HOU: "Houston", IND: "Indianapolis", JAX: "Jacksonville", KC: "Kansas City", LA: "Los Angeles Rams", LAR: "Los Angeles Rams", LAC: "Los Angeles Chargers", LV: "Las Vegas", MIA: "Miami", MIN: "Minnesota", NE: "New England", NO: "New Orleans", NYG: "New York Giants", NYJ: "New York Jets", PHI: "Philadelphia", PIT: "Pittsburgh", SEA: "Seattle", SF: "San Francisco", TB: "Tampa Bay", TEN: "Tennessee", WAS: "Washington" };
const tabs = [["games", "\u25EB", "Games"], ["run", "\u25B7", "Simulate"], ["board", "\u2261", "Stats"]];
const teamName = (t) => teamNames[t] || t;
const posChips = [{ id: "QB", label: "QB" }, { id: "RB", label: "RB" }, { id: "WR", label: "WR" }, { id: "TE", label: "TE" }, { id: "DEF", label: "Defense" }];
const statOrder = { QB: ["pass_yds", "completions", "pass_att"], RB: ["rush_yds", "rush_att", "rec_yds", "rush_rec_yds", "receptions", "targets"], WR: ["rec_yds", "receptions", "targets", "rush_yds", "rush_att", "rush_rec_yds"], TE: ["rec_yds", "receptions", "targets", "rush_yds", "rush_att"], DEF: ["combined_tackles", "solo_tackles", "assist_tackles"] };
const primaryStat = { QB: "pass_yds", RB: "rush_yds", WR: "rec_yds", TE: "rec_yds", DEF: "combined_tackles" };
const isDefense = (r) => /^(DEF|DL|LB|DB|S|CB|DT|DE|ILB|OLB|NT|FS|SS|SAF)$/.test(r.pos) || /tackle/i.test(r.stat || "");
const SHOW_TARGETS = false;
function rowsFor(pos, rows) {
  if (!SHOW_TARGETS) rows = rows.filter((r) => r.stat !== "targets");
  return pos === "DEF" ? rows.filter(isDefense) : rows.filter((r) => r.pos === pos);
}
function defaultPos(rows) {
  for (let p of ["WR", "RB", "TE", "QB"]) if (rowsFor(p, rows).length) return p;
  return "DEF";
}
function sortStats(ps, pos) {
  let order = statOrder[pos] || [];
  return ps.slice().sort((a, b) => {
    let ia = order.indexOf(a.stat), ib = order.indexOf(b.stat);
    if (ia < 0) ia = 99;
    if (ib < 0) ib = 99;
    return ia - ib;
  });
}
function playerOrder(ids, rows, pos) {
  let key = primaryStat[pos];
  return ids.slice().sort((a, b) => {
    let sa = rows.find((r) => r.id === a && r.stat === key), sb = rows.find((r) => r.id === b && r.stat === key);
    return (sb ? sb.median : -1) - (sa ? sa.median : -1) || (rows.find((r) => r.id === a) || { name: "" }).name.localeCompare((rows.find((r) => r.id === b) || { name: "" }).name);
  });
}
const rawGame = () => data.games.find((g) => g.id === gameId) || data.games[0];
function game() {
  if (!data) return { away: "", home: "", teams: {}, kickoff: null, kickoffCT: "" };
  const raw = rawGame();
  const key = raw.id + "|" + (liveMeta && liveMeta.at || "") + "|" + Object.keys(overrides).length;
  if (gameCache && gameCacheKey === key) return gameCache;
  const idx = NFLLive.bundleIndex(data);
  gameCache = NFLLive.applyLiveToGame(raw, liveOverlay || {}, idx);
  gameCacheKey = key;
  return gameCache;
}
const players = () => [].concat(...Object.values(game().teams).map((t) => t.players)), active = (p) => overrides[p.id] !== void 0 ? overrides[p.id] : p.active;
function liveTag(p) {
  if (!p) return "";
  if (p.liveTag === "Doubtful" || p.liveTag === "Questionable") return p.liveTag;
  return "";
}
function liveTagFor(id) {
  return liveTag(players().find((p) => p.id === id));
}
function statusBadge(tag) {
  if (!tag) return "";
  return ' <span class="status-tag ' + tag + '">' + esc(tag) + "</span>";
}
function qbLabel(p) {
  let s = p.name;
  const tag = liveTag(p);
  if (tag) s += " (" + tag + ")";
  else if (!active(p)) s += " (out)";
  return s;
}
const starter = (p) => p.pos === "QB" && (qbOverrides[p.team] ? qbOverrides[p.team] === p.id : p.starter);
const fmt = (x) => Number.isInteger(x) ? String(x) : Number(x).toFixed(1), ct = (t) => new Date(t).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
function toast(text) {
  E("toast").textContent = text;
  E("toast").style.display = "block";
  setTimeout(() => E("toast").style.display = "none", 4500);
}
function btn(text, action, classes = "full", extra = "") {
  return `<button class="${classes}" data-action="${action}" ${extra}>${text}</button>`;
}
function head(kicker, title, sub) {
  return `<div class="eyebrow">${kicker}</div><h1>${title}</h1><p class="sub">${sub}</p>`;
}
function matchLine() {
  let g = game();
  return `${esc(teamName(g.away))} <span class="at">AT</span> ${esc(teamName(g.home))}`;
}
function matchShort(g) {
  return `${esc(teamName(g.away))} at ${esc(teamName(g.home))}`;
}
const SHOW_HISTORY_LINE = false;
function track(r) {
  if (!SHOW_HISTORY_LINE) return "";
  let a = data.accuracy[r.stat + "|" + r.pos];
  if (!a) return "";
  let hits = Math.round(a.pct / 100 * a.n);
  return `<div class="history">Hits within 15% of the real number: ${hits} of ${a.n}</div>`;
}
function render() {
  if (!data) return;
  // 2026-12-18 CT (NFL, SN-92): mobile makeover layout. Off switch: /app/?classic=1 (or MAKEOVER_ENABLED=false in makeover.js).
  if (window.NFLMakeover && NFLMakeover.on()) return NFLMakeover.render({ E, esc, fmt, data, screen, gameId, game, results, busy, pct, stale, posFilter, liveMeta, players, active, starter, liveTag, liveTagFor, statusBadge, qbLabel, btn, matchLine, matchShort, teamName, rowsFor, defaultPos, sortStats, playerOrder, labels, tierLabel, tierClass, primaryStat, isDefense, NFLBoard, NFLLive, APP_VERSION, render, setPos: (p) => { posFilter = p; }, syncChrome });
  document.body.classList.toggle("on-run", screen === "run");
  E("nav").innerHTML = tabs.map(([s, icon, title]) => `<button data-screen="${s}" class="${screen === s ? "active" : ""}"><span>${icon}</span>${title}</button>`).join("");
  const g = game();
  let h = "";
  if (screen === "games") {
    h = head("WEEK " + data.week + "  \xB7  " + data.season, "Pick a game", "Tap a matchup to project it. Everything runs on your phone.");
    h += `<div class="row"><div class="metric"><span class="label">THIS WEEK</span><strong>${data.games.length} <span class="label">games</span></strong></div><div class="metric"><span class="label">STATS THROUGH</span><strong>${(String(data.historyThrough || "").match(/week\s*(\d+)/i) || [])[1] ? "Week " + String(data.historyThrough).match(/week\s*(\d+)/i)[1] : "\u2014"}</strong></div></div><div class="section-label">Kickoffs \xB7 Central Time</div><div class="games-grid">`;
    const nowMs = Date.now(), wkState = NFLBoard.weekState(data, nowMs);
    if (wkState === "over") h = h.replace('<div class="section-label">', '<div class="card week-over" role="status"><strong>Week ' + esc(data.week) + ' is done.</strong> Next week\u2019s games show up here on their own once they are posted. You can still look at this week\u2019s projections below.</div><div class="section-label">');
    h += NFLBoard.orderGames(data, nowMs).map((v) => {
      const st = NFLBoard.gameState(v, nowMs);
      const tag = st === "played" ? ' <span class="gstate">Played</span>' : st === "live" ? ' <span class="gstate live">In progress</span>' : "";
      return `<div class="card selectable ${v.id === gameId ? "selected" : ""} ${st === "played" ? "played" : ""}" data-game="${esc(v.id)}" role="button" tabindex="0"><div class="row"><span class="team">${esc(v.away)}</span><span class="at">@</span><span class="team">${esc(v.home)}</span><span class="chev">\u203A</span></div><div class="match" style="margin-top:12px">${matchShort(v)}</div><div class="kick">${esc(v.kickoffCT)}${tag}</div></div>`;
    }).join("") + "</div>";
  } else if (screen === "run") {
    let skillSort = (a, b) => ["QB", "RB", "WR", "TE"].indexOf(a.pos) - ["QB", "RB", "WR", "TE"].indexOf(b.pos) || a.name.localeCompare(b.name);
    let outs = players().filter((p) => !active(p)).sort(skillSort);
    let gtd = players().filter((p) => active(p) && liveTag(p)).sort(skillSort);
    h = head("WEEK " + data.week, '<span class="match-title">' + matchLine() + "</span>", esc(g.kickoffCT) + (liveMeta && liveMeta.at ? '<div class="live-stamp">' + esc(NFLLive.formatUpdatedCT(liveMeta.at)) + "</div>" : ""));
    h += `<div class="card"><h3>Starting quarterbacks</h3>${[g.away, g.home].map((t) => {
      let qbs = g.teams[t].players.filter((p) => p.pos === "QB");
      let cur = qbs.find(starter) || qbs.find((p) => active(p)) || qbs[0];
      return `<div class="qbrow"><div class="qblabel">${esc(teamName(t))} <span>${esc(t)}</span></div><select data-starter-team="${esc(t)}">${qbs.map((p) => `<option value="${esc(p.id)}" ${cur && cur.id === p.id ? "selected" : ""}>${esc(qbLabel(p))}</option>`).join("")}</select></div>`;
    }).join("")}</div>`;
    h += `<div class="run-cta">` + btn(busy ? `Building projections\u2026 ${pct}%` : "Run Simulation", "simulate", "full", busy ? "disabled" : "");
    if (busy) h += `<div class="progress"><div style="width:${pct}%"></div></div>` + btn("Cancel", "cancel", "full ghost");
    if (results && !busy) h += `<p class="tiny">Finished in ${(runMs / 1e3).toFixed(1)} seconds${stale ? " \xB7 The roster changed. Run it again to update the stats." : ""}</p>` + btn("See the stats \u2192", "goBoard", "full secondary");
    h += "</div>";
    if (gtd.length) h += `<div class="card gtd"><h3>Game-time decisions</h3><div class="outs">${gtd.map((p) => `<span class="chip">${esc(p.name)} <span>\xB7 ${esc(p.pos)}</span>${statusBadge(liveTag(p))}</span>`).join("")}</div></div>`;
    h += `<div class="card"><h3>Who's out</h3>${outs.length ? `<div class="outs">${outs.map((p) => `<span class="chip">${esc(p.name)} <span>\xB7 ${esc(p.pos)}</span></span>`).join("")}</div>` : '<p class="tiny">Nobody listed as out.</p>'}</div>`;
  } else {
    h = head(g.away + "  @  " + g.home, "Player stats", results ? matchShort(g) : "Run a simulation to see player stats.");
    if (!results) h += `<div class="card empty">Pick a game and run a simulation to see projections, a safe line, and a likely range for each player.</div>` + btn("Go to this game", "goRun");
    else {
      if (stale) h += '<div class="info warning">The roster changed after this board was built. Run the simulation again to update these numbers.</div>';
      let rows = results.rows.slice();
      let chips = posChips.slice();
      if (!chips.some((c) => c.id === posFilter)) posFilter = defaultPos(rows);
      h += `<div class="poschips" role="tablist" aria-label="Position">` + chips.map((c) => `<button type="button" role="tab" aria-selected="${posFilter === c.id ? "true" : "false"}" class="poschip${posFilter === c.id ? " on" : ""}" data-pos="${esc(c.id)}">${esc(c.label)}</button>`).join("") + `</div>`;
      if (posFilter === "DEF" && !rowsFor("DEF", rows).length) {
        h += `<div class="card empty">Defensive stats aren't projected for this game.</div>`;
      } else {
        let view = rowsFor(posFilter, rows);
        let ids = [];
        for (let r of view) if (!ids.includes(r.id)) ids.push(r.id);
        ids = playerOrder(ids, view, posFilter);
        for (let id of ids) {
          let ps = sortStats(view.filter((r) => r.id === id), posFilter), first = ps[0];
          h += `<div class="card playercard"><div class="boardhead"><div class="name">${esc(first.name)}${statusBadge(liveTagFor(first.id))} <span class="pill">${esc(first.team)} \xB7 ${esc(first.pos)}</span></div></div>`;
          h += ps.map((r) => `<div class="statblock"><div class="stathead"><div class="statname">${labels[r.stat] || r.stat}</div><span class="pill ${tierClass[r.tier] || ""}">Confidence: ${tierLabel[r.tier] || r.tier}</span></div><div class="boardvalues"><div class="primary"><span class="label">Projection</span><strong>${fmt(r.median)}</strong></div><div><span class="label">Safe Line</span><strong>${fmt(r.line_80)}</strong></div><div><span class="label">Likely Range</span><strong>${fmt(r.low)}\u2013${fmt(r.high)}</strong></div></div>${track(r)}</div>`).join("");
          h += "</div>";
        }
      }
      h += `<div class="info">These are projections, not guarantees.</div>`;
    }
  }
  h += `<p class="build-ver">Simulator NFL ${APP_VERSION}` + (typeof Android === "undefined" && !/SimulatorNFLApp/.test(navigator.userAgent) ? ` \xB7 <a class="get-app" href="/android/SimulatorNFL.apk">Get the Android app</a>` : "") + `</p>`;
  E("app").innerHTML = h;
  syncChrome();
}
function syncChrome() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    let n = document.querySelector("nav");
    let nh = n ? Math.ceil(n.getBoundingClientRect().height) : 96;
    document.documentElement.style.setProperty("--nav-h", nh + "px");
    document.documentElement.style.setProperty("--nav-pad", nh + 8 + "px");
    let c = document.querySelector(".run-cta");
    document.documentElement.style.setProperty("--run-cta-h", c ? Math.ceil(c.getBoundingClientRect().height) + "px" : "0px");
  }));
}
function saveOverrides() {
  save("overrides", overrides);
  if (busy) {
    if (worker) worker.terminate();
    busy = false;
    toast("The roster changed, so the last run was stopped. Start a new run to update the stats.");
  }
  stale = !!results;
}
async function pull(reason) {
  if (pullBusy) return;
  pullBusy = true;
  reason = reason || "auto";
  try {
    let fresh2 = function(key, ms) {
      return mem[key] && now - mem[key].at < ms ? mem[key].text : null;
    }, store2 = function(key, text) {
      mem[key] = { at: now, text };
    };
    var fresh = fresh2, store = store2;
    const L = NFLLive, year = data.season || 2026, week = data.week, bundle = L.bundlePlayersFromData(data);
    const nameIndex = L.buildNameIndex(bundle);
    const input = { week, bundlePlayers: bundle, nameIndex };
    const tried = [], used = [];
    const mem = (function() {
      if (!window.__liveRaw) window.__liveRaw = {};
      return window.__liveRaw;
    })();
    const now = Date.now();
    async function grab(key, url, ttl) {
      const hit = fresh2(key, ttl);
      if (hit != null) {
        tried.push(key + ":cache");
        return hit;
      }
      const text = await nativeRequest(url);
      store2(key, text);
      tried.push(key + ":net");
      return text;
    }
    try {
      const text = await grab("nflverse-roster", L.urls.nflverseRoster(year), 6 * 36e5);
      input.rosterRows = L.parseCsv(text);
      used.push("nflverse-roster");
    } catch (e) {
      tried.push("nflverse-roster:fail " + e.message);
      try {
        const text = await grab("sleeper", L.urls.sleeper, 24 * 36e5);
        input.sleeperPlayers = JSON.parse(text);
        used.push("sleeper");
      } catch (e2) {
        tried.push("sleeper:fail " + e2.message);
      }
    }
    try {
      const text = await grab("nflverse-injuries", L.urls.nflverseInjuries(year), 6 * 36e5);
      input.injuryRows = L.parseCsv(text);
      used.push("nflverse-injuries");
    } catch (e) {
      tried.push("nflverse-injuries:fail " + e.message);
    }
    try {
      const text = await grab("espn-injuries", L.urls.espnInjuries, 15 * 6e4);
      input.espnInjuries = JSON.parse(text);
      used.push("espn-injuries");
    } catch (e) {
      tried.push("espn-injuries:fail " + e.message);
    }
    const ev = rawGame();
    const wantGame = reason === "game" || reason === "open" || reason === "qa-inactives" || reason === "official" || typeof reason === "string" && reason.indexOf("qa-inactives") === 0;
    if (ev && wantGame) {
      const rosters = [];
      for (const t of [ev.away, ev.home]) {
        const tid = ev.teams[t] && ev.teams[t].espnTeamId;
        if (!tid) continue;
        try {
          const text = await grab("espn-roster-" + tid, L.urls.espnTeamRoster(tid), 15 * 6e4);
          rosters.push(JSON.parse(text));
          used.push("espn-roster-" + t);
        } catch (e) {
          tried.push("espn-roster-" + t + ":fail " + e.message);
        }
      }
      if (rosters.length) input.espnTeamRosters = rosters;
      if (ev.eventId) {
        const blocks = [];
        for (const t of [ev.away, ev.home]) {
          const tid = ev.teams[t] && ev.teams[t].espnTeamId;
          if (!tid) continue;
          try {
            const text = await grab("espn-gameroster-" + ev.eventId + "-" + tid, L.urls.espnGameRoster(ev.eventId, tid), 15 * 6e4);
            const j = JSON.parse(text);
            if (j && j.entries && j.entries.length) {
              blocks.push({ team: t, entries: j.entries });
              used.push("espn-official-" + t);
            } else {
              tried.push("espn-official-" + t + ":empty");
            }
          } catch (e) {
            tried.push("espn-official-" + t + ":" + e.message);
          }
        }
        if (blocks.length) input.didNotPlay = blocks;
      }
    }
    if (reason && String(reason).indexOf("qa-inactives:") === 0) {
      const eventId = String(reason).split(":")[1];
      const blocks = await fetchDidNotPlayByEvent(eventId);
      if (blocks.length) input.didNotPlay = (input.didNotPlay || []).concat(blocks);
      used.push("qa-inactives-" + eventId);
    }
    if (!used.length) throw Error("All live sources failed");
    const prev = liveOverlay && Object.keys(liveOverlay).length ? liveOverlay : (function() {
      const m = {};
      for (const p of bundle) m[p.id] = { out: !p.active, team: p.team, name: p.name, pos: p.pos, source: "snapshot" };
      return m;
    })();
    const built = L.buildOverlay(input);
    liveOverlay = built.overlay;
    const changes = L.diffOverlay(prev, liveOverlay, bundle);
    const at = (/* @__PURE__ */ new Date()).toISOString();
    lastPull = at;
    liveMeta = { at, sources: used, tried, notes: built.notes, changes: changes.length, reason };
    save("liveOverlay", liveOverlay);
    save("liveMeta", liveMeta);
    save("lastPull", lastPull);
    gameCache = null;
    const skill = changes.filter((c) => /^(QB|RB|WR|TE)$/.test(c.pos || ""));
    const skillNames = skill.slice(0, 30).map((c) => c.name + " " + (c.team || "") + " " + (c.to && c.to.out ? "out" : "in") + " (" + (c.to && c.to.reason || "") + ")");
    console.log("LIVE_OK " + JSON.stringify({ at, sources: used, notes: built.notes, changes: changes.length, skill: skill.length, names: skillNames }));
    const changed = changes.length > 0;
    render();
    if (changed && results && !busy && (screen === "board" || screen === "run")) startRun();
    return { ok: true, changes, liveMeta };
  } catch (e) {
    console.log("REPORTS_ERROR " + e.message);
    return { ok: false, error: e.message };
  } finally {
    pullBusy = false;
  }
}
async function fetchDidNotPlayByEvent(eventId) {
  const L = NFLLive, blocks = [];
  const teams = [];
  for (const g of data.games) {
    for (const t of [g.away, g.home]) {
      const tid = g.teams[t] && g.teams[t].espnTeamId;
      if (tid && !teams.some((x) => x.tid === tid)) teams.push({ t, tid });
    }
  }
  try {
    const ev = JSON.parse(await nativeRequest("https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/" + eventId + "?lang=en&region=us"));
    const comps = ev.competitions && ev.competitions[0] && ev.competitions[0].competitors || [];
    for (const c of comps) {
      const tid = String(c.id);
      let abbr = c.team && (c.team.abbreviation || c.team.abbrev) || "";
      if (!abbr) {
        const known = teams.find((x) => x.tid === tid);
        abbr = known ? known.t : "";
      }
      if (!abbr) abbr = NFLLive.normTeam(tid);
      try {
        const text = await nativeRequest(L.urls.espnGameRoster(eventId, tid));
        const j = JSON.parse(text);
        if (j && j.entries && j.entries.length) {
          const known = teams.find((x) => x.tid === tid);
          blocks.push({ team: known ? known.t : c.homeAway === "home" ? "home" : abbr, entries: j.entries, espnTeamId: tid, homeAway: c.homeAway });
        }
      } catch (err) {
        console.log("QA_INACTIVES_TEAM_FAIL " + tid + " " + err.message);
      }
    }
  } catch (err) {
    console.log("QA_INACTIVES_EVENT_FAIL " + err.message);
  }
  const names = [];
  for (const b of blocks) {
    for (const e of b.entries || []) {
      if (e.didNotPlay === true) names.push({ team: b.team, name: e.displayName, espnId: String(e.playerId || ""), homeAway: b.homeAway });
    }
  }
  console.log("QA_INACTIVES " + JSON.stringify({ eventId, count: names.length, players: names }));
  return blocks.map((b) => {
    let team = b.team;
    for (const g of data.games) {
      for (const t of [g.away, g.home]) {
        if (String(g.teams[t].espnTeamId) === String(b.espnTeamId)) team = t;
      }
    }
    return { team, entries: b.entries };
  });
}
function nativeRequest(url) {
  return new Promise((resolve, reject) => {
    let id = String(++seq);
    requests.set(id, { resolve, reject });
    if (window.Android) Android.request(url, id);
    else fetch(url).then((r) => {
      if (!r.ok) throw Error("HTTP " + r.status);
      return r.text();
    }).then((t) => window.nativeResult(id, true, t)).catch((e) => window.nativeResult(id, false, String(e)));
  });
}
window.nativeResult = (id, ok, text) => {
  let r = requests.get(id);
  if (r) {
    requests.delete(id);
    ok ? r.resolve(text) : r.reject(Error(text));
  }
};
function ensureStartingQBs() {
  const g = game();
  let changed = false;
  for (const t of [g.away, g.home]) {
    const qbs = (g.teams[t].players || []).filter((p) => p.pos === "QB");
    if (qbs.some((p) => starter(p) && active(p))) continue;
    const next = qbs.find((p) => active(p));
    if (next) {
      qbOverrides[t] = next.id;
      changed = true;
    }
  }
  if (changed) {
    save("qbOverrides", qbOverrides);
    gameCache = null;
  }
  return changed;
}
function startRun() {
  if (busy) return;
  ensureStartingQBs();
  for (let t of Object.values(game().teams)) {
    if (!t.players.some((p) => starter(p) && active(p))) {
      screen = "run";
      render();
      toast("Pick a starting quarterback who is available for each team.");
      return;
    }
  }
  busy = true;
  pct = 0;
  screen = "run";
  render();
  worker = new Worker(workerBlobUrl);
  worker.onmessage = (e) => {
    if (e.data.diagnostic) console.log("SIM_DIAG " + JSON.stringify(e.data.diagnostic));
    if (e.data.progress !== void 0) {
      pct = e.data.progress;
      if (pct % 20 === 0) console.log("SIM_PROGRESS " + pct);
      if (screen === "run") render();
    }
    if (e.data.error) {
      busy = false;
      worker.terminate();
      render();
      toast(e.data.error);
    }
    if (e.data.result) {
      busy = false;
      results = e.data.result;
      runMs = e.data.elapsedMs;
      stale = false;
      worker.terminate();
      screen = "board";
      render();
      console.log("SIM_COMPLETE " + results.n + " " + runMs + "ms " + results.rows.length + " rows");
      let qa = { game: gameId, n: results.n, rows: results.rows.length, teams: {}, bad: 0 };
      for (let r of results.rows) {
        qa.teams[r.team] = (qa.teams[r.team] || 0) + 1;
        if (!Number.isFinite(r.median) || r.low > r.median || r.median > r.high || r.line_80 > r.median) qa.bad++;
      }
      qa.pass_yds = results.rows.filter((r) => r.stat === "pass_yds").map((r) => ({ name: r.name, team: r.team, median: r.median }));
      console.log("QA_BOARD " + JSON.stringify(qa));
      console.log("CAPTURE_READY " + (pendingCapture || "board"));
      pendingCapture = null;
    }
  };
  worker.onerror = (e) => {
    console.log("SIM_ERROR " + e.message);
    busy = false;
    worker.terminate();
    render();
    toast("Simulation failed. Please try again.");
  };
  let simGame = JSON.parse(JSON.stringify(game()));
  for (let t of Object.values(simGame.teams)) for (let p of t.players) p.starter = starter(p);
  worker.postMessage({ game: simGame, model, n: mode, out: players().filter((p) => !active(p)).map((p) => p.id) });
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-screen],[data-game],[data-action],[data-pos]");
  if (!b) return;
  if (b.dataset.pos) {
    posFilter = b.dataset.pos;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (b.dataset.screen) {
    screen = b.dataset.screen;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (b.dataset.game) {
    if (b.dataset.game !== gameId) {
      gameId = b.dataset.game;
      results = null;
      posFilter = "WR";
      if (busy) {
        worker.terminate();
        busy = false;
      }
      gameCache = null;
    }
    screen = "run";
    render();
    window.scrollTo(0, 0);
    if (!busy) pull("game");
    return;
  }
  let a = b.dataset.action;
  if (a === "simulate") startRun();
  else if (a === "cancel") {
    worker.terminate();
    busy = false;
    render();
  } else if (a === "goRun") {
    screen = "run";
    render();
  } else if (a === "goBoard") {
    screen = "board";
    render();
  }
});
window.addEventListener("resize", syncChrome);
if (window.visualViewport) visualViewport.addEventListener("resize", syncChrome);
document.addEventListener("change", (e) => {
  let sel = e.target.closest("[data-starter-team]");
  if (!sel) return;
  let team = sel.dataset.starterTeam, id = sel.value, p = game().teams[team].players.find((x) => x.id === id);
  if (!p) return;
  if (qbOverrides[team] === p.id || !qbOverrides[team] && p.starter) return;
  qbOverrides[team] = p.id;
  save("qbOverrides", qbOverrides);
  let shouldRun = !!results || busy;
  saveOverrides();
  if (shouldRun) startRun();
  else render();
});
const REMOTE_CACHE = "nfl-board-remote";
const SHOW_PUBLIC_SCHEDULE = true;
const PREFER_CURRENT_WEEK = true;
const BOARD_INSTALL_FROM_WORKER = true;
// 2026-12-18 CT (NFL): moved above the startup Promise.all below. Declared after it (since cb4387e, Dec 12), loadBoardPair() -> loadScheduleTeaser() hit the TDZ and /app/ stuck on "Loading".
const TEASER_NEWEST_ACROSS_SOURCES = true;
const RELOAD_ON_NEWER_BOARD = true;
Promise.all([loadBoardPair(), fetch("sim-worker.js?v=" + APP_VERSION).then((r) => r.text())]).then(([dm, w]) => {
  const d = dm[0], m = dm[1];
  workerBlobUrl = URL.createObjectURL(new Blob([w], { type: "application/javascript" }));
  data = d;
  model = m;
  gameId = NFLBoard.pickDefaultGame(d, Date.now()) || d.games[0].id;
  console.log("BOARD_LOADED " + d.version + " week " + d.week);
  if (get("livePolicyVersion", 0) < 2) {
    qbOverrides = {};
    save("qbOverrides", {});
    save("livePolicyVersion", 2);
    gameCache = null;
  }
  let lastVersion = get("settingsDataVersion", null);
  if (lastVersion !== data.version) {
    overrides = {};
    reports = {};
    qbOverrides = {};
    lastPull = null;
    liveOverlay = {};
    liveMeta = null;
    save("overrides", {});
    save("reports", {});
    save("qbOverrides", {});
    save("lastPull", null);
    save("liveOverlay", {});
    save("liveMeta", null);
    save("liveSourceCache", {});
    save("settingsDataVersion", data.version);
  }
  render();
  openScreen(pendingScreen || window.Android && Android.startScreen() || "games");
  pendingScreen = null;
  setTimeout(() => {
    if (!busy) pull("open");
  }, 2e3);
  setTimeout(() => checkBoard("open"), 4e3);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      checkBoard("resume");
      if (screen === "games" && !busy) render();
    }
  });
  setInterval(() => {
    if (!document.hidden) checkBoard("auto");
    if (!document.hidden && !busy) {
      if (screen === "games") render();
      const soon = data.games.some((g) => Math.abs(Date.now() - Date.parse(g.kickoff)) < 2 * 36e5);
      pull(soon ? "gameday" : "auto");
    }
  }, 15 * 6e4);
}).catch((e) => {
  E("app").textContent = "Could not load this week's games. Please try opening the app again.";
});
function openScreen(s) {
  if (!data) {
    pendingScreen = s;
    return;
  }
  if (typeof s === "string" && s.indexOf("qa-inactives:") === 0) {
    pendingCapture = "board";
    pull(s).then(() => {
      if (!busy) startRun();
    });
    return;
  }
  if (s === "full-test") {
    startRun();
    return;
  }
  let qbmatch = /^qb:([^:]+):(.+)$/.exec(s);
  if (qbmatch) {
    qbOverrides[qbmatch[1]] = qbmatch[2];
    save("qbOverrides", qbOverrides);
    let shouldRun = !!results || busy;
    saveOverrides();
    if (shouldRun) startRun();
    else render();
    return;
  }
  if (s === "cancel") {
    if (worker) worker.terminate();
    busy = false;
    render();
    return;
  }
  let gmatch = /^game:(.+)$/.exec(s);
  if (gmatch) {
    let g = data.games.find((x) => x.id === gmatch[1]);
    if (!g) return;
    if (g.id !== gameId) {
      gameId = g.id;
      results = null;
      posFilter = "WR";
      if (busy) {
        worker.terminate();
        busy = false;
      }
    }
    pendingCapture = "board";
    const go = () => {
      if (!busy) startRun();
    };
    if (!liveMeta || Date.now() - Date.parse(liveMeta.at) > 15 * 6e4) {
      pull("game").then(go).catch(go);
    } else go();
    return;
  }
  let m = /^board(?:-([A-Z]+))?$/.exec(s);
  if (m) {
    if (m[1]) posFilter = m[1] === "DEFENSE" ? "DEF" : m[1];
    screen = "board";
    if (!results) {
      pendingCapture = m[1] ? "board-" + posFilter : "board";
      startRun();
      return;
    }
    render();
    window.scrollTo(0, 0);
    setTimeout(() => console.log("CAPTURE_READY " + (m[1] ? "board-" + posFilter : "board")), 1e3);
    return;
  }
  if (tabs.some((t) => t[0] === s)) {
    screen = s;
    render();
    window.scrollTo(0, 0);
    if (s === "board" && !results) startRun();
    else setTimeout(() => console.log("CAPTURE_READY " + s), 1e3);
  }
}
window.showScreen = (s) => openScreen(s);
let boardBusy = false, pendingBoardReload = null;
function loadScheduleTeaser() {
  if (SHOW_PUBLIC_SCHEDULE === false) return Promise.resolve(null);
  const t = Date.now();
  const bases = [];
  try {
    bases.push(new URL("../", location.href).toString());
  } catch (e) {
  }
  bases.push("https://simulatornfl.pages.dev/");
  if (TEASER_NEWEST_ACROSS_SOURCES !== false) {
    bases.push("https://raw.githubusercontent.com/fadedflystv-cyber/Simulator-nfl-data/main/", "https://cdn.jsdelivr.net/gh/fadedflystv-cyber/Simulator-nfl-data@main/");
  }
  const withCap = (p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Error("timeout")), 6e3))]);
  const one = (b) => withCap(fetch(b + "board.json?t=" + t, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.json();
  }).then((man) => fetch(b + "sims/" + man.data.version + ".json?t=" + t, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.json();
  })));
  if (TEASER_NEWEST_ACROSS_SOURCES === false) {
    const tryBase = (i) => {
      if (i >= bases.length) return Promise.resolve(null);
      return one(bases[i]).catch(() => tryBase(i + 1));
    };
    return tryBase(0);
  }
  return Promise.all(bases.map((b) => one(b).then((d) => {
    console.log("TEASER_SOURCE " + b + " " + (d && d.version) + " week " + (d && d.week));
    return d;
  }).catch(() => null))).then((list) => {
    let best = null;
    for (const d of list) if (NFLBoard.isUsableBoard(d) && (!best || NFLBoard.isNewer(d, best))) best = d;
    return best;
  });
}
function loadBoardPair() {
  const bust = APP_VERSION + "-" + Date.now();
  const local = Promise.all([
    fetch("data.json?v=" + bust, { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    fetch("model.json?v=" + bust, { cache: "no-store" }).then((r) => r.json()).catch(() => null)
  ]);
  const cached = !window.caches ? Promise.resolve(null) : caches.open(REMOTE_CACHE).then((c) => Promise.all([c.match("remote-data.json"), c.match("remote-model.json")])).then(([rd, rm]) => rd && rm ? Promise.all([rd.json(), rm.json()]) : null).catch(() => null);
  const teaser = loadScheduleTeaser().catch(() => null);
  return Promise.all([local, cached, teaser]).then(([[d, m], pair, sched]) => {
    const cands = [];
    if (NFLBoard.isUsableBoard(d)) cands.push({ d, m, src: "local" });
    if (pair && NFLBoard.isUsableBoard(pair[0])) cands.push({ d: pair[0], m: pair[1], src: "cache" });
    if (NFLBoard.isUsableBoard(sched)) cands.push({ d: sched, m: m && !m.membersOnly ? m : null, src: "teaser" });
    if (!cands.length) throw Error("no board");
    let pick;
    if (PREFER_CURRENT_WEEK !== false) pick = NFLBoard.selectBoard(cands.map((c) => c.d), Date.now());
    else {
      pick = cands[0].d;
      for (const c of cands) if (NFLBoard.isNewer(c.d, pick)) pick = c.d;
    }
    const chosen = cands.find((c) => c.d === pick) || cands[0];
    console.log("BOARD_LOADED_FROM " + chosen.src + " " + chosen.d.version + " week " + chosen.d.week);
    return [chosen.d, chosen.m || m];
  });
}
function boardSources() {
  if (window.Android) return NFLBoard.sources.slice();
  const own = [];
  try {
    own.push(new URL("../board.json", location.href).toString());
  } catch (e) {
  }
  try {
    own.push(new URL("board.json", location.href).toString());
  } catch (e) {
  }
  return own.concat(NFLBoard.sources.filter((u) => {
    try {
      return !own.some((o) => o === u) && new URL(u).origin !== location.origin;
    } catch (e) {
      return false;
    }
  }));
}
function boardFetch(url) {
  const u = url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now();
  if (window.Android) return nativeRequest(u);
  return fetch(u, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.text();
  });
}
function checkBoard(reason) {
  if (!data || boardBusy || !NFLBoard.enabled) return Promise.resolve(false);
  const now = Date.now(), last = get("boardLastCheck", 0);
  if (reason === "resume" && last && now - last < 30 * 6e4) return Promise.resolve(false);
  if (reason === "auto" && !NFLBoard.shouldCheck(last, data, now)) return Promise.resolve(false);
  boardBusy = true;
  save("boardLastCheck", now);
  const srcs = boardSources();
  const found = [];
  const trySrc = (i) => {
    if (i >= srcs.length) return Promise.resolve();
    const u = srcs[i];
    return boardFetch(u).then((txt) => {
      const m = NFLBoard.parseManifest(txt, u);
      m.src = u;
      found.push(m);
      console.log("BOARD_REMOTE " + m.version + " week " + m.week + " from " + u + " (have " + data.version + ")");
    }).catch((e) => {
      console.log("BOARD_CHECK_FAIL " + u + " " + (e && e.message));
    }).then(() => trySrc(i + 1));
  };
  const done = (r) => {
    boardBusy = false;
    return r;
  };
  return trySrc(0).then(() => {
    const newer = found.filter((m) => NFLBoard.isNewer(m, data));
    newer.sort((a, b) => NFLBoard.isNewer(a, b) ? -1 : NFLBoard.isNewer(b, a) ? 1 : 0);
    save("boardLastSeen", found.length ? { week: found[0].week, version: found[0].version, at: now } : null);
    const tryInstall = (i) => i >= newer.length ? Promise.resolve(false) : installBoard(newer[i]).catch((e) => {
      console.log("BOARD_INSTALL_FAIL " + newer[i].src + " " + (e && e.message));
      return tryInstall(i + 1);
    });
    return tryInstall(0).then((ok) => {
      if (!ok && RELOAD_ON_NEWER_BOARD !== false && newer.length && get("boardReloadedFor", "") !== newer[0].version) {
        save("boardReloadedFor", newer[0].version);
        console.log("BOARD_RELOAD_FOR " + newer[0].version);
        applyNewBoard(newer[0]);
      }
      return ok;
    });
  }).then(done, (e) => done(false));
}
function hex(buf) {
  return Array.prototype.map.call(new Uint8Array(buf), (b) => ("0" + b.toString(16)).slice(-2)).join("");
}
function memberToken() {
  try {
    return localStorage.getItem("simnfl_member_token") || "";
  } catch (e) {
    return "";
  }
}
function workerBoardUrl(file) {
  const u = window.SIM_SITE_CONFIG && window.SIM_SITE_CONFIG.paywall && window.SIM_SITE_CONFIG.paywall.workerUrl || "";
  if (!BOARD_INSTALL_FROM_WORKER || !u || !memberToken()) return null;
  return String(u).replace(/\/$/, "") + "/board?file=" + file;
}
function fetchBytes(url, headers) {
  return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(), { cache: "no-store", headers: headers || {} }).then((r) => {
    if (!r.ok) throw Error("HTTP " + r.status);
    return r.arrayBuffer();
  });
}
function fetchBoardBytes(entry, file) {
  return fetchBytes(entry.url).catch((e) => {
    const w = workerBoardUrl(file);
    if (!w) throw e;
    return fetchBytes(w, { authorization: "Bearer " + memberToken() });
  });
}
function installBoard(m) {
  const tried = get("boardInstallTried", {});
  if (tried.version === m.version && tried.src === m.src && Date.now() - tried.at < 30 * 6e4) return Promise.reject(Error("recently tried"));
  save("boardInstallTried", { version: m.version, src: m.src, at: Date.now() });
  let p;
  if (window.Android && Android.installPacks) p = new Promise((resolve, reject) => {
    let id = String(++seq);
    requests.set(id, { resolve, reject });
    Android.installPacks(JSON.stringify({ data: m.data, model: m.model }), id);
  });
  else p = Promise.all([fetchBoardBytes(m.data, "data"), fetchBoardBytes(m.model, "model")]).then(([db, mb]) => Promise.all([crypto.subtle.digest("SHA-256", db), crypto.subtle.digest("SHA-256", mb)]).then(([h1, h2]) => {
    if (hex(h1) !== m.data.sha256 || hex(h2) !== m.model.sha256) throw Error("SHA-256 mismatch");
    const d = JSON.parse(new TextDecoder().decode(db));
    if (d.version !== m.version) throw Error("board version mismatch");
    const J = { headers: { "Content-Type": "application/json" } };
    return caches.open(REMOTE_CACHE).then((c) => Promise.all([c.put("remote-data.json", new Response(db, J)), c.put("remote-model.json", new Response(mb, J))]));
  }));
  return p.then(() => {
    console.log("BOARD_UPDATED " + m.version + " from " + m.src);
    applyNewBoard(m);
    return true;
  });
}
function applyNewBoard(m) {
  if (busy) {
    pendingBoardReload = m;
    return;
  }
  toast("Week " + m.week + " games are ready. Loading\u2026");
  setTimeout(() => location.reload(), 1200);
}
setInterval(() => {
  if (pendingBoardReload && !busy) {
    const m = pendingBoardReload;
    pendingBoardReload = null;
    applyNewBoard(m);
  }
}, 5e3);
