/* Simulator NFL web simulator (/app/) members-only gate. Staged 2026-11-27 CT (NFL). Loaded before app.js.
   Off unless ../site-config.js has paywall.enabled:true AND a workerUrl. When on, the app's own data.json/model.json
   requests are served from the Worker (/board?file=data|model) with the member token the main site stored (same origin).
   Signed out or no active plan: the join box is shown and no projection data loads. All sales final; no refund flow.
   Skipped inside the old 0.7.x APK (window.Android, bundled assets). The 1.0 thin app has no bridge, so it loads this page and is gated here. */
(function () {
  "use strict";
  var PW = (window.SIM_SITE_CONFIG || {}).paywall || {};
  if (!PW.enabled || !PW.workerUrl || window.Android) return;
  var API = String(PW.workerUrl).replace(/\/$/, ""), TK = "simnfl_member_token";
  /* 2026-12-03 CT NFL (t449u): signed-out users still load this week's game list (schedule teaser, no projections). Off switch: set GATE_BLOCK_SIGNED_OUT = true to restore the full-screen lock. */
  var GATE_BLOCK_SIGNED_OUT = false;
  var tok = function () { try { return localStorage.getItem(TK) || ""; } catch (e) { return ""; } };
  var realFetch = window.fetch.bind(window);
  var auth = function () { return { authorization: "Bearer " + tok() }; };
  var member = !tok() ? Promise.resolve(false) : realFetch(API + "/me", { headers: auth(), cache: "no-store" })
    .then(function (r) { return r.json(); }).then(function (j) { return !!(j.signedIn && j.entitlement && j.entitlement.active); })
    .catch(function () { return false; });
  window.SIM_MEMBER_GATE = { member: member };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var shown = false;
  // Cyber Monday 2026 (NFL): the Worker /sale says whether the 40% off first-month Pro Monthly is live (server clock + owner off switch).
  // Local preview only (t364u): ?sale_preview=1 on localhost/127.0.0.1 forces the sale price UI without arming the live sale.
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

  function salePreviewOn() {
    try {
      var h = location.hostname;
      return /(?:^|[?&])sale_preview=1(?:&|$)/.test(location.search) && (h === "localhost" || h === "127.0.0.1");
    } catch (e) { return false; }
  }
  var salePromise = salePreviewOn()
    ? Promise.resolve({ active: true, name: "Cyber Monday", plan: "both", percent: 40, code: "CYBER40", regularPrice: "349", salePrice: "209.40", monthlyRegularPrice: "79", monthlySalePrice: "47.40", now: new Date().toISOString(), startsAt: "2026-11-30T06:00:00.000Z", endsAt: new Date(Date.now() + 3 * 3600e3).toISOString() })
    : realFetch(API + "/sale", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && j.active && j.percent && j.salePrice && j.code ? j : null; }).catch(function () { return null; });
  function showJoin() {
    if (shown) return; shown = true;
    document.documentElement.classList.add("mg-locked");
    var plan = function (href, name, price) { return href ? '<a class="mg-plan" href="' + esc(href) + '" rel="noopener"><b>' + esc(name) + "</b><span>" + esc(price) + "</span></a>" : ""; };
    var box = document.createElement("div");
    box.className = "mg-wrap"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Members only");
    box.innerHTML = '<div class="mg-box"><h2>Members only</h2><p>The simulator is part of the membership: full player projections for every game, every week.</p>' +
      trustHtml() +
      plan(PW.monthlyLink, "Pro Monthly", "$" + (PW.priceMonthly || "25") + " / month") +
      /* season plan removed 2026-12-18 CT (NFL, t512u): Pro Monthly is the only plan. */
      (finalHtml() || "<p class='mg-final'><b>All sales final — no refunds.</b> By purchasing you agree to the <a href='../terms.html'>Terms</a>.</p>") +
      '<form class="mg-form" novalidate><label for="mgemail">Already a member? Get a sign-in link</label><div><input id="mgemail" type="email" autocomplete="email" required placeholder="you@email.com"><button type="submit">Send link</button></div></form>' +
      '<form class="mg-form mg-code" novalidate><label for="mgcode">Signed in on another device? Enter its 8-character code</label><div><input id="mgcode" autocomplete="one-time-code" autocapitalize="characters" required maxlength="12" placeholder="ABCD2345"><button type="submit">Sign in</button></div></form>' +
      '<p class="mg-msg" role="status"></p><p><a href="../">Back to this week\'s games</a></p></div>';
    (document.body || document.documentElement).appendChild(box);
    salePromise.then(function (sale) { // swap in Cyber Monday prices when the Worker says the sale is live (t365u: first month of Pro Monthly; season plan dropped 2026-12-18)
      if (!sale) return;
      var code = encodeURIComponent(sale.code);
      var monthly = PW.monthlyLink && sale.monthlySalePrice && box.querySelector('a.mg-plan[href^="' + PW.monthlyLink + '"]');
      if (monthly) {
        monthly.setAttribute("href", PW.monthlyLink + "?prefilled_promo_code=" + code);
        monthly.className = "mg-plan sale";
        monthly.innerHTML = "<b>Pro Monthly</b> <span class=\"mg-badge\">40% off first month</span><span><s>$" + esc(sale.monthlyRegularPrice) + "</s> <b>$" + esc(sale.monthlySalePrice) + "</b> · 40% off your first month, then $" + esc(PW.priceMonthly || "25") + "/month</span>";
      }
    });
    var say = function (t, warn) { var m = box.querySelector(".mg-msg"); m.textContent = t; m.classList.toggle("mg-warn", !!warn); };
    box.querySelector(".mg-code").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!box.querySelector("#mgcode").value.trim()) { say("Please enter the code from your other device.", true); box.querySelector("#mgcode").focus(); return; }
      realFetch(API + "/device-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: box.querySelector("#mgcode").value }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.token) { try { localStorage.setItem(TK, j.token); } catch (x) {} location.reload(); } else say(j && j.error === "no_active_membership" ? "That account has no active membership." : "That code didn't work. Codes last 10 minutes."); })
        .catch(function () { say("Please try again in a minute."); });
    });
    box.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var em = box.querySelector("#mgemail").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { say(em ? "Please enter a valid email address." : "Please enter your email address.", true); box.querySelector("#mgemail").focus(); return; }
      realFetch(API + "/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em }) })
        .then(function (r) { return r.json(); }).then(function (j) { say(j.message || "Please try again in a minute."); })
        .catch(function () { say("Please try again in a minute."); });
    });
  }
  window.fetch = function (input, init) {
    var u; try { u = new URL(typeof input === "string" ? input : input.url, location.href); } catch (e) { return realFetch(input, init); }
    var m = u.origin === location.origin && /\/(data|model)\.json$/.exec(u.pathname);
    var appDir = location.pathname.replace(/[^/]*$/, "");
    if (!m || u.pathname !== appDir + m[1] + ".json") return realFetch(input, init);
    return member.then(function (ok) {
      if (!ok) { if (GATE_BLOCK_SIGNED_OUT) { showJoin(); throw new Error("members only"); } return realFetch(input, init); }
      return realFetch(API + "/board?file=" + m[1], { headers: auth(), cache: "no-store" }).then(function (r) {
        if (r.status === 401 || r.status === 402) { if (GATE_BLOCK_SIGNED_OUT) { showJoin(); throw new Error("members only"); } return realFetch(input, init); }
        return r;
      });
    });
  };
  if (!tok() && GATE_BLOCK_SIGNED_OUT) document.addEventListener("DOMContentLoaded", showJoin);
})();
