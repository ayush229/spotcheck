export interface PracticeDoc {
  slug: string;
  title: string;
  kind: string;
  content: string;
  /** Each swap turns a correct passage into an error the rest of the text can expose. */
  swaps: { original: string; altered: string; why: string }[];
}

export const PRACTICE_DOCS: PracticeDoc[] = [
  {
    slug: "clinic",
    title: "Clinic opening hours trial",
    kind: "Report",
    content: `# Clinic opening hours trial

## Summary

Between January and June, two of our five clinics opened until 8 pm on weekdays. This report compares them with the three clinics that kept normal hours and recommends extending the change to all five.

## What we measured

The two trial clinics saw 6,240 patients over the six months, an average of 1,040 a month. Of those, 1,560 came after 5 pm, which is one in four visits.

Missed appointments at the trial clinics fell from 12% to 9%, a drop of three percentage points. At the three other clinics the rate stayed at 12% throughout.

## What it cost

Evening opening needs one extra nurse and one receptionist at each clinic. Across the two clinics that came to $96,000 for six months, or $8,000 per clinic per month.

Each evening visit therefore cost about $62 in extra staffing. A visit to the out-of-hours service costs us $140.

## What patients said

We surveyed 400 patients at the trial clinics and 312 replied, a response rate of 78%. Eight in ten said evening hours made it easier to attend.

## Recommendation

Extend evening hours to the remaining three clinics from September. At the same staffing cost, this adds $24,000 a month. We suggest reviewing the results after six months, in March.`,
    swaps: [
      {
        original: "an average of 1,040 a month",
        altered: "an average of 1,240 a month",
        why: "6,240 patients over six months is 1,040 a month.",
      },
      {
        original: "which is one in four visits",
        altered: "which is one in three visits",
        why: "1,560 of 6,240 visits is one in four.",
      },
      {
        original: "a drop of three percentage points",
        altered: "a drop of 3%",
        why: "From 12% to 9% is three percentage points, or a 25% reduction. It isn’t a 3% drop.",
      },
      {
        original: "or $8,000 per clinic per month",
        altered: "or $16,000 per clinic per month",
        why: "$96,000 across two clinics and six months is $8,000 each per month.",
      },
      {
        original: "a response rate of 78%",
        altered: "a response rate of 87%",
        why: "312 replies from 400 patients is 78%.",
      },
      {
        original: "this adds $24,000 a month",
        altered: "this adds $40,000 a month",
        why: "Three more clinics at $8,000 each is $24,000.",
      },
      {
        original: "At the three other clinics the rate",
        altered: "At the four other clinics the rate",
        why: "There are five clinics and two took part, which leaves three.",
      },
    ],
  },
  {
    slug: "subscription",
    title: "Third quarter subscription review",
    kind: "Business update",
    content: `# Third quarter subscription review

## Headline

We ended September with 18,400 paying subscribers, up from 16,000 at the end of June. That is growth of 15% in the quarter.

## Where growth came from

We added 4,100 new subscribers and lost 1,700, leaving a net gain of 2,400. Most new subscribers came through referrals, which brought in 2,460 people, 60% of the total.

The annual plan did well. At the end of September 7,360 subscribers were on it, or 40% of the base. In June the share was 35%.

## Revenue

Monthly recurring revenue reached $331,200, which works out at $18 per subscriber. The price rise in August applied only to new customers, so existing subscribers still pay the old rate.

## Cancellations

Of the 1,700 people who left, 680 named price as the main reason. That is 40% of cancellations, and the largest single group. The second most common reason, not using the product enough, accounted for 510 people.

## Next quarter

We expect to reach 20,000 subscribers by the end of December, which needs a net gain of 1,600. Because most cancellations happen in the first 60 days, we’ll focus on new customers in their first two months.`,
    swaps: [
      {
        original: "growth of 15% in the quarter",
        altered: "growth of 24% in the quarter",
        why: "From 16,000 to 18,400 is 15%. 2,400 is the number gained.",
      },
      {
        original: "60% of the total",
        altered: "66% of the total",
        why: "2,460 of 4,100 is 60%.",
      },
      {
        original: "or 40% of the base",
        altered: "or 46% of the base",
        why: "7,360 of 18,400 is 40%.",
      },
      {
        original: "which works out at $18 per subscriber",
        altered: "which works out at $21 per subscriber",
        why: "$331,200 across 18,400 subscribers is $18.",
      },
      {
        original: "so existing subscribers still pay the old rate",
        altered: "so existing subscribers now pay the higher rate",
        why: "The same sentence says the rise applied only to new customers.",
      },
      {
        original: "which needs a net gain of 1,600",
        altered: "which needs a net gain of 2,600",
        why: "20,000 minus 18,400 is 1,600.",
      },
      {
        original: "we’ll focus on new customers in their first two months",
        altered: "we’ll focus on customers in their second year",
        why: "The stated reason is cancellations in the first 60 days.",
      },
    ],
  },
  {
    slug: "office",
    title: "Office move proposal",
    kind: "Proposal",
    content: `# Office move proposal

## The decision

Our lease on Marlow Street ends on 30 June. We recommend moving to Tanner’s Yard instead of renewing.

## Space

We have 120 staff and, on a typical day, 72 of them come in. That is 60% attendance. Marlow Street has 130 desks, so about 58 sit empty each day.

Tanner’s Yard has 90 desks. At current attendance that leaves 18 spare, enough to absorb our busiest day, when 84 people came in.

## Cost

Marlow Street costs $46,000 a month and would rise by 5% on renewal, to $48,300. Tanner’s Yard costs $35,000 a month, which is $13,300 less than the renewed rent. Over a five-year lease the saving is $798,000.

The move itself will cost about $160,000, so it pays for itself in roughly 12 months.

## Timing

Tanner’s Yard is available from 1 May. That gives us two months of overlap to move teams in stages before the Marlow Street lease ends.

## Risks

Tanner’s Yard is a 12-minute walk from the station, compared with four minutes today. Eleven people told us this would be a problem. We’ll offer them a shuttle from the station for the first year.`,
    swaps: [
      {
        original: "That is 60% attendance",
        altered: "That is 72% attendance",
        why: "72 of 120 staff is 60%.",
      },
      {
        original: "so about 58 sit empty each day",
        altered: "so about 38 sit empty each day",
        why: "130 desks minus 72 people is 58.",
      },
      {
        original: "when 84 people came in",
        altered: "when 94 people came in",
        why: "Tanner’s Yard has 90 desks, so 94 people wouldn’t fit.",
      },
      {
        original: "to $48,300",
        altered: "to $50,600",
        why: "5% on $46,000 is $2,300, which makes $48,300.",
      },
      {
        original: "Over a five-year lease the saving is $798,000",
        altered: "Over a five-year lease the saving is $978,000",
        why: "$13,300 for 60 months is $798,000.",
      },
      {
        original: "That gives us two months of overlap",
        altered: "That gives us three months of overlap",
        why: "From 1 May to 30 June is two months.",
      },
      {
        original: "compared with four minutes today",
        altered: "compared with 14 minutes today",
        why: "If today’s walk were 14 minutes, a 12-minute walk wouldn’t be a drawback.",
      },
    ],
  },
  {
    slug: "reading",
    title: "Reading programme results",
    kind: "Research summary",
    content: `# Reading programme results

## Background

In September, 24 primary schools joined a year-long reading programme. Half were chosen at random to start straight away. The other 12 carried on as usual and formed the comparison group.

## Who took part

The programme covered 1,800 pupils aged seven and eight, with 900 in each group. Over the year 90 pupils moved away, leaving 1,710 for the final analysis. That is a loss of 5%.

## Results

Pupils in the programme improved by 8.4 points on the standard reading test. The comparison group improved by 5.6 points. The difference is 2.8 points, so the programme group gained 50% more.

The gain was largest for pupils who started with the lowest scores. They improved by 11.2 points, twice the gain of the comparison group.

## Limits

Teachers knew which group they were in, which may have affected how they taught. The study ran for one year, so it can’t tell us whether the gains last. Because schools were assigned at random, differences between them at the start are unlikely to explain the result.

## Cost

The programme costs $45 per pupil per year, or $40,500 for the 900 pupils who received it.`,
    swaps: [
      {
        original: "The other 12 carried on as usual",
        altered: "The other 14 carried on as usual",
        why: "Half of 24 schools is 12.",
      },
      {
        original: "That is a loss of 5%",
        altered: "That is a loss of 9%",
        why: "90 of 1,800 pupils is 5%.",
      },
      {
        original: "so the programme group gained 50% more",
        altered: "so the programme group gained 28% more",
        why: "2.8 points on top of 5.6 is 50% more.",
      },
      {
        original: "twice the gain of the comparison group",
        altered: "three times the gain of the comparison group",
        why: "11.2 is twice 5.6.",
      },
      {
        original: "so it can’t tell us whether the gains last",
        altered: "so it confirms that the gains last",
        why: "A one-year study says nothing about what happens afterwards.",
      },
      {
        original: "or $40,500 for the 900 pupils",
        altered: "or $45,000 for the 900 pupils",
        why: "900 pupils at $45 is $40,500.",
      },
      {
        original: "Because schools were assigned at random",
        altered: "Because schools volunteered for their group",
        why: "The background says schools were chosen at random.",
      },
    ],
  },
];
