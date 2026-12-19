/* Simulator NFL (NFL) /app/ one-simulation free trial UI. 2026-12-11 CT, owner t472u. Loaded AFTER member-gate.js, BEFORE app.js.
   Inert unless site-config paywall.enabled + workerUrl AND the Worker's /trial/status answers enabled (Worker var NFL_FREE_TRIAL_ENABLED="1").
   Client-side flags here are UX only; the Worker ledger decides. Off switches: FREE_TRIAL_UI=false here, or NFL_FREE_TRIAL_ENABLED="0" on the Worker.
   Prices are read from site-config.js at run time (never hard-coded here), so price edits there flow straight into the paywall box. */
(function () {
  "use strict";
  var FREE_TRIAL_UI = true;
  var TURNSTILE_SITE_KEY = "";   // set to the Cloudflare Turnstile site key (and add challenges.cloudflare.com to the CSP) to show the bot check
  var PW = (window.SIM_SITE_CONFIG || {}).paywall || {};
  if (!FREE_TRIAL_UI || !PW.enabled || !PW.workerUrl || window.Android) return;
  var API = String(PW.workerUrl).replace(/\/$/, ""), TK = "simnfl_member_token";
  var ls = { get: function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var tok = function () { return ls.get(TK); };
  var realFetch = window.fetch.bind(window);
  var auth = function () { return tok() ? { authorization: "Bearer " + tok() } : {}; };
  /* 2026-12-19 CT (NFL, SN-96): trust lines for the app paywall boxes. Off switch: site-config conversionTrust.enabled = false. */
  var TRUST = (window.SIM_SITE_CONFIG && window.SIM_SITE_CONFIG.conversionTrust) || {};
  function trustHtml() {
    if (TRUST.enabled !== true) return "";
    return '<div class="mg-trust" style="text-align:left;font-size:14px;line-height:1.5;margin:8px 0 10px">' +
      '<ul style="margin:0 0 8px;padding-left:18px"><li>Every player in every game: passing, rushing, receiving (receptions and yards) and tackles.</li>' +
      '<li>Median and typical range for every stat, from <b>50,000 simulations per game</b>.</li>' +
      '<li>New board every Tuesday, rechecked Thursday and Saturday.</li></ul>' +
      '<p style="margin:4px 0"><b>Cancel anytime.</b> Canceling stops the next renewal; access runs to the end of the paid month.<br>' +
      'Launch code <b>' + esc(TRUST.promoCode || "KICKOFF10") + '</b>: ' + esc(TRUST.promoText || "$10 first month") + ', through ' + esc(TRUST.promoEnds || "Dec 27") + '. Enter it at checkout.</p>' +
      '<p style="margin:4px 0"><a href="../' + esc(TRUST.recordUrl || "record.html") + '">See our graded record</a> (published boards vs final box scores).</p></div>';
  }
  function finalHtml() {
    if (TRUST.enabled === true) return '<p class="mg-final">Renews monthly until you cancel. All sales final, no refunds. By purchasing you agree to the <a href="../terms.html">Terms</a>.</p>';
    return null;
  }

  function deviceId() {
    var d = ls.get("simnfl_device");
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(d)) {
      var m = /(?:^|;\s*)simnfl_device=([A-Za-z0-9_-]{16,128})/.exec(document.cookie || "");
      if (m) d = m[1];
      else { var b = new Uint8Array(24); crypto.getRandomValues(b); d = btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
    }
    ls.set("simnfl_device", d);
    try { document.cookie = "simnfl_device=" + d + "; Max-Age=63072000; Path=/; Secure; SameSite=Lax"; } catch (e) {}
    return d;
  }
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  // Emailed confirmation link: /app/?account=TOKEN -> verify (this IS the email verification) -> keep the session -> clean URL.
  var acct = /[?&]account=([A-Za-z0-9_-]{20,100})/.exec(location.search);
  var boot = acct ? realFetch(API + "/verify?token=" + acct[1], { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
    if (j && j.token) ls.set(TK, j.token);
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    if (j && j.token) { location.reload(); return new Promise(function () {}); }
    window.__trialNotice = "That link expired. Enter your email again for a new one.";
  }).catch(function () {}) : Promise.resolve();

  var st = null;
  var status = boot.then(function () { return realFetch(API + "/trial/status", { headers: auth(), cache: "no-store" }); })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { st = j && j.enabled ? j : null; return st; }).catch(function () { return null; });
  window.SIM_FREE_TRIAL = { status: status };

  // A used trial on a free account: the app's data/model come from the Worker's one-game trial board.
  var inner = window.fetch;
  window.fetch = function (input, init) {
    var u; try { u = new URL(typeof input === "string" ? input : input.url, location.href); } catch (e) { return inner(input, init); }
    var m = u.origin === location.origin && /\/(data|model)\.json$/.exec(u.pathname);
    if (!m || u.pathname !== location.pathname.replace(/[^/]*$/, "") + m[1] + ".json") return inner(input, init);
    return status.then(function (s) {
      if (!s || !s.signedIn || s.member || !s.used) return inner(input, init);
      return realFetch(API + "/trial/board?file=" + m[1], { headers: auth(), cache: "no-store" }).then(function (r) { return r.ok ? r : inner(input, init); });
    });
  };

  var box = null;
  function close() { if (box) { box.remove(); box = null; document.documentElement.classList.remove("mg-locked"); } }
  function modal(html) {
    close();
    box = document.createElement("div"); box.className = "mg-wrap ft-wrap"; box.setAttribute("role", "dialog");
    box.innerHTML = '<div class="mg-box">' + html + '<p class="mg-msg" role="status"></p><p><a href="#" class="ft-close">Not now</a></p></div>';
    (document.body || document.documentElement).appendChild(box);
    box.querySelector(".ft-close").addEventListener("click", function (e) { e.preventDefault(); close(); });
    return box;
  }
  function say(t, warn) { if (!box) return; var m = box.querySelector(".mg-msg"); m.textContent = t; m.classList.toggle("mg-warn", !!warn); }
  var price = function (v, d) { return v == null || v === "" ? d : v; };
  function plans() {
    var p = function (href, name, txt) { return href ? '<a class="mg-plan" href="' + esc(href) + '" rel="noopener"><b>' + esc(name) + "</b><span>" + esc(txt) + "</span></a>" : ""; };
    return trustHtml() +
      p(PW.monthlyLink, "Pro Monthly", "$" + price(PW.priceMonthly, 25) + " / month") +
      /* season plan removed 2026-12-18 CT (NFL, t512u): Pro Monthly is the only plan. */
      (finalHtml() || "<p class='mg-final'><b>All sales final — no refunds.</b> By purchasing you agree to the <a href='../terms.html'>Terms</a>.</p>");
  }
  function paywall(msg) {
    modal("<h2>Your free simulation is used</h2><p>" + esc(msg || "Join to run every game, every week: full player projections, 50,000 sims per game.") + "</p>" + plans());
  }
  function turnstileHtml() { return TURNSTILE_SITE_KEY ? '<div class="cf-turnstile" data-sitekey="' + esc(TURNSTILE_SITE_KEY) + '"></div>' : ""; }
  function turnstileToken() { var i = box && box.querySelector('[name="cf-turnstile-response"]'); return i ? i.value : ""; }
  function loadTurnstile() { if (TURNSTILE_SITE_KEY && !document.getElementById("ft-ts")) { var s = document.createElement("script"); s.id = "ft-ts"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; s.async = true; document.head.appendChild(s); } }
  function signupBox() {
    modal('<h2>1 Free Simulation</h2><p>Make a free account and run one game, any game on this week\'s board, with the full 50,000-sim projections. One per person.</p>' +
      '<form class="mg-form ft-signup" novalidate><label for="ftemail">Your email (we send a confirmation link)</label><div><input id="ftemail" type="email" autocomplete="email" required placeholder="you@email.com"><button type="submit">Send link</button></div>' + turnstileHtml() + "</form>" +
      '<p class="sub">Already a member? Use the same box: the link signs you in.</p>');
    loadTurnstile();
    if (window.__trialNotice) say(window.__trialNotice, true);
    box.querySelector(".ft-signup").addEventListener("submit", function (e) {
      e.preventDefault();
      var em = box.querySelector("#ftemail").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { say("Please enter a valid email address.", true); return; }
      realFetch(API + "/trial/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em, device: deviceId(), turnstileToken: turnstileToken() }) })
        .then(function (r) { return r.json(); }).then(function (j) { say(j.message || "Please try again in a minute.", !j.ok); })
        .catch(function () { say("Please try again in a minute.", true); });
    });
  }
  function currentGame() { try { return typeof gameId === "string" ? gameId : ""; } catch (e) { return ""; } }
  function gameLabel(id) { var p = String(id).split("_"); return p.length === 4 ? p[2] + " at " + p[3] : id; }
  function claimBox(id) {
    modal("<h2>Use your 1 free simulation?</h2><p><b>" + esc(gameLabel(id)) + "</b>. You get one game, one time, and it can't be moved to another game later.</p>" + turnstileHtml() +
      '<p><button type="button" class="ft-go full">Run my free simulation</button></p>');
    loadTurnstile();
    box.querySelector(".ft-go").addEventListener("click", function () {
      realFetch(API + "/trial/claim", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok() }, body: JSON.stringify({ game: id, device: deviceId(), turnstileToken: turnstileToken() }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.ok) { ls.set("simnfl_trial_autorun", j.game); location.reload(); return; }
          if (j && /used|limit/.test(String(j.error))) { paywall(j.message); return; }
          say((j && j.message) || "Please try again in a minute.", true);
        }).catch(function () { say("Please try again in a minute.", true); });
    });
  }

  // Run Simulation is the trial checkpoint. Members and a disabled trial pass straight through.
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest('[data-action="simulate"]');
    if (!b || !st || st.member) return;
    var id = currentGame();
    if (!st.signedIn) { e.preventDefault(); e.stopImmediatePropagation(); signupBox(); return; }
    if (!st.used) { e.preventDefault(); e.stopImmediatePropagation(); if (!st.verified) say("Confirm your email first."); claimBox(id); return; }
    if (st.game !== id || ls.get("simnfl_trial_ran") === st.game + "|" + st.version) { e.preventDefault(); e.stopImmediatePropagation(); paywall(); return; }
    ls.set("simnfl_trial_ran", st.game + "|" + st.version);   // this is the one run
  }, true);

  // Badge + auto-run after a claim.
  status.then(function (s) {
    if (!s || s.member) return;
    var badge = function () { var el = document.querySelector("header .status"); if (el) el.textContent = s.used ? "Free sim used · Join for every game" : "1 Free Simulation"; };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", badge); else badge();
    var auto = ls.get("simnfl_trial_autorun");
    if (s.used && auto && auto === s.game) {
      try { localStorage.removeItem("simnfl_trial_autorun"); } catch (e) {}
      ls.set("simnfl_trial_ran", s.game + "|" + s.version);
      var tries = 0, t = setInterval(function () { if (window.showScreen && currentGame()) { clearInterval(t); window.showScreen("game:" + s.game); } else if (++tries > 60) clearInterval(t); }, 250);
    }
  });
})();
