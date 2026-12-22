// AFS Pro, Phase 0 (tracker tasks 0.2 to 0.4): a card on the results screen that tells people Pro
// is coming and sends them to the Substack to join the waitlist. No email is collected here: the
// button only opens the Substack page in a new tab, and the click is counted as one fixed event
// name (analytics.ts). Pro itself is not built yet, so nothing here unlocks or sells anything.

// The switch for the card. Set it to false to take the card off every results screen.
export const PRO_WAITLIST_ON = true;

// Where sign-ups go: the Substack the Content Simplify site already links to.
export const PRO_WAITLIST_URL = "https://analyticsforgesim.substack.com/subscribe";

// The teaser text (task 0.4). Only what is planned for Pro v1, with no price and no date, so the
// card promises nothing the build has not settled yet.
export const PRO_TEASER = {
  title: "AFS Pro is coming",
  lead: "Pro adds more to the tools you just used. Every free tool stays free.",
  features: [
    "A branded PDF report with your business name and logo",
    "Research packages that run several tools as one study",
    "Saved runs on your own device, to compare month by month",
    "A what-if simulator to test changes before you make them",
    "A survey kit and ready spreadsheet kits",
  ],
  button: "Join the waitlist",
  note: "This opens our Substack in a new tab. Nothing from your file goes with it.",
} as const;
