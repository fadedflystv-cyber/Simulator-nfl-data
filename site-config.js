/* Simulator NFL public site settings (2026-11-27 CT). Both money features are OFF by default.
   paywall.enabled: shows the members-only placeholder over game projections. A static site cannot truly
   lock data (anyone can read the JSON files), so this is a placeholder until real enforcement is set up.
   ads.enabled: shows clearly labeled in-page ad boxes (one between sections, one in the footer).
   Never pop-ups, never full-screen ads. Preview either one with ?preview=paywall or ?preview=ads. */
window.SIM_SITE_CONFIG = {
  siteUrl: "https://fadedflystv-cyber.github.io/Simulator-nfl-data/",
  paywall: {
    enabled: false,
    priceText: "$49 / month or $199 / season",  // recommended 2026-11-27 (premium, one tier, no trial); owner to confirm
    priceMonthly: 49,                    // shown in the Join section and comparison table
    priceSeason: 199,                    // Sept-Feb season pass (285 games incl. playoffs)
    stripePaymentLink: "",               // owner's own Stripe Payment Link goes here (https://buy.stripe.com/...)
    memberLoginUrl: ""                   // later: real member sign-in (see report)
  },
  ads: {
    enabled: false,
    network: "",                         // e.g. "carbon" or "ethicalads" once approved; empty = labeled placeholder
    unitHtml: ""                         // network-provided snippet (static, no pop-ups) once approved
  }
};
