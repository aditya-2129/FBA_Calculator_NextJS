import { DEFAULT_INPUTS, DEFAULT_SCHEDULE, getPresetReferralPct } from './schedule';
import type { CalculatorInputPatch, CalculatorInputs, RawZoneRates, ZoneRates, ZoneResolution } from './types';
export { CATEGORY_PRESETS, DEFAULT_INPUTS, DEFAULT_SCHEDULE, PRESETS, getPresetReferralPct } from './schedule';
const CU_FT_IN_CM3 = 28316.846592; // (30.48 cm)^3

function toNonNegativeNumber(val: unknown, fallback = 0): number {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return n;
  }

function clampPct(val: unknown, fallback = 0): number {
    const n = toNonNegativeNumber(val, fallback);
    return Math.min(100, n);
  }

function sanitizeZoneRates(custom: RawZoneRates, fallback: ZoneRates): ZoneRates {
    if (!custom) return { ...fallback };
    return {
      upTo500g: toNonNegativeNumber(custom.upTo500g, fallback.upTo500g),
      upTo1000g: toNonNegativeNumber(custom.upTo1000g, fallback.upTo1000g),
      upTo2000g: toNonNegativeNumber(custom.upTo2000g, fallback.upTo2000g),
      perKg2000To5000g: toNonNegativeNumber(custom.perKg2000To5000g, fallback.perKg2000To5000g),
      perKgOver5000g: toNonNegativeNumber(
        custom.perKgOver5000g !== undefined ? custom.perKgOver5000g : custom.per5KgOver5000g,
        fallback.perKgOver5000g
      ),
    };
  }

export function sanitizeInputs(raw: CalculatorInputPatch = {}): CalculatorInputs {
    const src: CalculatorInputs = Object.assign({}, DEFAULT_INPUTS, raw || {}) as CalculatorInputs;
    const fulfillmentChannel = src.fulfillmentChannel === 'easy_ship' ? 'easy_ship' : 'fba';
    const stepLevel = ['basic', 'standard', 'advanced', 'premium'].includes(src.stepLevel)
      ? src.stepLevel
      : 'standard';
    const stepWhf = DEFAULT_SCHEDULE.standardWeightHandlingByStep[stepLevel];
    const easyShipStepWhf = DEFAULT_SCHEDULE.easyShipStandardWeightHandlingByStep[stepLevel];

    return {
      fulfillmentChannel,
      productName: String(src.productName || '').trim(),
      sellingPriceIncGst: toNonNegativeNumber(src.sellingPriceIncGst, 0),
      salesGstPct: toNonNegativeNumber(src.salesGstPct, 18),
      productCostExGst: toNonNegativeNumber(src.productCostExGst, 0),
      purchaseGstPct: toNonNegativeNumber(src.purchaseGstPct, 18),
      packingCostExGst: toNonNegativeNumber(src.packingCostExGst, 0),
      packingGstPct: toNonNegativeNumber(src.packingGstPct, 18),
      lengthCm: toNonNegativeNumber(src.lengthCm, 0),
      widthCm: toNonNegativeNumber(src.widthCm, 0),
      heightCm: toNonNegativeNumber(src.heightCm, 0),
      actualWeightG: toNonNegativeNumber(src.actualWeightG, 0),

      stepLevel,
      categoryPreset: String(src.categoryPreset || 'custom'),
      referralFeePct: clampPct(src.referralFeePct, 0),
      closingFeeGroup: String(src.closingFeeGroup || 'standard'),
      closingFeeManual: toNonNegativeNumber(src.closingFeeManual, 0),

      zoneMode: ['mix', 'single', 'pincode', 'ixd'].includes(src.zoneMode) ? src.zoneMode : 'mix',
      singleZone: ['local', 'regional', 'national'].includes(src.singleZone) ? src.singleZone : 'national',
      zoneMixLocalPct: toNonNegativeNumber(src.zoneMixLocalPct, 0),
      zoneMixRegionalPct: toNonNegativeNumber(src.zoneMixRegionalPct, 60),
      zoneMixNationalPct: toNonNegativeNumber(src.zoneMixNationalPct, 40),
      originPincode: String(src.originPincode || '').replace(/\D/g, '').slice(0, 6),
      destPincode: String(src.destPincode || '').replace(/\D/g, '').slice(0, 6),

      sizeTierOverride: ['auto', 'standard', 'heavy'].includes(src.sizeTierOverride)
        ? src.sizeTierOverride
        : 'auto',
      volumetricCap2x: Boolean(src.volumetricCap2x),
      sioc: Boolean(src.sioc),
      packagingAllowanceStandardG: toNonNegativeNumber(
        src.packagingAllowanceStandardG,
        DEFAULT_SCHEDULE.packagingAllowanceStandardG
      ),
      packagingAllowanceHeavyG: toNonNegativeNumber(
        src.packagingAllowanceHeavyG,
        DEFAULT_SCHEDULE.packagingAllowanceHeavyG
      ),

      inboundShipmentCostExGst: toNonNegativeNumber(src.inboundShipmentCostExGst, 0),
      inboundUnitsPerShipment: Math.max(1, toNonNegativeNumber(src.inboundUnitsPerShipment, 1)),
      inboundGstPct: toNonNegativeNumber(src.inboundGstPct, 18),

      unitsSoldPerMonth: toNonNegativeNumber(src.unitsSoldPerMonth, 0),
      monthlyProfitTarget: toNonNegativeNumber(src.monthlyProfitTarget, 0),
      storageMode: ['auto', 'inventory', 'days'].includes(src.storageMode) ? src.storageMode : 'auto',
      avgInventoryUnits: toNonNegativeNumber(src.avgInventoryUnits, 0),
      avgDaysInInventory: toNonNegativeNumber(src.avgDaysInInventory, 30),
      storageRatePerCuFtMonth: toNonNegativeNumber(
        src.storageRatePerCuFtMonth,
        DEFAULT_SCHEDULE.storageRatePerCuFtMonth
      ),
      includeLongTermStorage: Boolean(src.includeLongTermStorage),

      adSpendValue: toNonNegativeNumber(src.adSpendValue, 0),
      adSpendType: ['amount', 'percent', 'daily', 'weekly', 'monthly'].includes(src.adSpendType)
        ? src.adSpendType
        : 'amount',
      adSpendGstPct: toNonNegativeNumber(src.adSpendGstPct, 18),
      promotionValue: toNonNegativeNumber(src.promotionValue, 0),
      promotionType: src.promotionType === 'percent' ? 'percent' : 'amount',

      rtoRatePct: clampPct(src.rtoRatePct, 0),
      customerReturnRatePct: clampPct(src.customerReturnRatePct, 0),
      sellableReturnPct: clampPct(src.sellableReturnPct, 80),
      unsellableReturnPct: clampPct(src.unsellableReturnPct, 20),
      refundWithoutReturnPct: clampPct(src.refundWithoutReturnPct, 0),
      repackCostPerReturn: toNonNegativeNumber(src.repackCostPerReturn, 0),
      refundFeeMode: ['general', 'apparel_shoes', 'legacy20pct', 'manual'].includes(src.refundFeeMode)
        ? src.refundFeeMode
        : 'general',
      refundFeeManual: toNonNegativeNumber(src.refundFeeManual, 0),

      gstRegistered: Boolean(src.gstRegistered),
      amazonFeesGstPct: toNonNegativeNumber(src.amazonFeesGstPct, DEFAULT_SCHEDULE.amazonFeesGstPct),
      tcsRatePct: toNonNegativeNumber(src.tcsRatePct, DEFAULT_SCHEDULE.tcsRatePct),
      tdsRatePct: toNonNegativeNumber(src.tdsRatePct, DEFAULT_SCHEDULE.tdsRatePct),

      standardPickPackBase: toNonNegativeNumber(
        src.standardPickPackBase,
        DEFAULT_SCHEDULE.standardPickPack.baseUpTo1000g
      ),
      heavyPickPackFlat: toNonNegativeNumber(src.heavyPickPackFlat, DEFAULT_SCHEDULE.heavyPickPackFlat),
      refundAdminPct: clampPct(src.refundAdminPct, DEFAULT_SCHEDULE.refundAdminPct),
      refundAdminCap: toNonNegativeNumber(src.refundAdminCap, DEFAULT_SCHEDULE.refundAdminCap),
      localRates: sanitizeZoneRates(src.localRates, stepWhf.local),
      regionalRates: sanitizeZoneRates(src.regionalRates, stepWhf.regional),
      nationalRates: sanitizeZoneRates(src.nationalRates, stepWhf.national),
      easyShipRates: sanitizeZoneRates(src.easyShipRates, easyShipStepWhf),
    };
  }

  /**
   * Determine Indian delivery zone from 6-digit origin and destination PIN codes.
   */
export function resolveZoneFromPincodes(originPin: string, destPin: string): ZoneResolution {
    const o = String(originPin || '').replace(/\D/g, '');
    const d = String(destPin || '').replace(/\D/g, '');
    if (o.length !== 6 || d.length !== 6) {
      return { valid: false, zone: 'regional', reason: 'Enter two 6-digit PIN codes to auto-detect zone' };
    }
    if (o.slice(0, 3) === d.slice(0, 3)) {
      return { valid: true, zone: 'local', reason: `PIN prefix ${o.slice(0, 3)} match (Local)` };
    }
    if (o[0] === d[0]) {
      return { valid: true, zone: 'regional', reason: `Postal zone ${o[0]} match (Regional)` };
    }
    return { valid: true, zone: 'national', reason: `Postal zone ${o[0]} -> ${d[0]} (National)` };
  }

function resolveZoneWeights(inputs: CalculatorInputs) {
    if (inputs.zoneMode === 'ixd') {
      return {
        local: 0,
        regional: 0,
        national: 0,
        isIxd: true,
        label: 'IXD Flat Pan-India',
        pincodeInfo: null,
      };
    }
    if (inputs.zoneMode === 'single') {
      return {
        local: inputs.singleZone === 'local' ? 1 : 0,
        regional: inputs.singleZone === 'regional' ? 1 : 0,
        national: inputs.singleZone === 'national' ? 1 : 0,
        label: inputs.singleZone.charAt(0).toUpperCase() + inputs.singleZone.slice(1) + ' (100%)',
        pincodeInfo: null,
      };
    }

    if (inputs.zoneMode === 'pincode') {
      const pinRes = resolveZoneFromPincodes(inputs.originPincode, inputs.destPincode);
      if (pinRes.valid) {
        return {
          local: pinRes.zone === 'local' ? 1 : 0,
          regional: pinRes.zone === 'regional' ? 1 : 0,
          national: pinRes.zone === 'national' ? 1 : 0,
          label: `${pinRes.zone.charAt(0).toUpperCase() + pinRes.zone.slice(1)} (PIN)`,
          pincodeInfo: pinRes,
        };
      }
      return {
        local: 0,
        regional: 1,
        national: 0,
        label: 'Regional (fallback - incomplete PIN)',
        pincodeInfo: pinRes,
      };
    }

    const total = inputs.zoneMixLocalPct + inputs.zoneMixRegionalPct + inputs.zoneMixNationalPct;
    if (total <= 0) {
      return { local: 0, regional: 1, national: 0, label: 'Regional (100% fallback)', pincodeInfo: null };
    }
    return {
      local: inputs.zoneMixLocalPct / total,
      regional: inputs.zoneMixRegionalPct / total,
      national: inputs.zoneMixNationalPct / total,
      label: `Mix (${Math.round((inputs.zoneMixLocalPct / total) * 100)}%L / ${Math.round(
        (inputs.zoneMixRegionalPct / total) * 100
      )}%R / ${Math.round((inputs.zoneMixNationalPct / total) * 100)}%N)`,
      pincodeInfo: null,
    };
  }

  /**
   * Determine if item is Standard or Heavy & Bulky.
   * Criteria (G200651740): >22.5 kg, longest side >183 cm (72"), or L + 2(W+H) >300 cm (118").
   */
export function classifySizeTier(inputs: Pick<CalculatorInputs, 'lengthCm' | 'widthCm' | 'heightCm' | 'actualWeightG'> & Partial<Pick<CalculatorInputs, 'sizeTierOverride'>>) {
    const dims = [inputs.lengthCm, inputs.widthCm, inputs.heightCm].sort((a, b) => b - a);
    const longest = dims[0] ?? 0;
    const lengthPlusGirth = longest + 2 * ((dims[1] ?? 0) + (dims[2] ?? 0));
    const t = DEFAULT_SCHEDULE.heavyThresholds;
    const autoHeavy =
      inputs.actualWeightG > t.maxActualWeightG ||
      longest > t.maxLongestSideCm ||
      lengthPlusGirth > t.maxLengthPlusGirthCm;

    const isHeavy =
      inputs.sizeTierOverride === 'heavy'
        ? true
        : inputs.sizeTierOverride === 'standard'
          ? false
          : autoHeavy;

    return {
      isHeavy,
      autoHeavy,
      longestCm: longest,
      lengthPlusGirthCm: lengthPlusGirth,
      tierLabel: isHeavy ? 'Heavy & Bulky' : 'Standard',
    };
  }

  /**
   * Compute volumetric weight, optional 2x cap (<1 kg select categories), chargeable weight, and volume in cu ft.
   */
export function computeWeightsAndVolume(inputs: CalculatorInputs, isHeavy: boolean) {
    const volumeCm3 = inputs.lengthCm * inputs.widthCm * inputs.heightCm;
    const volumeFt3 = volumeCm3 / CU_FT_IN_CM3;
    const volumetricWeightKg = Math.round((volumeCm3 / 5000) * 1e9) / 1e9;
    const volumetricWeightG = Math.round(volumetricWeightKg * 1000 * 1e6) / 1e6;

    const hasDimensionsOrWeight = inputs.actualWeightG > 0 || volumeCm3 > 0;
    const isEasyShip = inputs.fulfillmentChannel === 'easy_ship';

    let billingWeightG = Math.max(inputs.actualWeightG, volumetricWeightG);
    let cappedBy2x = false;
    // 2x <1kg volumetric cap applies to FBA (G200651740), not Easy Ship (G201379720)
    if (
      !isEasyShip &&
      !isHeavy &&
      inputs.volumetricCap2x &&
      inputs.actualWeightG > 0 &&
      inputs.actualWeightG < 1000 &&
      volumetricWeightG > 2 * inputs.actualWeightG
    ) {
      billingWeightG = 2 * inputs.actualWeightG;
      cappedBy2x = true;
    }

    const allowanceG =
      hasDimensionsOrWeight && !inputs.sioc && !isEasyShip
        ? isHeavy
          ? inputs.packagingAllowanceHeavyG
          : inputs.packagingAllowanceStandardG
        : 0;

    const chargeableWeightG = Math.round((billingWeightG + allowanceG) * 1e6) / 1e6;

    return {
      volumeCm3,
      volumeFt3,
      volumetricWeightG,
      volumetricWeightKg,
      billingWeightG,
      cappedBy2x,
      allowanceG,
      actualPlusAllowanceG: Math.round((inputs.actualWeightG + allowanceG) * 1e6) / 1e6,
      chargeableWeightG,
      chargeableWeightKg: chargeableWeightG / 1000,
    };
  }

  /**
   * Pick & Pack Fee (ex-GST, FC Only; ₹0 for Easy Ship)
   * Uses unit billingWeightG = max(actual, volumetric) before packaging allowance (G200651740).
   * Standard (capped at 20 kg):
   *   <=1 kg: ₹17; 1–5 kg: +₹5/kg; >5 kg (up to 20 kg): +₹2 per 5 kg (₹0.40/kg pro-rated in live /revcal)
   * Heavy & Bulky: ₹26 flat
   */
export function computePickAndPackFee(billingWeightG: number, isHeavy: boolean, inputs: CalculatorInputs): number {
    if (inputs.fulfillmentChannel === 'easy_ship') return 0;
    if (billingWeightG <= 0 && !isHeavy) return 0;
    if (isHeavy) return inputs.heavyPickPackFlat;

    const effectiveG = Math.min(billingWeightG, DEFAULT_SCHEDULE.standardPickPack.maxWeightG);
    const base = inputs.standardPickPackBase;
    const perKgMid = DEFAULT_SCHEDULE.standardPickPack.perKg1000To5000g;
    const per5KgHigh = DEFAULT_SCHEDULE.standardPickPack.per5KgOver5000g;

    if (effectiveG <= 1000) return base;
    if (effectiveG <= 5000) {
      const extraKg = Math.ceil(Math.max(0, Math.round(((effectiveG - 1000) / 1000) * 1e6) / 1e6));
      return base + perKgMid * extraKg;
    }
    const over5KgFee = ((effectiveG - 5000) / 5000) * per5KgHigh;
    return Math.round((base + perKgMid * 4 + over5KgFee) * 100) / 100;
  }

  /**
   * Standard weight-handling fee (effective March 16, 2026).
   * Per FC_WHF_FeePricing26.jpg:
   * - 0–500 g
   * - 500 g – 1 kg
   * - 1 kg – 2 kg
   * - Each additional kg after 2 kg (2–5 kg)
   * - Each additional kg after 5 kg (>5 kg)
   */
export function computeStandardZoneShipping(chargeableWeightG: number, rates: ZoneRates): number {
    if (chargeableWeightG <= 0) return 0;
    if (chargeableWeightG <= 500) return toNonNegativeNumber(rates.upTo500g, 0);
    if (chargeableWeightG <= 1000) return toNonNegativeNumber(rates.upTo1000g, 0);
    if (chargeableWeightG <= 2000) return toNonNegativeNumber(rates.upTo2000g, 0);
    if (chargeableWeightG <= 5000) {
      const extraKg = Math.ceil(Math.max(0, Math.round(((chargeableWeightG - 2000) / 1000) * 1e6) / 1e6));
      return (
        toNonNegativeNumber(rates.upTo2000g, 0) +
        toNonNegativeNumber(rates.perKg2000To5000g, 0) * extraKg
      );
    }
    const perKgOver5 =
      rates.perKgOver5000g !== undefined ? rates.perKgOver5000g : rates.per5KgOver5000g;
    const extraOver5Kg = Math.ceil(Math.max(0, Math.round(((chargeableWeightG - 5000) / 1000) * 1e6) / 1e6));
    return (
      toNonNegativeNumber(rates.upTo2000g, 0) +
      toNonNegativeNumber(rates.perKg2000To5000g, 0) * 3 +
      toNonNegativeNumber(perKgOver5, 0) * extraOver5Kg
    );
  }

  /**
   * Heavy & Bulky weight-handling fee (FC: 12kg / 12-25kg / >25kg; Easy Ship: 12kg / >12kg).
   */
export function computeHeavyZoneShipping(chargeableWeightG: number, rates: { baseUpTo12kg: number; perKg12To25kg?: number; perKgOver25kg?: number; perKgOver12kg?: number }): number {
    if (chargeableWeightG <= 0) return 0;
    const kg = Math.round((chargeableWeightG / 1000) * 1e6) / 1e6;
    if (kg <= 12) return rates.baseUpTo12kg;
    const extraOver12 = Math.ceil(Math.max(0, Math.round((kg - 12) * 1e6) / 1e6));
    if (rates.perKgOver12kg !== undefined) {
      return rates.baseUpTo12kg + rates.perKgOver12kg * extraOver12;
    }
    if (kg <= 25) return rates.baseUpTo12kg + (rates.perKg12To25kg ?? 0) * extraOver12;
    const extraOver25 = Math.ceil(Math.max(0, Math.round((kg - 25) * 1e6) / 1e6));
    return rates.baseUpTo12kg + (rates.perKg12To25kg ?? 0) * 13 + (rates.perKgOver25kg ?? 0) * extraOver25;
  }

function computeWeightHandlingFee(chargeableWeightG: number, isHeavy: boolean, zoneWeights: ReturnType<typeof resolveZoneWeights>, inputs: CalculatorInputs) {
    if (chargeableWeightG <= 0) {
      return { fee: 0, localFee: 0, regionalFee: 0, nationalFee: 0, ixdFee: 0 };
    }
    const isEasyShip = inputs.fulfillmentChannel === 'easy_ship';

    if (isEasyShip) {
      if (!isHeavy) {
      const easyRates = sanitizeZoneRates(
        inputs.easyShipRates,
        DEFAULT_SCHEDULE.easyShipStandardWeightHandlingByStep[inputs.stepLevel] ||
          DEFAULT_SCHEDULE.easyShipStandardWeightHandlingByStep.standard
      );
        const flatFee = computeStandardZoneShipping(chargeableWeightG, easyRates);
        return {
          fee: flatFee,
          localFee: flatFee,
          regionalFee: flatFee,
          nationalFee: flatFee,
          ixdFee: 0,
        };
      }
      const esHeavySchedule =
        DEFAULT_SCHEDULE.easyShipHeavyWeightHandlingByStep[inputs.stepLevel] ||
        DEFAULT_SCHEDULE.easyShipHeavyWeightHandlingByStep.standard;
      const localFee = computeHeavyZoneShipping(chargeableWeightG, esHeavySchedule.local);
      const regionalFee = computeHeavyZoneShipping(chargeableWeightG, esHeavySchedule.regional);
      const nationalFee = computeHeavyZoneShipping(chargeableWeightG, esHeavySchedule.national);
      const fee = zoneWeights.isIxd
        ? regionalFee
        : localFee * zoneWeights.local +
        regionalFee * zoneWeights.regional +
        nationalFee * zoneWeights.national;
      return { fee, localFee, regionalFee, nationalFee, ixdFee: 0 };
    }

    if (zoneWeights.isIxd && !isHeavy) {
      const ixdRates =
        DEFAULT_SCHEDULE.ixdWeightHandlingByStep[inputs.stepLevel] ||
        DEFAULT_SCHEDULE.ixdWeightHandlingByStep.standard;
      const ixdFee = computeStandardZoneShipping(chargeableWeightG, ixdRates);
      return { fee: ixdFee, localFee: 0, regionalFee: 0, nationalFee: 0, ixdFee };
    }
    const heavySchedule =
      DEFAULT_SCHEDULE.heavyWeightHandlingByStep[inputs.stepLevel] ||
      DEFAULT_SCHEDULE.heavyWeightHandlingByStep.standard;

    const localRates = sanitizeZoneRates(inputs.localRates, DEFAULT_SCHEDULE.standardWeightHandlingByStep[inputs.stepLevel].local);
    const regionalRates = sanitizeZoneRates(inputs.regionalRates, DEFAULT_SCHEDULE.standardWeightHandlingByStep[inputs.stepLevel].regional);
    const nationalRates = sanitizeZoneRates(inputs.nationalRates, DEFAULT_SCHEDULE.standardWeightHandlingByStep[inputs.stepLevel].national);
    const localFee = isHeavy
      ? computeHeavyZoneShipping(chargeableWeightG, heavySchedule.local)
      : computeStandardZoneShipping(chargeableWeightG, localRates);
    const regionalFee = isHeavy
      ? computeHeavyZoneShipping(chargeableWeightG, heavySchedule.regional)
      : computeStandardZoneShipping(chargeableWeightG, regionalRates);
    const nationalFee = isHeavy
      ? computeHeavyZoneShipping(chargeableWeightG, heavySchedule.national)
      : computeStandardZoneShipping(chargeableWeightG, nationalRates);

    const fee = zoneWeights.isIxd
      ? regionalFee
      : localFee * zoneWeights.local +
      regionalFee * zoneWeights.regional +
      nationalFee * zoneWeights.national;

    return { fee, localFee, regionalFee, nationalFee, ixdFee: 0 };
  }

  /**
   * Closing Fee (ex-GST) based on selling price inclusive of GST, channel, and category group.
   */
export function computeClosingFee(sellingPriceIncGst: number, inputs: Pick<CalculatorInputs, 'fulfillmentChannel' | 'closingFeeGroup'> & Partial<Pick<CalculatorInputs, 'closingFeeManual'>>): number {
    if (sellingPriceIncGst <= 0) return 0;
    if (inputs.closingFeeGroup === 'manual') {
      return inputs.closingFeeManual ?? 0;
    }
    const closingGroups: Record<string, { label: string; upTo300: number; upTo500: number; upTo1000: number; over1000: number }> = DEFAULT_SCHEDULE.closingFeeGroups;
    const group: typeof DEFAULT_SCHEDULE.closingFeeGroups.standard = (
      inputs.fulfillmentChannel === 'easy_ship'
        ? DEFAULT_SCHEDULE.easyShipClosingFee
        : closingGroups[inputs.closingFeeGroup] || closingGroups.standard!
    ) || closingGroups.standard!;

    if (sellingPriceIncGst <= 300) return group.upTo300;
    if (sellingPriceIncGst <= 500) return group.upTo500;
    if (sellingPriceIncGst <= 1000) return group.upTo1000;
    return group.over1000;
  }

  /**
   * Customer Return Refund Fee (ex-GST, Seller Central G21531).
   */
export function computeRefundFee(sellingPriceIncGst: number, referralFee: number, inputs: Pick<CalculatorInputs, 'refundFeeMode' | 'stepLevel'> & Partial<Pick<CalculatorInputs, 'refundAdminPct' | 'refundAdminCap' | 'refundFeeManual'>>): number {
    if (sellingPriceIncGst <= 0) return 0;
    if (inputs.refundFeeMode === 'manual') {
      return inputs.refundFeeManual ?? 0;
    }
    if (inputs.refundFeeMode === 'legacy20pct') {
      return Math.min(inputs.refundAdminCap ?? 0, referralFee * ((inputs.refundAdminPct ?? 0) / 100));
    }
    const catTable =
      DEFAULT_SCHEDULE.refundFeeByStep[inputs.refundFeeMode] ||
      DEFAULT_SCHEDULE.refundFeeByStep.general;
    const tier = catTable[inputs.stepLevel] || catTable.standard;

    if (sellingPriceIncGst <= 300) return tier.upTo300;
    if (sellingPriceIncGst <= 500) return tier.upTo500;
    if (sellingPriceIncGst <= 1000) return tier.upTo1000;
    return tier.over1000;
  }

  /**
   * Storage fee per unit sold (ex-GST), including Long-Term Storage Fee (>150 days, G200684750).
   * Returns ₹0 for Easy Ship (seller stores inventory at own premises).
   */
export function computeStorageCost(volumeFt3: number, inputs: CalculatorInputs) {
    if (inputs.fulfillmentChannel === 'easy_ship') {
      return {
        monthlyPerUnit: 0,
        monthlyPerUnitSold: 0,
        longTermPerUnit: 0,
        perUnitSold: 0,
        totalMonthlyStorage: 0,
        impliedAvgDays: 0,
        basisLabel: 'N/A (Seller-stored in Easy Ship)',
      };
    }
    const monthlyPerUnit = volumeFt3 * inputs.storageRatePerCuFtMonth;
    if (volumeFt3 <= 0) {
      return {
        monthlyPerUnit: 0,
        monthlyPerUnitSold: 0,
        longTermPerUnit: 0,
        perUnitSold: 0,
        totalMonthlyStorage: 0,
        impliedAvgDays: 30,
        basisLabel: 'No volume entered',
      };
    }

    let monthlyPerUnitSold = monthlyPerUnit;
    let totalMonthlyStorage =
      inputs.unitsSoldPerMonth > 0 ? monthlyPerUnit * inputs.unitsSoldPerMonth : monthlyPerUnit;
    let impliedAvgDays = 30;
    let basisLabel = '1 month per unit (default)';

    if (
      (inputs.storageMode === 'inventory' || (inputs.storageMode === 'auto' && inputs.avgInventoryUnits > 0)) &&
      inputs.unitsSoldPerMonth > 0
    ) {
      totalMonthlyStorage = inputs.avgInventoryUnits * monthlyPerUnit;
      monthlyPerUnitSold = totalMonthlyStorage / inputs.unitsSoldPerMonth;
      impliedAvgDays = (inputs.avgInventoryUnits / inputs.unitsSoldPerMonth) * 30;
      basisLabel = `Allocated (${inputs.avgInventoryUnits} avg units / ${inputs.unitsSoldPerMonth} sold)`;
    } else if (inputs.storageMode === 'inventory' && inputs.unitsSoldPerMonth <= 0) {
      basisLabel = '1 mo/unit (enter Units Sold/Mo to allocate avg inventory)';
    } else if (inputs.storageMode === 'days') {
      monthlyPerUnitSold = monthlyPerUnit * (inputs.avgDaysInInventory / 30);
      totalMonthlyStorage =
        inputs.unitsSoldPerMonth > 0 ? monthlyPerUnitSold * inputs.unitsSoldPerMonth : monthlyPerUnit;
      impliedAvgDays = inputs.avgDaysInInventory;
      basisLabel = `Allocated (${inputs.avgDaysInInventory} avg days)`;
    }

    let longTermPerUnit = 0;
    if (inputs.includeLongTermStorage && impliedAvgDays > 150) {
      const ltsf = DEFAULT_SCHEDULE.longTermStorage;
      const rawLtsf =
        impliedAvgDays < 365
          ? Math.max(volumeFt3 * ltsf.over150DaysPerCuFt, ltsf.over150DaysMinPerUnit)
          : Math.max(volumeFt3 * ltsf.over365DaysPerCuFt, ltsf.over365DaysMinPerUnit);
      longTermPerUnit =
        inputs.stepLevel === 'premium'
          ? rawLtsf * (1 - ltsf.premiumDiscountPct / 100)
          : rawLtsf;
      basisLabel += ` + LTSF (${Math.round(impliedAvgDays)}d)`;
    }

    if (inputs.unitsSoldPerMonth > 0) {
      totalMonthlyStorage = (monthlyPerUnitSold + longTermPerUnit) * inputs.unitsSoldPerMonth;
    } else {
      totalMonthlyStorage = monthlyPerUnit + longTermPerUnit;
    }

    return {
      monthlyPerUnit,
      monthlyPerUnitSold,
      longTermPerUnit,
      perUnitSold: monthlyPerUnitSold + longTermPerUnit,
      totalMonthlyStorage,
      impliedAvgDays,
      basisLabel,
    };
  }

  /**
   * Core unit + order profitability evaluation for given sanitized inputs.
   */
export function evaluateScenario(inputs: CalculatorInputs) {
    const sellingPriceIncGst = inputs.sellingPriceIncGst;
    // Seller-funded promotions/coupons (G202134700, G60951) reduce the buyer-paid price.
    // Referral fee, Closing fee tier, Output GST, TCS, TDS, and Bank Payout all apply to the post-discount buyer-paid price.
    const rawPromoIncGst =
      inputs.promotionType === 'percent'
        ? sellingPriceIncGst * (clampPct(inputs.promotionValue) / 100)
        : inputs.promotionValue;
    const promotionDiscountIncGst = Math.min(sellingPriceIncGst, Math.max(0, rawPromoIncGst));
    const buyerPaidPriceIncGst = Math.max(0, sellingPriceIncGst - promotionDiscountIncGst);

    const taxablePrice = buyerPaidPriceIncGst / (1 + inputs.salesGstPct / 100);
    const outputGst = buyerPaidPriceIncGst - taxablePrice;
    const promotionExGst = promotionDiscountIncGst / (1 + inputs.salesGstPct / 100);

    const sizeTier = classifySizeTier(inputs);
    const weights = computeWeightsAndVolume(inputs, sizeTier.isHeavy);
    const zoneWeights = resolveZoneWeights(inputs);

    // Amazon fees (ex-GST)
    // Per G200336920, GGP87PQ6YNBLNY3C, G202134700 & live Seller Central Revenue Calculator:
    // Referral fee is computed on post-discount buyer-paid GST-inclusive selling price.
    const effectiveReferralFeePct =
      inputs.categoryPreset && inputs.categoryPreset !== 'custom'
        ? (getPresetReferralPct(inputs.categoryPreset, buyerPaidPriceIncGst) ?? inputs.referralFeePct)
        : inputs.referralFeePct;
    const referralFee = buyerPaidPriceIncGst * (effectiveReferralFeePct / 100);
    const closingFee = computeClosingFee(buyerPaidPriceIncGst, inputs);
    const pickAndPackFee = computePickAndPackFee(weights.billingWeightG, sizeTier.isHeavy, inputs);
    const weightHandling = computeWeightHandlingFee(
      weights.chargeableWeightG,
      sizeTier.isHeavy,
      zoneWeights,
      inputs
    );
    const storage = computeStorageCost(weights.volumeFt3, inputs);

    const amazonFeesExGst =
      referralFee + closingFee + pickAndPackFee + weightHandling.fee + storage.perUnitSold;
    const amazonFeesGst = amazonFeesExGst * (inputs.amazonFeesGstPct / 100);

    const isEasyShip = inputs.fulfillmentChannel === 'easy_ship';

    // Seller direct costs (ex-GST)
    const inboundPerUnit =
      !isEasyShip && inputs.inboundShipmentCostExGst > 0
        ? inputs.inboundShipmentCostExGst / inputs.inboundUnitsPerShipment
        : 0;
    const isPeriodicAds = ['daily', 'weekly', 'monthly'].includes(inputs.adSpendType);
    const adSpendMonthlyBudget =
      inputs.adSpendType === 'daily'
        ? inputs.adSpendValue * 30
        : inputs.adSpendType === 'weekly'
          ? inputs.adSpendValue * (30 / 7)
          : inputs.adSpendType === 'monthly'
            ? inputs.adSpendValue
            : 0;
    const adSpendExGst = isPeriodicAds
      ? inputs.unitsSoldPerMonth > 0
        ? adSpendMonthlyBudget / inputs.unitsSoldPerMonth
        : 0
      : inputs.adSpendType === 'percent'
        ? buyerPaidPriceIncGst * (inputs.adSpendValue / 100)
        : inputs.adSpendValue;
    const adSpendMonthlyTotal = isPeriodicAds
      ? adSpendMonthlyBudget
      : adSpendExGst * inputs.unitsSoldPerMonth;
    const adSpendNeedsMonthlyUnits =
      isPeriodicAds && inputs.adSpendValue > 0 && inputs.unitsSoldPerMonth <= 0;

    // Input GST amounts
    const purchaseGst = inputs.productCostExGst * (inputs.purchaseGstPct / 100);
    const packingGst = inputs.packingCostExGst * (inputs.packingGstPct / 100);
    const inboundGst = inboundPerUnit * (inputs.inboundGstPct / 100);
    const adSpendGst = adSpendExGst * (inputs.adSpendGstPct / 100);
    const totalInputGst = purchaseGst + packingGst + inboundGst + adSpendGst + amazonFeesGst;

    const unrecoverableInputGst = inputs.gstRegistered ? 0 : totalInputGst;
    const recoverableItc = inputs.gstRegistered ? totalInputGst : 0;

    // Promo/coupon discount is already netted out of buyerPaidPriceIncGst / taxablePrice (never double-counted as a cost or working capital).
    const baseDirectCostsExGst =
      inputs.productCostExGst +
      inputs.packingCostExGst +
      inboundPerUnit +
      adSpendExGst;

    const totalCostPerUnit = baseDirectCostsExGst + amazonFeesExGst + unrecoverableInputGst;
    const profitPerRetainedSale = taxablePrice - totalCostPerUnit;

    const profitMarginPct = taxablePrice > 0 ? (profitPerRetainedSale / taxablePrice) * 100 : null;
    const profitMarginOnGrossPct =
      buyerPaidPriceIncGst > 0 ? (profitPerRetainedSale / buyerPaidPriceIncGst) * 100 : null;

    const investedCost =
      baseDirectCostsExGst +
      (inputs.gstRegistered ? 0 : purchaseGst + packingGst + inboundGst + adSpendGst);
    const roiPct = investedCost > 0 ? (profitPerRetainedSale / investedCost) * 100 : null;

    // Taxes withheld by Amazon:
    // - TCS (Sec. 52 CGST, GL2PXU78SUSYQEE3): 0.5% on net taxable sales (ex-GST)
    // - TDS u/s 194-O (GAAW3G7TSX4XYWAF): 0.1% on gross sales EXCLUDING GST and WITHOUT deducting returns
    const tcsWithheld = taxablePrice * (inputs.tcsRatePct / 100);
    const tdsWithheld = taxablePrice * (inputs.tdsRatePct / 100);
    const netGstPayable = Math.max(0, outputGst - recoverableItc);

    // Settlement on retained sale
    const bankPayoutRetained =
      buyerPaidPriceIncGst - (amazonFeesExGst + amazonFeesGst) - tcsWithheld - tdsWithheld;
    const netSettlementExOutputGst =
      taxablePrice -
      amazonFeesExGst -
      (inputs.gstRegistered ? 0 : amazonFeesGst) -
      tcsWithheld -
      tdsWithheld;

    // RTO & Customer Returns (Expected Value per order placed)
    // Per G202030760 & G21531:
    // - RTO (Undelivered/Customer Rejected): Referral, Closing, Weight Handling & Pick & Pack are 100% reimbursed.
    // - Customer Return: Referral is 100% reimbursed; Closing, Weight Handling & Pick & Pack are NOT reimbursed;
    //   Amazon charges a Refund Fee (by STEP level & price tier).
    const r = inputs.rtoRatePct / 100;
    const t = inputs.customerReturnRatePct / 100;
    const splitSum =
      inputs.sellableReturnPct + inputs.unsellableReturnPct + inputs.refundWithoutReturnPct;
    const normFactor = splitSum > 0 ? splitSum : 100;
    const S = splitSum > 0 ? inputs.sellableReturnPct / normFactor : 1;
    const U = splitSum > 0 ? inputs.unsellableReturnPct / normFactor : 0;
    const W = splitSum > 0 ? inputs.refundWithoutReturnPct / normFactor : 0;

    const refundAdminFee = computeRefundFee(buyerPaidPriceIncGst, referralFee, inputs);
    const nonReimbursedReturnAmazonFeesExGst =
      refundAdminFee + closingFee + pickAndPackFee + weightHandling.fee + storage.perUnitSold;

    const nonReimbursedReturnAmazonFeesGst =
      nonReimbursedReturnAmazonFeesExGst * (inputs.amazonFeesGstPct / 100);
    const reimbursedRtoFeesExGst =
      referralFee + closingFee + pickAndPackFee + weightHandling.fee;
    const reimbursedReturnFeesExGst = referralFee;

    const returnFulfillmentAndFeesExGst =
      nonReimbursedReturnAmazonFeesExGst +
      inboundPerUnit +
      adSpendExGst +
      inputs.packingCostExGst +
      inputs.repackCostPerReturn;

    const returnFeesGst =
      nonReimbursedReturnAmazonFeesGst +
      packingGst +
      inboundGst +
      adSpendGst;
    const returnUnrecoverableGst = inputs.gstRegistered ? 0 : returnFeesGst;

    const profitSellableReturn = -(returnFulfillmentAndFeesExGst + returnUnrecoverableGst);
    const profitUnsellableReturn = -(
      returnFulfillmentAndFeesExGst +
      returnUnrecoverableGst +
      inputs.productCostExGst +
      (inputs.gstRegistered ? 0 : purchaseGst)
    );
    // Refund without return: item is not returned to seller, so repackCostPerReturn is not incurred.
    const profitRefundNoReturn = profitUnsellableReturn + inputs.repackCostPerReturn;
    // On RTO (undelivered / customer rejected): Referral, Closing, WHF & Pick & Pack are 100% reimbursed.
    // FBA loses inbound freight per unit; Easy Ship loses outer dispatch packing cost; CPC ad spend is unrecoverable on placed orders.
    const profitRtoOrder =
      (isEasyShip
        ? -(inputs.packingCostExGst + (inputs.gstRegistered ? 0 : packingGst))
        : -inboundPerUnit - (inputs.gstRegistered ? 0 : inboundGst)) -
      adSpendExGst -
      (inputs.gstRegistered ? 0 : adSpendGst);

    const expectedReturnOutcomeProfit =
      S * profitSellableReturn + U * profitUnsellableReturn + W * profitRefundNoReturn;

    const expectedProfitPerOrder =
      (1 - r) * ((1 - t) * profitPerRetainedSale + t * expectedReturnOutcomeProfit) +
      r * profitRtoOrder;

    // Expected settlement per order placed
    // Note: Per GAAW3G7TSX4XYWAF, 194-O TDS is NOT reversed on sales returns (only RTO is non-sale).
    const returnedAmazonChargeInclGst =
      nonReimbursedReturnAmazonFeesExGst * (1 + inputs.amazonFeesGstPct / 100);
    const bankPayoutReturned = -returnedAmazonChargeInclGst - tdsWithheld;
    const expectedBankPayoutPerOrder =
      (1 - r) * ((1 - t) * bankPayoutRetained + t * bankPayoutReturned);

    const expectedMarginPct =
      taxablePrice > 0 ? (expectedProfitPerOrder / taxablePrice) * 100 : null;
    const expectedRoiPct =
      investedCost > 0 ? (expectedProfitPerOrder / investedCost) * 100 : null;
    const expectedReturnDragPerOrder = profitPerRetainedSale - expectedProfitPerOrder;

    // Monthly projection
    const hasMonthlyUnits = inputs.unitsSoldPerMonth > 0;
    const keptOrderShare = (1 - r) * (1 - t);
    const monthlyProjection = hasMonthlyUnits
      ? {
        unitsSold: inputs.unitsSoldPerMonth,
        keptUnits: inputs.unitsSoldPerMonth * keptOrderShare,
        grossRevenue: buyerPaidPriceIncGst * inputs.unitsSoldPerMonth,
        taxableRevenue: taxablePrice * inputs.unitsSoldPerMonth,
        realizedGrossRevenue: buyerPaidPriceIncGst * inputs.unitsSoldPerMonth * keptOrderShare,
        realizedTaxableRevenue: taxablePrice * inputs.unitsSoldPerMonth * keptOrderShare,
        profitRetainedOnly: profitPerRetainedSale * inputs.unitsSoldPerMonth,
        expectedMonthlyProfit: expectedProfitPerOrder * inputs.unitsSoldPerMonth,
        monthlyStorageTotal: storage.totalMonthlyStorage,
        monthlyAdSpendTotal: adSpendMonthlyTotal,
      }
      : null;

    // Monthly Profit Target planner
    const targetMonthlyProfit = inputs.monthlyProfitTarget;
    let profitTarget;
    if (targetMonthlyProfit <= 0) {
      profitTarget = {
        active: false,
        achievable: false,
        targetMonthlyProfit: 0,
        ordersPerMonth: null,
        ordersPerDay: null,
        ordersPerDayExact: null,
        retainedUnitsPerMonth: null,
        retainedUnitsPerDayExact: null,
        requiredGrossRevenue: null,
        requiredInvestment: null,
        retainedOnlyOrdersPerMonth: null,
        basisLabel: '',
      };
    } else {
      const adCostPerOrder = adSpendExGst + (inputs.gstRegistered ? 0 : adSpendGst);
      const fixedMonthlyAdGst = inputs.gstRegistered
        ? 0
        : adSpendMonthlyTotal * (inputs.adSpendGstPct / 100);
      const fixedMonthlyAdCost = isPeriodicAds ? adSpendMonthlyTotal + fixedMonthlyAdGst : 0;
      const unitContribution = isPeriodicAds
        ? expectedProfitPerOrder + adCostPerOrder
        : expectedProfitPerOrder;
      const hasReturns = inputs.rtoRatePct > 0 || inputs.customerReturnRatePct > 0;
      const basisLabel =
        (hasReturns
          ? `Expected profit per order (${inputs.rtoRatePct}% RTO, ${inputs.customerReturnRatePct}% returns)`
          : 'Profit per order (0% RTO/returns)') +
        (isPeriodicAds && fixedMonthlyAdCost > 0 ? ' + fixed monthly ads' : '');

      if (buyerPaidPriceIncGst <= 0 || !Number.isFinite(unitContribution) || unitContribution <= 0) {
        profitTarget = {
          active: true,
          achievable: false,
          targetMonthlyProfit,
          ordersPerMonth: null,
          ordersPerDay: null,
          ordersPerDayExact: null,
          retainedUnitsPerMonth: null,
          retainedUnitsPerDayExact: null,
          requiredGrossRevenue: null,
          requiredInvestment: null,
          retainedOnlyOrdersPerMonth: null,
          unitContribution: Number.isFinite(unitContribution) ? unitContribution : 0,
          fixedMonthlyAdCost,
          basisLabel,
        };
      } else {
        const rawOrdersPerMonth = isPeriodicAds
          ? (targetMonthlyProfit + fixedMonthlyAdCost) / unitContribution
          : targetMonthlyProfit / expectedProfitPerOrder;
        const ordersPerMonth = Math.max(1, Math.ceil(rawOrdersPerMonth - 1e-9));
        const ordersPerDayExact = ordersPerMonth / 30;
        const ordersPerDay = Math.max(1, Math.ceil(ordersPerDayExact - 1e-9));
        const retainedUnitsPerMonth = Math.max(0, Math.ceil(ordersPerMonth * (1 - r) * (1 - t) - 1e-9));
        const retainedUnitsPerDayExact = retainedUnitsPerMonth / 30;
        const requiredGrossRevenue = ordersPerMonth * buyerPaidPriceIncGst;
        const requiredInvestment = isPeriodicAds
          ? ordersPerMonth * (investedCost - adCostPerOrder) + fixedMonthlyAdCost
          : ordersPerMonth * investedCost;

        const retainedBasis = isPeriodicAds
          ? profitPerRetainedSale + adCostPerOrder
          : profitPerRetainedSale;
        const retainedOnlyOrdersPerMonth =
          retainedBasis > 0
            ? Math.max(
              1,
              Math.ceil(
                (isPeriodicAds ? targetMonthlyProfit + fixedMonthlyAdCost : targetMonthlyProfit) /
                retainedBasis -
                1e-9
              )
            )
            : null;

        profitTarget = {
          active: true,
          achievable: true,
          targetMonthlyProfit,
          ordersPerMonth,
          ordersPerDay,
          ordersPerDayExact,
          retainedUnitsPerMonth,
          retainedUnitsPerDayExact,
          requiredGrossRevenue,
          requiredInvestment,
          retainedOnlyOrdersPerMonth,
          unitContribution,
          fixedMonthlyAdCost,
          basisLabel,
        };
      }
    }

    return {
      inputs,
      pricing: {
        sellingPriceIncGst,
        promotionDiscountIncGst,
        buyerPaidPriceIncGst,
        taxablePrice,
        outputGst,
      },
      sizeTier,
      weights,
      zoneWeights,
      fees: {
        referralFeePct: effectiveReferralFeePct,
        referralFee,
        closingFee,
        pickAndPackFee,
        weightHandlingFee: weightHandling.fee,
        weightHandlingZones: {
          local: weightHandling.localFee,
          regional: weightHandling.regionalFee,
          national: weightHandling.nationalFee,
        },
        storagePerUnitSold: storage.perUnitSold,
        storageMonthlyPerUnitSold: storage.monthlyPerUnitSold,
        storageLongTermPerUnit: storage.longTermPerUnit,
        storageMonthlyPerUnit: storage.monthlyPerUnit,
        storageBasisLabel: storage.basisLabel,
        amazonFeesExGst,
        amazonFeesGst,
      },
      costs: {
        productCostExGst: inputs.productCostExGst,
        packingCostExGst: inputs.packingCostExGst,
        inboundPerUnit,
        adSpendExGst,
        adSpendMonthlyTotal,
        adSpendNeedsMonthlyUnits,
        promotionDiscountIncGst,
        promotionExGst,
        purchaseGst,
        packingGst,
        inboundGst,
        adSpendGst,
        totalInputGst,
        recoverableItc,
        unrecoverableInputGst,
        investedCost,
        totalCostPerUnit,
      },
      taxes: {
        outputGst,
        recoverableItc,
        netGstPayable,
        tcsWithheld,
        tdsWithheld,
      },
      profitability: {
        profitPerRetainedSale,
        profitMarginPct,
        profitMarginOnGrossPct,
        roiPct,
        bankPayoutRetained,
        netSettlementExOutputGst,
      },
      returnsModel: {
        rtoRate: r,
        customerReturnRate: t,
        sellableFraction: S,
        unsellableFraction: U,
        refundNoReturnFraction: W,
        splitSum,
        refundAdminFee,
        reimbursedRtoFeesExGst,
        reimbursedReturnFeesExGst,
        nonReimbursedReturnAmazonFeesExGst,
        nonReimbursedReturnAmazonFeesGst,
        profitRtoOrder,
        profitSellableReturn,
        profitUnsellableReturn,
        profitRefundNoReturn,
        expectedReturnOutcomeProfit,
        expectedProfitPerOrder,
        expectedReturnDragPerOrder,
        expectedMarginPct,
        expectedRoiPct,
        expectedBankPayoutPerOrder,
      },
      monthlyProjection,
      profitTarget,
    };
  }

  /**
   * Solve for the minimum Selling Price (incl. GST) where profit >= 0.
   * targetMetric: 'retained' (profitPerRetainedSale) or 'expected' (expectedProfitPerOrder after RTO & returns).
   * Uses bracket-aware bisection across referral/closing/refund-fee step boundaries (250, 300, 500, 1000, 5000).
   */
export function solveBreakEvenPrice(inputs: CalculatorInputs, targetMetric: 'retained' | 'expected' = 'retained') {
    const evalAt = (price: number) => evaluateScenario(Object.assign({}, inputs, { sellingPriceIncGst: price }));
    const testProfit = (price: number) => {
      const res = evalAt(price);
      return targetMetric === 'expected'
        ? res.returnsModel.expectedProfitPerOrder
        : res.profitability.profitPerRetainedSale;
    };

    if (testProfit(0) >= 0) {
      return { achievable: true, sellingPriceIncGst: 0, taxablePrice: 0 };
    }

    const maxPrice = 10000000;
    if (testProfit(maxPrice) < 0) {
      return { achievable: false, sellingPriceIncGst: null, taxablePrice: null };
    }

    const baseThresholds = [250, 300, 500, 1000, 5000, 25000, 100000];
    const pointSet = new Set([0, maxPrice, ...baseThresholds]);
    if (inputs.promotionValue > 0) {
      for (const b of baseThresholds) {
        let shifted = null;
        if (inputs.promotionType === 'amount') {
          shifted = b + inputs.promotionValue;
        } else if (inputs.promotionType === 'percent' && inputs.promotionValue < 100) {
          shifted = b / (1 - inputs.promotionValue / 100);
        }
        if (shifted !== null && Number.isFinite(shifted) && shifted > 0 && shifted < maxPrice) {
          pointSet.add(Math.round(shifted * 100) / 100);
        }
      }
    }
    const breakpoints = Array.from(pointSet).sort((a, b) => a - b);
    let foundBracket: [number, number] | null = null;

    for (let i = 0; i < breakpoints.length - 1; i++) {
      const lowerBreakpoint = breakpoints[i] ?? 0;
      const upperBreakpoint = breakpoints[i + 1] ?? maxPrice;
      const lo = lowerBreakpoint === 0 ? 0.01 : Math.round((lowerBreakpoint + 0.01) * 100) / 100;
      const hi = upperBreakpoint;
      if (lo > hi) continue;
      const pHi = testProfit(hi);
      if (pHi >= 0) {
        const pLo = testProfit(lo);
        if (pLo >= 0) {
          const roundedLo = Math.ceil(lo * 100 - 1e-9) / 100;
          return {
            achievable: true,
            sellingPriceIncGst: roundedLo,
            taxablePrice: evalAt(roundedLo).pricing.taxablePrice,
          };
        }
        foundBracket = [lo, hi];
        break;
      }
    }

    if (!foundBracket) {
      return { achievable: false, sellingPriceIncGst: null, taxablePrice: null };
    }

    let [lo, hi] = foundBracket;
    for (let iter = 0; iter < 64; iter++) {
      const mid = (lo + hi) / 2;
      if (testProfit(mid) >= 0) {
        hi = mid;
      } else {
        lo = mid;
      }
    }

    const finalPrice = Math.ceil(hi * 100 - 1e-9) / 100;
    return {
      achievable: true,
      sellingPriceIncGst: finalPrice,
      taxablePrice: evalAt(finalPrice).pricing.taxablePrice,
    };
  }

  /**
   * Generate price sensitivity scenarios (-10%, -5%, Current, +5%, +10%).
   */
export function computeSensitivity(inputs: CalculatorInputs) {
    if (inputs.sellingPriceIncGst <= 0) return [];
    const deltas = [-10, -5, 0, 5, 10];
    return deltas.map((deltaPct) => {
      const price = Math.max(0.01, inputs.sellingPriceIncGst * (1 + deltaPct / 100));
      const res = evaluateScenario(Object.assign({}, inputs, { sellingPriceIncGst: price }));
      return {
        deltaPct,
        sellingPriceIncGst: price,
        buyerPaidPriceIncGst: res.pricing.buyerPaidPriceIncGst,
        referralFeePct: res.fees.referralFeePct,
        taxablePrice: res.pricing.taxablePrice,
        profitPerRetainedSale: res.profitability.profitPerRetainedSale,
        expectedProfitPerOrder: res.returnsModel.expectedProfitPerOrder,
        marginPct: res.profitability.profitMarginPct,
        roiPct: res.profitability.roiPct,
      };
    });
  }

  /**
   * Public entry point: validates inputs, computes full profitability, break-even, and sensitivity.
   */
export function calculate(rawInputs: CalculatorInputPatch) {
    const inputs = sanitizeInputs(rawInputs);
    const result = evaluateScenario(inputs);
    const breakEven = solveBreakEvenPrice(inputs, 'retained');
    const breakEvenAfterReturns =
      inputs.rtoRatePct > 0 || inputs.customerReturnRatePct > 0
        ? solveBreakEvenPrice(inputs, 'expected')
        : breakEven;
    return { ...result, breakEven, breakEvenAfterReturns, sensitivity: computeSensitivity(inputs) };
  }

  /**
   * Compare FBA (FC) vs Easy Ship side-by-side for the same product inputs.
   */
export function compareChannels(rawInputs: CalculatorInputPatch) {
    const fba = calculate(Object.assign({}, rawInputs, { fulfillmentChannel: 'fba' }));
    const easyShip = calculate(Object.assign({}, rawInputs, { fulfillmentChannel: 'easy_ship' }));
    const retainedDiff = easyShip.profitability.profitPerRetainedSale - fba.profitability.profitPerRetainedSale;
    const expectedDiff = easyShip.returnsModel.expectedProfitPerOrder - fba.returnsModel.expectedProfitPerOrder;
    const winner =
      Math.abs(expectedDiff) < 0.005
        ? 'tie'
        : expectedDiff > 0
          ? 'easy_ship'
          : 'fba';
    return {
      fba,
      easyShip,
      winner,
      retainedDiff,
      expectedDiff,
    };
  }

  /**
   * Built-in test presets using current official 2026 FBA & Easy Ship rates.
   */
