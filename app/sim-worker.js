"use strict";
const OFF_POS = /* @__PURE__ */ new Set(["QB", "RB", "WR", "TE", "FB"]);
const DEF_POS = /* @__PURE__ */ new Set(["CB", "DL", "LB", "S", "DB", "DE", "DT", "NT", "ILB", "OLB", "MLB", "SS", "FS", "SAF"]);
function rngFor(seed) {
  let a = Math.floor(Math.abs(seed)) % 2147483647;
  if (a === 0) a = 1;
  return () => {
    a = a * 16807 % 2147483647;
    return (a - 1) / 2147483646;
  };
}
function poisson(lam, rand) {
  if (!(lam > 0)) return 0;
  if (lam > 60) {
    const n = Math.sqrt(-2 * Math.log(Math.max(rand(), 1e-12))) * Math.cos(2 * Math.PI * rand());
    return Math.max(0, Math.round(lam + Math.sqrt(lam) * n));
  }
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L);
  return k - 1;
}
function binomial(n, p, rand) {
  n = n | 0;
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  let c = 0;
  for (let i = 0; i < n; i++) if (rand() < p) c++;
  return c;
}
function simulate(input, progress = () => {
}) {
  const { game, model, n, out = [] } = input;
  if (![1e4, 5e4].includes(n)) throw Error("Unsupported run size");
  const rand = rngFor(input.seed || 1110187), normal = () => Math.sqrt(-2 * Math.log(Math.max(rand(), 1e-12))) * Math.cos(2 * Math.PI * rand());
  function gamma(a) {
    if (a < 1) return gamma(a + 1) * Math.pow(Math.max(rand(), 1e-12), 1 / a);
    let d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (; ; ) {
      let x = normal(), v = 1 + c * x;
      if (v <= 0) continue;
      v = v * v * v;
      let u = rand();
      if (u < 1 - 0.0331 * x * x * x * x || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  }
  const stats = ["targets", "receptions", "rec_yds", "rush_att", "rush_yds", "rush_rec_yds", "pass_att", "completions", "pass_yds"];
  const teams = [game.home, game.away].map((team, si) => {
    let t = game.teams[team];
    let pl = t.players.filter((p) => OFF_POS.has(p.pos) && (p.pos !== "QB" || p.starter));
    let defs = t.players.filter((p) => DEF_POS.has(p.pos) && !OFF_POS.has(p.pos));
    let k = pl.length;
    return { team, si, t, pl, k, defs, pa: new Float32Array(n), ra: new Float32Array(n), draws: pl.map(() => stats.reduce((a, s) => (a[s] = new Float32Array(n), a), {})) };
  });
  function shares(T, key) {
    let { pl, k } = T, conc = model.concentration[key === "targets" ? "tgt_sh" : "car_sh"];
    let base = pl.map((p) => Math.max(1e-4, p[key]) / (1 - 0.5 * (model.exitRates[p.pos] || 0.06)));
    let sm = base.reduce((a, b) => a + b, 0);
    if (sm > 0.97) base = base.map((x) => x * 0.97 / sm);
    let alpha = base.concat(Math.max(1 - base.reduce((a, b) => a + b, 0), 0.03)), sh = alpha.map((x) => gamma(Math.max(1e-5, x * conc))), sum = sh.reduce((a, b) => a + b, 0);
    sh = sh.map((x) => x / sum);
    let exited = pl.map((p) => out.includes(p.id) || rand() < (model.exitRates[p.pos] || 0.06));
    let freed = pl.map((p, i) => {
      let f = out.includes(p.id) ? 0 : exited[i] ? rand() : 1, z = sh[i] * (1 - f);
      sh[i] *= f;
      return z;
    });
    for (let pos of new Set(pl.map((p) => p.pos))) {
      let idx = pl.map((p, i) => p.pos === pos ? i : -1).filter((i) => i >= 0), fr = idx.reduce((a, i) => a + freed[i], 0), ws = idx.reduce((a, i) => a + (exited[i] ? 0 : sh[i]), 0);
      if (ws > 0) for (let i of idx) if (!exited[i]) sh[i] += fr * sh[i] / ws;
      else {
      }
      if (ws <= 0) sh[k] += fr;
    }
    sum = sh.reduce((a, b) => a + b, 0);
    return sh.map((x) => x / sum);
  }
  function pick(sh) {
    let r = rand();
    for (let i = 0; i < sh.length; i++) {
      r -= sh[i];
      if (r <= 0) return i;
    }
    return sh.length - 1;
  }
  function pool(kind, pos) {
    return model.pools[kind + "_" + pos] || model.pools[kind + "_" + (kind === "rec" ? "WR" : "RB")];
  }
  let maxConservationError = 0;
  for (let sim = 0; sim < n; sim++) {
    let residual = model.residuals[Math.floor(rand() * model.residuals.length)];
    for (let T of teams) {
      let { pl, k, t, si, draws } = T, rr = residual.slice(si * 4, si * 4 + 4), pa = Math.max(8, Math.round(t.mu.pass_att + rr[0])), ra = Math.max(6, Math.round(t.mu.rush_att + rr[1])), py = t.mu.pass_yds + rr[2], ry = t.mu.rush_yds + rr[3];
      T.pa[sim] = pa;
      T.ra[sim] = ra;
      let tsh = shares(T, "targets"), csh = shares(T, "carries"), tg = Array(k + 1).fill(0), rec = Array(k + 1).fill(0), yd = Array(k + 1).fill(0), ca = Array(k + 1).fill(0), uy = Array(k + 1).fill(0);
      for (let a = 0; a < pa; a++) if (rand() < 0.968) {
        let i = pick(tsh);
        tg[i]++;
        let p = pl[i];
        if (rand() < (p ? p.catch : 0.65)) {
          rec[i]++;
          let pool_ = pool("rec", p ? p.pos : "WR");
          yd[i] += pool_[Math.floor(rand() * pool_.length)] * (p ? p.ypr : 10);
        }
      }
      let tot = yd.reduce((a, b) => a + b, 0), f = tot > 20 ? Math.max(0.6, Math.min(1.6, py / tot)) : 1;
      yd = yd.map((x) => x * f);
      for (let a = 0; a < ra; a++) {
        let i = pick(csh);
        ca[i]++;
        let p = pl[i], pool_ = pool("rush", p ? p.pos : "RB");
        uy[i] += pool_[Math.floor(rand() * pool_.length)] * (p ? p.ypc : 3.5);
      }
      let diff = ry - uy.reduce((a, b) => a + b, 0);
      uy = uy.map((x, i) => x + 0.7 * diff * ca[i] / Math.max(ra, 1));
      maxConservationError = Math.max(maxConservationError, Math.abs(ca.reduce((a, b) => a + b, 0) - ra));
      let cq = rec.reduce((a, b) => a + b, 0), yp = yd.reduce((a, b) => a + b, 0);
      for (let i = 0; i < k; i++) {
        let d = draws[i];
        d.targets[sim] = tg[i];
        d.receptions[sim] = rec[i];
        d.rec_yds[sim] = yd[i];
        d.rush_att[sim] = ca[i];
        d.rush_yds[sim] = uy[i];
        d.rush_rec_yds[sim] = uy[i] + yd[i];
        if (pl[i].starter && !out.includes(pl[i].id)) {
          d.pass_att[sim] = pa;
          d.completions[sim] = cq;
          d.pass_yds[sim] = yp;
        }
      }
    }
    if (sim % 1e3 === 0) progress(Math.round(sim / n * 100));
  }
  const tk = model.tackle || {};
  const K = tk.K || { CB: 8, DL: 13, LB: 6, S: 13 };
  const paf = Number(tk.paf == null ? 1 : tk.paf) || 1;
  const tkRand = rngFor((input.seed || 1110187) ^ 1374518869);
  const tkGamma = function(a) {
    if (a < 1) return tkGamma(a + 1) * Math.pow(Math.max(tkRand(), 1e-12), 1 / a);
    let d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (; ; ) {
      let x = Math.sqrt(-2 * Math.log(Math.max(tkRand(), 1e-12))) * Math.cos(2 * Math.PI * tkRand()), v = 1 + c * x;
      if (v <= 0) continue;
      v = v * v * v;
      let u = tkRand();
      if (u < 1 - 0.0331 * x * x * x * x || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };
  const defDraws = [];
  for (let ti = 0; ti < teams.length; ti++) {
    const T = teams[ti], opp = teams[1 - ti];
    for (const p of T.defs) {
      if (out.includes(p.id)) continue;
      const k = K[p.pos] || 8, rate = Math.max(0, Number(p.tackleRate) || 0), s = Math.max(0, Number(p.snapShare) || 0), soloF = Math.min(0.98, Math.max(0.05, Number(p.soloShare) || 0.5));
      const pa0 = Number(p.pActive);
      const pActive = Number.isFinite(pa0) ? pa0 : 1;
      if (pActive <= 0 || s <= 0 || rate <= 0) continue;
      const comb = new Float32Array(n), solo = new Float32Array(n), ast = new Float32Array(n);
      for (let sim = 0; sim < n; sim++) {
        const faces = opp.pa[sim] / paf + opp.ra[sim];
        const m = Math.max(rate * s * faces, 1e-6);
        const lam = tkGamma(k) * (m / k);
        let Ttot = poisson(lam, tkRand);
        if (pActive < 1 && tkRand() >= pActive) Ttot = 0;
        const So = binomial(Ttot, soloF, tkRand);
        comb[sim] = Ttot;
        solo[sim] = So;
        ast[sim] = Ttot - So;
      }
      defDraws.push({ p, comb, solo, ast });
    }
  }
  const rows = [];
  for (let T of teams) for (let i = 0; i < T.k; i++) {
    let p = T.pl[i];
    if (out.includes(p.id)) continue;
    let types = p.pos === "QB" ? ["pass_att", "completions", "pass_yds"] : p.pos === "RB" ? ["rush_att", "rush_yds", "targets", "receptions", "rec_yds", "rush_rec_yds"] : ["targets", "receptions", "rec_yds"];
    for (let stat of types) {
      let v = T.draws[i][stat];
      v.sort((a, b) => a - b);
      let q = (x) => v[Math.floor((n - 1) * x)], median = q(0.5), lo = q(0.2), hi = q(0.8);
      if (median <= 0 && hi <= 0) continue;
      let ratio = median > 0 ? (hi - lo) / median : null, cuts = model.widthCuts[stat + "|" + p.pos], tier = ratio === null || !cuts ? "Unrated" : ratio <= cuts[0] ? "Tight" : ratio <= cuts[1] ? "Medium" : "Wide";
      rows.push({ id: p.id, name: p.name, team: p.team, pos: p.pos, stat, median, line_80: Math.max(0, Math.floor(lo)), low: lo, high: hi, tier, width: ratio });
    }
  }
  for (const d of defDraws) {
    const p = d.p;
    for (const [stat, v0] of [["combined_tackles", d.comb], ["solo_tackles", d.solo], ["assist_tackles", d.ast]]) {
      const v = Float32Array.from(v0);
      v.sort();
      const q = (x) => v[Math.floor((n - 1) * x)], median = q(0.5), lo = q(0.2), hi = q(0.8);
      if (median <= 0 && hi <= 0) continue;
      const ratio = median > 0 ? (hi - lo) / median : null, cuts = model.widthCuts[stat + "|" + p.pos], tier = ratio === null || !cuts ? "Unrated" : ratio <= cuts[0] ? "Tight" : ratio <= cuts[1] ? "Medium" : "Wide";
      rows.push({ id: p.id, name: p.name, team: p.team, pos: p.pos, stat, median, line_80: Math.max(0, Math.floor(lo)), low: lo, high: hi, tier, width: ratio });
    }
  }
  rows.sort((a, b) => {
    var _a, _b;
    return { "Tight": 0, "Medium": 1, "Wide": 2, "Unrated": 3 }[a.tier] - { "Tight": 0, "Medium": 1, "Wide": 2, "Unrated": 3 }[b.tier] || ((_a = a.width) != null ? _a : 1e9) - ((_b = b.width) != null ? _b : 1e9) || a.name.localeCompare(b.name);
  });
  const outObj = { rows, n, maxConservationError, seed: input.seed || 1110187 };
  if (input.debugTackles) {
    outObj.debugTackles = {
      faces: Object.fromEntries(teams.map((T) => [T.team, { pa: Array.from(T.pa), ra: Array.from(T.ra) }])),
      players: defDraws.map((d) => ({ id: d.p.id, name: d.p.name, team: d.p.team, pos: d.p.pos, snapShare: d.p.snapShare, tackleRate: d.p.tackleRate, soloShare: d.p.soloShare, comb: Array.from(d.comb) }))
    };
  }
  return outObj;
}
if (typeof self !== "undefined") self.onmessage = (e) => {
  try {
    let probe = rngFor(e.data.seed || 1110187);
    self.postMessage({ diagnostic: { rng: [probe(), probe(), probe(), probe()], sizes: Object.values(e.data.game.teams).map((t) => t.players.length) } });
    let start = Date.now(), r = simulate(e.data, (p) => self.postMessage({ progress: p }));
    self.postMessage({ result: r, elapsedMs: Date.now() - start });
  } catch (e2) {
    self.postMessage({ error: String(e2.stack || e2) });
  }
};
if (typeof module !== "undefined") module.exports = { simulate, rngFor };
