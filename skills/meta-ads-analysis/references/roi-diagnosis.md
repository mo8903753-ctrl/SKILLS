# ROI Diagnosis Framework

Use this reference when ROI is below target and the user wants account-level optimization.

## ROI Math

Core formula:

```text
ROI = revenue / ad_spend
target_spend_per_order = average_order_value / target_roi
target_spend_per_lead = average_order_value * lead_to_order_rate / target_roi
```

If the target ROI is 2, then ad spend can consume at most 50% of attributable revenue. If the average pledged/order value is USD 300, the target CPA is USD 150. If only 10% of leads convert to orders, target CPL is USD 15.

## Bottleneck Map

- High CPM: audience too narrow, weak auction quality, bad placement mix, overloaded country, or poor relevance.
- High CPC / low CTR: hook, first frame, primary text, product angle, or offer is weak.
- Good CTR but poor lead rate: landing page, page speed, form friction, unclear VIP/early-bird value, or tracking mismatch.
- Good lead rate but poor deposit/order rate: lead quality, weak urgency, pledge price anxiety, product trust gaps, or unclear Kickstarter benefit.
- Good ROI but low spend: budget too conservative, audience too small, or winner is trapped in low-volume placement.

## Action Thresholds

Use account-specific baselines if available. Otherwise start with these rules and label them as provisional:

- Stop a historical winner only after full-cycle and matched 7/5/3-day windows, fatigue/creative/funnel evidence, and downstream quality agree. Recent CPL/CPA alone is insufficient.
- Stop a new test when since-launch CPL/CPA is at least 1.35x baseline, spend is decisive (at least 3x target CPL/CPA or 5 conversions), and the trend is not improving.
- Stop immediately when spend is at least 2x target CPA with zero purchases/orders or downstream conversions are demonstrably unusable.
- Cut: ROI below 0.7 after meaningful spend, but leads or deposits show some quality. State the non-budget correction being tested.
- Hold: full-cycle performance meets target while only one short window worsens, or ROI is 0.7-1.5 while still learning.
- Scale: ROI at or above 2 with enough conversion volume; increase budget 15%-30% per step and monitor for 24-48 hours.
- Creative refresh: frequency rises at least 20% together with a 15%+ CTR drop or 20%+ CPC increase, or ad-level data shows stale/overconcentrated creative even before frequency reaches 2.5.

Never use a single threshold mechanically. State the full-cycle baseline, matched recent-window deltas, conversion volume, and the alternative action considered before issuing `Stop`.

## Optimization Levers

Campaign:

- Separate prospecting, retargeting, and existing lead/customer audiences.
- Do not let a broad low-quality ad set consume budget if lower-volume winners have better downstream value.
- For crowdfunding, avoid optimizing only to cheap leads when the real goal is deposits, pledges, or qualified email capture.

Ad set:

- Compare country/region ROI, not only CPL.
- Break out audiences only when enough spend exists to make a decision.
- Check placement and device before blaming creative.
- Keep learning stability in mind; avoid too many small edits that reset delivery.

Creative and copy:

- Classify winning ads by angle: problem/solution, product demo, proof/testimonial, comparison, price/early-bird, lifestyle scenario.
- Identify the first-frame or first-line pattern that creates CTR without destroying conversion quality.
- For hardware crowdfunding, prioritize proof, real use case, shipping/manufacturing credibility, price advantage, and risk-reduction copy.

Landing page and funnel:

- Above the fold must show product, key promise, VIP/early-bird value, email/deposit CTA, and trust proof.
- Add FAQ for price, shipping, warranty, compatibility, payment/refund, privacy, and Kickstarter timing.
- If Meta leads are cheap but revenue is poor, audit email capture quality and downstream conversion before scaling.

## Required Final Recommendation Style

Give recommendations in this shape:

```text
动作: Stop / Cut / Scale / Test
对象: campaign/ad set/ad name or measurable segment
证据: spend, ROI, CPL, CTR, CPC, conversion count
原因: bottleneck diagnosis
执行: exact change to make
复查: metric and time window to check
```

Always include a numeric route to ROI 2. If real revenue is missing, state the missing field and give the required CPL/CPA formula instead of inventing a number.
