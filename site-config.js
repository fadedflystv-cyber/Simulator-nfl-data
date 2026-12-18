/* Simulator NFL public site settings (2026-11-27 CT). Both money features are OFF by default.
   paywall.enabled: members-only board. Since 2026-11-27 CT the full board is served only by the paywall Worker;
   the public files carry a schedule-only teaser. Off switch: bash /workspace/nfl-app/tools/paywall_off.sh
   ads.enabled: shows clearly labeled in-page ad boxes (one between sections, one in the footer).
   Never pop-ups, never full-screen ads. Preview either one with ?preview=paywall or ?preview=ads. */
window.SIM_SITE_CONFIG = {
  siteUrl: "https://simulatornfl.pages.dev/",
  paywall: {
    enabled: true,
    priceText: "$79 / month",  // 2026-12-18 CT (NFL, Brandon t512u): season plan removed; Pro Monthly is the only plan. Monthly stays $79 until the staged $25 link exists.
    priceMonthly: 79,                    // for the paywall placeholder (disabled)
    // priceSeason / seasonLink removed 2026-12-18 CT (NFL, Brandon t512u): season plan no longer sold. Rollback: restore from backups/*_CT_NFL_drop_season_pass/.
    monthlyLink: "https://buy.stripe.com/dRm5kC5iUgH5aX7grmcbC00",   // Pro Monthly $79 (ToS checkbox required at checkout)
    portalUrl: "https://billing.stripe.com/p/login/dRm5kC5iUgH5aX7grmcbC00", // Stripe customer portal: cancel = stop renewal, no refunds
    workerUrl: "https://simulator-nfl-paywall.simulatornfl.workers.dev"   // live since 2026-11-27 8:30 PM CT (NFL); off switch: tools/paywall_off.sh
  },
  ads: {
    enabled: false,
    network: "",                         // e.g. "carbon" or "ethicalads" once approved; empty = labeled placeholder
    unitHtml: ""                         // network-provided snippet (static, no pop-ups) once approved
  }
};
