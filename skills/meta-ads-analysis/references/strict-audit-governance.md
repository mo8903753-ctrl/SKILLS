# Strict Meta Ads Audit Governance

Use this reference for every account optimization, pause/enable, budget, or scaling decision.

## Operating Principles

1. Protect money first. Read-only analysis comes before live changes.
2. Complete coverage beats selective examples. Review every object with spend or results.
3. Objective-matched conversions and backend quality outrank cheap clicks or platform-only leads.
4. Full-cycle history outranks one short window unless tracking, offer, or configuration materially changed.
5. A decision must explain cause, counterevidence, risk, stop-loss, and rollback.
6. Missing or conflicting evidence must be labeled, never silently converted into certainty.

## Gate 1: Scope And Data Contract

Record before calculating:

- Account ID/name, currency, timezone, objective, optimization event, attribution window, and action-report time.
- Analysis cutoff. Exclude the current partial day from final Stop/Scale decisions.
- Full-cycle start date and every material change timestamp.
- Campaign, ad set, ad, creative, landing URL, Pixel/event, and backend/CRM data sources.
- Target CPL/CPA/ROI and the downstream definition of a qualified lead, deposit, order, or revenue.

Do not compare or aggregate rows with mismatched event definitions, attribution settings, timezones, or reporting scopes. Mark them `Incomparable`.

## Gate 2: Tracking And Attribution Health

Reconcile:

`backend/CRM truth -> eligible event -> browser/CAPI delivery -> Meta receipt -> Ads Manager attribution`

Check:

- Duplicate events, missing events, unstable `event_id`, wrong event time, test events, and consent-blocked events.
- Meta leads vs Wix/CRM/Sheet leads by day.
- Platform deposits/purchases vs payment-provider truth.
- UTM campaign/content consistency and landing URL correctness.
- Mobile and major-browser form completion.

Two consecutive days with roughly 30% or more platform/backend divergence block confident scaling and performance conclusions. Diagnose tracking first.

## Gate 3: Exhaustive Object Coverage

Create one ledger row for every:

- Campaign.
- Ad set/audience.
- Ad and named creative/copy combination.
- Material country, age, gender, placement, and device segment.

Include zero-spend configured objects separately as `Untested`. Include low-spend delivered objects as `Limited`.

Record both configured `status` and inherited `effective_status` at every hierarchy. A paused campaign or ad set can still contain child ads whose own switch is `ACTIVE`; before re-enabling the parent, explicitly pause every non-whitelisted child so it cannot resume accidentally.

Reconcile totals:

- Child-object spend must match parent spend within rounding tolerance.
- Child results must reconcile to the same action type and attribution scope.
- Count source objects and decision-ledger objects. Any delivered object missing from the ledger fails the audit.

## Gate 4: Funnel Decomposition

Build:

`Spend -> Impressions -> Reach -> Frequency -> Link Clicks -> LPV -> Lead -> Qualified Lead -> Deposit/Order -> Revenue`

Calculate:

```text
CPM = spend / impressions * 1000
Link CTR = link clicks / impressions
Link CPC = spend / link clicks
LPV rate = LPV / link clicks
Lead rate = leads / LPV
CPL = spend / leads
Qualified CPL = spend / qualified leads
Deposit/Order CPA = spend / deposits or orders
ROI = revenue / spend
```

Never diagnose from CPL alone. Locate which transition changed.

## Gate 5: Multi-Window And Change-Point Review

For every material object show:

- Lifetime/full-cycle.
- Since the last material change.
- Recent 14, 7, 5, and 3 complete days.
- The immediately preceding matched windows.
- Current partial day separately as warning-only.

Annotate audience, status, creative, copy, bid, budget, placement, landing-page, and tracking changes. Do not attribute pre-change performance to a new configuration.

## Gate 6: Delivery And Auction Diagnosis

Use impressions, reach, frequency, CPM, link CTR, and link CPC together:

- CPM up, CTR stable: auction, audience, or placement pressure.
- CPM stable/down, CPC up: CTR/creative relevance deterioration.
- Frequency up materially plus CTR down or CPC up: possible fatigue.
- Frequency low/stable: evidence against fatigue.
- Spend not delivering despite budget: bid, audience size, overlap, review, or conversion-density issue.

Fatigue requires corroboration. As a default directional rule, require roughly 20% frequency growth plus at least 15% CTR decline or 20% CPC growth in matched windows.

## Gate 7: Post-Click And Lead-Quality Diagnosis

- Low LPV/click: page speed, redirect, consent, browser, URL, or tracking issue.
- Healthy LPV/click but falling lead/LPV: message mismatch, form friction, traffic quality, page/offer change, or Lead-event error.
- Healthy Meta CPL but poor qualified/deposit rate: cheap low-quality leads; do not scale.
- Stable lead rate but rising CPL: delivery/creative cost issue.

Check landing-page version and form changes at the same timestamps as performance changes.

## Gate 8: Creative And Copy Audit

For every creative and audience pairing record:

- Spend share, impressions, link CTR, link CPC, LPV rate, lead rate, CPL/CPA, downstream quality.
- Created time, last update, active/paused history, format, hook, angle, headline, primary text, CTA, and destination.
- Performance in this audience and account-wide. A universal creative average may hide a bad pairing.

Classify evidence:

- `Proven`: meaningful spend and conversion volume across matched windows.
- `Promising`: good economics but limited volume.
- `Deteriorating`: sufficient prior evidence plus consistent recent decline.
- `Unproven`: tiny spend, one conversion, or no real delivery.
- `Invalid`: tracking or attribution makes the result unreliable.

Do not call one conversion a winner. Do not omit low-volume promising creatives. Put them in a controlled challenger queue.

Use the creative testing hierarchy:

1. Concept/angle.
2. Hook/headline/first frame.
3. Visual format.
4. Body copy/proof.
5. CTA.

Change one major variable per test cycle and maintain an iteration log.

## Gate 9: Audience, Placement, And Demographic Review

Review actual delivery by:

- Country/region.
- Audience/ad set.
- Age and gender.
- Publisher platform, placement, and device.
- Prospecting vs retargeting and exclusions.

Do not call a configured segment poor when it received no meaningful delivery. Do not scale a low-volume segment from one conversion. Distinguish audience failure from a bad creative-audience pairing.

## Gate 10: Structure, Learning, And Budget Risk

Check:

- Number of active campaigns, ad sets, and ads.
- Total configured daily budget and actual daily spend.
- Budget fragmentation and audience overlap.
- Conversion density per ad set.
- Campaign vs ad-set budget control.
- Learning status and changes made in the last 3-5 days.

Default portfolio guidance:

- Keep roughly 70% of test-period budget on proven combinations and no more than roughly 30% on experiments unless the user approves another risk level.
- Scale proven objects in controlled 15%-30% steps and normally wait 3-5 complete days between major increases.
- Avoid simultaneous bulk audience, creative, status, and budget changes. They destroy causal clarity.

## Gate 11: Evidence Status And Confidence

Assign one evidence status:

- `Untested`: no real delivery.
- `Limited`: delivered but below the decision threshold.
- `Inconclusive`: missing, conflicting, or unreliable evidence.
- `Sufficient`: enough objective-matched evidence for the proposed decision.

Score confidence from 0-10:

- Data/attribution health: 0-2.
- Spend and conversion sample: 0-2.
- Multi-window consistency: 0-2.
- Cross-layer causal evidence: 0-2.
- Downstream quality confirmation: 0-2.

Use:

- 0-3: no live decision.
- 4-6: Hold/Test only.
- 7: Pause, Cut, or controlled test with explicit risk and rollback.
- 8-10: Stop/Scale may be proposed if no blocking counterevidence exists.

## Gate 12: Decision Rules

### Historical Winner

Never stop from recent CPL alone. Require:

1. Meaningful recent 5-7 day spend.
2. CPL/CPA at least 1.5x baseline/target across two matched windows.
3. Independent fatigue, creative, placement, funnel, tracking, or downstream evidence.
4. A relevant correction tested and failed, unless conversions are zero after decisive spend or downstream quality is unusable.
5. Confidence at least 8.

Otherwise use `Keep`, `Refresh`, `Test`, or `Cut`.

### New Test

May be stopped when:

- At least three complete delivery days exist.
- Since-launch CPL/CPA is at least 1.35x baseline/target.
- Spend is at least 3x target CPL/CPA or at least five conversions exist.
- Trend is not improving and confidence is at least 8.

### Scale

Require:

- Target economics with sufficient conversion volume.
- Healthy downstream quality and tracking.
- No major unresolved change in the last review window.
- Available audience/placement headroom.
- Explicit budget step, expected effect, stop-loss, and rollback.

### Creative Enable/Disable

- `Enable core`: sufficient pairing evidence.
- `Enable challenger`: promising but limited evidence with a test threshold.
- `Pause`: reversible spend control; state the exact re-enable condition and do not describe it as a permanent failure.
- `Keep disabled`: weak or invalid evidence.
- `Refresh`: concept has value but hook/copy/format has deteriorated.

## Mandatory Counterevidence Pass

For every Stop or Scale proposal answer:

- What is the strongest reason to do the opposite?
- Is there a longer-window result that conflicts?
- Is a promising low-volume creative being omitted?
- Could tracking, page, or attribution explain the result?
- Is the object new, recently edited, or still learning?
- Would a creative/placement/funnel correction preserve value with less risk?

Unresolved counterevidence downgrades the decision.

## Money And Change-Control Proposal

Before changing live spend/status, state:

```text
Object ID and name:
Current status/budget:
Proposed status/budget:
Account-level daily spend impact:
Evidence status and confidence:
Primary evidence:
Counterevidence:
Expected benefit:
Risk:
Test or alternative action:
Stop-loss:
Rollback condition:
Next review time:
User confirmation:
```

Save a change log and read back the object after confirmed execution.

## Required Output

1. Data contract and tracking health.
2. Account funnel and matched-window changes.
3. Complete campaign/ad-set/ad/creative decision ledger.
4. Creative-audience pairing matrix.
5. Geography, demographic, placement, and device findings.
6. Structure, learning, overlap, and budget risk.
7. Keep/Refresh/Test/Cut/Stop/Scale instructions with confidence and counterevidence.
8. Ordered change plan, stop-loss, rollback, and review timing.

Do not deliver live actions if any delivered object is missing, totals do not reconcile, or tracking scope is unresolved.
