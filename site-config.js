/* Simulator NFL public site settings (2026-11-27 CT). Both money features are OFF by default.
   paywall.enabled: members-only board. Since 2026-11-27 CT the full board is served only by the paywall Worker;
   the public files carry a schedule-only teaser. Off switch: bash /workspace/nfl-app/tools/paywall_off.sh
   ads.enabled: shows clearly labeled in-page ad boxes (one between sections, one in the footer).
   Never pop-ups, never full-screen ads. Preview either one with ?preview=paywall or ?preview=ads. */
window.SIM_SITE_CONFIG = {
  siteUrl: "https://simulatornfl.pages.dev/",
  paywall: {
    enabled: true,
    priceText: "$25 / month",  // 2026-12-18 CT (NFL, Brandon t512u): season plan removed; Pro Monthly is the only plan. Now $25/month (2026-12-18 CT).
    priceMonthly: "25",                    // for the paywall placeholder (disabled)
    // priceSeason / seasonLink removed 2026-12-18 CT (NFL, Brandon t512u): season plan no longer sold. Rollback: restore from backups/*_CT_NFL_drop_season_pass/.
    monthlyLink: "https://buy.stripe.com/9B67sK26I1Mb3uFb72cbC02",   // Pro Monthly $25 (new price 2026-12-11 CT, t471u; was the old monthly link dRm5kC5iUgH5aX7grmcbC00). ToS checkbox required
    portalUrl: "https://billing.stripe.com/p/login/dRm5kC5iUgH5aX7grmcbC00", // Stripe customer portal: cancel = stop renewal, no refunds
    workerUrl: "https://simulator-nfl-paywall.simulatornfl.workers.dev"   // live since 2026-11-27 8:30 PM CT (NFL); off switch: tools/paywall_off.sh
  },
  // 2026-12-19 CT (NFL, SN-96): trust block on the paywall boxes (what you get, cancel anytime, KICKOFF10, one-game trial, graded record link).
  // Off switch: set conversionTrust.enabled = false to restore the old paywall copy.
  conversionTrust: { enabled: true, recordUrl: "record.html", promoCode: "KICKOFF10", promoText: "$10 first month", promoEnds: "Dec 27" },
  ads: {
    enabled: false,
    network: "",                         // e.g. "carbon" or "ethicalads" once approved; empty = labeled placeholder
    unitHtml: ""                         // network-provided snippet (static, no pop-ups) once approved
  }
};
