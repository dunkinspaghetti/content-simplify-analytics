// The AIDA questionnaire, written once (D-66). The template download (34 columns) and the Google
// Form question list both read this list, so the wording and the answer choices cannot drift.
// Question wording: the Data Collection tab of the Founder script. Answer choices: the Raw Data
// dropdowns, so a filled form loads without editing.

import type { AidaField } from "./columns.ts";

export type SurveyKind = "choice" | "multi" | "scale" | "yesno" | "open" | "text";

export interface SurveyItem {
  id: string;
  section: "A" | "B" | "C" | "D" | "P" | "meta";
  question: string;
  kind: SurveyKind;
  // Choices for choice, multi and yesno. Scale text for scale.
  options?: readonly string[];
  scale?: string;
  // 1-based position in the 34 template columns, null when the template has no column for it.
  col: number | null;
  // Template header, single line. The sheet writes "Findability" then a line break then "(1–5)".
  column?: string;
  // The field the engine reads from this column, when it reads one.
  field?: AidaField;
  // A line for the form builder, shown under the question in the Google Form list.
  note?: string;
}

const YES_NO = ["Yes", "No"] as const;

export const AIDA_SURVEY: readonly SurveyItem[] = [
  {
    id: "M1",
    section: "meta",
    question: "Response ID",
    kind: "text",
    col: 1,
    column: "Response ID",
    field: "responseId",
  },
  {
    id: "M2",
    section: "meta",
    question: "Timestamp",
    kind: "text",
    col: 2,
    column: "Timestamp",
    field: "timestamp",
  },
  {
    id: "M3",
    section: "meta",
    question: "Collection Method",
    kind: "choice",
    options: ["Google Forms", "Manual Entry", "CSV Import"],
    col: 3,
    column: "Collection Method",
  },
  {
    id: "A1",
    section: "A",
    question: "How did you first hear about us?",
    kind: "choice",
    options: [
      "Social Media",
      "Search Engine",
      "Word of Mouth",
      "Advertisement",
      "Walk-in / Physical Location",
      "Email / Newsletter",
      "Event / Fair",
      "Other",
    ],
    col: 8,
    column: "Discovery Channel",
    field: "discoveryChannel",
  },
  {
    id: "A2",
    section: "A",
    question: "Before today, how many times had you seen or heard about our brand?",
    kind: "choice",
    options: ["First time", "2-3 times", "4-6 times", "7+ times"],
    col: 9,
    column: "Prior Exposures",
  },
  {
    id: "A3",
    section: "A",
    question: "When you first came across our brand, what did you notice first?",
    kind: "choice",
    options: [
      "Product / Service",
      "Price or Offer",
      "Visual Design",
      "Recommendation",
      "Brand Name",
      "Unsure",
    ],
    col: 10,
    column: "First Notice Element",
  },
  {
    id: "A4",
    section: "A",
    question: "How easy was it to find information about us when you first looked?",
    kind: "scale",
    scale: "1 = Very Difficult, 5 = Very Easy",
    col: 11,
    column: "Findability (1–5)",
    field: "findability",
  },
  {
    id: "A5",
    section: "A",
    question: "How would you describe your awareness of what we offer before you engaged?",
    kind: "choice",
    options: [
      "No idea what you sold",
      "Vague idea",
      "Knew product/service category",
      "Knew specifics",
    ],
    col: 12,
    column: "Pre-Engagement Awareness",
    field: "knowledge",
  },
  {
    id: "A6",
    section: "A",
    question: "What first caught your attention about our business?",
    kind: "open",
    col: 31,
    column: "Open: Awareness",
  },
  {
    id: "A7",
    section: "A",
    question: "Have you seen or heard our brand mentioned by someone you trust?",
    kind: "yesno",
    options: YES_NO,
    col: 13,
    column: "Trusted Mention",
  },
  {
    id: "B1",
    section: "B",
    question: "After first discovering us, what did you do next?",
    kind: "choice",
    options: [
      "Visited website / social media",
      "Searched for reviews online",
      "Asked someone I know",
      "Visited physical store",
      "Did nothing / came back later",
      "Other",
    ],
    col: 14,
    column: "Post-Discovery Action",
  },
  {
    id: "B2",
    section: "B",
    question: "How engaging did you find our content, posts, or product descriptions?",
    kind: "scale",
    scale: "1 = Not at all engaging, 5 = Extremely engaging",
    col: 15,
    column: "Content Engagement (1–5)",
    field: "contentEngagement",
  },
  {
    id: "B3",
    section: "B",
    question: "Which of the following kept your interest? (Select all)",
    kind: "multi",
    options: [
      "Clear explanation of product/service",
      "Customer reviews or testimonials",
      "Photos or videos in use",
      "Competitive pricing",
      "Promotion or limited-time offer",
      "Overall look and feel",
      "None, not sure",
    ],
    col: 16,
    column: "Interest Retention Factors",
  },
  {
    id: "B4",
    section: "B",
    question: "How well did we communicate the benefits of our product or service?",
    kind: "scale",
    scale: "1 = Not at all clearly, 5 = Extremely clearly",
    col: 17,
    column: "Benefit Comm (1–5)",
    field: "benefitComm",
  },
  {
    id: "B5",
    section: "B",
    question: "Did you sign up for any of the following? (Select all)",
    kind: "multi",
    options: [
      "Email newsletter",
      "Free trial or sample",
      "Loyalty or rewards program",
      "SMS/WhatsApp notifications",
      "None of the above",
    ],
    col: 18,
    column: "Opt-in Actions",
  },
  {
    id: "B6",
    section: "B",
    question: "What question did you most want answered before deciding to explore further?",
    kind: "open",
    col: 32,
    column: "Open: Interest",
  },
  {
    id: "B7",
    section: "B",
    question:
      "How likely were you to lose interest and move to a competitor after first impression?",
    kind: "scale",
    scale: "1 = Not at all likely, 5 = Very likely",
    col: null,
  },
  {
    id: "C1",
    section: "C",
    question:
      "What was the single most important factor that made you want our product or service?",
    kind: "choice",
    options: [
      "Solved a specific problem",
      "Price was right",
      "Trust / reviews",
      "Friend or influencer recommendation",
      "Superior quality",
      "Promotion / deal",
      "Other",
    ],
    col: 21,
    column: "Primary Purchase Driver",
  },
  {
    id: "C2",
    section: "C",
    question: "How strongly did you feel our product or service was the right fit for your needs?",
    kind: "scale",
    scale: "1 = Not at all, 5 = Perfectly matched",
    col: 20,
    column: "Product Fit (1–5)",
    field: "productFit",
  },
  {
    id: "C3",
    section: "C",
    question: "Did you compare us to any competitors before deciding?",
    kind: "yesno",
    options: YES_NO,
    col: 19,
    column: "Compared Competitors",
  },
  {
    id: "C3a",
    section: "C",
    question: "(If Yes) What made you choose us over alternatives?",
    kind: "open",
    col: null,
  },
  {
    id: "C4",
    section: "C",
    question: "Which built the most trust in your decision? (Select all)",
    kind: "multi",
    options: [
      "Customer reviews",
      "Photos or videos",
      "Money-back guarantee",
      "Professional appearance",
      "Personal recommendation",
      "Social media presence",
      "None",
    ],
    col: null,
  },
  {
    id: "C5",
    section: "C",
    question: "How much did pricing influence your desire to purchase?",
    kind: "scale",
    scale: "1 = Not a factor, 5 = Most important factor",
    col: 22,
    column: "Price Influence (1–5)",
    field: "priceInfluence",
  },
  {
    id: "C6",
    section: "C",
    question: 'Was there a specific moment that made you think "Yes, I want this"?',
    kind: "open",
    col: 33,
    column: "Open: Desire",
  },
  {
    id: "C7",
    section: "C",
    question: "How emotionally connected did you feel to our brand before deciding?",
    kind: "scale",
    scale: "1 = Not connected, 5 = Very strongly connected",
    col: 23,
    column: "Emotional Connection (1–5)",
    field: "emotionalConnection",
  },
  {
    id: "D1",
    section: "D",
    question: "What did you ultimately do as a result of your interest?",
    kind: "choice",
    options: [
      "Made a purchase",
      "Booked appointment / consultation",
      "Submitted inquiry / quote request",
      "Downloaded / signed up for free item",
      "No action yet",
      "Other",
    ],
    col: 24,
    column: "Action Taken",
    field: "actionTaken",
  },
  {
    id: "D2",
    section: "D",
    question: "How easy was it to complete your purchase or action?",
    kind: "scale",
    scale: "1 = Very difficult, 5 = Extremely easy",
    col: 25,
    column: "Purchase Ease (1–5)",
    field: "purchaseEase",
    note: "Not required when D1 is No action yet. Leave the question optional or skip it for those people (F5).",
  },
  {
    id: "D3",
    section: "D",
    question: "Did anything almost stop you from completing your action?",
    kind: "choice",
    options: [
      "None, process was smooth",
      "Price higher than expected",
      "Unsure product was right fit",
      "Checkout / booking process confusing",
      "Not enough information",
      "Delivery / availability issue",
      "Got distracted, came back later",
      "Other",
    ],
    col: 26,
    column: "Friction Point",
  },
  {
    id: "D4",
    section: "D",
    question: "How long from first discovering us to taking action?",
    kind: "choice",
    options: ["Same day", "2-3 days", "1 week", "2-4 weeks", "More than a month"],
    col: 27,
    column: "Decision Timeline",
    field: "decisionTimeline",
  },
  {
    id: "D5",
    section: "D",
    question: "Was there a specific trigger that pushed you to act when you did?",
    kind: "choice",
    options: [
      "Limited-time discount / sale",
      "Urgent need",
      "Positive review read",
      "Follow-up message (email / SMS / ad)",
      "Just decided",
      "Other",
    ],
    col: 28,
    column: "Conversion Trigger",
  },
  {
    id: "D6",
    section: "D",
    question: "Would you purchase from us again or recommend us?",
    kind: "yesno",
    options: YES_NO,
    col: 29,
    column: "Would Recommend",
    field: "wouldRecommend",
  },
  {
    id: "D6a",
    section: "D",
    question: "(If No/unsure) What would need to change for you to do so?",
    kind: "open",
    col: 34,
    column: "Open: Action",
  },
  {
    id: "D7",
    section: "D",
    question: "How satisfied are you with your overall experience from discovery to action?",
    kind: "scale",
    scale: "1 = Very dissatisfied, 5 = Extremely satisfied",
    col: 30,
    column: "Overall Satisfaction (1–5)",
    field: "satisfaction",
  },
  {
    id: "P1",
    section: "P",
    question: "Age Range",
    kind: "choice",
    options: ["Under 18", "18-24", "25-34", "35-44", "45-54", "55+"],
    col: 4,
    column: "Age Range",
    field: "ageRange",
  },
  {
    id: "P2",
    section: "P",
    question: "Gender",
    kind: "choice",
    options: ["Male", "Female", "Non-binary", "Prefer not to say"],
    col: 5,
    column: "Gender",
  },
  { id: "P3", section: "P", question: "Location / City", kind: "open", col: 6, column: "Location" },
  {
    id: "P4",
    section: "P",
    question: "How would you describe yourself as a customer?",
    kind: "choice",
    options: ["First-time", "Returning (2-3x)", "Loyal (4+)"],
    col: 7,
    column: "Customer Type",
    field: "customerType",
  },
];

// The template header row, in the sheet's column order. 34 columns, so a filled survey sheet loads
// as is.
export const AIDA_TEMPLATE_HEADERS: readonly string[] = AIDA_SURVEY.filter((q) => q.col !== null)
  .sort((a, b) => (a.col ?? 0) - (b.col ?? 0))
  .map((q) => q.column ?? q.question);

// The question wording that fills one engine field, for the header matcher: a Google Form export
// has the question text as its header.
export function questionTextOf(field: AidaField): string | undefined {
  return AIDA_SURVEY.find((q) => q.field === field && q.section !== "meta")?.question;
}

const SECTION_TITLE: Record<SurveyItem["section"], string> = {
  meta: "",
  A: "Section A, Awareness",
  B: "Section B, Interest",
  C: "Section C, Desire",
  D: "Section D, Action",
  P: "Section P, About you (optional)",
};

const KIND_TEXT: Record<SurveyKind, string> = {
  choice: "Multiple choice (one answer)",
  multi: "Checkboxes (many answers)",
  scale: "Linear scale, 1 to 5",
  yesno: "Multiple choice, Yes or No",
  open: "Paragraph or short answer",
  text: "Short answer",
};

// The question list to paste into a Google Form, in the questionnaire's order. Each entry names the
// template column its answer goes into. Questions the template has no column for say so.
export function googleFormQuestionList(): string {
  const lines: string[] = [
    "AIDA survey, question list for a Google Form",
    "",
    "Form description: This survey takes 8 to 12 minutes. For scale questions, 1 means Strongly Disagree or Not at all, and 5 means Strongly Agree or Absolutely yes.",
    "Form settings: Responses, Collect no email. Scale questions are required, use Linear scale, 1 to 5, with the labels shown. Choice questions use the options exactly as written, so the answers load without editing.",
    "Then link the form to a sheet, download it as CSV and load it in the app. The question text is the column header, and the app reads it.",
  ];
  let section: SurveyItem["section"] | "" = "";
  for (const q of AIDA_SURVEY) {
    if (q.section === "meta") continue;
    if (q.section !== section) {
      section = q.section;
      lines.push("", SECTION_TITLE[q.section]);
    }
    lines.push(`${q.id}. ${q.question}`, `   Type: ${KIND_TEXT[q.kind]}`);
    if (q.kind === "scale") lines.push(`   Labels: ${q.scale ?? ""}`);
    if (q.options) lines.push("   Options, one per line:", ...q.options.map((o) => `     ${o}`));
    if (q.note) lines.push(`   Note: ${q.note}`);
    lines.push(
      q.col === null
        ? "   Not loaded: the template has no column for this answer."
        : `   Template column: ${q.column ?? ""}`,
    );
  }
  return lines.join("\n");
}
