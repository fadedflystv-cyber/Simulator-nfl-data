/* Simulator NFL public site settings (2026-11-27 CT). Both money features are OFF by default.
   paywall.enabled: shows the members-only placeholder over game projections. A static site cannot truly
   lock data (anyone can read the JSON files), so this is a placeholder until real enforcement is set up.
   ads.enabled: shows clearly labeled in-page ad boxes (one between sections, one in the footer).
   Never pop-ups, never full-screen ads. Preview either one with ?preview=paywall or ?preview=ads. */
window.SIM_SITE_CONFIG = {
  siteUrl: "https://fadedflystv-cyber.github.io/Simulator-nfl-data/",
  paywall: {
    enabled: false,
    priceText: "$79 / month or $349 / season",  // owner t250s1031 "Go higher" (2026-11-27 CT); one tier, no trial; paywall still disabled
    priceMonthly: 79,                    // for the paywall placeholder (disabled)
    priceSeason: 349,                    // Sept-Feb season pass (285 games incl. playoffs)
    stripePaymentLink: "",               // owner's own Stripe Payment Link goes here (https://buy.stripe.com/...)
    memberLoginUrl: ""                   // later: real member sign-in (see report)
  },
  ads: {
    enabled: false,
    network: "",                         // e.g. "carbon" or "ethicalads" once approved; empty = labeled placeholder
    unitHtml: ""                         // network-provided snippet (static, no pop-ups) once approved
  }
};
