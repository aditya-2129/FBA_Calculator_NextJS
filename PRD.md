# Product Requirements Document (PRD): Amazon India FBA & Easy Ship Profit Calculator (2026)

**Status:** Implemented (Current Baseline)  
**Target Marketplace:** Amazon.in (India) — FBA (Fulfillment Center, excluding Seller Flex) & Amazon Easy Ship  
**Schedule Baseline:** Weight Handling & STEP (eff. March 16, 2026) · Closing & Referral Fees (eff. September 7, 2026) · Removal/Disposal Reference (eff. May 1, 2026) · India GST Overhaul (Sept 22, 2025) & TDS 194-O (Oct 1, 2024)

---

## 1. Problem Statement

Amazon.in sellers frequently misprice products or choose the wrong fulfillment channel because unit profitability depends on interacting, non-linear fee schedules and Indian tax rules:

1. **Multi-tiered & channel-specific Amazon fees:** Referral percentages vary by category and price threshold (including 0% referral tiers at `<= ₹1,000` for many categories), Closing Fees step across price brackets differently for FBA FC (Standard and Category Groups A–D) vs. Easy Ship, and Weight-Handling Fees depend on STEP tier, size tier (Standard vs. Heavy & Bulky), chargeable weight (volumetric vs. actual + FC packaging allowance or SIOC), and delivery zone (Local/Regional/National vs. IXD vs. Easy Ship Pan-India flat).
2. **Hidden margin erosion from RTO & Customer Returns:** Undelivered/rejected orders (RTO) and delivered customer returns have asymmetric fee reimbursement rules (RTO reimburses Referral, Closing, WHF, and Pick & Pack; customer returns reimburse Referral only while retaining Closing/fulfillment fees and charging a tiered Refund Fee), plus damaged-inventory write-offs and non-reversed TDS u/s 194-O.
3. **India GST, ITC, TCS & TDS complexity:** Sellers confuse GST-inclusive customer prices with taxable base values, treat recoverable Input Tax Credit (ITC) or refundable TCS (0.5%) / TDS (0.1%) as permanent expenses, or fail to account for unrecoverable GST when not GST-registered.
4. **Channel selection blind spots:** Deciding between FBA (FC) and Easy Ship requires comparing FC storage, Pick & Pack, inbound freight, and `+100g/+500g` packaging allowances against Easy Ship's higher closing/Pan-India shipping fees and `0g` packaging allowance.

---

## 2. Solution Overview

A zero-backend, client-side web application (**RupeeLedger**) that calculates live unit economics, expected profit after RTO/returns, tax/settlement cash flows, break-even pricing, price sensitivity, monthly projections, and a side-by-side **FBA (FC) vs. Easy Ship** comparison from a single set of product and cost inputs.

The system separates a pure, UMD-packaged calculation engine (`calculator.js`, runnable in both browser and Node.js) from a full-width, top-to-bottom workspace UI (`index.html`, `styles.css`, `app.js`) featuring a **seller-workflow input panel** organized into 3 core groups (`Product, Price & Your Costs`, `Package & Shipping`, `Amazon Fee Rules`), a `Goals & Optional Assumptions` bar, and a collapsible 3-bucket Advanced section (`Returns & RTO Assumptions`, `Marketing & Monthly Volume`, and FBA-only `FBA Storage & Inbound`) above a **4-card Hero KPI strip** and a **7-tab results dashboard** (`Overview`, `Unit Breakdown`, `Returns & RTO`, `GST & Tax`, `FBA vs. Easy Ship`, `Break-Even & Pricing`, `2026 Rates & Docs`), with `localStorage` persistence and CSV export.

---

## 3. Target Users & Personas

1. **GST-Registered Amazon.in FBA & Easy Ship Sellers:** Evaluating new product launches, comparing FBA vs. Easy Ship profitability, checking `<= ₹1,000` zero-referral pricing opportunities, and reconciling expected bank payouts.
2. **Non-GST Registered / Small Sellers:** Evaluating margins where input GST on product purchase, packing, ads, and Amazon fees (18%) is unrecoverable and must be absorbed into unit cost.
3. **Catalog & Pricing Analysts:** Stress-testing price elasticity (`-10%` to `+10%`), finding exact break-even prices across closing-fee step boundaries, and exporting unit-economics snapshots to CSV.

---

## 4. Functional Requirements (Implemented)

### 4.1 Fulfillment Channel Switching & Side-by-Side Comparison
- **Channel Switcher:** Compact segmented radio control in the input panel top bar toggling between `FBA (Amazon FC)` (`fba`) and `Easy Ship` (`easy_ship`), updating the header scope badge (`#channelScopeBadge`), concise operational channel mode pill (`#channelModePill`, e.g., `+100g FC pack · P&P + Storage`, `SIOC 0g · P&P + Storage`, or `0g pack · ₹0 P&P & Storage`), and channel info popover.
- **Channel-Aware Conditional UI & Engine Logic:**
  - In **Easy Ship** mode:
    - Pick & Pack fee is forced to `₹0`.
    - FBA Monthly Storage & Long-Term Storage Fees are forced to `₹0` (Units Sold / Month legend updates to `Seller-stored`).
    - Inbound-to-FC freight per unit is forced to `₹0` (FBA-only inbound, storage, `2×` cap, and `SIOC` controls are hidden).
    - Packaging weight allowance is forced to `0 g` (seller enters fully packed dimensions/weight).
    - Closing fee switches to the Easy Ship schedule (`₹2 / ₹23 / ₹48 / ₹79` or Manual Override).
    - Standard Size Weight-Handling uses flat Pan-India rates by STEP (zone selector hidden with an amber `Pan-India Flat (Std Size)` banner); Heavy & Bulky automatically reveals zone controls and applies Easy Ship Heavy zonal rates.
    - `IXD Flat Pan-India` zone mode is hidden/disabled (auto-falls back to `mix` if previously selected).
- **Live FBA vs. Easy Ship Comparison (`compareChannels`):**
  - Evaluates both channels simultaneously on the same inputs and displays a verdict banner (`#compareVerdictBanner`) summarizing key fee savings plus a comparison table (`#compareBody`) covering: Billable Weight, Referral Fee (when > ₹0), Closing Fee, Shipping (Weight Handling), Pick & Pack + FBA Storage, Inbound Freight to FC (when > ₹0), Total Amazon Fees (ex-GST), Net Profit (If Delivered), Expected Profit (After RTO & Returns, when > 0%), Bank Payout (If Delivered), and Break-Even Price (incl. GST).
  - Highlights the active channel column, displays per-row `"Which Is Better?"` verdict pills, and shows an overall winner badge (`FBA +₹X / order`, `Easy Ship +₹X / order`, or `Equal expected profit` when within `₹0.005`). When both channels lose money at the active price, switches to dual-loss `.is-loss-both` / `.pill-warning` phrasing (`Better option: X (loses ₹Y less)` / `Both channels lose money at this price`). When selling price is `₹0`, renders a clean single-row empty-state prompt.

### 4.2 Product, Pricing & Direct Seller Cost Inputs
- **Inputs:**
  - `productName` (optional SKU/title, also used to slugify CSV download filename)
  - `sellingPriceIncGst` (Customer-facing price incl. GST, `inputmode="decimal"`, italic `Enter ₹` placeholder when blank) with live `Taxable` value readout (`#lblTaxablePrice`) and clickable `#activePromoChip` (`After ₹X promo → ₹Y`) whenever a promotion/coupon is active
  - `salesGstPct` (with quick-select slab chips for active India GST slabs post-Sept 2025 overhaul: `0%`, `5%`, `18%`, `40%`; default `18%`)
  - `productCostExGst` (`Enter ₹` placeholder when blank) & `purchaseGstPct` (default `18%`)
  - `packingCostExGst` & `packingGstPct` (default `18%`)
  - `monthlyProfitTarget` (optional `Profit Target / Month (₹)` goal-planning input paired in the bottom `#goalsAssumptionsBar` alongside the `Show / Hide Advanced Inputs` toggle; blank/`0` disables planner)
- **Taxable Split Calculation:**
  - `Buyer-Paid Price = max(0, Selling Price - Promotion Discount)`
  - `Taxable Price = Buyer-Paid Price / (1 + Sales GST% / 100)`
  - `Output GST = Buyer-Paid Price - Taxable Price`

### 4.3 Dimensions, Weight, Size Tier & Packaging Allowance
- **Inputs:** `lengthCm`, `widthCm`, `heightCm`, `actualWeightG`, `sizeTierOverride` (`auto` | `standard` | `heavy`), `volumetricCap2x` (boolean, inline FBA-only toggle in micro-stats bar), `sioc` (boolean, inline FBA-only toggle in micro-stats bar), `packagingAllowanceStandardG` (default `100g`), `packagingAllowanceHeavyG` (default `500g`). Both `Pack Allow Std (g)` (`packagingAllowanceStandardG`) and `Pack Allow H&B (g)` (`packagingAllowanceHeavyG`) are exposed in the Tax Rate & Schedule Overrides drawer, with the inactive tier dimmed (`opacity-60`).
- **Calculations (`classifySizeTier`, `computeWeightsAndVolume`):**
  - `Volume (ft³) = (L × W × H) / 28,316.846592`
  - `Volumetric Weight (kg) = (L × W × H) / 5,000` (rounded safely to prevent floating-point boundary drift)
  - **Auto Heavy & Bulky Classification:** Triggered when `actualWeightG > 22,500 g`, longest side `> 183 cm`, or `Longest + 2 × (W + H) > 300 cm`.
  - **2× Volumetric Cap (FBA only):** When enabled on a Standard-size FBA item (`!isEasyShip`) with `0 < actualWeightG < 1,000 g` and `volumetricWeightG > 2 × actualWeightG`, billing weight is capped at `2 × actualWeightG` (per `G200651740`; Easy Ship uses `max(actual, volumetric)` per `G201379720`).
  - **Chargeable Weight:** `max(actualWeightG, volumetricWeightG)` (subject to 2× cap) + packaging allowance (`100g` Std / `500g` Heavy for FBA when dimensions or weight > 0 and `!sioc`; `0g` for SIOC or Easy Ship).
- **Live Weight Telemetry & FBA Switches Strip (`#weightMicroStats`):** Positioned directly beneath Package & Shipping (and its conditional zone sub-panels), partitioned into read-only telemetry (`Volumetric`, `Chargeable` with a muted FBA packaging cue such as `(+100g pack)` / `(+500g pack)` when applied, `Volume`, `Size Tier`) and interactive FBA-only switches (`2× Cap (<1 kg)` and `SIOC (0g)`). The separate `Show/Hide Advanced Inputs` button (`#btnToggleAdvanced`) with its wrapping live summary chip (`#advSummaryChip`, surfacing RTO/Return %, Ads, Promo discount, monthly units, Inbound, and Non-GST status) sits on the right side of the bottom `#goalsAssumptionsBar` beside `Profit Target / Month (₹)`.
- **Responsive Mobile Ergonomics & Touch Accessibility:**
  - Single-column core and advanced input grids below `640px` (`grid-cols-1` expanding to `4`-col `Product, Price & Your Costs`, `3`-col `Package & Shipping`, weighted `[1.8fr_0.8fr_1fr_1fr]` `Amazon Fee Rules`, `5`-col `Returns & RTO`, `3`-col `Marketing & Monthly Volume`, and conditional `2`-/`3`-col `FBA Storage & Inbound`), `16px` mobile input/select font size (preventing iOS Safari auto-zoom without disabling pinch-zoom), `40px` touch-friendly field heights, `inputmode="decimal"` / `inputmode="numeric"` keypad hints on `type="number"` fields, native spinner suppression + `64px` `#referralFeePct` clearance in `.split-input`, and distinct italic placeholder styling (`#9AA39B` / `#FAFCFA`) on unfilled required fields.
  - Static (non-sticky) compact mobile header below `768px`, WCAG 2.2 SC 2.5.8 `≥24×24px` `.info-tip::before` hit targets, single-row horizontally scrollable `.dashboard-tabs` with fade affordance below `768px`, and `container-type: inline-size` fluid currency tiles (`.monthly-grid` collapsing `4 → 2 → 1` columns below `480px`) for lakh/crore safety.

### 4.4 Amazon Fee Schedules & Configurability
- **STEP Levels (`stepLevel`):** `#stepLevel` lists tiers in natural progression (`Basic` → `Standard (Default)` → `Advanced` → `Premium`) with `standard` selected by default (reflected in header `#stepBadge`). Changing STEP level updates Weight-Handling schedules (FBA Std, FBA Heavy, IXD, Easy Ship Std, Easy Ship Heavy), Customer Return Refund Fees, and Premium LTSF discount (20%).
- **17 Category Presets (`CATEGORY_PRESETS`):** `custom` plus 16 Amazon.in categories with price-bracketed referral logic (including `0%` referral at `<= ₹1,000`, `<= ₹300`, or tiered `Books` slabs), linked default Closing Fee Group, and Refund Fee category (`general` vs. `apparel_shoes`).
  - Changing `sellingPriceIncGst` or `promotionValue`/`promotionType` automatically recalculates `referralFeePct` when a preset is active, and both `solveBreakEvenPrice` and `computeSensitivity` dynamically update tier referral percentages across price sweeps; manually editing `referralFeePct` switches `categoryPreset` to `custom`.
- **Referral Fee:** `Buyer-Paid Price (incl. GST) × (effectiveReferralFeePct / 100)` (per Amazon.in `G200336920`, `GGP87PQ6YNBLNY3C`, `G202134700` & Seller Central Revenue Calculator).
  - **Closing Fee (`computeClosingFee`):**
    - Independent `Closing Fee` selector (separate from `Referral Fee (%)`) dynamically displays only the exact closing fee that applies at the current buyer-paid price (e.g., `Easy Ship (₹2)`, `Std FC (₹27)`, `Grp D (₹55)`, or base label when price is `₹0`), computed directly via `computeClosingFee`.
  - Price brackets based on post-promo `buyerPaidPriceIncGst`: `<= ₹300`, `₹301–500`, `₹501–1,000`, `> ₹1,000` (matching Referral Fee and `computeRefundFee`).
  - FBA FC groups: `standard` (`₹27/₹23/₹30/₹55`), `AC` (`₹21/₹19/₹30/₹55`), `BD` (`₹14/₹15/₹30/₹55`), `A`, `B`, `C`, `D`, `special75` (`> ₹1,000: ₹75` for Large Appliances / Home Ent.), or `manual`.
  - Easy Ship: `₹2 / ₹23 / ₹48 / ₹79` or `manual`.
- **Pick & Pack Fee (`computePickAndPackFee`, FBA only):**
  - Standard (capped at `20,000 g` unit `billingWeightG` = `max(actual, volumetric)` after optional 2× cap, before `+100g` packaging allowance): `₹17` (configurable `standardPickPackBase`) up to `1 kg`; `+₹5/kg` for `1–5 kg`; `+₹2 per 5 kg` (`₹0.40/kg` pro-rated in live Seller Central Revenue Calculator) above `5 kg` up to `20 kg` (`₹43` max).
  - Heavy & Bulky: `₹26` flat (`heavyPickPackFlat`).
- **Delivery Zone Basis (`resolveZoneWeights`):**
  - `mix`: User-entered Local / Regional / National percentages (default `0% / 60% / 40%`), auto-normalized if sum ≠ 100% (100% Regional fallback if sum ≤ 0).
  - `single`: 100% Local, Regional, or National — defaulting to `National (100%)` (`DEFAULT_INPUTS.singleZone = 'national'`).
  - `pincode`: 6-digit Indian PIN resolver (`resolveZoneFromPincodes`) — first 3 digits match → `local`; first digit matches → `regional`; otherwise → `national` (incomplete PINs fall back to `regional` with status message).
  - `ixd`: FBA Standard Size flat Pan-India rate (`basic: ₹47`, `standard: ₹43`, `advanced/premium: ₹42` for 0–500g, etc.; falls back to Regional Heavy if `isHeavy === true`).
- **Weight-Handling Fee (`computeWeightHandlingFee`):**
  - **FBA Standard Size:** `0–500g`, `501g–1kg`, `1–2kg`, `+per kg (2–5kg)`, `+per kg (>5kg)` across Local (defaults to Regional for FC Standard Size), Regional, and National, with an inline editable rate override table inside the collapsible Advanced section (where `Tax Rate & Schedule Overrides` and `Weight-Handling` drawers stack full-width vertically in 1 column).
  - **FBA Heavy & Bulky:** `0–12kg` base, `+per kg (12–25kg)`, `+per kg (>25kg)`.
  - **Easy Ship Standard Size:** Pan-India flat rate across `0–500g` (`₹59/₹55/₹53/₹53`), `501g–1kg`, `1–2kg`, `+₹34/kg (2–5kg)`, `+₹18/kg (>5kg)`, with an editable 5-column horizontal rate override grid (`0–500 g` through `> 5 kg`, and Heavy & Bulky active notice when H&B applies).
  - **Easy Ship Heavy & Bulky:** Zonal (`Local / Regional / National`) with `0–12kg` base (`₹192 / ₹277 / ₹371` at Standard STEP) and `+per kg (>12kg)` (`+₹5 / +₹6 / +₹12`).
- **FBA Storage & Long-Term Storage (`computeStorageCost`, FBA only):**
  - Base rate: `₹50 / ft³ / month` (configurable `storageRatePerCuFtMonth`).
  - Allocation modes (`storageMode`): UI presents plain-English options — **`Units Stored in FBA`** (`inventory`, UI default), **`Custom Days in FBA`** (`days`, `avgDaysInInventory / 30`), and **`30 days (Auto)`** (`auto`, `avgInventoryUnits / unitsSoldPerMonth` if both `> 0`, else 1 month per unit). When `Units Stored in FBA` (`inventory`) is left blank/`0`, `app.js` gracefully falls back to `auto` (`30 days`) when passing state to `calculator.js` while preserving the UI selection.
  - Long-Term Storage Fee (`includeLongTermStorage`, default `true`): triggers when `impliedAvgDays > 150` (`151–364 days`: `max(ft³ × ₹552.50, ₹20/unit)`; `≥365 days`: `max(ft³ × ₹1,105, ₹40/unit)`; 20% discount for STEP `premium`).

### 4.5 Advanced Seller Costs, Advertising, RTO & Customer Returns
- **Inbound Freight to FC (FBA only):** `inboundShipmentCostExGst / max(1, inboundUnitsPerShipment)` + `inboundGstPct` (default `18%`). In the UI, **`Inbound Cost (₹) & GST %`** follows Row 1's `.split-input` pattern alongside a conditional **`Units Sent`** (`inboundUnitsPerShipment`) field that automatically syncs to `Units Stored in FBA` (`avgInventoryUnits`) and hides when stored units `> 0` (showing the active divisor in `#inboundResolvedNote`).
- **Advertising & Promotions:**
  - **5 Ad Spend Modes (`adSpendType`):** `amount` (`₹ / sale`), `percent` (`% price` of post-promo `buyerPaidPriceIncGst`), `daily` (`₹ / day` × 30 days ÷ `unitsSoldPerMonth`), `weekly` (`₹ / wk` × 30/7 weeks ÷ `unitsSoldPerMonth`), and `monthly` (`₹ / mo` ÷ `unitsSoldPerMonth`), plus `adSpendGstPct` (default `18%`).
  - When a periodic mode (`daily`, `weekly`, `monthly`) has `adSpendValue > 0` and `unitsSoldPerMonth <= 0`, per-order ad spend safely resolves to `₹0` (preventing `NaN`/`Infinity`), flags `adSpendNeedsMonthlyUnits`, and displays `"Enter Units Sold / Month to split ads per order."` (`#adSpendResolvedNote`); when `unitsSoldPerMonth > 0`, displays the resolved `₹ / order` and monthly ad budget.
  - **Promotions / Coupons:** `promotionValue` (`₹` or `%` of `sellingPriceIncGst`) models seller-funded buyer discounts per `G202134700` / `G60951`: reduces the buyer-paid price (`buyerPaidPriceIncGst`), Output GST, Referral/Closing slab, TCS, TDS, and Bank Payout, and is NOT double-counted as a unit cost or upfront working capital (`investedCost`).
- **RTO & Customer Returns Model:**
  - Inputs & Defaults: `rtoRatePct` (`r`, default `5%`), `customerReturnRatePct` (`t`, default `15%`), return outcome split (`sellableReturnPct` default `80%`, `unsellableReturnPct` default `20%`, `refundWithoutReturnPct` default `0%` — auto-normalized to 100% with live balance note), `repackCostPerReturn`, `refundFeeMode` (`general` | `apparel_shoes` | `legacy20pct` | `manual`), `refundFeeManual`.
  - **RTO Outcome (`G202123990` · `G202123700` · `G202030760`):** Referral, Closing, Forward WHF, and FBA Pick & Pack are 100% reimbursed, with `₹0` return shipping or refund fee for both FBA and Easy Ship; FBA loses inbound freight, Easy Ship loses outer packing cost, and CPC ad spend is unrecoverable (+ unrecoverable GST if non-GST).
  - **Customer Return Outcomes (`G21531` · `G202030760` · `G201726020`):** Referral fee is 100% reimbursed and separate reverse shipping is `₹0` (explicitly waived for Easy Ship per `G201726020`); Closing (retained eff. Nov 15, 2025), Forward WHF, FBA Pick & Pack, and Storage are NOT reimbursed; Amazon charges a unified STEP Refund Fee across both FBA and Easy Ship (`computeRefundFee` price brackets also use post-promo `buyerPaidPriceIncGst`, with `#refundFeeMode` dynamically displaying the active single-slab fee such as `General (₹45)` / `Apparel & Shoes (₹27)` and falling back to clean base labels at `₹0`; `general`: `₹45/₹70/₹95/₹130` Std STEP; `apparel_shoes`: `₹27/₹42/₹57/₹78` Std STEP; `legacy20pct`: `min(₹300, 20% × Referral)`; or `manual`) + `18%` GST. Buyer promotion/coupon discounts are not double-counted as losses on returned orders; `No-Return` refunds skip `repackCostPerReturn`; Unsellable/Damaged and Refund-Without-Return outcomes additionally lose Product Cost (+ unrecoverable purchase GST), with SAFE-T / FBA reimbursement notes documented.
  - **Expected Value Formula:**
    `E[Profit] = (1 - r) × [(1 - t) × Profit_retained + t × E[Return_outcome]] + r × Profit_RTO`

### 4.6 India GST, ITC, TCS, TDS & Settlement Model
- **GST-Registered Toggle (`gstRegistered`, default `true`):**
  - When `true`: Input GST across Purchase, Packing, Inbound, Ad Spend, and Amazon Fees (18%) is tracked as **Recoverable ITC** and excluded from unit costs.
  - When `false`: All Input GST becomes **Unrecoverable GST** and is added directly to unit cost (for both retained and returned orders).
- **Net GST Payable in Cash:** `max(0, Output GST - Recoverable ITC)`.
- **Withholding Taxes:**
  - **TCS (Sec. 52 CGST):** `0.5%` (configurable `tcsRatePct`) of taxable value (ex-GST).
  - **TDS (Sec. 194-O):** `0.1%` (configurable `tdsRatePct`) of gross sales ex-GST; **not reversed** on customer returns (only RTO is treated as a non-sale).
- **Bank Settlement Calculations:**
  - `Est. Amazon Bank Payout (Retained) = Buyer-Paid Price (incl. GST) - Amazon Fees (incl. 18% GST) - TCS - TDS`
  - `Net Settlement ex-Output GST = Taxable Price - Amazon Fees (ex-GST, or incl. GST if non-GST) - TCS - TDS`
  - `Expected Bank Payout / Order` accounts for RTO probability and negative payouts on customer returns (`-Non-reimbursed Amazon Fees incl. GST - TDS 194-O`).
- **0% GST Exempt Supply Reminder:** When `salesGstPct === 0` and `gstRegistered === true`, a high-visibility Sec. 17(2) CGST reminder (`#exemptGstItcWarning`) appears directly above `#weightMicroStats` (visible even while Advanced Inputs is collapsed) with a 1-click `Turn off GST ITC` action (`#btnDisableGstFromWarning`), plus a supporting note in `GST & Tax`.

### 4.7 Analytics, Visualizations & Tabbed Dashboard Architecture
1. **Hero KPI Bento Strip (4 Cards, Always Visible):**
   - Top-border status accents (`border-top-width: 3px`) with container-relative `clamp(20px, 11cqi, 26px)` values and honest zero-price empty state (`AWAITING PRICE` badge and `—` values when `sellingPriceIncGst <= 0`).
   - `Profit / Retained Sale` (with Taxable Margin %, Gross Price Margin %, and `PROFIT` / `LOSS` / `BREAK-EVEN` / `AWAITING PRICE` status badge).
   - `Expected Profit / Order` (with active RTO & Return summary and status badge).
   - `Return on Investment` (`ROI %` on `investedCost`, showing `N/A` when invested cost is 0, plus `Expected ROI` in the subtitle when RTO/returns > 0%).
   - `Est. Amazon Payout` (Retained bank deposit & net ex-Output GST).
2. **7-Tab Dashboard (`role="tablist"` with `ArrowLeft`/`ArrowRight`/`Home`/`End` Keyboard Navigation, `scrollIntoView`, & Jump Links):**
   - **Tab 1 — `Overview`:**
     - *Where Every Rupee Goes* (`renderPriceAnatomy`): Proportional stacked bar + legend breaking down `COGS & Prep`, `Amazon FBA / Easy Ship Fees`, `Ad Spend`, `Output GST`, and `Net Profit` (or `Net Loss`) as shares of buyer-paid price; displays interactive quick-action CTA buttons (`Enter Selling Price`, `Try Mini Sealer (₹249)`, `Try Example 1`) when `sellingPriceIncGst <= 0`.
     - *2-Column Decision Snapshot*: `Unit Profit Snapshot` (with jump link to `Unit Breakdown`) and `Channel & Break-Even` (showing active winner / dual-loss badge, FBA vs. Easy Ship expected profit, Lowest & Safe break-even prices, profit lost to returns, `Avg. Bank Deposit / Order`, and separate jump links to `FBA vs. Easy Ship` and `Break-Even & Pricing`).
     - *Profit Target Planner Card* (`#profitTargetCard`): Cleanly hidden when `monthlyProfitTarget <= 0`; when active and achievable (`buyerPaidPriceIncGst > 0` and per-order contribution `> 0`), solves required order volume using `expectedProfitPerOrder` (accounting for RTO & customer returns, with `- 1e-9` epsilon rounding, and treating `daily`/`weekly`/`monthly` ad budgets as fixed monthly costs without dividing by `unitsSoldPerMonth`) and displays 4 container-aware stat tiles: `Total Orders Needed / Month` (with `retainedUnitsPerMonth` net kept sales and retained-only comparison when returns `> 0%`), `Daily Orders Needed` (rounded up + exact decimal over 30 days), `Required Monthly Revenue` (incl. GST, post-promo), and `Est. Monthly Capital Needed` (product + prep + inbound + ads + unrecoverable input GST if non-GST); when unachievable (`≤ ₹0` profit/order), displays an inline `.loss-bg` warning banner with cliff-aware dual-path pricing guidance via `analyzePricingRegime` when inside a fee-cliff dead zone.
     - *Monthly Projection Card*: Cleanly hidden when `unitsSoldPerMonth = 0`; when `> 0`, displays `Gross Revenue` / `Placed Order Value (incl. GST)` (with realized kept revenue & kept units when returns `> 0%`), `Taxable Sales` / `Placed Taxable Value (ex-GST)`, `Est. Monthly Profit (After Returns)`, and `Est. Monthly Ad Spend (ex-GST)` (when `monthlyAdSpendTotal > 0`) or `Est. Monthly Storage` (including LTSF when `> 150` days).
   - **Tab 2 — `Unit Breakdown`:** Sectioned `A − B − C` profit waterfall table showing `Amount (₹)`, `GST / ITC (₹)`, and `Source / Basis` pills (including buyer-paid promo basis and ad spend allocation basis for daily/weekly/monthly/percent modes) with a collapsible ₹0.00-items footnote (`#breakdownHiddenZeroNote`), plus the **"Where Your Money Actually Lands (1 Kept Order)"** Customer → Bank → Pocket cashflow bridge card (`#cashflowBridgeCard`).
   - **Tab 3 — `Returns & RTO`:**
     - Equal-height `items-stretch` 2-column grid (`h-full` cards with bottom-anchored `#returnsWipeoutNote` callout and `#returnsFormulaBox` formula footers).
     - *Returns & RTO Impact Card* (with explicit live tab badge `#returnsTabBadge`, e.g. `5% RTO · 10% Ret`): Visual `Kept / Returned / RTO` outcome bar & legend (`Returned: X% (Y% of delivered)` when RTO > 0), per-outcome impact rows (`Sellable Return`, `Damaged Return`, conditional `No-Return Refund`, `RTO Order`, `Avg. Loss per Customer Return`, `Profit Lost to RTO & Returns`) with interactive info popovers, and `#returnsWipeoutNote` showing how many good orders 1 sellable / 1 damaged return wipes out.
     - *Amazon Return Fee Treatment & Formula Card*: Dedicated always-visible card displaying RTO reimbursement, return refund fee, retained core fees, reverse shipping waiver, and the expected-value formula (`#returnsFormulaBox` with unbroken `.formula-nowrap` final result).
   - **Tab 4 — `GST & Tax`:**
     - Equal-height `items-stretch` 2-column grid (`h-full` cards with bottom-anchored `#taxSummaryNote` footer).
     - *India GST Position (Per Kept Sale) Card*: Output GST, Recoverable ITC, Net GST Liability (before TCS credit), and `Est. Cash Paid in GSTR-3B (after TCS credit)` (reconciling with the Unit Breakdown cashflow bridge).
     - *TCS, TDS 194-O & Bank Settlement Card*: TCS, TDS 194-O, `Bank Payout (1 Kept Order)`, `Avg. Bank Payout / Order (incl. RTO & Returns)`, and tax credit note.
   - **Tab 5 — `FBA vs. Easy Ship`:**
     - *FBA (FC) vs. Easy Ship Comparison Card*: Winner / dual-loss pill, `#compareVerdictBanner` explaining key fee savings (or lesser-loss comparison when both channels lose), and side-by-side comparison table (or single empty-state prompt when price is `₹0`).
   - **Tab 6 — `Break-Even & Pricing`:**
     - *Break-Even & Price Sensitivity Card*: `solveBreakEvenPrice` bracket-aware bisection across referral/closing/refund-fee discontinuities (`0, 250, 300, 500, 1000, 5000, 25000, 100000, 10000000` plus promo-shifted thresholds) paired with `analyzePricingRegime` (via read-only `evaluateScenario` export) to detect non-monotonic fee-cliff dead zones and report accurate dual-path windows or true post-cliff downward buffers, displaying `Break-Even (Delivered)` and conditional `Break-Even (After Returns)` pills (`—` when price is `₹0`), and a 5-row sensitivity table (`-10%`, `-5%`, `Current`, `+5%`, `+10%`) highlighting referral tier shifts with inline `% ref` pills.
   - **Tab 7 — `2026 Rates & Docs`:**
     - *Live Formula Walkthrough* (`#liveFormulasBox`) with direct links to Seller Central `/revcal` and `sell.amazon.in`.
     - *5 Official 2026 Amazon.in Fee Tables (ex-GST)*: Standard Size WHF, Heavy & Bulky WHF, Fixed Closing Fees, Customer Return Refund Fees & RTO Policy, and FBA Pick & Pack / Storage / LTSF / Removal.
     - *16 Official Amazon.in Seller Central Links* cards (covering Help Hub policy pages, Revenue Calculator, Fee Schedule, STEP tiers, GST/TCS/TDS FAQs, Try FBA/APOB, and official Amazon Easy Ship & PIN-code Fee Zones `.xlsx` spreadsheets).
3. **Interactive Viewport-Safe Info Popovers (`#uiInfoPopover`):** Accessible `role="tooltip"` popovers triggered on hover, focus, click (pin/unpin), `Escape`, and scroll across form fields, micro-stats, returns rows, and tax summary rows.

### 4.8 Presets, Persistence, Validation & CSV Export
- **Preset & Action Toolbar:**
  - True active-preset tracking (`setActivePreset` / `.is-active-preset`) across `Example 1`, `Example 2`, and `Mini Sealer (₹249)` — no hardcoded highlight at rest, cleared on `Reset` or any manual input/chip change.
  - `Example 1`: Loads standard regional FBA example (`₹1,000` price, `₹600` cost, `700g`, 10% referral, 0% RTO/returns, 100 units/mo).
  - `Example 2`: Loads complex FBA example (`₹1,200` price, Apparel Ethnic preset, Group D closing, 60/40 zone mix, 5% RTO, 10% returns, 5% ads, 150 units/mo) and auto-expands the Advanced Inputs panel.
  - `Mini Sealer (₹249)`: Loads verified Easy Ship preset (`2 in 1 Mini Sealing Machine (404-7919481-2521929)`, `₹249` price, `₹78` cost, `₹10` 0%-GST packing, `10×10×5 cm`, `250g`, Kitchen `0%` referral, `5%` RTO, `15%` returns, `0.5%` TCS, `0%` TDS).
  - `Export CSV`: Generates and downloads a UTF-8 BOM (`\uFEFF`) 4-column (`Line Item`, `Value`, `Unit`, `Notes / Basis`) Excel/Google-Sheets-ready profit report with Indian currency grouping (`₹1,80,000.00` via `fmtINR`), blank spacer rows, `=== SECTION ===` dividers, zero-value optional rows omitted (`Referral Fee`, `Promo`, `Ad Spend`, `Inbound`, `TCS`/`TDS` when `0`), text/status labels placed in `Notes / Basis` so numeric columns stay aligned, and conditional Goals & Monthly Projection rows, named from `productName` (or channel default slug).
  - `Reset`: Clears `localStorage` (`amazon_in_fba_calc_state_v2`) and restores `DEFAULT_INPUTS`.
- **Auto-Persistence:** Saves form state to `localStorage` on every recalculation and restores it on page load.
- **Validation:** `validateForm()` skips inputs inside `.hidden` containers and only validates `inboundUnitsPerShipment < 1` in FBA mode (`!isEasyShip`), so hidden FBA fields never trigger alerts in Easy Ship mode; highlights negative numeric inputs or invalid FBA inbound unit counts (`< 1` when inbound cost > 0) with an accessible `role="alert"` banner; prevents `NaN` or division-by-zero across all zero-input and extreme states.

---

## 5. Technical Architecture

| Component | File | Responsibility |
| :--- | :--- | :--- |
| **Calculation Engine** | `calculator.js` | Pure UMD module (`FBACalculator`) containing `DEFAULT_SCHEDULE`, `DEFAULT_INPUTS`, `CATEGORY_PRESETS`, `PRESETS` (`example1`, `example2`, `miniSealingMachine`), sanitization, size/weight/zone resolvers, fee calculators, periodic/unit ad spend allocation, returns/tax model, `profitTarget` planner solver, `evaluateScenario` (read-only export), break-even bisection solver, sensitivity generator, and `compareChannels()`. |
| **Application Controller** | `app.js` | DOM binding, bidirectional form/state sync, conditional visibility for FBA vs. Easy Ship & zone sub-panels, dynamic single-slab Closing & Refund Fee labels, packaging allowance cue, active-preset & active-promo chips, cliff-aware `analyzePricingRegime` diagnostics, honest empty states & dual-loss verdicts, validation, `localStorage` persistence, WAI-ARIA 7-tab navigation & jump links, viewport-clamped info popovers, live rendering of all cards/tables/bars, and CSV export. |
| **Document & Markup** | `index.html` | RupeeLedger HTML5 layout (Tailwind CSS CDN + Material Symbols + Google Fonts): responsive header toolbar (`md:sticky`), 3-group seller-workflow core input panel (`Product, Price & Your Costs`, `Package & Shipping`, weighted `Amazon Fee Rules`), bottom `#goalsAssumptionsBar`, top-level Sec. 17(2) exempt GST warning, 3-bucket collapsible advanced panel with full-width stacked override drawers, 4-card Hero KPI strip, and 7-tab results dashboard (`Overview`, `Unit Breakdown`, `Returns & RTO`, `GST & Tax`, `FBA vs. Easy Ship`, `Break-Even & Pricing`, `2026 Rates & Docs`). |
| **Design System & Layout** | `styles.css` | RupeeLedger design tokens, custom segmented channel toggle, spinner-free `.split-input` controls, distinct placeholder/required-field styling, mobile anti-zoom `16px` inputs & WCAG 2.2 `≥24×24px` `.info-tip` hit targets, single-row scrollable mobile tabs, `container-type: inline-size` currency tiles, stacked bar segments, semantic warning/verdict pills, and floating info popover styles. |
| **Automated Test Suite** | `tests/calculator.test.js` | Node.js built-in test runner (`node:test` + `node:assert/strict`) covering 34 unit, policy, and regression test cases. |
| **Audit Checklist** | `AUDIT_PROMPT.md` | Repeatable 4-phase Seller Central fee/policy, engine edge-case, UI/state, and browser verification audit prompt. |

---

## 6. Verification & Quality Status

- **Test Execution:** `node --test tests/calculator.test.js`
- **Coverage & Results:** **34 / 34 tests passing** (0 failures, 0 skipped), verifying:
  - Example 1 & Example 2 end-to-end calculations (Sept 2026 closing fees, Group D, Apparel refund fee, ads, inbound)
  - Pick & Pack tiers (unit `billingWeightG` basis, 20 kg cap, and Heavy & Bulky flat `₹26`)
  - Standard & Heavy Weight-Handling tiers across STEP levels (`basic`, `standard`, `advanced`, `premium`)
  - FC Closing fee brackets (`standard`, `AC`, `BD`, `special75`) and Easy Ship Closing fees (`₹2 / ₹23 / ₹48 / ₹79` + `manual`)
  - Category preset zero-referral thresholds (`<= ₹1,000`, `<= ₹300`, `Books`)
  - 100% RTO and 100% Customer Return accounting for both FBA and Easy Ship (plus return promo non-double-counting and no-return repack exclusion)
  - `2×` volumetric cap (FBA-only vs. Easy Ship), SIOC `0g` allowance, floating-point volumetric boundary (`500g` exact), IXD Pan-India rates (with Regional Heavy fallback), and Long-Term Storage Fees (`>150d`, `≥365d`, 20% Premium discount)
  - GST vs. Non-GST ITC handling, net settlement identity, and non-reversed 194-O TDS on customer returns
  - Break-even solver (`breakEven` and `breakEvenAfterReturns`) across `₹1,000` closing fee step boundary, unachievable cases, and zero/negative/extreme input safety (no `NaN` / `Infinity`)
  - PIN code zone resolver, Heavy & Bulky exact boundary classification, Easy Ship Standard & Heavy schedules, and `compareChannels()` (including IXD + Heavy & Bulky)
  - Live Seller Central `/revcal` audit and Mini Sealing Machine (`₹249` Easy Ship order `404-7919481-2521929`) benchmark verification
  - Daily, Weekly & Monthly Ad Spend allocation modes across `unitsSoldPerMonth` (including safe `0`-unit handling)
  - Monthly Profit Target planner (`profitTarget`: inactive at `0`, `0%` RTO/returns, RTO & customer returns expected-order scaling, periodic fixed monthly ad spend without `unitsSoldPerMonth = 0` division, and unprofitable/zero-price unachievable guards)
  - Dynamic category preset referral tier updates across `solveBreakEvenPrice` and `computeSensitivity` (`apparel_ethnic`, `home_kitchen`, `electronics_acc`, and `books` including the `₹250` breakpoint)
  - Seller-funded Promotions / Coupons (post-promo `buyerPaidPriceIncGst`, Output GST, fees, TCS/TDS, bank payout, `investedCost`, `profitTarget.requiredInvestment`, and promo-shifted break-even breakpoints)
  - `monthlyProjection` LTSF inclusion in `monthlyStorageTotal` and realized kept revenue (`keptUnits`, `realizedGrossRevenue`)
  - `profitTarget` `- 1e-9` epsilon rounding guard and `packagingAllowanceHeavyG` override

---

## 7. Explicit Non-Goals / Out of Scope (Current Baseline)

- Amazon **Seller Flex**, **Self-Ship** (non-Easy Ship), and **Multi-Channel Fulfillment (MCF)** fee calculation
- Live integration with Amazon SP-API / Seller Central for ASIN dimension lookup, category auto-detection, or live ad spend import
- Automated ATS inbound freight calculator based on weight × distance slabs (currently user-entered total shipment cost ÷ units)
- Removal / Disposal order cost modeling inside unit profit (documented in reference citations only)
- Multi-SKU portfolio comparison table or user authentication / cloud database sync (browser `localStorage` and single-SKU CSV export only)

## 8. Next.js Migration Architecture and Runbook

The production application uses Next.js App Router with strict TypeScript, React 19, Tailwind CSS v4 and a statically rendered page shell. `src/domain/` owns calculation types, rates, presets and pure business helpers. `src/features/calculator/useCalculatorState.ts` provides a tested reducer, post-mount hydration-safe storage, UI-versus-engine storage-mode selector, and reducer persistence. `InputPanel.tsx` binds form values and conditional controls to reducer state; KPI, pricing anatomy, Overview, break-even/sensitivity, cashflow, formulas, tabs, popovers, presets and CSV are React-owned. No legacy controller script is loaded. The legacy source of truth stays read-only in the sibling `FBA_Calculator` directory.

### Local commands

- `npm run dev` starts the development server.
- `npm run typecheck` runs `tsc --noEmit` with `strict` and `noUncheckedIndexedAccess`.
- `npm run lint` runs ESLint.
- `npm run test` runs Vitest domain and component suites.
- `npm run build` produces the production Next.js build.
- `npm run test:e2e` runs Playwright at 1440×900 and 375×812; visual artifacts are written under `tests/e2e/artifacts/`.

### CI and Vercel

GitHub Actions runs typecheck, lint, Vitest, the production build, and Playwright against Chromium. The project is ready to connect to Vercel using the standard Next.js build. CI does not deploy or require Vercel credentials.

### Migration verification

The existing 34 calculator regression cases are ported without changing their assertions. Additional domain/component tests cover formatting, validation, CSV, reducer transitions, hydration/persistence, and accessible dashboard regions. Playwright verifies preset actions, advanced inputs, the seven dashboard tabs, keyboard navigation, tooltip state, persisted UI storage mode, CSV download, browser errors, viewport overflow, security headers and immutable hashed asset caching. Historical sibling audit screenshots were compared with Next captures. Their reset layouts differ materially and the archive does not match the current `index.html` structure, so it cannot verify 1:1 pixel parity.




