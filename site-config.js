/* Simulator NFL public site settings (2026-11-27 CT). Both money features are OFF by default.
   paywall.enabled: members-only board. Since 2026-11-27 CT the full board is served only by the paywall Worker;
   the public files carry a schedule-only teaser. Off switch: bash /workspace/nfl-app/tools/paywall_off.sh
   ads.enabled: shows clearly labeled in-page ad boxes (one between sections, one in the footer).
   Never pop-ups, never full-screen ads. Preview either one with ?preview=paywall or ?preview=ads. */
window.SIM_SITE_CONFIG = {
  siteUrl: "https://fadedflystv-cyber.github.io/Simulator-nfl-data/",
  paywall: {
    enabled: true,
    priceText: "$79 / month or $349 / season",  // owner t250s1031 "Go higher" (2026-11-27 CT); one tier, no trial; paywall still disabled
    priceMonthly: 79,                    // for the paywall placeholder (disabled)
    priceSeason: 349,                    // Sept-Feb season pass (285 games incl. playoffs)
    monthlyLink: "https://buy.stripe.com/dRm5kC5iUgH5aX7grmcbC00",   // Pro Monthly $79 (ToS checkbox required at checkout)
    seasonLink: "https://buy.stripe.com/4gM6oG9zafD19T38YUcbC01",    // Season Pass $349 one-time, access to 2027-02-15
    portalUrl: "https://billing.stripe.com/p/login/dRm5kC5iUgH5aX7grmcbC00", // Stripe customer portal: cancel = stop renewal, no refunds
    workerUrl: "https://simulator-nfl-paywall.simulatornfl.workers.dev"   // live since 2026-11-27 8:30 PM CT (NFL); off switch: tools/paywall_off.sh
  },
  ads: {
    enabled: false,
    network: "",                         // e.g. "carbon" or "ethicalads" once approved; empty = labeled placeholder
    unitHtml: ""                         // network-provided snippet (static, no pop-ups) once approved
  }
};
