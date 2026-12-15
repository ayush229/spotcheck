import type { Claim, ClaimKind, Evidence, PanelReview, PanelRole, Verdict } from "./types";
import { createLocator } from "./locate";

export const SAMPLE_TITLE = "Moving our delivery fleet to electric";
export const SAMPLE_AUTHOR = "Priya Nair";
export const SAMPLE_BRIEF =
  "Decide whether to approve $342,000 to replace all 14 delivery vans with electric ones this spring.";

export const SAMPLE_CONTENT = `# Moving our delivery fleet to electric

Hollin & Rye runs 14 diesel vans out of the Weir Street bakery. This paper recommends replacing all 14 with electric vans in spring 2027.

## Why now

The city’s low-emission zone takes effect in March 2027. From that date, every diesel van entering the centre pays a $24 daily charge. Customers increasingly choose bakeries that deliver cleanly, and acting early will set us apart from larger competitors.

## What it costs to run

Last year the fleet used $118,400 of diesel and cost $31,500 to maintain. Electric vans covering the same routes would use about $26,900 of electricity a year, with maintenance falling to $12,600. Together that saves $110,400 every year.

## What it costs to buy

The fourteen vans come to $581,000. Selling the current fleet brings in $168,000, and the state rebate returns a further $105,000. Adding $34,000 for chargers, the net investment is $342,000.

At the projected savings, the project pays for itself in 3.1 years.

## Will it work day to day

The new vans have a range of 126 miles, which covers every route we run, including the 97-mile coastal loop. All 14 vans can charge overnight on the existing electrical supply, so no building work is needed. Drivers will need half a day of training, which the supplier provides free of charge.

## Recommendation

We should place the order by 31 January to secure delivery before the zone takes effect. Waiting a year would cost more than acting now.
`;

export const SAMPLE_SOURCES = [
  {
    key: "ledger",
    name: "Fleet ledger 2026.xlsx",
    kind: "sheet",
    content: `Item | Amount
Diesel, 14 vans | $84,100
Servicing and repairs | $31,500
Insurance | $22,960
Longest route (coastal loop) | 97 miles
Average route | 54 miles`,
  },
  {
    key: "quote",
    name: "Supplier quote.pdf",
    kind: "pdf",
    content: `Quotation for 14 electric delivery vans.
Unit price $41,500, total $581,000. Trade-in value for 14 diesel vans: $168,000.
Rated range 126 miles. In temperatures below 20°F, expect a usable range of about 88 miles.
Estimated electricity for the routes supplied: $26,900 per year. Estimated servicing: $12,600 per year.
Half-day driver handover included at no charge.
State clean-vehicle rebate: $7,500 per van, subject to application.
Delivery is 10 to 12 weeks from order.`,
  },
  {
    key: "notice",
    name: "City zone notice.pdf",
    kind: "pdf",
    content: `The Low-Emission Zone will come into force on 1 September 2027.
Diesel vehicles entering the zone will be charged $24 per day.
Local businesses may apply for a six-month exemption.`,
  },
  {
    key: "survey",
    name: "Electrician site visit.docx",
    kind: "doc",
    content: `Weir Street site visit, 12 November.
The existing supply can support six chargers running overnight. Fourteen would need a supply upgrade, which we estimate at $48,000 and eight weeks of work.
Six wall chargers supplied and fitted: $34,000.`,
  },
] as const;

type SourceKey = (typeof SAMPLE_SOURCES)[number]["key"];

interface Spec {
  id: string;
  kind: ClaimKind;
  quote: string;
  statement: string;
  stakes: number;
  stakesReason: string;
  verifiability: number;
  checkHint: string;
  verdict: Verdict;
  finding: string;
  dependsOn?: string[];
  evidence?: [SourceKey, string][];
  /** Concern and note from the fact checker, the executive and the adversary. */
  panel?: [number, string, number, string, number, string];
}

const SPECS: Spec[] = [
  {
    id: "fleet",
    kind: "fact",
    quote: "Hollin & Rye runs 14 diesel vans out of the Weir Street bakery.",
    statement: "The current fleet is 14 diesel vans.",
    stakes: 2,
    stakesReason: "Sets the size of the order.",
    verifiability: 5,
    checkHint: "Compare with the ledger.",
    verdict: "supported",
    finding: "The ledger lists diesel for 14 vans.",
    evidence: [["ledger", "Diesel, 14 vans | $84,100"]],
  },
  {
    id: "ask",
    kind: "recommendation",
    quote: "This paper recommends replacing all 14 with electric vans in spring 2027.",
    statement: "Replace all 14 vans in spring 2027.",
    stakes: 5,
    stakesReason: "This is the decision you’re being asked to make.",
    verifiability: 2,
    checkHint: "Check the payback, the charging and the deadline first. This rests on all three.",
    verdict: "partial",
    finding:
      "The sources support switching, but not all 14 vans on this timetable: the site can charge six, and the zone starts later than stated.",
    dependsOn: ["payback", "charging", "range", "zone"],
    evidence: [["survey", "The existing supply can support six chargers running overnight."]],
    panel: [
      2, "Rests on two figures that don’t match the sources.",
      1, "The direction is right. The size of the first order isn’t proven.",
      3, "A six-van pilot would meet the deadline with no building work. The paper never considers it.",
    ],
  },
  {
    id: "zone",
    kind: "fact",
    quote: "The city’s low-emission zone takes effect in March 2027.",
    statement: "The zone starts in March 2027.",
    stakes: 5,
    stakesReason: "It’s the only reason given for acting this spring.",
    verifiability: 5,
    checkHint: "Look up the start date in the city notice.",
    verdict: "contradicted",
    finding: "The city notice gives 1 September 2027, six months later than the paper says.",
    evidence: [["notice", "The Low-Emission Zone will come into force on 1 September 2027."]],
    panel: [
      3, "The date is wrong by six months.",
      3, "Without this deadline there’s no rush to order in January.",
      2, "The notice also offers a six-month exemption, which the paper leaves out.",
    ],
  },
  {
    id: "charge",
    kind: "number",
    quote: "every diesel van entering the centre pays a $24 daily charge",
    statement: "Diesel vans will pay $24 a day.",
    stakes: 3,
    stakesReason: "Affects the cost of waiting.",
    verifiability: 5,
    checkHint: "Compare with the city notice.",
    verdict: "supported",
    finding: "The city notice gives the same charge.",
    evidence: [["notice", "Diesel vehicles entering the zone will be charged $24 per day."]],
  },
  {
    id: "customers",
    kind: "inference",
    quote: "Customers increasingly choose bakeries that deliver cleanly",
    statement: "Customers prefer bakeries with clean delivery.",
    stakes: 2,
    stakesReason: "A supporting argument. The numbers don’t use it.",
    verifiability: 2,
    checkHint: "Ask for a survey or sales data.",
    verdict: "unsupported",
    finding: "None of the four sources mentions customer preference.",
    panel: [
      2, "No source given.",
      0, "It doesn’t change the decision.",
      2, "Reads like filler. Remove it or prove it.",
    ],
  },
  {
    id: "diesel",
    kind: "number",
    quote: "Last year the fleet used $118,400 of diesel",
    statement: "Diesel cost $118,400 last year.",
    stakes: 5,
    stakesReason: "The savings and the payback are both built on it.",
    verifiability: 5,
    checkHint: "Compare with the diesel line in the ledger.",
    verdict: "contradicted",
    finding: "The ledger shows $84,100. The paper overstates diesel by $34,300.",
    evidence: [["ledger", "Diesel, 14 vans | $84,100"]],
    panel: [
      3, "Doesn’t match the ledger.",
      3, "This inflates the whole business case.",
      3, "Every saving in the paper starts from this number.",
    ],
  },
  {
    id: "upkeep",
    kind: "number",
    quote: "cost $31,500 to maintain",
    statement: "Maintenance cost $31,500 last year.",
    stakes: 3,
    stakesReason: "Feeds the savings figure.",
    verifiability: 5,
    checkHint: "Compare with the ledger.",
    verdict: "supported",
    finding: "Matches the servicing line in the ledger.",
    evidence: [["ledger", "Servicing and repairs | $31,500"]],
  },
  {
    id: "power",
    kind: "number",
    quote: "Electric vans covering the same routes would use about $26,900 of electricity a year",
    statement: "Electricity will cost about $26,900 a year.",
    stakes: 3,
    stakesReason: "Feeds the savings figure.",
    verifiability: 4,
    checkHint: "Compare with the supplier quote.",
    verdict: "supported",
    finding: "Matches the supplier’s estimate.",
    evidence: [["quote", "Estimated electricity for the routes supplied: $26,900 per year."]],
    panel: [0, "", 0, "", 1, "It’s the seller’s own estimate."],
  },
  {
    id: "savings",
    kind: "number",
    quote: "Together that saves $110,400 every year.",
    statement: "The switch saves $110,400 a year.",
    stakes: 5,
    stakesReason: "The main financial argument.",
    verifiability: 4,
    checkHint: "Redo the sum with the ledger’s diesel figure.",
    verdict: "contradicted",
    finding: "With the ledger’s $84,100 for diesel, the saving is $76,100 a year.",
    dependsOn: ["diesel", "upkeep", "power"],
    evidence: [
      ["ledger", "Diesel, 14 vans | $84,100"],
      [
        "quote",
        "Estimated electricity for the routes supplied: $26,900 per year. Estimated servicing: $12,600 per year.",
      ],
    ],
    panel: [
      3, "The sum is right but one input is wrong.",
      3, "The true saving is about a third lower.",
      2, "Follows from the diesel error.",
    ],
  },
  {
    id: "price",
    kind: "number",
    quote: "The fourteen vans come to $581,000.",
    statement: "The vans cost $581,000.",
    stakes: 4,
    stakesReason: "The largest cost.",
    verifiability: 5,
    checkHint: "Compare with the supplier quote.",
    verdict: "supported",
    finding: "Matches the quote.",
    evidence: [["quote", "Unit price $41,500, total $581,000."]],
  },
  {
    id: "rebate",
    kind: "number",
    quote: "the state rebate returns a further $105,000",
    statement: "The state rebate is worth $105,000.",
    stakes: 4,
    stakesReason: "Nearly a third of the net investment.",
    verifiability: 4,
    checkHint: "Ask whether the application has been approved.",
    verdict: "partial",
    finding:
      "The amount is right for 14 vans, but the rebate depends on an application. The paper treats it as certain.",
    evidence: [["quote", "State clean-vehicle rebate: $7,500 per van, subject to application."]],
    panel: [
      1, "The amount matches. The certainty doesn’t.",
      2, "That’s $105,000 of risk nobody has mentioned.",
      2, "If it’s refused, the investment rises to $447,000.",
    ],
  },
  {
    id: "net",
    kind: "number",
    quote: "the net investment is $342,000",
    statement: "The net investment is $342,000.",
    stakes: 5,
    stakesReason: "The amount you’re approving.",
    verifiability: 4,
    checkHint: "Add the supply upgrade from the electrician’s visit.",
    verdict: "partial",
    finding:
      "The sum is correct, but it leaves out the $48,000 supply upgrade needed to charge 14 vans.",
    dependsOn: ["price", "rebate", "charging"],
    evidence: [
      [
        "survey",
        "Fourteen would need a supply upgrade, which we estimate at $48,000 and eight weeks of work.",
      ],
    ],
    panel: [
      2, "Adds up, but a cost is missing.",
      3, "The real request is at least $390,000.",
      2, "$34,000 buys six chargers, not fourteen.",
    ],
  },
  {
    id: "payback",
    kind: "number",
    quote: "the project pays for itself in 3.1 years",
    statement: "Payback takes 3.1 years.",
    stakes: 5,
    stakesReason: "The headline number for approval.",
    verifiability: 4,
    checkHint: "Divide the net investment by the corrected saving.",
    verdict: "contradicted",
    finding: "At $76,100 a year, $342,000 takes 4.5 years to recover.",
    dependsOn: ["savings", "net"],
    evidence: [["ledger", "Diesel, 14 vans | $84,100"]],
    panel: [
      3, "Should be about 4.5 years.",
      3, "Still acceptable, but it’s a different decision.",
      2, "Over five years once the supply upgrade is included.",
    ],
  },
  {
    id: "range",
    kind: "fact",
    quote:
      "The new vans have a range of 126 miles, which covers every route we run, including the 97-mile coastal loop.",
    statement: "The vans can cover every route, including the 97-mile one.",
    stakes: 4,
    stakesReason: "If it’s wrong, deliveries fail in winter.",
    verifiability: 5,
    checkHint: "Read the cold-weather line in the quote.",
    verdict: "partial",
    finding:
      "True in mild weather. Below 20°F the range falls to about 88 miles, short of the coastal loop.",
    evidence: [
      ["quote", "In temperatures below 20°F, expect a usable range of about 88 miles."],
      ["ledger", "Longest route (coastal loop) | 97 miles"],
    ],
    panel: [
      1, "The rated range is quoted correctly.",
      1, "One route. It can be managed.",
      3, "The coastal loop would strand a van in January.",
    ],
  },
  {
    id: "charging",
    kind: "fact",
    quote:
      "All 14 vans can charge overnight on the existing electrical supply, so no building work is needed.",
    statement: "The site can charge all 14 vans as it is.",
    stakes: 5,
    stakesReason: "Without charging, the vans can’t run.",
    verifiability: 5,
    checkHint: "Compare with the electrician’s note.",
    verdict: "contradicted",
    finding:
      "The electrician says the supply supports six chargers. Fourteen needs a $48,000 upgrade and eight weeks of work.",
    evidence: [
      [
        "survey",
        "The existing supply can support six chargers running overnight. Fourteen would need a supply upgrade, which we estimate at $48,000 and eight weeks of work.",
      ],
    ],
    panel: [
      3, "The site visit says the opposite.",
      3, "Adds $48,000 and two months.",
      3, "Eight vans would have nowhere to charge on day one.",
    ],
  },
  {
    id: "training",
    kind: "commitment",
    quote:
      "Drivers will need half a day of training, which the supplier provides free of charge.",
    statement: "Training takes half a day and is free.",
    stakes: 1,
    stakesReason: "Small cost either way.",
    verifiability: 5,
    checkHint: "Compare with the quote.",
    verdict: "supported",
    finding: "The quote includes a half-day handover at no charge.",
    evidence: [["quote", "Half-day driver handover included at no charge."]],
  },
  {
    id: "order",
    kind: "recommendation",
    quote: "We should place the order by 31 January to secure delivery before the zone takes effect.",
    statement: "Order by 31 January to beat the deadline.",
    stakes: 4,
    stakesReason: "Forces a fast decision.",
    verifiability: 4,
    checkHint: "Work back from the real start date.",
    verdict: "contradicted",
    finding:
      "Delivery takes 10 to 12 weeks and the zone starts in September, so an order in early June would still arrive in time.",
    dependsOn: ["zone"],
    evidence: [
      ["quote", "Delivery is 10 to 12 weeks from order."],
      ["notice", "The Low-Emission Zone will come into force on 1 September 2027."],
    ],
    panel: [
      2, "Follows from the wrong start date.",
      3, "There are four more months to get this right.",
      3, "Manufactured urgency.",
    ],
  },
  {
    id: "waiting",
    kind: "inference",
    quote: "Waiting a year would cost more than acting now.",
    statement: "Waiting a year costs more than going ahead.",
    stakes: 4,
    stakesReason: "Closes off the main alternative.",
    verifiability: 2,
    checkHint: "Ask for the sum behind it.",
    verdict: "unsupported",
    finding: "No figures in the paper or the sources support this.",
    dependsOn: ["charge", "savings"],
    panel: [
      2, "No calculation shown.",
      1, "Plausible. I’d still want the sum.",
      3, "Electric van prices may fall. The paper doesn’t compare.",
    ],
  },
];

const PANEL: PanelReview[] = [
  {
    role: "checker",
    stance: "reject",
    overall:
      "Several statements conflict with the attached sources. The diesel figure is the most serious, because the savings and the payback are built on it.",
  },
  {
    role: "executive",
    stance: "revise",
    overall:
      "Going electric still makes sense at a 4.5-year payback. I’d send this back for corrected numbers and a smaller first order.",
  },
  {
    role: "adversary",
    stance: "reject",
    overall:
      "The deadline is wrong and the charging doesn’t work. A six-van pilot fits the building as it stands, and the paper never mentions it.",
  },
];

const MISSING = [
  "A smaller option, such as starting with the six vans the site can charge today",
  "What happens to the budget if the state rebate is refused",
];

const ROLES: PanelRole[] = ["checker", "executive", "adversary"];

/** 0 when the panel agrees, 1 when one reviewer is alarmed and another isn’t at all. */
export function disagreementOf(concerns: number[]): number {
  return concerns.length < 2 ? 0 : (Math.max(...concerns) - Math.min(...concerns)) / 3;
}

/** The worked example given to new accounts and shown on the home page. */
export function buildSample() {
  const locator = createLocator(SAMPLE_CONTENT);
  const sources = SAMPLE_SOURCES.map((s) => ({
    id: s.key as string,
    name: s.name as string,
    kind: s.kind as string,
    content: s.content as string,
  }));
  const claims: Claim[] = SPECS.map((spec, position) => {
    const span = locator.find(spec.quote);
    const panel = spec.panel ?? [0, "", 0, "", 0, ""];
    const opinions = ROLES.map((role, i) => ({
      role,
      concern: panel[i * 2] as number,
      note: panel[i * 2 + 1] as string,
    }));
    const concerns = opinions.map((o) => o.concern);
    const evidence: Evidence[] = (spec.evidence ?? []).map(([key, quote], i) => {
      const source = SAMPLE_SOURCES.find((s) => s.key === key)!;
      const at = createLocator(source.content).find(quote);
      return {
        id: `${spec.id}-${i}`,
        sourceId: key,
        url: null,
        title: source.name,
        quote,
        startAt: at?.start ?? null,
        endAt: at?.end ?? null,
      };
    });
    return {
      id: spec.id,
      position,
      kind: spec.kind,
      statement: spec.statement,
      quote: spec.quote,
      startAt: span?.start ?? null,
      endAt: span?.end ?? null,
      stakes: spec.stakes,
      stakesReason: spec.stakesReason,
      verifiability: spec.verifiability,
      checkHint: spec.checkHint,
      verdict: spec.verdict,
      finding: spec.finding,
      concern: concerns.reduce((a, b) => a + b, 0) / concerns.length,
      disagreement: disagreementOf(concerns),
      dependsOn: spec.dependsOn ?? [],
      evidence,
      opinions,
      gut: null,
      revealed: false,
      decision: null,
      note: "",
    };
  });
  return {
    title: SAMPLE_TITLE,
    author: SAMPLE_AUTHOR,
    brief: SAMPLE_BRIEF,
    content: SAMPLE_CONTENT,
    summary:
      "A proposal to replace all 14 diesel vans with electric ones this spring, for a net $342,000 and a claimed 3.1-year payback.",
    conclusion: "Order 14 electric vans by 31 January.",
    missing: MISSING,
    claims,
    panel: PANEL,
    sources,
  };
}
