import { calculate, compareChannels } from './calculator';
import { fmtINR } from './formatters';
import type { CalculatorInputPatch } from './types';

type CsvCell = string | number | boolean | null | undefined;
export function generateCsvReport(state: CalculatorInputPatch, exportedOn = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })) {
    const res = calculate(state);
    const cmp = compareChannels(state);
    const isEasyShip = res.inputs.fulfillmentChannel === 'easy_ship';
    const hasPromo = res.pricing.promotionDiscountIncGst > 0.004;
    const hasReturns = res.inputs.rtoRatePct > 0 || res.inputs.customerReturnRatePct > 0;
    const stepName =
      res.inputs.stepLevel.charAt(0).toUpperCase() + res.inputs.stepLevel.slice(1);

    const num = (v: number | null | undefined, digits = 2) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'N/A';
      const rounded = Number(v.toFixed(digits));
      return (rounded === 0 ? 0 : rounded).toFixed(digits);
    };
    const intIN = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v).toLocaleString('en-IN') : 'N/A');
    const csvINR = (v: number | null | undefined) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'N/A';
      const rounded = Math.round(v * 100) / 100;
      return fmtINR(Object.is(rounded, -0) || rounded === 0 ? 0 : rounded);
    };
    const csvNegINR = (v: number | null | undefined) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'N/A';
      return v > 0.004 ? csvINR(-v) : fmtINR(0);
    };

    const refPctDisplay =
      res.fees.referralFeePct !== undefined ? res.fees.referralFeePct : res.inputs.referralFeePct;
    const zoneDesc =
      isEasyShip && !res.sizeTier.isHeavy
        ? `Pan-India Flat @ ${intIN(res.weights.chargeableWeightG)} g`
        : `${res.zoneWeights.label} @ ${intIN(res.weights.chargeableWeightG)} g`;
    const closingLabel =
      res.inputs.closingFeeGroup === 'manual'
        ? 'Closing Fee (Manual)'
        : isEasyShip
          ? 'Closing Fee (Easy Ship)'
          : `Closing Fee (Group ${res.inputs.closingFeeGroup.toUpperCase()})`;

    const bTotal = res.inputs.gstRegistered
      ? res.fees.amazonFeesExGst
      : res.fees.amazonFeesExGst + res.fees.amazonFeesGst;

    const sellerBase =
      res.costs.productCostExGst +
      res.costs.packingCostExGst +
      res.costs.inboundPerUnit +
      res.costs.adSpendExGst;
    const sellerGst =
      res.costs.purchaseGst +
      res.costs.packingGst +
      res.costs.inboundGst +
      res.costs.adSpendGst;
    const cTotal = res.inputs.gstRegistered ? sellerBase : sellerBase + sellerGst;

    const adBasis = (() => {
      const t = res.inputs.adSpendType;
      const v = res.inputs.adSpendValue;
      if (t === 'daily') return `Daily: ${csvINR(v)}/day × 30 ÷ ${intIN(res.inputs.unitsSoldPerMonth)} units`;
      if (t === 'weekly') return `Weekly: ${csvINR(v)}/wk × (30/7) ÷ ${intIN(res.inputs.unitsSoldPerMonth)} units`;
      if (t === 'monthly') return `Monthly: ${csvINR(v)}/mo ÷ ${intIN(res.inputs.unitsSoldPerMonth)} units`;
      if (t === 'percent') return `${v}% of ${hasPromo ? 'buyer-paid' : 'selling'} price`;
      return 'Per-unit ad spend';
    })();

    const spacer = (): CsvCell[] => ['', '', '', ''];
    const section = (title: string): CsvCell[] => [`=== ${title} ===`, '', '', ''];

    const lines: CsvCell[][] = [
      ['Amazon.in FBA & Easy Ship Profit Report', '', '', ''],
      ['Line Item', 'Value', 'Unit', 'Notes / Basis'],

      spacer(),
      section('REPORT OVERVIEW'),
      ['Exported On', '', '', exportedOn],
      ['Product / SKU', '', '', `${res.inputs.productName || 'Untitled'} (${res.sizeTier.tierLabel})`],
      [
        'Active Channel',
        '',
        '',
        `${isEasyShip ? 'Easy Ship' : 'FBA (FC)'} — ${
          isEasyShip
            ? 'Seller packs & stores; Amazon picks up & delivers'
            : 'Amazon stores, picks, packs & delivers'
        }`,
      ],
      [
        'STEP Tier & GST Mode',
        '',
        '',
        `${stepName} STEP · ${
          res.inputs.gstRegistered
            ? 'GST-Registered (ITC claimed in GSTR-3B)'
            : 'Non-GST (Input GST absorbed into unit cost)'
        }`,
      ],
      [
        'Delivery Zone',
        '',
        '',
        isEasyShip && !res.sizeTier.isHeavy
          ? 'Pan-India Flat (Easy Ship Standard Size)'
          : res.zoneWeights.label,
      ],
      [
        'Package Dimensions (L × W × H)',
        '',
        'cm',
        `${res.inputs.lengthCm} × ${res.inputs.widthCm} × ${res.inputs.heightCm} cm (Volumetric: ${intIN(res.weights.volumetricWeightG)} g${res.weights.cappedBy2x ? ', 2x cap' : ''})`,
      ],
      [
        'Chargeable Weight',
        intIN(res.weights.chargeableWeightG),
        'g',
        `Actual ${intIN(res.inputs.actualWeightG)} g${isEasyShip ? ' (0 g Easy Ship pack)' : ` + ${intIN(res.weights.allowanceG)} g FBA pack`}`,
      ],

      spacer(),
      section('1. EXECUTIVE SUMMARY (AT A GLANCE)'),
      [
        'Selling Price (incl. GST)',
        csvINR(res.pricing.sellingPriceIncGst),
        'INR',
        `Includes ${res.inputs.salesGstPct}% output GST`,
      ],
      ...(hasPromo
        ? [
            [
              'Buyer-Paid Price (after Promo, incl. GST)',
              csvINR(res.pricing.buyerPaidPriceIncGst),
              'INR',
              `After ${csvINR(res.pricing.promotionDiscountIncGst)} seller-funded promo`,
            ],
          ]
        : []),
      [
        'Profit per Retained Sale',
        csvINR(res.profitability.profitPerRetainedSale),
        'INR',
        '100% delivered & kept order',
      ],
      [
        'Profit Margin (on taxable)',
        res.profitability.profitMarginPct !== null
          ? num(res.profitability.profitMarginPct)
          : 'N/A',
        '%',
        `Profit / Taxable Revenue (${csvINR(res.pricing.taxablePrice)})`,
      ],
      [
        'ROI (Return on Investment)',
        res.profitability.roiPct !== null ? num(res.profitability.roiPct) : 'N/A',
        '%',
        `Profit / Invested Cost (${csvINR(res.costs.investedCost)})`,
      ],
      ...(hasReturns
        ? [
            [
              'Expected Profit per Order (After RTO & Returns)',
              csvINR(res.returnsModel.expectedProfitPerOrder),
              'INR',
              `Weighted across ${res.inputs.rtoRatePct}% RTO & ${res.inputs.customerReturnRatePct}% returns`,
            ],
            [
              'Expected Margin (on taxable)',
              res.returnsModel.expectedMarginPct !== null
                ? num(res.returnsModel.expectedMarginPct)
                : 'N/A',
              '%',
              'Expected profit / Taxable Revenue',
            ],
            [
              'Expected ROI (After RTO & Returns)',
              res.returnsModel.expectedRoiPct !== null
                ? num(res.returnsModel.expectedRoiPct)
                : 'N/A',
              '%',
              'Expected profit / Invested Cost',
            ],
          ]
        : []),
      [
        'Est. Amazon Bank Payout (1 Kept Order)',
        csvINR(res.profitability.bankPayoutRetained),
        'INR',
        'Buyer-paid minus Amazon fees, GST, TCS & TDS',
      ],
      [
        'Break-Even Selling Price (Delivered, incl. GST)',
        res.breakEven.achievable ? csvINR(res.breakEven.sellingPriceIncGst) : 'N/A',
        'INR',
        res.breakEven.achievable
          ? 'Minimum price at 0% RTO & returns'
          : 'Not achievable at current fee/cost rates',
      ],
      [
        'Break-Even Selling Price (After Returns, incl. GST)',
        res.breakEvenAfterReturns && res.breakEvenAfterReturns.achievable
          ? csvINR(res.breakEvenAfterReturns.sellingPriceIncGst)
          : 'N/A',
        'INR',
        res.breakEvenAfterReturns && res.breakEvenAfterReturns.achievable
          ? hasReturns
            ? `Minimum price absorbing ${res.inputs.rtoRatePct}% RTO & ${res.inputs.customerReturnRatePct}% returns`
            : 'Same as delivered break-even (0% returns)'
          : 'Not achievable at current fee/return rates',
      ],

      spacer(),
      section('2. UNIT ECONOMICS WATERFALL (A − B − C)'),
      [
        hasPromo ? 'A. Listing Selling Price (incl. GST)' : 'A. Selling Price (incl. GST)',
        csvINR(res.pricing.sellingPriceIncGst),
        'INR',
        hasPromo ? 'Listing price before promo' : 'Customer checkout price',
      ],
      ...(hasPromo
        ? [
            [
              'Less: Promo / Coupon Discount',
              csvNegINR(res.pricing.promotionDiscountIncGst),
              'INR',
              'Seller-funded buyer discount',
            ],
          ]
        : []),
      ...(res.pricing.outputGst > 0.004
        ? [
            [
              `Less: Output GST (${res.inputs.salesGstPct}%)`,
              csvNegINR(res.pricing.outputGst),
              'INR',
              'Collected from buyer & remitted to Govt',
            ],
          ]
        : []),
      [
        'A. Taxable Revenue (ex-GST)',
        csvINR(res.pricing.taxablePrice),
        'INR',
        hasPromo
          ? 'Buyer-paid price minus Output GST'
          : 'Selling price minus Output GST',
      ],
      ...(res.fees.referralFee > 0.004
        ? [
            [
              `B. Referral Fee (${refPctDisplay}%)`,
              csvNegINR(res.fees.referralFee),
              'INR',
              'Applied to buyer-paid price (ex-GST)',
            ],
          ]
        : []),
      ...(res.fees.closingFee > 0.004
        ? [
            [
              `B. ${closingLabel}`,
              csvNegINR(res.fees.closingFee),
              'INR',
              isEasyShip ? 'Easy Ship closing tier (ex-GST)' : 'FC closing tier (ex-GST)',
            ],
          ]
        : []),
      ...(!isEasyShip && res.fees.pickAndPackFee > 0.004
        ? [
            [
              `B. Pick & Pack Fee (${res.sizeTier.tierLabel})`,
              csvNegINR(res.fees.pickAndPackFee),
              'INR',
              `Billing wt ${intIN(res.weights.billingWeightG)} g (ex-GST)`,
            ],
          ]
        : []),
      ...(res.fees.weightHandlingFee > 0.004
        ? [
            [
              isEasyShip
                ? 'B. Easy Ship Weight-Handling Fee'
                : 'B. Weight-Handling / Shipping Fee',
              csvNegINR(res.fees.weightHandlingFee),
              'INR',
              `${zoneDesc} (ex-GST)`,
            ],
          ]
        : []),
      ...(!isEasyShip && res.fees.storagePerUnitSold > 0.004
        ? [
            [
              `B. FBA Storage Fee (${csvINR(res.inputs.storageRatePerCuFtMonth)}/ft³/mo)`,
              csvNegINR(res.fees.storagePerUnitSold),
              'INR',
              `${res.fees.storageBasisLabel} (ex-GST)`,
            ],
          ]
        : []),
      ...(!res.inputs.gstRegistered && res.fees.amazonFeesGst > 0.004
        ? [
            [
              `B. Unrecoverable GST on Amazon Fees (${res.inputs.amazonFeesGstPct}%)`,
              csvNegINR(res.fees.amazonFeesGst),
              'INR',
              'Non-GST mode: fee GST added to cost',
            ],
          ]
        : []),
      [
        'B. Total Amazon Fees',
        csvNegINR(bTotal),
        'INR',
        res.inputs.gstRegistered
          ? `ex-GST (+${csvINR(res.fees.amazonFeesGst)} GST claimed as ITC${refPctDisplay === 0 ? '; 0% referral' : ''})`
          : `Incl. ${csvINR(res.fees.amazonFeesGst)} unrecoverable fee GST`,
      ],
      ...(res.costs.productCostExGst > 0.004
        ? [
            [
              'C. Product Purchase Cost (ex-GST)',
              csvNegINR(res.costs.productCostExGst),
              'INR',
              `Purchase GST ${res.inputs.purchaseGstPct}% (${res.inputs.gstRegistered ? `${csvINR(res.costs.purchaseGst)} ITC` : 'Non-ITC'})`,
            ],
          ]
        : []),
      ...(res.costs.packingCostExGst > 0.004
        ? [
            [
              'C. Packing & Prep Cost (ex-GST)',
              csvNegINR(res.costs.packingCostExGst),
              'INR',
              `Packing GST ${res.inputs.packingGstPct}% (${res.inputs.gstRegistered ? `${csvINR(res.costs.packingGst)} ITC` : 'Non-ITC'})`,
            ],
          ]
        : []),
      ...(!isEasyShip && res.costs.inboundPerUnit > 0.004
        ? [
            [
              'C. Inbound Freight to FC (ex-GST)',
              csvNegINR(res.costs.inboundPerUnit),
              'INR',
              `Shipment cost ÷ ${intIN(res.inputs.inboundUnitsPerShipment)} units`,
            ],
          ]
        : []),
      ...(res.costs.adSpendExGst > 0.004
        ? [
            [
              'C. Ad Spend / Sale (ex-GST)',
              csvNegINR(res.costs.adSpendExGst),
              'INR',
              adBasis,
            ],
          ]
        : []),
      ...(!res.inputs.gstRegistered && sellerGst > 0.004
        ? [
            [
              'C. Unrecoverable Input GST on Seller Costs',
              csvNegINR(sellerGst),
              'INR',
              'Non-GST mode: input GST added to cost',
            ],
          ]
        : []),
      [
        'C. Total Seller Costs',
        csvNegINR(cTotal),
        'INR',
        res.inputs.gstRegistered
          ? `ex-GST (+${csvINR(sellerGst)} GST claimed as ITC)`
          : `Incl. ${csvINR(sellerGst)} unrecoverable input GST`,
      ],
      [
        'Total Deductions (B + C)',
        csvNegINR(bTotal + cTotal),
        'INR',
        `Amazon Fees (${csvNegINR(bTotal)}) + Seller Costs (${csvNegINR(cTotal)})`,
      ],
      [
        'Net Profit per Retained Sale (A − B − C)',
        csvINR(res.profitability.profitPerRetainedSale),
        'INR',
        `${csvINR(res.pricing.taxablePrice)} − ${csvINR(res.costs.totalCostPerUnit)}`,
      ],
    ];

    // 3. CASHFLOW BRIDGE
    const gross = res.pricing.buyerPaidPriceIncGst;
    const feesIncGst = res.fees.amazonFeesExGst + res.fees.amazonFeesGst;
    const tcs = res.taxes.tcsWithheld;
    const tds = res.taxes.tdsWithheld;
    const amazonDeductions = feesIncGst + tcs + tds;
    const bankPayout = res.profitability.bankPayoutRetained;
    const sellerCashOut = sellerBase + sellerGst;
    const amazonParts = [
      `Fees ${csvINR(res.fees.amazonFeesExGst)}`,
      `GST ${csvINR(res.fees.amazonFeesGst)}`,
    ];
    if (tcs > 0.004) amazonParts.push(`TCS ${csvINR(tcs)}`);
    if (tds > 0.004) amazonParts.push(`TDS ${csvINR(tds)}`);
    const sellerParts = [];
    if (res.costs.productCostExGst > 0.004) sellerParts.push('Supplier');
    if (res.costs.packingCostExGst > 0.004) sellerParts.push('Packing');
    if (res.costs.inboundPerUnit > 0.004) sellerParts.push('Inbound');
    if (res.costs.adSpendExGst > 0.004) sellerParts.push('Ads');

    lines.push(
      spacer(),
      section('3. CASHFLOW BRIDGE (1 KEPT ORDER: CUSTOMER → BANK → POCKET)'),
      [
        'Step 1 — Customer Pays Amazon',
        csvINR(gross),
        'INR',
        hasPromo
          ? `Buyer-paid checkout price (incl. ${res.inputs.salesGstPct}% GST, after promo)`
          : `Checkout price collected by Amazon (incl. ${res.inputs.salesGstPct}% GST)`,
      ],
      [
        `Step 2 — Amazon Deducts (Fees + ${res.inputs.amazonFeesGstPct}% GST${tcs > 0.004 || tds > 0.004 ? ' + TCS/TDS' : ''})`,
        csvNegINR(amazonDeductions),
        'INR',
        amazonParts.join(' + '),
      ],
      [
        'Step 3 — Lands in Bank (Amazon Payout)',
        csvINR(bankPayout),
        'INR',
        'Matches Est. Amazon Bank Payout for 1 kept order',
      ],
      [
        'Step 4 — You Pay Out (Supplier/Packing/Inbound/Ads incl. GST)',
        csvNegINR(sellerCashOut),
        'INR',
        sellerParts.length
          ? `${sellerParts.join(' + ')} (${csvINR(sellerBase)} + ${csvINR(sellerGst)} input GST)`
          : 'No direct seller cash outflows',
      ]
    );

    if (res.inputs.gstRegistered) {
      const netGstr3b = res.pricing.outputGst - res.costs.totalInputGst - tcs;
      if (netGstr3b >= -0.004) {
        lines.push([
          'Step 5 — Net Tax Settled (GSTR-3B after ITC & TCS)',
          csvNegINR(Math.max(0, netGstr3b)),
          'INR',
          `Output ${csvINR(res.pricing.outputGst)} − ITC ${csvINR(res.costs.totalInputGst)} − TCS ${csvINR(tcs)}`,
        ]);
      } else {
        lines.push([
          'Step 5 — Net GST / TCS Credit Retained (GSTR-3B)',
          csvINR(-netGstr3b),
          'INR',
          `ITC ${csvINR(res.costs.totalInputGst)} + TCS ${csvINR(tcs)} exceeds Output ${csvINR(res.pricing.outputGst)}`,
        ]);
      }
    } else {
      if (res.pricing.outputGst > 0.004) {
        lines.push([
          'Step 5 — Output GST Paid to Govt (Non-ITC)',
          csvNegINR(res.pricing.outputGst),
          'INR',
          `Output GST (${res.inputs.salesGstPct}%) without ITC offset`,
        ]);
      }
      if (tcs > 0.004) {
        lines.push([
          `Step 5b — Add Back TCS Credit (Sec. 52 · ${res.inputs.tcsRatePct}%)`,
          csvINR(tcs),
          'INR',
          'Credited to GST Cash Ledger (reconciles Step 2)',
        ]);
      }
      if (res.pricing.outputGst <= 0.004 && tcs <= 0.004) {
        lines.push([
          'Step 5 — Net Tax Settled with Govt',
          fmtINR(0),
          'INR',
          '0% Output GST & 0% TCS',
        ]);
      }
    }

    if (tds > 0.004) {
      lines.push([
        `Step 6 — Add Back TDS 194-O Credit (${res.inputs.tdsRatePct}%)`,
        csvINR(tds),
        'INR',
        'Claimed in ITR / Form 26AS (withheld in Step 2)',
      ]);
    }

    lines.push([
      'Final Net Profit Kept in Pocket',
      csvINR(res.profitability.profitPerRetainedSale),
      'INR',
      'Matches Profit per Retained Sale (Step 3 + 4 + 5 + 6)',
    ]);

    // 4. RETURNS & RTO IMPACT
    const rm = res.returnsModel;
    const refundLabelMap = {
      general: 'General · G21531',
      apparel_shoes: 'Apparel & Shoes · G21531',
      legacy20pct: 'Legacy (min ₹300, 20% ref)',
      manual: 'Manual override',
    };
    const refundModeLabel = refundLabelMap[res.inputs.refundFeeMode] || 'G21531';
    const totalReturnFeesIncGst =
      rm.nonReimbursedReturnAmazonFeesExGst + rm.nonReimbursedReturnAmazonFeesGst;

    lines.push(
      spacer(),
      section('4. RETURNS & RTO IMPACT'),
      [
        'RTO Rate',
        num(res.inputs.rtoRatePct),
        '%',
        'Undelivered / customer rejected before delivery',
      ],
      [
        'Customer Return Rate',
        num(res.inputs.customerReturnRatePct),
        '%',
        '% of delivered orders',
      ],
      [
        'Return Split (Sellable / Damaged / No-Return)',
        '',
        '%',
        `${Math.round(rm.sellableFraction * 100)}% Sellable / ${Math.round(rm.unsellableFraction * 100)}% Damaged / ${Math.round(rm.refundNoReturnFraction * 100)}% No-Return`,
      ],
      [
        'RTO Fee Reimbursement (100%)',
        csvINR(rm.reimbursedRtoFeesExGst),
        'INR',
        'ex-GST (100% Referral, Closing, WHF & P&P reimbursed; ₹0 refund fee)',
      ],
      ...(rm.refundAdminFee > 0.004
        ? [
            [
              'Customer Return Refund Fee (G21531)',
              csvINR(rm.refundAdminFee),
              'INR',
              `ex-GST (${refundModeLabel})`,
            ],
          ]
        : []),
      [
        'Non-Reimbursed Amazon Return Fees',
        csvINR(rm.nonReimbursedReturnAmazonFeesExGst),
        'INR',
        `ex-GST (incl. Refund Fee; ${csvINR(totalReturnFeesIncGst)} incl. ${res.inputs.amazonFeesGstPct}% GST)`,
      ],
      ...(rm.sellableFraction > 0
        ? [
            [
              'Impact per Sellable Return',
              csvINR(rm.profitSellableReturn),
              'INR',
              `${Math.round(rm.sellableFraction * 100)}% of customer returns`,
            ],
          ]
        : []),
      ...(rm.unsellableFraction > 0
        ? [
            [
              'Impact per Damaged Return',
              csvINR(rm.profitUnsellableReturn),
              'INR',
              `${Math.round(rm.unsellableFraction * 100)}% of customer returns (product cost written off)`,
            ],
          ]
        : []),
      ...(rm.refundNoReturnFraction > 0
        ? [
            [
              'Impact per No-Return Refund',
              csvINR(rm.profitRefundNoReturn),
              'INR',
              `${Math.round(rm.refundNoReturnFraction * 100)}% of customer returns (refunded without return)`,
            ],
          ]
        : []),
      [
        'Impact per RTO Order',
        csvINR(rm.profitRtoOrder),
        'INR',
        isEasyShip
          ? res.costs.adSpendExGst > 0.004
            ? 'Packing + ads lost'
            : 'Outer packing lost'
          : res.costs.adSpendExGst > 0.004
            ? 'Inbound freight + ads lost'
            : 'Inbound freight lost',
      ],
      ...(rm.expectedReturnDragPerOrder > 0.004
        ? [
            [
              'Profit Lost to RTO & Returns',
              csvNegINR(rm.expectedReturnDragPerOrder),
              'INR',
              'Per placed order vs. 100% kept sale',
            ],
          ]
        : []),
      [
        'Avg. Bank Payout / Order',
        csvINR(rm.expectedBankPayoutPerOrder),
        'INR',
        'Expected bank deposit per placed order (after RTO & returns)',
      ]
    );

    // 5. INDIA GST, TCS & TDS SUMMARY
    const tx = res.taxes;
    const gstr3bAfterTcs = tx.netGstPayable - tx.tcsWithheld;
    lines.push(
      spacer(),
      section('5. INDIA GST, TCS & TDS SUMMARY'),
      [
        `Output GST Collected (${res.inputs.salesGstPct}%)`,
        csvINR(tx.outputGst),
        'INR',
        `On taxable value ${csvINR(res.pricing.taxablePrice)}`,
      ],
      [
        res.inputs.gstRegistered
          ? 'Recoverable ITC (Input Tax Credit)'
          : 'Unrecoverable Input GST (Absorbed)',
        csvINR(res.inputs.gstRegistered ? tx.recoverableItc : res.costs.unrecoverableInputGst),
        'INR',
        res.inputs.gstRegistered
          ? 'Claimed in GSTR-3B across costs & Amazon fees'
          : 'Non-GST mode: absorbed into unit cost',
      ],
      [
        'Net GST Liability (before TCS)',
        csvINR(tx.netGstPayable),
        'INR',
        'Output GST minus Recoverable ITC',
      ],
      [
        'Est. GSTR-3B Cash Paid (after TCS credit)',
        res.inputs.gstRegistered ? csvINR(Math.max(0, gstr3bAfterTcs)) : csvINR(tx.outputGst),
        'INR',
        res.inputs.gstRegistered
          ? gstr3bAfterTcs < -0.004
            ? `₹0.00 cash paid (${csvINR(-gstr3bAfterTcs)} ITC + TCS credit retained)`
            : 'Net GST Liability minus TCS cash ledger credit'
          : 'Output GST remitted without ITC offset',
      ],
      ...(tx.tcsWithheld > 0.004
        ? [
            [
              `TCS Withheld (Sec. 52 CGST · ${res.inputs.tcsRatePct}%)`,
              csvINR(tx.tcsWithheld),
              'INR',
              'Deposited to GST Electronic Cash Ledger (reversed on returns/RTO)',
            ],
          ]
        : []),
      ...(tx.tdsWithheld > 0.004
        ? [
            [
              `TDS 194-O Withheld (${res.inputs.tdsRatePct}%)`,
              csvINR(tx.tdsWithheld),
              'INR',
              'Claimed in ITR / Form 26AS (not reversed on returns)',
            ],
          ]
        : [])
    );

    // 6. FBA VS. EASY SHIP COMPARISON
    const fbaExp = cmp.fba.returnsModel.expectedProfitPerOrder;
    const esExp = cmp.easyShip.returnsModel.expectedProfitPerOrder;
    const bothLose =
      res.pricing.sellingPriceIncGst > 0 && fbaExp < -0.004 && esExp < -0.004;
    let channelVerdict = 'Equal expected profit';
    if (res.pricing.sellingPriceIncGst <= 0) {
      channelVerdict = 'Enter selling price to compare';
    } else if (bothLose) {
      channelVerdict =
        cmp.winner === 'tie'
          ? `Both channels lose ~${csvINR(Math.abs(esExp))}/order`
          : `Both lose; ${cmp.winner === 'easy_ship' ? 'Easy Ship' : 'FBA'} loses ${csvINR(Math.abs(cmp.expectedDiff))}/order less`;
    } else if (cmp.winner === 'easy_ship') {
      channelVerdict = `Easy Ship +${csvINR(cmp.expectedDiff)}/order more profitable than FBA`;
    } else if (cmp.winner === 'fba') {
      channelVerdict = `FBA +${csvINR(-cmp.expectedDiff)}/order more profitable than Easy Ship`;
    }

    lines.push(
      spacer(),
      section('6. FBA VS. EASY SHIP COMPARISON'),
      [
        'FBA Expected Profit / Order',
        csvINR(fbaExp),
        'INR',
        !isEasyShip ? 'Active channel' : 'Alternative channel',
      ],
      [
        'Easy Ship Expected Profit / Order',
        csvINR(esExp),
        'INR',
        isEasyShip ? 'Active channel' : 'Alternative channel',
      ],
      [
        'FBA Total Amazon Fees (ex-GST)',
        csvINR(cmp.fba.fees.amazonFeesExGst),
        'INR',
        `Includes ${csvINR(cmp.fba.fees.pickAndPackFee)} P&P + ${csvINR(cmp.fba.fees.storagePerUnitSold)} Storage`,
      ],
      [
        'Easy Ship Total Amazon Fees (ex-GST)',
        csvINR(cmp.easyShip.fees.amazonFeesExGst),
        'INR',
        '₹0.00 Pick & Pack / FBA Storage',
      ],
      [
        'FBA Est. Bank Payout (1 Kept Order)',
        csvINR(cmp.fba.profitability.bankPayoutRetained),
        'INR',
        'After FBA fees, GST, TCS & TDS',
      ],
      [
        'Easy Ship Est. Bank Payout (1 Kept Order)',
        csvINR(cmp.easyShip.profitability.bankPayoutRetained),
        'INR',
        'After Easy Ship fees, GST, TCS & TDS',
      ],
      [
        'FBA Break-Even Price (After Returns, incl. GST)',
        cmp.fba.breakEvenAfterReturns && cmp.fba.breakEvenAfterReturns.achievable
          ? csvINR(cmp.fba.breakEvenAfterReturns.sellingPriceIncGst)
          : 'N/A',
        'INR',
        'Minimum safe selling price on FBA',
      ],
      [
        'Easy Ship Break-Even Price (After Returns, incl. GST)',
        cmp.easyShip.breakEvenAfterReturns && cmp.easyShip.breakEvenAfterReturns.achievable
          ? csvINR(cmp.easyShip.breakEvenAfterReturns.sellingPriceIncGst)
          : 'N/A',
        'INR',
        'Minimum safe selling price on Easy Ship',
      ],
      [
        'Channel Verdict',
        '',
        '',
        channelVerdict,
      ]
    );

    // 7. GOALS & MONTHLY PROJECTION (only when active)
    const pt = res.profitTarget;
    const mp = res.monthlyProjection;
    const hasGoal = Boolean(pt && pt.active);
    const hasMonthly = Boolean(mp && res.inputs.unitsSoldPerMonth > 0);

    if (hasGoal || hasMonthly) {
      lines.push(spacer(), section('7. GOALS & MONTHLY PROJECTION'));
      if (hasGoal && pt) {
        lines.push(
          [
            'Monthly Profit Target',
            csvINR(pt.targetMonthlyProfit),
            'INR/mo',
            pt.basisLabel || 'Target monthly net profit',
          ],
          [
            'Orders Needed / Month',
            pt.achievable ? intIN(pt.ordersPerMonth) : 'N/A',
            'orders/mo',
            pt.achievable
              ? `${intIN(pt.retainedUnitsPerMonth)} net kept sales`
              : 'Target not achievable at current price/costs',
          ],
          [
            'Orders Needed / Day',
            pt.achievable ? intIN(pt.ordersPerDay) : 'N/A',
            'orders/day',
            pt.achievable
              ? `${pt.ordersPerDayExact!.toFixed(1)}/day exact (30-day mo)`
              : 'Target not achievable',
          ],
          [
            'Required Monthly Revenue',
            pt.achievable ? csvINR(pt.requiredGrossRevenue) : 'N/A',
            'INR/mo',
            pt.achievable ? `Incl. ${res.inputs.salesGstPct}% GST` : 'Target not achievable',
          ],
          [
            'Est. Monthly Capital',
            pt.achievable ? csvINR(pt.requiredInvestment) : 'N/A',
            'INR/mo',
            pt.achievable
              ? 'Upfront product, prep, inbound & ads'
              : 'Target not achievable',
          ]
        );
      }
      if (hasMonthly && mp) {
        lines.push(
          [
            'Units Sold / Month',
            intIN(mp.unitsSold),
            'orders/mo',
            `${intIN(mp.keptUnits)} est. kept after RTO & returns`,
          ],
          [
            'Placed Order Value (incl. GST)',
            csvINR(mp.grossRevenue),
            'INR/mo',
            `Taxable placed value: ${csvINR(mp.taxableRevenue)}`,
          ],
          [
            'Realized Kept Revenue (incl. GST)',
            csvINR(mp.realizedGrossRevenue),
            'INR/mo',
            `Taxable kept value: ${csvINR(mp.realizedTaxableRevenue)}`,
          ],
          [
            'Est. Monthly Profit',
            csvINR(mp.expectedMonthlyProfit),
            'INR/mo',
            hasReturns
              ? `If 100% kept: ${csvINR(mp.profitRetainedOnly)}`
              : 'Based on 0% RTO/returns',
          ]
        );
      }
    }

    const csvContent = lines
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    const defaultSlug = isEasyShip ? 'amazon-easy-ship-profit' : 'amazon-fba-profit';
    const safeName = (res.inputs.productName || defaultSlug)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `${safeName || defaultSlug}.csv`;
    const sectionTitles = lines
      .map((row) => row[0])
      .filter((cell): cell is string => typeof cell === 'string' && cell.startsWith('=== '))
      .map((title) => title.slice(4, -4));
    return { filename, content: '\uFEFF' + csvContent, sectionTitles };
  }
