import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as calc from '../../src/domain/calculator';

function approxEqual(actual: number | null | undefined, expected: number, tolerance = 0.05, msg = '') {
  assert.equal(typeof actual, 'number', `${msg ? msg + ': ' : ''}expected a number, got ${actual}`);
  if (typeof actual !== 'number') return;
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ? msg + ': ' : ''}expected ${expected} ± ${tolerance}, got ${actual}`
  );
}

test('Example 1 with Sept 2026 closing fee schedule (₹30 for ₹501–1000)', () => {
  const res = calc.calculate(calc.PRESETS.example1);

  approxEqual(res.pricing.taxablePrice, 847.4576, 0.01, 'taxable price');
  approxEqual(res.pricing.outputGst, 152.5424, 0.01, 'output GST');

  // Per G200336920 & live /revcal: Referral is applied to buyer-paid GST-inclusive price (10% of ₹1000 = ₹100)
  approxEqual(res.fees.referralFee, 100.0, 0.01, 'referral fee');
  // Standard FC closing fee eff. Sept 7, 2026 for ₹501–₹1000 = ₹30
  assert.equal(res.fees.closingFee, 30);
  assert.equal(res.fees.pickAndPackFee, 17);
  assert.equal(res.weights.volumetricWeightG, 100);
  assert.equal(res.weights.chargeableWeightG, 800);
  assert.equal(res.fees.weightHandlingFee, 54);
  approxEqual(res.fees.storagePerUnitSold, 0.8829, 0.01, 'storage fee');

  // Total Amazon fees ex-GST = 100 + 30 + 17 + 54 + 0.8829 = 201.8829
  approxEqual(res.fees.amazonFeesExGst, 201.88, 0.02, 'total Amazon fees ex-GST');
  approxEqual(res.fees.amazonFeesGst, 201.8829 * 0.18, 0.02, 'Amazon fees 18% GST');

  // Total cost = 600 + 50 + 201.8829 = 851.8829 -> Profit = 847.4576 - 851.8829 = -4.43
  approxEqual(res.costs.totalCostPerUnit, 851.88, 0.02, 'total cost');
  approxEqual(res.profitability.profitPerRetainedSale, -4.43, 0.03, 'profit');
  assert.ok(res.profitability.profitPerRetainedSale < 0);

  approxEqual(res.taxes.tcsWithheld, 847.4576 * 0.005, 0.01, 'TCS');
  // TDS 194-O (GAAW3G7TSX4XYWAF): 0.1% on gross sales EXCLUDING GST
  approxEqual(res.taxes.tdsWithheld, 847.4576 * 0.001, 0.01, 'TDS 194-O ex-GST');
});

test('Example 2: returns (10%), RTO (5%), ads (5%), Group D closing, Apparel refund fee', () => {
  const res = calc.calculate(calc.PRESETS.example2);
  assert.ok(
    res.returnsModel.expectedProfitPerOrder < res.profitability.profitPerRetainedSale,
    'expected profit per order must be lower than retained profit when returns/RTO > 0'
  );
  // Selling price 1200 -> Standard FC closing >1000 = ₹55; Apparel & Shoes Std refund >1000 = ₹78
  assert.equal(res.fees.closingFee, 55);
  assert.equal(res.returnsModel.refundAdminFee, 78);
  assert.equal(res.costs.adSpendExGst, 60); // 5% of 1200
  assert.equal(res.costs.inboundPerUnit, 10); // 500 / 50
});

test('Pick & Pack fee tiers (Standard with 20 kg cap and Heavy & Bulky)', () => {
  const base = calc.sanitizeInputs({});
  assert.equal(calc.computePickAndPackFee(500, false, base), 17);
  assert.equal(calc.computePickAndPackFee(1000, false, base), 17);
  assert.equal(calc.computePickAndPackFee(1001, false, base), 22);
  assert.equal(calc.computePickAndPackFee(2500, false, base), 27);
  assert.equal(calc.computePickAndPackFee(5000, false, base), 37);
  // Live Seller Central /revcal charges pro-rated ₹0.40/kg above 5 kg up to 20 kg (₹43 cap)
  assert.equal(calc.computePickAndPackFee(6000, false, base), 37.4);
  assert.equal(calc.computePickAndPackFee(6300, false, base), 37.52);
  assert.equal(calc.computePickAndPackFee(11000, false, base), 39.4);
  assert.equal(calc.computePickAndPackFee(20000, false, base), 43);
  assert.equal(calc.computePickAndPackFee(22000, false, base), 43); // capped at 20kg per G200651740
  assert.equal(calc.computePickAndPackFee(25000, true, base), 26);
});

test('Weight-handling shipping tiers eff. March 16, 2026 (per-kg >5kg, STEP levels, Heavy & Bulky)', () => {
  const reg = calc.DEFAULT_SCHEDULE.standardWeightHandlingByStep.standard.regional;
  const nat = calc.DEFAULT_SCHEDULE.standardWeightHandlingByStep.standard.national;

  assert.equal(calc.computeStandardZoneShipping(400, reg), 39);
  assert.equal(calc.computeStandardZoneShipping(700, reg), 54);
  assert.equal(calc.computeStandardZoneShipping(1500, reg), 78);
  assert.equal(calc.computeStandardZoneShipping(2500, reg), 78 + 24);
  assert.equal(calc.computeStandardZoneShipping(5000, reg), 78 + 24 * 3); // 150
  // >5 kg is per 1 kg (+₹13/kg Regional, +₹18/kg National) per FC_WHF_FeePricing26.jpg
  assert.equal(calc.computeStandardZoneShipping(6000, reg), 150 + 13);
  assert.equal(calc.computeStandardZoneShipping(7000, reg), 150 + 13 * 2);

  assert.equal(calc.computeStandardZoneShipping(500, nat), 65);
  assert.equal(calc.computeStandardZoneShipping(800, nat), 85);
  assert.equal(calc.computeStandardZoneShipping(1200, nat), 122);
  assert.equal(calc.computeStandardZoneShipping(3000, nat), 122 + 34);
  assert.equal(calc.computeStandardZoneShipping(7000, nat), 224 + 18 * 2);

  // Heavy & Bulky Standard STEP: Local 110/+6/+5, Regional 160/+10/+6, National 300/+18/+12
  const hStd = calc.DEFAULT_SCHEDULE.heavyWeightHandlingByStep.standard;
  assert.equal(calc.computeHeavyZoneShipping(10000, hStd.local), 110);
  assert.equal(calc.computeHeavyZoneShipping(10000, hStd.regional), 160);
  assert.equal(calc.computeHeavyZoneShipping(10000, hStd.national), 300);
  assert.equal(calc.computeHeavyZoneShipping(14000, hStd.national), 300 + 18 * 2);
  assert.equal(calc.computeHeavyZoneShipping(27000, hStd.national), 300 + 18 * 13 + 12 * 2);

  // STEP Premium discount on WHF
  const premRes = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 300,
    stepLevel: 'premium',
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(premRes.fees.weightHandlingFee, 37);
});

test('FC Closing fee brackets eff. Sept 7, 2026 (Standard, Groups A–D, Special ₹75)', () => {
  const std = calc.sanitizeInputs({ closingFeeGroup: 'standard' });
  assert.equal(calc.computeClosingFee(300, std), 27);
  assert.equal(calc.computeClosingFee(500, std), 23);
  assert.equal(calc.computeClosingFee(1000, std), 30);
  assert.equal(calc.computeClosingFee(1001, std), 55);

  const bd = calc.sanitizeInputs({ closingFeeGroup: 'BD' });
  assert.equal(calc.computeClosingFee(250, bd), 14);
  assert.equal(calc.computeClosingFee(450, bd), 15);
  assert.equal(calc.computeClosingFee(800, bd), 30);
  assert.equal(calc.computeClosingFee(1200, bd), 55);

  const ac = calc.sanitizeInputs({ closingFeeGroup: 'AC' });
  assert.equal(calc.computeClosingFee(250, ac), 21);
  assert.equal(calc.computeClosingFee(450, ac), 19);

  const sp = calc.sanitizeInputs({ closingFeeGroup: 'special75' });
  assert.equal(calc.computeClosingFee(1200, sp), 75);
});

test('Category preset zero-referral rules (<= ₹1000, <= ₹300, Books)', () => {
  assert.equal(calc.getPresetReferralPct('home_kitchen', 1000), 0);
  assert.equal(calc.getPresetReferralPct('home_kitchen', 1001), 12.5);
  assert.equal(calc.getPresetReferralPct('electronics_acc', 300), 0);
  assert.equal(calc.getPresetReferralPct('electronics_acc', 500), 5);
  assert.equal(calc.getPresetReferralPct('electronics_acc', 1200), 17);
  assert.equal(calc.getPresetReferralPct('books', 250), 0);
  assert.equal(calc.getPresetReferralPct('books', 400), 2);
  assert.equal(calc.getPresetReferralPct('books', 800), 4);
  assert.equal(calc.getPresetReferralPct('books', 1500), 13.5);
});

test('RTO=100% yields -(inbound shipping per order)', () => {
  const res = calc.calculate({
    sellingPriceIncGst: 1000,
    salesGstPct: 18,
    productCostExGst: 500,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 500,
    inboundShipmentCostExGst: 400,
    inboundUnitsPerShipment: 40,
    rtoRatePct: 100,
    customerReturnRatePct: 0,
  });
  approxEqual(res.returnsModel.expectedProfitPerOrder, -10, 0.001, 'RTO 100% profit');
});

test('Customer Return=100% retains closing fee & charges tiered G21531 Refund Fee', () => {
  const res = calc.calculate({
    sellingPriceIncGst: 1000,
    salesGstPct: 18,
    productCostExGst: 500,
    packingCostExGst: 20,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 400,
    referralFeePct: 10,
    closingFeeGroup: 'standard', // ₹30 not reimbursed on customer return
    zoneMode: 'single',
    singleZone: 'regional',
    rtoRatePct: 0,
    customerReturnRatePct: 100,
    sellableReturnPct: 100,
    unsellableReturnPct: 0,
    refundFeeMode: 'general', // ₹95 for ₹501-1000 Standard STEP
  });
  assert.equal(res.returnsModel.refundAdminFee, 95);
  // Sellable return loss = Refund(95) + Closing(30) + P&P(17) + Ship(39) + Storage + Packing(20)
  approxEqual(
    res.returnsModel.profitSellableReturn,
    -(95 + 30 + 17 + 39 + res.fees.storagePerUnitSold + 20),
    0.01
  );
});

test('2x actual weight volumetric cap for <1 kg select categories', () => {
  const uncapped = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 50,
    widthCm: 30,
    heightCm: 10, // 15000 cm3 -> 3000 g volumetric
    actualWeightG: 400,
    volumetricCap2x: false,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  const capped = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 50,
    widthCm: 30,
    heightCm: 10,
    actualWeightG: 400,
    volumetricCap2x: true, // billing capped at 2*400 = 800g, +100g allowance = 900g
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(uncapped.weights.chargeableWeightG, 3100);
  assert.equal(capped.weights.chargeableWeightG, 900);
  assert.equal(capped.fees.weightHandlingFee, 54);
});

test('Non-GST registered seller includes unrecoverable GST in cost', () => {
  const withItc = calc.calculate({
    ...calc.PRESETS.example1,
    gstRegistered: true,
  });
  const noItc = calc.calculate({
    ...calc.PRESETS.example1,
    gstRegistered: false,
  });
  assert.ok(noItc.costs.unrecoverableInputGst > 0);
  assert.equal(withItc.costs.unrecoverableInputGst, 0);
  assert.ok(noItc.profitability.profitPerRetainedSale < withItc.profitability.profitPerRetainedSale);
});

test('Break-even price yields near-zero profit', () => {
  const res = calc.calculate(calc.PRESETS.example1);
  assert.equal(res.breakEven.achievable, true);
  const check = calc.calculate({
    ...calc.PRESETS.example1,
    sellingPriceIncGst: res.breakEven.sellingPriceIncGst,
  });
  assert.ok(check.profitability.profitPerRetainedSale >= 0);
  assert.ok(check.profitability.profitPerRetainedSale < 0.5);
});

test('Zero selling price and zero cost do not produce NaN or division by zero', () => {
  const res = calc.calculate({});
  assert.equal(res.inputs.rtoRatePct, 5);
  assert.equal(res.inputs.customerReturnRatePct, 15);
  assert.equal(res.profitability.roiPct, null);
  assert.equal(res.profitability.profitMarginPct, null);
  assert.equal(Number.isFinite(res.profitability.profitPerRetainedSale), true);
  assert.equal(Number.isFinite(res.returnsModel.expectedProfitPerOrder), true);
});

test('Storage allocation by avg inventory and units sold per month', () => {
  const res = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'inventory',
    avgInventoryUnits: 200,
    unitsSoldPerMonth: 100,
  });
  approxEqual(res.weights.volumeFt3, 1, 0.0001, '1 cu.ft');
  approxEqual(res.fees.storageMonthlyPerUnit, 50, 0.01, 'monthly per unit');
  approxEqual(res.fees.storagePerUnitSold, 100, 0.01, 'allocated per unit sold');
});

test('PIN code zone resolver and Heavy & Bulky auto classification', () => {
  assert.equal(calc.resolveZoneFromPincodes('560001', '560095').zone, 'local');
  assert.equal(calc.resolveZoneFromPincodes('560001', '500001').zone, 'regional');
  assert.equal(calc.resolveZoneFromPincodes('560001', '400001').zone, 'national');

  const heavyByWeight = calc.calculate({
    sellingPriceIncGst: 5000,
    productCostExGst: 2000,
    lengthCm: 40,
    widthCm: 40,
    heightCm: 40,
    actualWeightG: 23000,
    stepLevel: 'standard',
    zoneMode: 'single',
    singleZone: 'national',
  });
  assert.equal(heavyByWeight.sizeTier.isHeavy, true);
  assert.equal(heavyByWeight.fees.pickAndPackFee, 26);
  // 23kg + 0.5kg allowance = 23.5kg -> Standard STEP National = 300 + 18 * ceil(23.5 - 12) = 300 + 18 * 12 = 516
  assert.equal(heavyByWeight.fees.weightHandlingFee, 516);
});

test('Audit regression: break-even across ₹1000 closing fee step yields non-negative profit when re-evaluated', () => {
  const inputs = {
    sellingPriceIncGst: 1000,
    salesGstPct: 18,
    productCostExGst: 635,
    packingCostExGst: 50,
    lengthCm: 10,
    widthCm: 5,
    heightCm: 10,
    actualWeightG: 700,
    referralFeePct: 10,
    closingFeeGroup: 'manual',
    closingFeeManual: 18,
    zoneMode: 'single',
    singleZone: 'regional',
    gstRegistered: true,
  };
  // Also test downward step using a custom check via legacy 1000 boundary
  const stdInputs = {
    ...inputs,
    closingFeeGroup: 'standard',
    productCostExGst: 620,
  };
  const res = calc.calculate(stdInputs);
  assert.equal(res.breakEven.achievable, true);
  const recheck = calc.calculate({
    ...stdInputs,
    sellingPriceIncGst: res.breakEven.sellingPriceIncGst,
  });
  assert.ok(recheck.profitability.profitPerRetainedSale >= 0);
});

test('Audit regression: volumetric weight float boundary, G200651740 packaging weight, and non-GST net settlement', () => {
  // Per G200651740: billing weight = max(actual, vol) = 500g, then +100g packaging (Non-SIOC) = 600g -> ₹54;
  // with 0g packaging (SIOC) = exact 500g -> ₹39.
  const exactVolSioc = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 12.5,
    widthCm: 20,
    heightCm: 10, // 2500 cm3 -> 500g
    actualWeightG: 300,
    packagingAllowanceStandardG: 0,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(exactVolSioc.weights.volumetricWeightG, 500);
  assert.equal(exactVolSioc.weights.chargeableWeightG, 500);
  assert.equal(exactVolSioc.fees.weightHandlingFee, 39);

  const exactVolNonSioc = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 12.5,
    widthCm: 20,
    heightCm: 10,
    actualWeightG: 300,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(exactVolNonSioc.weights.chargeableWeightG, 600);
  assert.equal(exactVolNonSioc.fees.weightHandlingFee, 54);

  const nonGst = calc.calculate({
    ...calc.PRESETS.example1,
    gstRegistered: false,
  });
  approxEqual(
    nonGst.profitability.netSettlementExOutputGst,
    nonGst.profitability.bankPayoutRetained - nonGst.taxes.outputGst,
    0.01,
    'non-GST net settlement equals bank payout minus output GST'
  );
});

test('G53921 sub-links: IXD flat rates, SIOC 0g packaging, Long-Term Storage (>150d / >365d + 20% Premium), and 194-O TDS on returns', () => {
  // IXD Standard STEP 700g + 100g = 800g -> ₹61; Premium -> ₹60
  const ixdStd = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 10,
    widthCm: 5,
    heightCm: 10,
    actualWeightG: 700,
    zoneMode: 'ixd',
    stepLevel: 'standard',
  });
  assert.equal(ixdStd.fees.weightHandlingFee, 61);

  const ixdPrem = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 10,
    widthCm: 5,
    heightCm: 10,
    actualWeightG: 700,
    zoneMode: 'ixd',
    stepLevel: 'premium',
  });
  assert.equal(ixdPrem.fees.weightHandlingFee, 60);

  // SIOC sets packaging allowance to 0g
  const siocRes = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 480,
    sioc: true,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(siocRes.weights.allowanceG, 0);
  assert.equal(siocRes.weights.chargeableWeightG, 480);
  assert.equal(siocRes.fees.weightHandlingFee, 39);

  // LTSF >150 days (G200684750): 1 cu.ft -> max(552.50, 20) = 552.50; Premium gets 20% off -> 442.00
  const ltsfStd = calc.calculate({
    sellingPriceIncGst: 2000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'days',
    avgDaysInInventory: 180,
    includeLongTermStorage: true,
    stepLevel: 'standard',
  });
  approxEqual(ltsfStd.fees.storageLongTermPerUnit, 552.5, 0.01, 'LTSF Std 180d');

  const ltsfPrem = calc.calculate({
    sellingPriceIncGst: 2000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'days',
    avgDaysInInventory: 180,
    includeLongTermStorage: true,
    stepLevel: 'premium',
  });
  approxEqual(ltsfPrem.fees.storageLongTermPerUnit, 442.0, 0.01, 'LTSF Premium 20% off');

  // 194-O TDS is NOT reversed on customer returns (GAAW3G7TSX4XYWAF)
  const ret100 = calc.calculate({
    sellingPriceIncGst: 1180,
    salesGstPct: 18,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 400,
    customerReturnRatePct: 100,
    rtoRatePct: 0,
    tdsRatePct: 0.1,
  });
  approxEqual(ret100.taxes.tdsWithheld, 1.0, 0.001, '194-O TDS on 1000 taxable = ₹1.00');
  assert.ok(ret100.returnsModel.expectedBankPayoutPerOrder < 0);
  // Payout on 100% customer return includes -₹1.00 TDS in addition to non-reimbursed Amazon fees incl. GST
  const expectedNeg =
    -(ret100.returnsModel.refundAdminFee +
      ret100.fees.closingFee +
      ret100.fees.pickAndPackFee +
      ret100.fees.weightHandlingFee +
      ret100.fees.storagePerUnitSold) *
      1.18 -
    1.0;
  approxEqual(ret100.returnsModel.expectedBankPayoutPerOrder, expectedNeg, 0.01);
});

test('Easy Ship Closing fees eff. Sept 7, 2026 (₹2 / ₹23 / ₹48 / ₹79) and manual override', () => {
  assert.equal(
    calc.computeClosingFee(250, calc.sanitizeInputs({ fulfillmentChannel: 'easy_ship' })),
    2
  );
  assert.equal(
    calc.computeClosingFee(300, calc.sanitizeInputs({ fulfillmentChannel: 'easy_ship' })),
    2
  );
  assert.equal(
    calc.computeClosingFee(450, calc.sanitizeInputs({ fulfillmentChannel: 'easy_ship' })),
    23
  );
  assert.equal(
    calc.computeClosingFee(800, calc.sanitizeInputs({ fulfillmentChannel: 'easy_ship' })),
    48
  );
  assert.equal(
    calc.computeClosingFee(1500, calc.sanitizeInputs({ fulfillmentChannel: 'easy_ship' })),
    79
  );
  assert.equal(
    calc.computeClosingFee(
      1500,
      calc.sanitizeInputs({
        fulfillmentChannel: 'easy_ship',
        closingFeeGroup: 'manual',
        closingFeeManual: 60,
      })
    ),
    60
  );
});

test('Easy Ship Standard Size: Pan-India flat WHF by STEP, 0g allowance, ₹0 P&P/Storage/Inbound', () => {
  // 480g packed: FBA adds +100g -> 580g (next slab); Easy Ship adds 0g -> 480g (0-500g slab)
  const baseInputs = {
    sellingPriceIncGst: 1000,
    salesGstPct: 18,
    productCostExGst: 500,
    packingCostExGst: 20,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10, // 200g volumetric
    actualWeightG: 480,
    referralFeePct: 0,
    inboundShipmentCostExGst: 400,
    inboundUnitsPerShipment: 20,
    unitsSoldPerMonth: 100,
    avgDaysInInventory: 30,
    fulfillmentChannel: 'easy_ship',
    stepLevel: 'standard',
    zoneMode: 'single',
    singleZone: 'national', // Standard Size Easy Ship is Pan-India flat regardless of zone
  };

  const stdRes = calc.calculate(baseInputs);
  assert.equal(stdRes.weights.allowanceG, 0);
  assert.equal(stdRes.weights.chargeableWeightG, 480);
  assert.equal(stdRes.fees.pickAndPackFee, 0);
  assert.equal(stdRes.fees.storagePerUnitSold, 0);
  assert.equal(stdRes.costs.inboundPerUnit, 0);
  assert.equal(stdRes.fees.closingFee, 48);
  assert.equal(stdRes.fees.weightHandlingFee, 55); // Standard STEP 0-500g

  // Verify Basic, Advanced, Premium, and higher weight slabs (1kg, 2kg, 4kg, 7kg)
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'basic', actualWeightG: 480 }).fees.weightHandlingFee,
    59
  );
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'advanced', actualWeightG: 480 }).fees.weightHandlingFee,
    53
  );
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'premium', actualWeightG: 800 }).fees.weightHandlingFee,
    73
  );
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'standard', actualWeightG: 1500 }).fees.weightHandlingFee,
    112
  );
  // 4 kg -> 112 + 34 * 2 = 180
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'standard', actualWeightG: 4000 }).fees.weightHandlingFee,
    180
  );
  // 7 kg -> 112 + 34 * 3 + 18 * 2 = 250
  assert.equal(
    calc.calculate({ ...baseInputs, stepLevel: 'standard', actualWeightG: 7000 }).fees.weightHandlingFee,
    250
  );
});

test('Easy Ship Heavy & Bulky: zone-based WHF by STEP and 0g allowance', () => {
  const heavyBase = {
    sellingPriceIncGst: 8000,
    productCostExGst: 4000,
    lengthCm: 40,
    widthCm: 40,
    heightCm: 40, // 12.8 kg volumetric
    actualWeightG: 23000, // >22.5 kg -> Heavy & Bulky; chargeable = 23 kg
    fulfillmentChannel: 'easy_ship',
    stepLevel: 'standard',
    zoneMode: 'single',
    singleZone: 'regional',
  };
  const regRes = calc.calculate(heavyBase);
  assert.equal(regRes.sizeTier.isHeavy, true);
  assert.equal(regRes.weights.allowanceG, 0);
  assert.equal(regRes.fees.pickAndPackFee, 0);
  // 23 kg -> Regional Standard STEP: 277 + 6 * (23 - 12) = 277 + 66 = 343
  assert.equal(regRes.fees.weightHandlingFee, 343);

  // Volumetric > actual: 50x50x50 = 25 kg -> 277 + 6 * (25 - 12) = 355
  const volHeavy = calc.calculate({
    ...heavyBase,
    lengthCm: 50,
    widthCm: 50,
    heightCm: 50,
  });
  assert.equal(volHeavy.weights.chargeableWeightG, 25000);
  assert.equal(volHeavy.fees.weightHandlingFee, 355);

  // Advanced / Premium National 15 kg (30x30x30 = 5.4kg vol < 15kg actual) -> 370 + 12 * 3 = 406
  const natPrem = calc.calculate({
    ...heavyBase,
    lengthCm: 30,
    widthCm: 30,
    heightCm: 30,
    actualWeightG: 15000,
    sizeTierOverride: 'heavy',
    stepLevel: 'premium',
    singleZone: 'national',
  });
  assert.equal(natPrem.fees.weightHandlingFee, 406);

  // Basic Local 10 kg (30x30x30 = 5.4kg vol < 10kg actual) -> 198
  const locBasic = calc.calculate({
    ...heavyBase,
    lengthCm: 30,
    widthCm: 30,
    heightCm: 30,
    actualWeightG: 10000,
    sizeTierOverride: 'heavy',
    stepLevel: 'basic',
    singleZone: 'local',
  });
  assert.equal(locBasic.fees.weightHandlingFee, 198);
});

test('Easy Ship RTO & Customer Return accounting and compareChannels()', () => {
  // Easy Ship RTO=100% loses outer packing cost only (Referral, Closing, WHF 100% reimbursed)
  const rtoRes = calc.calculate({
    sellingPriceIncGst: 1000,
    productCostExGst: 500,
    packingCostExGst: 25,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 400,
    fulfillmentChannel: 'easy_ship',
    rtoRatePct: 100,
    customerReturnRatePct: 0,
    gstRegistered: true,
  });
  approxEqual(rtoRes.returnsModel.expectedProfitPerOrder, -25, 0.001, 'Easy Ship RTO loses packing only');

  // Easy Ship Customer Return=100% retains Easy Ship Closing (₹48) + WHF (₹55) + Refund Fee (₹95) + Packing (₹25)
  const retRes = calc.calculate({
    sellingPriceIncGst: 1000,
    productCostExGst: 500,
    packingCostExGst: 25,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 400,
    referralFeePct: 10,
    fulfillmentChannel: 'easy_ship',
    stepLevel: 'standard',
    rtoRatePct: 0,
    customerReturnRatePct: 100,
    sellableReturnPct: 100,
    unsellableReturnPct: 0,
    refundFeeMode: 'general',
  });
  approxEqual(retRes.returnsModel.profitSellableReturn, -(95 + 48 + 55 + 25), 0.01);

  const cmp = calc.compareChannels({
    ...calc.PRESETS.example1,
    inboundShipmentCostExGst: 500,
    inboundUnitsPerShipment: 25,
  });
  assert.equal(cmp.fba.inputs.fulfillmentChannel, 'fba');
  assert.equal(cmp.easyShip.inputs.fulfillmentChannel, 'easy_ship');
  assert.ok(['fba', 'easy_ship', 'tie'].includes(cmp.winner));
  approxEqual(
    cmp.retainedDiff,
    cmp.easyShip.profitability.profitPerRetainedSale - cmp.fba.profitability.profitPerRetainedSale,
    0.001
  );
});

test('Verified RTO 100% fee reimbursement vs Customer Return charges & After-Returns Break-Even', () => {
  // FBA: RTO reimburses 100% of Referral + Closing + WHF + P&P; Customer Return retains Closing + WHF + P&P + Storage + Refund Fee
  const fbaRes = calc.calculate({
    ...calc.PRESETS.example2,
    fulfillmentChannel: 'fba',
  });
  approxEqual(
    fbaRes.returnsModel.reimbursedRtoFeesExGst,
    fbaRes.fees.referralFee + fbaRes.fees.closingFee + fbaRes.fees.pickAndPackFee + fbaRes.fees.weightHandlingFee,
    0.001,
    'FBA RTO 100% fee reimbursement'
  );
  approxEqual(fbaRes.returnsModel.reimbursedReturnFeesExGst, fbaRes.fees.referralFee, 0.001);
  approxEqual(
    fbaRes.returnsModel.nonReimbursedReturnAmazonFeesExGst,
    fbaRes.returnsModel.refundAdminFee +
      fbaRes.fees.closingFee +
      fbaRes.fees.pickAndPackFee +
      fbaRes.fees.weightHandlingFee +
      fbaRes.fees.storagePerUnitSold,
    0.001,
    'FBA non-reimbursed return fees'
  );
  approxEqual(
    fbaRes.returnsModel.expectedReturnDragPerOrder,
    fbaRes.profitability.profitPerRetainedSale - fbaRes.returnsModel.expectedProfitPerOrder,
    0.001
  );

  // Easy Ship: RTO reimburses 100% (Ref + Close + Easy Ship WHF); Customer Return charges ₹0 reverse shipping (G201726020)
  const esRes = calc.calculate({
    ...calc.PRESETS.example2,
    fulfillmentChannel: 'easy_ship',
  });
  approxEqual(
    esRes.returnsModel.reimbursedRtoFeesExGst,
    esRes.fees.referralFee + esRes.fees.closingFee + esRes.fees.weightHandlingFee,
    0.001,
    'Easy Ship RTO 100% fee reimbursement'
  );
  approxEqual(
    esRes.returnsModel.nonReimbursedReturnAmazonFeesExGst,
    esRes.returnsModel.refundAdminFee + esRes.fees.closingFee + esRes.fees.weightHandlingFee,
    0.001,
    'Easy Ship Customer Return retains Closing + Forward WHF + Refund Fee only (₹0 reverse shipping)'
  );

  // Break-even after returns must be strictly higher than retained break-even when returns > 0
  assert.equal(fbaRes.breakEven.achievable, true);
  assert.equal(fbaRes.breakEvenAfterReturns.achievable, true);
  assert.ok(fbaRes.breakEvenAfterReturns.sellingPriceIncGst! > fbaRes.breakEven.sellingPriceIncGst!);

  const recheckExpected = calc.calculate({
    ...calc.PRESETS.example2,
    fulfillmentChannel: 'fba',
    sellingPriceIncGst: fbaRes.breakEvenAfterReturns.sellingPriceIncGst!,
  });
  assert.ok(recheckExpected.returnsModel.expectedProfitPerOrder >= 0);
  assert.ok(recheckExpected.returnsModel.expectedProfitPerOrder < 1.0);

  // 100% RTO cannot break even when inbound cost > 0
  const rtoOnly = calc.calculate({
    ...calc.PRESETS.example1,
    rtoRatePct: 100,
    inboundShipmentCostExGst: 100,
    inboundUnitsPerShipment: 10,
  });
  assert.equal(rtoOnly.breakEvenAfterReturns.achievable, false);
});

test('Deep verification edge cases: Pick & Pack on billingWeightG, IXD Heavy fallback, Easy Ship ignores 2x cap, return promo & no-return repack', () => {
  // 1. Pick & Pack uses billingWeightG = max(actual, volumetric), NOT actualWeightG (G200651740)
  // 20x20x17.5 = 7000 cm3 -> 1400 g volumetric vs 700 g actual -> Pick & Pack 1-2 kg tier = ₹22 (not ₹17)
  const volPnp = calc.calculate({
    sellingPriceIncGst: 1000,
    lengthCm: 20,
    widthCm: 20,
    heightCm: 17.5,
    actualWeightG: 700,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(volPnp.weights.billingWeightG, 1400);
  assert.equal(volPnp.fees.pickAndPackFee, 22);

  // 2. FBA Heavy & Bulky with zoneMode='ixd' falls back to Regional Heavy rate (never ₹0)
  const heavyIxd = calc.calculate({
    sellingPriceIncGst: 5000,
    lengthCm: 40,
    widthCm: 40,
    heightCm: 40,
    actualWeightG: 23000,
    zoneMode: 'ixd',
    stepLevel: 'standard',
  });
  assert.equal(heavyIxd.sizeTier.isHeavy, true);
  assert.equal(heavyIxd.fees.weightHandlingFee, 280); // 160 + 10*(23.5 -> 24 - 12 = 12) = 280

  // 3. 2x volumetric cap (<1 kg) applies to FBA only, NOT Easy Ship (G201379720)
  const cmpCap = calc.compareChannels({
    sellingPriceIncGst: 1000,
    lengthCm: 50,
    widthCm: 30,
    heightCm: 10, // 3000 g volumetric
    actualWeightG: 400,
    volumetricCap2x: true,
    zoneMode: 'single',
    singleZone: 'regional',
  });
  assert.equal(cmpCap.fba.weights.cappedBy2x, true);
  assert.equal(cmpCap.fba.weights.billingWeightG, 800);
  assert.equal(cmpCap.easyShip.weights.cappedBy2x, false);
  assert.equal(cmpCap.easyShip.weights.billingWeightG, 3000);

  // 4. Customer return does not double-lose buyer promotion discount, no-return refund skips repack cost, and RTO includes CPC ad spend
  const edgeRet = calc.calculate({
    sellingPriceIncGst: 1000,
    productCostExGst: 300,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 400,
    adSpendValue: 40,
    adSpendType: 'amount',
    promotionValue: 50,
    promotionType: 'amount',
    repackCostPerReturn: 15,
    rtoRatePct: 10,
    customerReturnRatePct: 20,
    sellableReturnPct: 0,
    unsellableReturnPct: 0,
    refundWithoutReturnPct: 100,
    zoneMode: 'single',
    singleZone: 'regional',
    gstRegistered: true,
  });
  // No-return refund loses non-reimbursed Amazon fees + adSpend(40) + productCost(300), WITHOUT promo(50) or repack(15)
  approxEqual(
    edgeRet.returnsModel.profitRefundNoReturn,
    -(edgeRet.returnsModel.nonReimbursedReturnAmazonFeesExGst + 40 + 300),
    0.001
  );
  // RTO loses CPC ad spend (40) when inbound = 0
  approxEqual(edgeRet.returnsModel.profitRtoOrder, -40, 0.001);

  // 5. LTSF 365-day boundary: <365 uses 150-365 tier; exactly 365 uses >=365 tier (G200684750)
  const ltsf364 = calc.calculate({
    sellingPriceIncGst: 2000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'days',
    avgDaysInInventory: 364,
    includeLongTermStorage: true,
  });
  const ltsf365 = calc.calculate({
    sellingPriceIncGst: 2000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'days',
    avgDaysInInventory: 365,
    includeLongTermStorage: true,
  });
  approxEqual(ltsf364.fees.storageLongTermPerUnit, 552.5, 0.01);
  approxEqual(ltsf365.fees.storageLongTermPerUnit, 1105, 0.01);
});

test('Live Seller Central /revcal audit: GST-inclusive referral, boundary weights, extreme inputs & IXD Heavy channel comparison', () => {
  // 1. Verified against live Seller Central Revenue Calculator (/revcal)
  const smallApp = calc.calculate({ sellingPriceIncGst: 1500, salesGstPct: 18, referralFeePct: 4.5 });
  approxEqual(smallApp.fees.referralFee, 67.5, 0.001, '1500 @ 4.5%');
  const shoes = calc.calculate({ sellingPriceIncGst: 1500, salesGstPct: 18, referralFeePct: 8 });
  approxEqual(shoes.fees.referralFee, 120.0, 0.001, '1500 @ 8%');
  const booksEx = calc.calculate({ sellingPriceIncGst: 349, salesGstPct: 0, referralFeePct: 3 });
  approxEqual(booksEx.fees.referralFee, 10.47, 0.001, '349 @ 3%');

  // 2. Heavy & Bulky boundary: exactly 22500g / 183cm / 300cm L+2(W+H) stay Standard; +1 triggers Heavy
  assert.equal(
    calc.classifySizeTier({ lengthCm: 100, widthCm: 50, heightCm: 50, actualWeightG: 22500, sizeTierOverride: 'auto' }).isHeavy,
    false
  );
  assert.equal(
    calc.classifySizeTier({ lengthCm: 100, widthCm: 50, heightCm: 50, actualWeightG: 22501, sizeTierOverride: 'auto' }).isHeavy,
    true
  );
  assert.equal(
    calc.classifySizeTier({ lengthCm: 183, widthCm: 10, heightCm: 10, actualWeightG: 1000, sizeTierOverride: 'auto' }).isHeavy,
    false
  );
  assert.equal(
    calc.classifySizeTier({ lengthCm: 183.1, widthCm: 10, heightCm: 10, actualWeightG: 1000, sizeTierOverride: 'auto' }).isHeavy,
    true
  );

  // 3. Extreme / unachievable break-even & zero return split sum never produce NaN or Infinity
  const extreme = calc.calculate({
    sellingPriceIncGst: 1000,
    productCostExGst: 100,
    referralFeePct: 100,
    adSpendValue: 10,
    adSpendType: 'percent',
    sellableReturnPct: 0,
    unsellableReturnPct: 0,
    refundWithoutReturnPct: 0,
    unitsSoldPerMonth: 0,
    storageMode: 'days',
    avgDaysInInventory: 0,
    lengthCm: -5,
    actualWeightG: -10,
  });
  assert.equal(extreme.breakEven.achievable, false);
  assert.equal(Number.isFinite(extreme.profitability.profitPerRetainedSale), true);
  assert.equal(Number.isFinite(extreme.returnsModel.expectedProfitPerOrder), true);
  assert.equal(extreme.returnsModel.sellableFraction, 1);

  // 4. compareChannels() with IXD + Heavy & Bulky never yields ₹0 WHF on either channel
  const cmpIxdHeavy = calc.compareChannels({
    sellingPriceIncGst: 6000,
    productCostExGst: 3000,
    lengthCm: 50,
    widthCm: 40,
    heightCm: 40,
    actualWeightG: 23000,
    zoneMode: 'ixd',
    stepLevel: 'standard',
  });
  assert.ok(cmpIxdHeavy.fba.fees.weightHandlingFee > 0);
  assert.ok(cmpIxdHeavy.easyShip.fees.weightHandlingFee > 0);
});

test('Mini Sealing Machine (₹249 Easy Ship) preset matches Seller Central order 404-7919481-2521929 with default 5% RTO / 15% returns', () => {
  const res = calc.calculate(calc.PRESETS.miniSealingMachine);
  assert.equal(res.inputs.fulfillmentChannel, 'easy_ship');
  assert.equal(res.inputs.rtoRatePct, 5);
  assert.equal(res.inputs.customerReturnRatePct, 15);
  assert.equal(res.fees.referralFee, 0);
  assert.equal(res.fees.closingFee, 2);
  assert.equal(res.fees.weightHandlingFee, 55);
  assert.equal(res.fees.pickAndPackFee, 0);
  approxEqual(res.fees.amazonFeesGst, 10.26, 0.01);
  approxEqual(res.taxes.tcsWithheld, 1.06, 0.01);
  assert.equal(res.taxes.tdsWithheld, 0);
  approxEqual(res.profitability.bankPayoutRetained, 180.68, 0.01);
  approxEqual(res.profitability.profitPerRetainedSale, 66.02, 0.01);
  approxEqual(res.returnsModel.expectedProfitPerOrder, 34.63, 0.02);
  approxEqual(res.profitability.roiPct, 75.02, 0.02);
});

test('Daily, Weekly & Monthly Ad Spend modes allocate across Units Sold / Month consistently', () => {
  const base = {
    ...calc.PRESETS.miniSealingMachine,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
    unitsSoldPerMonth: 300,
  };
  // ₹200/day × 30 = ₹6,000/mo ÷ 300 = ₹20/order
  const daily = calc.calculate({ ...base, adSpendValue: 200, adSpendType: 'daily' });
  approxEqual(daily.costs.adSpendMonthlyTotal, 6000, 0.01);
  approxEqual(daily.costs.adSpendExGst, 20, 0.01);
  approxEqual(daily.costs.adSpendGst, 3.6, 0.01);
  approxEqual(daily.profitability.profitPerRetainedSale, 66.02 - 20, 0.02);
  assert.equal(daily.costs.adSpendNeedsMonthlyUnits, false);

  // ₹1,400/wk × (30/7) = ₹6,000/mo ÷ 300 = ₹20/order
  const weekly = calc.calculate({ ...base, adSpendValue: 1400, adSpendType: 'weekly' });
  approxEqual(weekly.costs.adSpendMonthlyTotal, 6000, 0.01);
  approxEqual(weekly.costs.adSpendExGst, 20, 0.01);

  // ₹6,000/mo ÷ 300 = ₹20/order
  const monthly = calc.calculate({ ...base, adSpendValue: 6000, adSpendType: 'monthly' });
  approxEqual(monthly.costs.adSpendMonthlyTotal, 6000, 0.01);
  approxEqual(monthly.costs.adSpendExGst, 20, 0.01);

  // When unitsSoldPerMonth = 0, periodic ads stay 0 without NaN/Infinity and flag adSpendNeedsMonthlyUnits
  const noUnits = calc.calculate({ ...base, unitsSoldPerMonth: 0, adSpendValue: 500, adSpendType: 'daily' });
  assert.equal(noUnits.costs.adSpendExGst, 0);
  assert.equal(noUnits.costs.adSpendNeedsMonthlyUnits, true);
  assert.equal(Number.isFinite(noUnits.profitability.profitPerRetainedSale), true);
});

test('Monthly Profit Target: inactive at 0 and exact Math.ceil calculation at 0% RTO/returns', () => {
  const inactive = calc.calculate({
    ...calc.PRESETS.miniSealingMachine,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
    monthlyProfitTarget: 0,
  });
  assert.equal(inactive.profitTarget.active, false);
  assert.equal(inactive.profitTarget.achievable, false);
  assert.equal(inactive.profitTarget.targetMonthlyProfit, 0);
  assert.equal(inactive.profitTarget.ordersPerMonth, null);
  assert.equal(inactive.profitTarget.ordersPerDay, null);
  assert.equal(inactive.profitTarget.retainedUnitsPerMonth, null);
  assert.equal(inactive.profitTarget.requiredGrossRevenue, null);
  assert.equal(inactive.profitTarget.requiredInvestment, null);
  assert.equal(inactive.profitTarget.basisLabel, '');

  const target = 50000;
  const active = calc.calculate({
    ...calc.PRESETS.miniSealingMachine,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
    monthlyProfitTarget: target,
  });
  const pt = active.profitTarget;
  const expectedRaw = target / active.profitability.profitPerRetainedSale;
  const expectedOrders = Math.ceil(expectedRaw);
  assert.equal(pt.active, true);
  assert.equal(pt.achievable, true);
  assert.equal(pt.targetMonthlyProfit, target);
  assert.equal(pt.ordersPerMonth, expectedOrders);
  approxEqual(pt.ordersPerDayExact, expectedOrders / 30, 0.0001);
  assert.equal(pt.ordersPerDay, Math.ceil(expectedOrders / 30));
  assert.equal(pt.retainedUnitsPerMonth, expectedOrders);
  approxEqual(pt.requiredGrossRevenue, expectedOrders * 249, 0.01);
  approxEqual(pt.requiredInvestment, expectedOrders * active.costs.investedCost, 0.01);
});

test('Monthly Profit Target: accounts for RTO & customer returns (more placed orders than retained-only)', () => {
  const target = 60000;
  const miniRes = calc.calculate({
    ...calc.PRESETS.miniSealingMachine, // 5% RTO, 15% returns
    monthlyProfitTarget: target,
  });
  const pt = miniRes.profitTarget;
  assert.equal(pt.active, true);
  assert.equal(pt.achievable, true);
  assert.ok(pt.retainedOnlyOrdersPerMonth !== null);
  assert.ok(
    pt.ordersPerMonth > pt.retainedOnlyOrdersPerMonth,
    'placed orders with RTO/returns must exceed retained-only orders'
  );
  assert.ok(pt.retainedUnitsPerMonth < pt.ordersPerMonth);
  assert.ok(
    pt.ordersPerMonth * miniRes.returnsModel.expectedProfitPerOrder >= target,
    'total expected profit at ordersPerMonth must meet or exceed monthlyProfitTarget'
  );

  const ex2Res = calc.calculate({
    ...calc.PRESETS.example2, // 5% RTO, 10% returns, 5% ads
    monthlyProfitTarget: target,
  });
  assert.equal(ex2Res.profitTarget.achievable, true);
  assert.ok(ex2Res.profitTarget.ordersPerMonth! > ex2Res.profitTarget.retainedOnlyOrdersPerMonth!);
  assert.ok(ex2Res.profitTarget.ordersPerMonth! * ex2Res.returnsModel.expectedProfitPerOrder >= target);
});

test('Monthly Profit Target: periodic ad spend (daily/monthly) treats ads as fixed without dividing by unitsSoldPerMonth=0', () => {
  const target = 30000;
  const baseNoUnits = {
    ...calc.PRESETS.miniSealingMachine,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
    unitsSoldPerMonth: 0,
    monthlyProfitTarget: target,
  };
  // ₹200/day × 30 = ₹6,000/mo fixed ads (GST-registered: ITC claimed on ad GST)
  const dailyZeroUnits = calc.calculate({ ...baseNoUnits, adSpendValue: 200, adSpendType: 'daily' });
  const monthlyZeroUnits = calc.calculate({ ...baseNoUnits, adSpendValue: 6000, adSpendType: 'monthly' });
  const dailyWithUnits = calc.calculate({
    ...baseNoUnits,
    unitsSoldPerMonth: 300,
    adSpendValue: 200,
    adSpendType: 'daily',
  });

  assert.equal(dailyZeroUnits.profitTarget.achievable, true);
  assert.equal(monthlyZeroUnits.profitTarget.achievable, true);
  assert.equal(dailyZeroUnits.profitTarget.ordersPerMonth, monthlyZeroUnits.profitTarget.ordersPerMonth);
  assert.equal(dailyZeroUnits.profitTarget.ordersPerMonth, dailyWithUnits.profitTarget.ordersPerMonth);

  const expectedOrders = Math.ceil((target + 6000) / dailyZeroUnits.profitTarget.unitContribution!);
  assert.equal(dailyZeroUnits.profitTarget.ordersPerMonth, expectedOrders);
  assert.ok(
    dailyZeroUnits.profitTarget.ordersPerMonth! * dailyZeroUnits.profitTarget.unitContribution! - 6000 >= target
  );

  // Non-GST registered seller includes 18% ad GST in fixedMonthlyAdCost (₹6,000 × 1.18 = ₹7,080)
  const nonGstDaily = calc.calculate({
    ...baseNoUnits,
    gstRegistered: false,
    adSpendValue: 200,
    adSpendType: 'daily',
  });
  approxEqual(nonGstDaily.profitTarget.fixedMonthlyAdCost, 7080, 0.01);
  assert.ok(nonGstDaily.profitTarget.ordersPerMonth! > dailyZeroUnits.profitTarget.ordersPerMonth!);
});

test('Monthly Profit Target: unprofitable and zero-price products return achievable=false with null quantities', () => {
  const lossRes = calc.calculate({
    ...calc.PRESETS.example1, // -₹4.43/unit
    monthlyProfitTarget: 25000,
  });
  assert.equal(lossRes.profitTarget.active, true);
  assert.equal(lossRes.profitTarget.achievable, false);
  assert.equal(lossRes.profitTarget.ordersPerMonth, null);
  assert.equal(lossRes.profitTarget.ordersPerDay, null);
  assert.equal(lossRes.profitTarget.retainedUnitsPerMonth, null);
  assert.equal(lossRes.profitTarget.requiredGrossRevenue, null);
  assert.equal(lossRes.profitTarget.requiredInvestment, null);

  const zeroPriceRes = calc.calculate({
    sellingPriceIncGst: 0,
    productCostExGst: 0,
    monthlyProfitTarget: 10000,
  });
  assert.equal(zeroPriceRes.profitTarget.active, true);
  assert.equal(zeroPriceRes.profitTarget.achievable, false);
  assert.equal(zeroPriceRes.profitTarget.ordersPerMonth, null);
  assert.equal(zeroPriceRes.profitTarget.ordersPerDay, null);
  assert.equal(zeroPriceRes.profitTarget.requiredGrossRevenue, null);
  assert.equal(zeroPriceRes.profitTarget.requiredInvestment, null);
});

test('Category preset referral tiers update dynamically across Break-Even & Sensitivity sweeps', () => {
  // 1. Example 2 (apparel_ethnic: 0% <= 1000, 16.5% > 1000) solves break-even below ₹1,000
  const ex2 = calc.calculate(calc.PRESETS.example2);
  assert.equal(ex2.breakEven.achievable, true);
  assert.ok(ex2.breakEven.sellingPriceIncGst! < 1000);
  const ex2BeCheck = calc.calculate({
    ...calc.PRESETS.example2,
    sellingPriceIncGst: ex2.breakEven.sellingPriceIncGst!,
  });
  assert.ok(ex2BeCheck.profitability.profitPerRetainedSale >= 0);
  assert.ok(ex2BeCheck.profitability.profitPerRetainedSale < 0.5);

  assert.equal(ex2.breakEvenAfterReturns.achievable, true);
  assert.ok(ex2.breakEvenAfterReturns.sellingPriceIncGst! < 1000);
  const ex2RetBeCheck = calc.calculate({
    ...calc.PRESETS.example2,
    sellingPriceIncGst: ex2.breakEvenAfterReturns.sellingPriceIncGst!,
  });
  assert.ok(ex2RetBeCheck.returnsModel.expectedProfitPerOrder >= 0);
  assert.ok(ex2RetBeCheck.returnsModel.expectedProfitPerOrder < 0.5);

  // Sensitivity -10% from ₹1,050 -> ₹945 must drop referral from 16.5% to 0%
  const ex2At1050 = calc.calculate({
    ...calc.PRESETS.example2,
    sellingPriceIncGst: 1050,
  });
  const minus10 = ex2At1050.sensitivity.find((r) => r.deltaPct === -10);
  assert.equal(minus10!.sellingPriceIncGst, 945);
  assert.equal(minus10!.referralFeePct, 0);
  assert.ok(minus10!.profitPerRetainedSale > 0);

  // 2. home_kitchen crossing ₹1,000
  const hk = {
    sellingPriceIncGst: 1200,
    productCostExGst: 600,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 500,
    categoryPreset: 'home_kitchen',
    referralFeePct: 12.5,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
  };
  const hkRes = calc.calculate(hk);
  assert.ok(hkRes.breakEven.sellingPriceIncGst! < 1000);
  const hkRecheck = calc.calculate({ ...hk, sellingPriceIncGst: hkRes.breakEven.sellingPriceIncGst! });
  assert.ok(hkRecheck.profitability.profitPerRetainedSale >= 0);
  assert.ok(hkRecheck.profitability.profitPerRetainedSale < 0.5);

  // 3. electronics_acc crossing ₹300 and ₹1,000
  const elec = {
    sellingPriceIncGst: 330,
    productCostExGst: 120,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 300,
    categoryPreset: 'electronics_acc',
    referralFeePct: 5,
    rtoRatePct: 0,
    customerReturnRatePct: 0,
  };
  const elecRes = calc.calculate(elec);
  const elecMinus10 = elecRes.sensitivity.find((r) => r.deltaPct === -10);
  assert.equal(elecMinus10!.sellingPriceIncGst, 297);
  assert.equal(elecMinus10!.referralFeePct, 0);
  const elecRecheck = calc.calculate({ ...elec, sellingPriceIncGst: elecRes.breakEven.sellingPriceIncGst });
  assert.ok(elecRecheck.profitability.profitPerRetainedSale >= 0);
  assert.ok(elecRecheck.profitability.profitPerRetainedSale < 0.5);

  // 4. books crossing ₹250 / ₹500 / ₹1,000 (verifies 250 breakpoint in bisection)
  const books = {
    sellingPriceIncGst: 600,
    salesGstPct: 0,
    productCostExGst: 140,
    purchaseGstPct: 0,
    lengthCm: 20,
    widthCm: 15,
    heightCm: 2,
    actualWeightG: 300,
    categoryPreset: 'books',
    referralFeePct: 4,
    closingFeeGroup: 'BD',
    rtoRatePct: 0,
    customerReturnRatePct: 0,
  };
  const booksRes = calc.calculate(books);
  assert.ok(booksRes.breakEven.sellingPriceIncGst! <= 250);
  const booksRecheck = calc.calculate({ ...books, sellingPriceIncGst: booksRes.breakEven.sellingPriceIncGst! });
  assert.ok(booksRecheck.profitability.profitPerRetainedSale >= 0);
  assert.ok(booksRecheck.profitability.profitPerRetainedSale < 0.5);
});

test('Seller-funded Promotions / Coupons reduce buyer-paid price, Output GST, fees, TCS/TDS & bank payout without inflating investedCost', () => {
  const promoRes = calc.calculate({
    ...calc.PRESETS.miniSealingMachine,
    promotionValue: 50,
    promotionType: 'amount',
    monthlyProfitTarget: 10000,
  });

  // Buyer pays ₹249 - ₹50 = ₹199 incl. 18% GST
  assert.equal(promoRes.pricing.sellingPriceIncGst, 249);
  assert.equal(promoRes.pricing.promotionDiscountIncGst, 50);
  assert.equal(promoRes.pricing.buyerPaidPriceIncGst, 199);
  approxEqual(promoRes.pricing.taxablePrice, 199 / 1.18, 0.001, 'post-promo taxable');
  approxEqual(promoRes.taxes.outputGst, 199 - 199 / 1.18, 0.001, 'post-promo output GST');

  // Invested cost stays ₹88 (78 product + 10 packing); promo is NOT working capital
  assert.equal(promoRes.costs.investedCost, 88);
  approxEqual(promoRes.taxes.tcsWithheld, (199 / 1.18) * 0.005, 0.001, 'TCS on post-promo taxable');
  approxEqual(
    promoRes.profitability.bankPayoutRetained,
    199 - 57 * 1.18 - promoRes.taxes.tcsWithheld,
    0.01,
    'bank payout on post-promo price'
  );
  approxEqual(
    promoRes.profitability.profitPerRetainedSale,
    199 / 1.18 - (78 + 10 + 57),
    0.01,
    'profit after ₹50 promo'
  );
  approxEqual(
    promoRes.profitability.roiPct,
    (promoRes.profitability.profitPerRetainedSale / 88) * 100,
    0.01,
    'ROI uses ₹88 investedCost'
  );
  approxEqual(
    promoRes.profitTarget.requiredInvestment,
    promoRes.profitTarget.ordersPerMonth! * 88,
    0.01,
    'profitTarget requiredInvestment uses ₹88 investedCost'
  );

  // Percentage promo crossing ₹1,000 tier drops referral & closing fee slab (G202134700)
  const pctPromo = calc.calculate({
    ...calc.PRESETS.example2,
    promotionValue: 20,
    promotionType: 'percent', // ₹1,200 - 20% = ₹960 buyer-paid
  });
  assert.equal(pctPromo.pricing.buyerPaidPriceIncGst, 960);
  assert.equal(pctPromo.fees.referralFeePct, 0);
  assert.equal(pctPromo.fees.referralFee, 0);
  assert.equal(pctPromo.fees.closingFee, 30);

  // Break-even with fixed ₹50 promo resolves accurately across shifted ₹1,050 threshold
  const promoBe = calc.calculate({
    ...calc.PRESETS.example2,
    promotionValue: 50,
    promotionType: 'amount',
  });
  const promoBeRecheck = calc.calculate({
    ...calc.PRESETS.example2,
    promotionValue: 50,
    promotionType: 'amount',
    sellingPriceIncGst: promoBe.breakEven.sellingPriceIncGst,
  });
  assert.ok(promoBeRecheck.profitability.profitPerRetainedSale >= 0);
  assert.ok(promoBeRecheck.profitability.profitPerRetainedSale < 0.5);
});

test('Monthly projection includes LTSF in monthlyStorageTotal and reports realized kept revenue alongside placed orders', () => {
  const ltsfMonthly = calc.calculate({
    sellingPriceIncGst: 2000,
    lengthCm: 30.48,
    widthCm: 30.48,
    heightCm: 30.48,
    actualWeightG: 500,
    storageMode: 'days',
    avgDaysInInventory: 180,
    includeLongTermStorage: true,
    unitsSoldPerMonth: 10,
    rtoRatePct: 5,
    customerReturnRatePct: 15,
  });
  // Monthly storage = 300/unit + LTSF 552.50/unit = 852.50/unit * 10 = 8525
  approxEqual(ltsfMonthly.fees.storagePerUnitSold, 852.5, 0.01);
  approxEqual(ltsfMonthly.monthlyProjection!.monthlyStorageTotal, 8525, 0.1);
  approxEqual(ltsfMonthly.monthlyProjection!.keptUnits, 10 * 0.95 * 0.85, 0.001);
  approxEqual(ltsfMonthly.monthlyProjection!.grossRevenue, 2000 * 10, 0.01);
  approxEqual(ltsfMonthly.monthlyProjection!.realizedGrossRevenue, 2000 * 10 * 0.95 * 0.85, 0.01);
});

test('Monthly Profit Target epsilon guard prevents Math.ceil off-by-one drift & Heavy packaging override works', () => {
  const probe = calc.calculate({
    sellingPriceIncGst: 283,
    salesGstPct: 18,
    productCostExGst: 100,
    purchaseGstPct: 18,
    packingCostExGst: 10,
    packingGstPct: 18,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    actualWeightG: 300,
    rtoRatePct: 5,
    customerReturnRatePct: 15,
  });
  const exact50Target = probe.returnsModel.expectedProfitPerOrder * 50;
  // Without -1e-9, exact50Target / expectedProfitPerOrder is 50.00000000000001 -> Math.ceil = 51
  assert.ok(exact50Target / probe.returnsModel.expectedProfitPerOrder > 50);
  const ptExact = calc.calculate({
    ...probe.inputs,
    monthlyProfitTarget: exact50Target,
  });
  assert.equal(ptExact.profitTarget.ordersPerMonth, 50);

  // Heavy & Bulky packagingAllowanceHeavyG override
  const heavyCustomPack = calc.calculate({
    sellingPriceIncGst: 5000,
    productCostExGst: 2000,
    lengthCm: 40,
    widthCm: 40,
    heightCm: 40,
    actualWeightG: 23000,
    packagingAllowanceHeavyG: 200,
  });
  assert.equal(heavyCustomPack.sizeTier.isHeavy, true);
  assert.equal(heavyCustomPack.weights.allowanceG, 200);
  assert.equal(heavyCustomPack.weights.chargeableWeightG, 23200);
});
