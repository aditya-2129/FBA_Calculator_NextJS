import { test } from 'vitest';
import assert from 'node:assert/strict';
import { calculate, PRESETS } from '../../src/domain/calculator';
import { analyzePricingRegime } from '../../src/domain/pricing-regime';
import {
  fmtINR,
  fmtPct,
  formatCategoryLabel,
  getClosingFeeOptionLabels,
  getRefundFeeOptionLabels,
} from '../../src/domain/formatters';
import { validateInputs } from '../../src/domain/validation';
import { generateCsvReport } from '../../src/domain/csv-export';

test('formatters preserve legacy currency, percentage, and category labels', () => {
  assert.equal(fmtINR(180000), '₹1,80,000.00');
  assert.equal(fmtINR(-0.001), '-₹0.00');
  assert.equal(fmtINR(Number.NaN), '—');
  assert.equal(fmtPct(0), '0.00%');
  assert.equal(fmtPct(null), 'N/A');
  assert.equal(formatCategoryLabel(null), '');
  assert.equal(formatCategoryLabel({ id: 'custom', name: 'Custom / Manual Rate' }), 'Custom / Manual Rate');
  assert.equal(formatCategoryLabel({ id: 'books', name: 'Books (slabs)' }), 'Books · 0–4% ≤₹1k, 13.5%');
});

test('dynamic closing labels follow buyer price slabs for FBA and Easy Ship', () => {
  assert.equal(getClosingFeeOptionLabels(0, false, 'fba').standard, 'Std FC');
  assert.equal(getClosingFeeOptionLabels(250, true, 'fba').standard, 'Std FC (₹27)');
  assert.equal(getClosingFeeOptionLabels(350, true, 'fba').standard, 'Std FC (₹23)');
  assert.equal(getClosingFeeOptionLabels(700, true, 'fba').standard, 'Std FC (₹30)');
  assert.equal(getClosingFeeOptionLabels(1200, true, 'fba').standard, 'Std FC (₹55)');
  assert.deepEqual(
    [250, 350, 700, 1200].map((price) => getClosingFeeOptionLabels(price, true, 'easy_ship').easy_ship),
    ['Easy Ship (₹2)', 'Easy Ship (₹23)', 'Easy Ship (₹48)', 'Easy Ship (₹79)']
  );
});

test('dynamic refund labels use tier and return category schedules', () => {
  const base = { buyerPaidPrice: 1200, hasPrice: true, categoryPreset: 'custom', referralFeePct: 10, refundFeeManual: 70 } as const;
  const standard = getRefundFeeOptionLabels({ ...base, stepLevel: 'standard' });
  const advanced = getRefundFeeOptionLabels({ ...base, stepLevel: 'advanced' });
  assert.equal(standard.general, 'General (₹130)');
  assert.equal(standard.apparel_shoes, 'Apparel & Shoes (₹78)');
  assert.equal(advanced.general, 'General (₹110)');
  assert.equal(advanced.apparel_shoes, 'Apparel & Shoes (₹66)');
  assert.equal(getRefundFeeOptionLabels({ ...base, hasPrice: false, stepLevel: 'standard' }).general, 'General');
  assert.equal(standard.legacy20pct, 'Legacy 20% (₹24)');
});

test('pricing regime reports fee-cliff windows and the ₹50 promotion shift', () => {
  const noPromo = calculate({ ...PRESETS.example2, sellingPriceIncGst: 1050, promotionValue: 0 });
  const regime = analyzePricingRegime(noPromo, 'retained');
  assert.equal(regime.curPrice, 1050);
  assert.equal(regime.inDeadZone, true);
  assert.ok(regime.globalBe !== null);
  assert.ok(regime.lowerWindowMax !== null);
  assert.ok(regime.tierBe !== null);

  const withPromo = calculate({ ...PRESETS.example2, sellingPriceIncGst: 1050, promotionValue: 50 });
  const promoRegime = analyzePricingRegime(withPromo, 'retained');
  assert.equal(promoRegime.curPrice, 1050);
  assert.equal(promoRegime.inDeadZone, false);
  assert.ok(promoRegime.trueDownwardBuffer !== null && promoRegime.trueDownwardBuffer > 0);
  assert.ok(promoRegime.globalBe !== null);
});

test('validation skips blank and hidden numeric inputs and applies Easy Ship inbound rule', () => {
  const fba = validateInputs({ sellingPriceIncGst: '-2', productCostExGst: '', inboundShipmentCostExGst: 100, inboundUnitsPerShipment: 0 }, {
    hiddenFields: new Set(['sellingPriceIncGst']),
    labels: { productCostExGst: 'Product Cost *' },
  });
  assert.deepEqual(fba.errors, ['Units in Inbound Shipment must be at least 1.']);
  const easyShip = validateInputs({ fulfillmentChannel: 'easy_ship', inboundShipmentCostExGst: 100, inboundUnitsPerShipment: 0 });
  assert.deepEqual(easyShip.errors, []);
  assert.equal(easyShip.returnSplit.text, 'Return outcome split is 0% (defaulting to 100% Sellable).');
});

test('validation reports negative values and normalized return split status', () => {
  const result = validateInputs({ productCostExGst: -1, sellableReturnPct: 80, unsellableReturnPct: 10, refundWithoutReturnPct: 0 }, {
    labels: { productCostExGst: 'Product Cost *' },
  });
  assert.equal(result.firstError, '"Product Cost" cannot be negative.');
  assert.equal(result.returnSplit.text, 'Return outcome split totals 90.0% (auto-normalized to 100% in calculation).');
  assert.equal(result.returnSplit.warning, true);
});

test('CSV export preserves BOM, seven section structure, and conditional goals section', () => {
  const withProjection = generateCsvReport({ ...PRESETS.example1, productName: 'Tea / 100g', unitsSoldPerMonth: 100 }, '5 Dec 2026, 11:00 am');
  assert.equal(withProjection.content.charCodeAt(0), 0xfeff);
  assert.equal(withProjection.filename, 'tea-100g.csv');
  assert.deepEqual(withProjection.sectionTitles, [
    'REPORT OVERVIEW',
    '1. EXECUTIVE SUMMARY (AT A GLANCE)',
    '2. UNIT ECONOMICS WATERFALL (A − B − C)',
    '3. CASHFLOW BRIDGE (1 KEPT ORDER: CUSTOMER → BANK → POCKET)',
    '4. RETURNS & RTO IMPACT',
    '5. INDIA GST, TCS & TDS SUMMARY',
    '6. FBA VS. EASY SHIP COMPARISON',
    '7. GOALS & MONTHLY PROJECTION',
  ]);
  assert.ok(withProjection.content.includes('"₹1,000.00"'));
  assert.ok(withProjection.content.includes('5 Dec 2026, 11:00 am'));

  const noGoals = generateCsvReport({ ...PRESETS.example1, unitsSoldPerMonth: 0, monthlyProfitTarget: 0 }, 'date');
  assert.equal(noGoals.sectionTitles.includes('7. GOALS & MONTHLY PROJECTION'), false);
  const goalOnly = generateCsvReport({ ...PRESETS.example1, unitsSoldPerMonth: 0, monthlyProfitTarget: 50000 }, 'date');
  assert.equal(goalOnly.sectionTitles.at(-1), '7. GOALS & MONTHLY PROJECTION');
});

test('CSV export omits zero rows and FBA-only entries for Easy Ship', () => {
  const report = generateCsvReport({ ...PRESETS.miniSealingMachine, productName: 'Mini Sealer', promotionValue: 0 }, 'date');
  assert.equal(report.filename, 'mini-sealer.csv');
  assert.equal(report.content.includes('Referral Fee'), false);
  assert.equal(report.content.includes('Promo / Coupon Discount'), false);
  assert.equal(report.content.includes('FBA Storage Fee'), false);
  assert.equal(report.content.includes('Inbound Freight to FC'), false);
  assert.equal(report.content.includes('Pick & Pack Fee'), false);
  assert.ok(report.content.includes('N/A (Seller-stored in Easy Ship)') === false);
});

test('CSV export preserves Example 2 promo and monthly goal rows in the seven numbered sections', () => {
  const report = generateCsvReport({
    ...PRESETS.example2,
    productName: 'Example 2',
    promotionValue: 50,
    monthlyProfitTarget: 50000,
  }, '5 Dec 2026, 11:00 am');
  assert.deepEqual(report.sectionTitles.slice(1), [
    '1. EXECUTIVE SUMMARY (AT A GLANCE)',
    '2. UNIT ECONOMICS WATERFALL (A − B − C)',
    '3. CASHFLOW BRIDGE (1 KEPT ORDER: CUSTOMER → BANK → POCKET)',
    '4. RETURNS & RTO IMPACT',
    '5. INDIA GST, TCS & TDS SUMMARY',
    '6. FBA VS. EASY SHIP COMPARISON',
    '7. GOALS & MONTHLY PROJECTION',
  ]);
  assert.equal(report.filename, 'example-2.csv');
  assert.ok(report.content.includes('"Buyer-Paid Price (after Promo, incl. GST)"'));
  assert.ok(report.content.includes('"Monthly Profit Target"'));
  assert.ok(report.content.includes('"Orders Needed / Month"'));
  assert.ok(report.content.includes('"Est. Monthly Capital"'));
  assert.ok(report.content.includes('"Placed Order Value (incl. GST)"'));
  assert.ok(report.content.includes('"After ₹50.00 seller-funded promo"'));
});
