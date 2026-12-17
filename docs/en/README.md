# Shopping Record | Pilot project handbook

[日本語](../ja/README.md) · [Bilingual demo](https://suzukings.github.io/grocery-checkout-record/) · [Count change](https://suzukings.github.io/grocery-checkout-record/#cash-counter) · [Project workbook](https://suzukings.github.io/grocery-checkout-record/docs/en/)

18 December 2026. Concept and video credit **suzukings**.

**Can a shopper find what needs checking within 30 seconds of receiving a receipt?** Start with supermarket transactions in Japanese yen. The app shows the shopper which numbers disagree. It never instructs a register to adjust or settle a payment.

## First day

1. Appoint a product owner (PO) and a project manager (PM). Set the start date, available person-days, team assignments and exclusions in the workbook. All dates and targets are proposals for review.
2. Ask engineering, QA and store operations to review the same example. Two plates at ¥330 and two yogurts at ¥160 give a ¥980 subtotal. A ¥50 discount brings both the display and the receipt to ¥930.
3. Use the separate tray exercise. A ¥3,000 payment less ¥930 leaves ¥2,070. Count two ¥1,000 notes, one ¥50 coin and two ¥10 coins. Exclude one ¥10 coin, confirm again and check that the shortage is ¥10. Keep practice payments separate.
4. In week one, ask five shoppers which numbers are difficult to find. If the total is legible but the discrepancy remains confusing, redesign the comparison before tuning recognition.

## Strategy and boundaries

| Option | Hypothesis | Condition to proceed |
| --- | --- | --- |
| Receipt review, first priority | Shoppers can explain a difference before asking a cashier | Show the total, discount and payment evidence quickly |
| Shelf tag and customer display | Unit price and quantity can reveal inconsistent entries without a national catalog | Capture is permitted and tax, units and membership terms are clear |
| Cash review | Shoppers can identify missing notes or coins | Verify denominations visually and resolve duplicates and uncertainty |
| Budget, stock and nutrition | There is a reason to return after checking out | Validate reuse first. Keep purchase counts, stock on hand and energy estimates separate |

**Business hypothesis.** Test a free consumer review flow first. If discounts drive reuse, shorten the comparison. If avoiding duplicate purchases drives reuse, test stock management separately. For retailers, investigate whether consented summaries reduce support work. Pricing and POS integration remain open decisions.

**Current scope.** The bilingual browser prototype supports eight checkout practice modes, photos and video, receipt review, cash batches, monthly and annual grocery budgets, prior purchases of the same item, and Excel, CSV, tab-delimited text and PDF export. Records stay in the current browser. Test results on recreated footage and simulated camera streams are separate from store accuracy.

**Limits.** Coverage across checkout models and stores remains unverified. An image alone cannot establish freshness, hidden notes, consumption or authenticity. Retain a manual route if first-time recognition is offline. Payment execution, a definitive finding of cashier fault and sale of personal information are outside scope.

## Master schedule

The illustrative 16-week window runs from Monday 18 January to Sunday 9 May 2027. It uses calendar weeks. Adjust staffing, holidays and retail blackout periods before commitment. At each review, the accountable role examines the evidence. Narrow the scope or agree a retest date if a condition remains open.

| Gate | Weeks | Phase | Accountable | Evidence |
| --- | --- | --- | --- | --- |
| G0 | 1–2 | Scope and protocol | PO | Approve permission scope, truth set and stop rules |
| G1 | 3–5 | Receipt baseline | Tech | Reproduce reference totals and hold ambiguous cases |
| G2 | 6–8 | Camera integration | Tech | Verify correction, abstention and manual fallback |
| G3 | 9–11 | Field readiness | QA | Clear both platforms, store consent and rollback |
| G4 | 12–14 | Limited pilot | PM | Lock anonymized counts and adjudication records |
| G5 | 15–16 | Release decision | PO | Approve a limited scope, retest or stop |

## Workstream schedule and acceptance

Work in the same week may run concurrently. Check the output of every predecessor before starting. Revisit duration, capacity, ownership and cross-team dependencies at kickoff.

| ID | Weeks | Owner | Predecessors | Work | Done when |
| --- | --- | --- | --- | --- | --- |
| A01 | 1 | PO | — | Select users and problem | Interview five weekly shoppers about recent checkout problems. |
| A02 | 1–2 | PM | — | Define sites and roles | Record site contacts, accountable roles, devices and capacity. |
| A03 | 1–2 | Privacy | — | Set data boundaries | Document capture limits, deletion dates and withdrawal steps. |
| A04 | 2 | QA | A01 | Lock reference labels | Prepare independent double labels with a third reviewer for conflicts. |
| B01 | 3 | QA | A04 | Prepare receipt fixtures | Cover inclusive and exclusive tax, mixed rates, weight, returns and discounts. |
| B02 | 3–4 | Tech | A04 | Lock arithmetic rules | Separate unit, line and basket discounts, then apply tax once. |
| B03 | 4–5 | Web | B01 | Build review and retry | Show original and corrected values and prevent duplicate saves. |
| B04 | 5 | QA | B02 | Test mixed payments | Hold unknown voucher terms and detect a ¥10 shortage. |
| C01 | 6–7 | Vision | B03 | Read tags and displays | Test a repeated display and a second unit of the same item separately. |
| C02 | 6–7 | Vision | B04 | Inspect tray and notes | Test overlap, partially dispensed bills and split payouts. |
| C03 | 7–8 | Web | B04 | Reconcile quantities | Expose discount allocation and unknown amounts. Check editing in both languages. |
| C04 | 8 | QA | C01,C02 | Run integration tests | Test permission denial, offline use, low light and glare without false matches. |
| D01 | 9–10 | QA | C04 | Test physical devices | Check capture, resume, save and share on iPhone and Android. |
| D02 | 9–10 | Ops | A02,A03 | Secure store approval | Record participating sites and permitted views. Stay in the lab until agreed. |
| D03 | 10 | Privacy | C03 | Check network and deletion | Distinguish model downloads from image uploads. Verify storage and deletion. |
| D04 | 11 | PM | D01,D02,D03 | Rehearse rollback | Restore the prior build without losing saved purchases. |
| E01 | 12–13 | Ops | D04 | Collect permitted receipts | Allocate 100 attempts per OS and retain aborted and unreadable cases. |
| E02 | 12–13 | QA | D04 | Run controlled errors | Run separate suites of 60 discrepancies, 100 clean checks and 60 cash scenes. |
| E03 | 12–14 | UX | D04 | Measure buyer effort | Time 100 attempts and check reuse after seven days with 30 participants. |
| E04 | 14 | QA | E01,E02 | Adjudicate results | Record failures, abstentions and pre/post-correction values by OS and mode. |
| F01 | 15 | Tech | E04 | Retest critical defects | Compare the fix with the previous build on unseen examples. |
| F02 | 15 | PM | E03,E04 | Review outcomes and cost | Report denominators, exclusion reasons and labor per review. |
| F03 | 15–16 | Ops | E04 | Prepare support | Assign a support contact and define manual fallback and recovery ownership. |
| F04 | 16 | PO | F01,F02 | Record the decision | Log scope, restrictions, dissent and the next review date. |

## Goals and measurement

These **proposed thresholds** need approval before measurement. Record previous values, reasons and retest scope for any later change. A small sample cannot pass. Use all assigned attempts as the denominator except for K8, which counts participants. Record initial and corrected results separately.

| ID | Metric | Minimum | Target | Numerator |
| --- | --- | ---: | ---: | --- |
| K1 | Exact receipt total | 200 | ≥95% | Attempts with the correct amount due before editing |
| K2 | Discrepancies flagged | 60 | ≥95% | Known errors flagged with the correct line and amount |
| K3 | False alarms | 100 | ≤2% | Correct receipts incorrectly flagged as discrepant |
| K4 | Review within 30 s | 100 | ≥90% | Correct reviews confirmed within 30 seconds of capture start |
| K5 | Exact cash breakdown | 60 | ≥90% | Scenes with every denomination and count correct before editing |
| K6 | False matches | 60 | ≤0% | Known discrepancies incorrectly marked as a match |
| K7 | Unapproved transfers | 40 | ≤0% | Attempts sending images or receipt text outside the agreed scope |
| K8 | Reuse within 7 days | 30 | ≥70% | Participants checking a second purchase on days 1 through 7 |

- K1 includes 100 attempts per OS. Cover staffed, semi-self and full self-checkout on each platform and report by mode. Unreadable and aborted attempts cannot count as successes.
- K2 and K6 share the same 60 cases. Include ten each for duplicate entries, missing discounts, vouchers, quantities, tax categories and change. A hold counts as neither a correct detection nor a false match. Report holds separately for these cases and for the 100 clean controls.
- K5 uses 30 tray scenes and 30 after dispenser collection. Log denomination counts, occlusion, lighting and distance. K7 uses 40 tests covering first and repeat loads, camera and file input, and both OS families. Include participants lost to follow-up in K8.
- A single false match or unapproved transfer stops the affected feature immediately. Zero observed incidents cannot guarantee future safety. Retest on unseen material after a fix. When all goals are met, the PO still decides whether to proceed within the approved scope.

## Mixed bundles and ¥10,000 notes

1. Wait until dispensing ends. Spread the notes out so none overlap. Hidden notes cannot be counted from the image. The prototype suggests ¥1,000, ¥2,000, ¥5,000 and ¥10,000 from printed numerals, with up to ten note candidates per frame.
2. One ¥10,000, one ¥5,000 and three ¥1,000 notes total ¥18,000. This is a large-payout test case. Verify each quantity visually before comparing with the receipt. Equal totals can conceal different denominations.
3. For larger batches select **Keep this batch and count more**, remove counted notes and capture only the new batch. Undo the last batch if duplicated. Batches belong to your own checkout, outside the practice exercises. Hold the review if the amount remains uncertain.

## Governance and risk

The PO owns scope, resources and the final decision. The PM owns dates and change control. Tech owns arithmetic, Vision owns recognition, Web owns the interface and storage, QA provides independent verification, UX leads user research, Ops manages stores and Privacy owns capture and data boundaries.

Each week, the PM updates results, slippage and upcoming decisions. For an incident, suspend the affected capability, restore the previous build and check that existing purchases survive. Attach retest results from QA and the responsible owner before resuming.

| ID | Lead | Trigger | Response |
| --- | --- | --- | --- |
| R1 | QA | Any false match | Suspend affected checks and rerun all known discrepancies. |
| R2 | Privacy | Face, payment data or unapproved transfer | Stop capture, isolate the affected record and verify removal. |
| R3 | Vision | Occlusion, partial payout or double count | Hold the amount, spread and rescan. Allow undo of a batch. |
| R4 | Tech | Mixed taxes or basket discounts | Display unallocated amounts and defer item attribution. |
| R5 | Web | Permission denial, offline use or memory pressure | Offer file selection or manual input. Never turn an unread amount into zero. |
| R6 | Ops | No site permission or missing platform coverage | Wait for permission. Separate simulations and decide on an extension. |
| R7 | PM | Purchases used as stock or missing energy units | Separate purchases from stock. Require units and provenance for energy. |
| R8 | PO | Additional untested stores, devices or features | Document cost and schedule impact. Defer untested scope. |

**Weekly update.** Record the reporting date, completed IDs, next owners and deadlines, overdue items, numerators and denominators, and decisions requested.

**Change record.** Include ID, proposal, reason, alternatives, impact on effort and dates, approver, decision and review date. Keep personal names, faces, membership IDs, payment details and unredacted receipts out of public issues.

## Engineering handoff

Run `python3 -m http.server 8080` at the root of the public repository. Review `checkout.js` for arithmetic, `mobile-ocr.js` for text, `retail-evidence.js` for comparison and `cash-source.js`, `cash-vision.js` and `cash-check.js` for cash. Try `node --test cash-vision.test.cjs` in the public tree. Use the hosted HTTPS page for mobile camera access.

The [reference revision](https://github.com/suzukings/grocery-checkout-record/tree/5acc5716d2d60a8ad78271822b3c441f14de2678) credits the creator in four embedded MP4s. The development suite passed 42 tests, plus Chromium and WebKit checks with real OCR on recreated frames, reconciliation and offline handling. A live store trial is still pending. Open tasks A01 to A04 first.
