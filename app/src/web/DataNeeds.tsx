// The "What the file needs" table for one analysis: each column in plain words, an example and
// whether it can be left out. Reads the same column list as the template, so the two cannot drift
// apart.

import { columnsFor, type EngineChoice } from "./columns.ts";
import { SCROLL_REGION } from "./Plain.tsx";
import { TD, TH } from "./shell/ui.tsx";

// What each column holds, in words for a shop owner. The wording is the session's draft (D-40).
const MEANING: Record<string, string> = {
  period: "The month or week the figures belong to, such as 2025-01-01.",
  channel: "Where the marketing happened, such as Facebook, email or posters.",
  campaignName: "The name you gave the campaign.",
  reach: "How many people saw it.",
  newAudiencePct:
    "Out of every 100 people reached, how many had not seen you before. Write 25 for 25 percent.",
  adSpend: "Money you spent on it.",
  interactions: "How many people clicked, replied or otherwise responded.",
  microConv: "How many showed interest, such as leaving their details.",
  macroConv: "How many bought.",
  revenue: "Money the sales brought in.",
  avgOrderValue: "The usual size of one order.",
  repeatInteractions: "How many of the buyers had bought before.",
  communityGrowth: "How many new followers or members you gained.",
  npsScore: "How happy customers are, from -100 to 100, if you measure it.",
  orderDate: "The day of the order, such as 2026-09-03.",
  amount: "How much money the order brought in.",
  orderId:
    "A code for the order. Lines that share a code count as one order. Leave it out and each line counts as one order.",
  customerId: "A code or number that is different for every customer.",
  customerName: "The customer's name.",
  lastPurchaseDate: "The day they last bought, such as 2026-09-03.",
  totalPurchases: "How many times they have bought in total.",
  totalRevenue: "How much money they have spent in total.",
  segment:
    "High Value, Mid Value or Low Value. Leave it out and customers are split into thirds by lifetime profit.",
  aov: "The usual size of one order from this customer.",
  frequency: "How many times a year they order.",
  lifespan: "How many years they stay a customer.",
  margin:
    "Out of 100 of sales, how much is left after your cost of goods. Write 40 for 40 percent.",
  cac: "What it cost you to win this customer. Leave it out if you do not know.",
  cohortPeriod:
    "The day the group started, such as 2026-06-01. A month and year such as Jun 2026 also works.",
  newUsers: "How many new visitors, installs or sign-ups this group brought in.",
  activated: "How many of them did the first useful thing, such as ordering or setting up.",
  retained: "How many of the activated ones were still active when the retention window ended.",
  referralsSent:
    "How many invitations or recommendations they sent. Leave it blank if you do not track it.",
  referralConversions:
    "How many of those invitations turned into new users. Leave it blank if you do not track it.",
  paying: "How many of the new users paid.",
  churned: "How many of the activated users left. Leave it blank if you do not track it.",
  responseId: "A code that is different for every answer. A repeated code is left out.",
  timestamp: "When they answered. It is shown on the page and not used in any figure.",
  ageRange: "Their age group, such as 25-34.",
  customerType: "First-time, Returning (2-3x) or Loyal (4+).",
  discoveryChannel: "How they first heard of you, such as Social Media or Word of Mouth.",
  findability: "How easy you were to find, from 1 (very hard) to 5 (very easy).",
  knowledge:
    "What they knew of you beforehand: No idea what you sold, Vague idea, Knew product/service category or Knew specifics.",
  contentEngagement: "How much your content held their attention, from 1 to 5.",
  benefitComm: "How clearly you showed them the benefit, from 1 to 5.",
  productFit: "How well your offer fits what they need, from 1 to 5.",
  priceInfluence: "How much price decided it, from 1 (not at all) to 5 (the main reason).",
  emotionalConnection: "How connected they feel to you, from 1 to 5.",
  actionTaken:
    "What they did: Made a purchase, Booked appointment / consultation, Submitted inquiry / quote request, Downloaded / signed up for free item, No action yet or Other.",
  purchaseEase:
    "How easy it was to buy, from 1 to 5. Leave it blank for people who have taken no action yet.",
  decisionTimeline:
    "How long they took: Same day, 2-3 days, 1 week, 2-4 weeks or More than a month.",
  wouldRecommend: "Would they buy again or recommend you: Yes or No.",
  satisfaction: "How satisfied they are overall, from 1 to 5.",
  responseDate: "The day they answered the survey, such as 2026-09-03.",
  score: "How likely they are to recommend you, a whole number from 0 to 10.",
  verbatim: "What they wrote, if anything. It stays on the page and is not sent anywhere.",
};

export function DataNeeds({ engine }: { engine: EngineChoice }) {
  const columns = columnsFor(engine);
  return (
    <>
      <p className="mb-4 text-small text-ink-2">
        One line for each{" "}
        {engine === "orders"
          ? "order"
          : engine === "rfm"
            ? "customer"
            : engine === "clv-nps"
              ? "customer, or group of customers"
              : engine === "clv-survey" || engine === "aida"
                ? "survey answer"
                : engine === "aarrr-rarra"
                  ? "group of new users (a cohort) for each period and channel"
                  : "period and channel"}
        . The names of your columns do not have to match. You match them after you choose your file.
      </p>
      <div {...SCROLL_REGION} className="overflow-x-auto">
        <table className="w-full text-table">
          <thead className="bg-sunken">
            <tr>
              <th className={TH}>Column</th>
              <th className={TH}>What it holds</th>
              <th className={TH}>Example</th>
              <th className={TH}>Needed</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((c) => (
              <tr key={c.field}>
                <td className={`${TD} font-head font-semibold`}>{c.label}</td>
                <td className={`${TD} text-ink-2`}>{MEANING[c.field]}</td>
                <td className={`${TD} font-num tabular-nums text-ink-2`}>{c.examples[0]}</td>
                <td className={`${TD} text-ink-2`}>{c.required ? "Needed" : "Can be left out"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-small text-muted">
        Write dates as year-month-day in the English (AD) calendar. Write percentages as plain
        numbers, so 25 and not 25%.
      </p>
    </>
  );
}
