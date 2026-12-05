import type { CalculatorInputPatch, CalculatorInputs } from './types';

export const DEFAULT_SCHEDULE = {
    standardPickPack: {
      baseUpTo1000g: 17,
      perKg1000To5000g: 5,
      per5KgOver5000g: 2,
      maxWeightG: 20000,
    },
    heavyPickPackFlat: 26,

    // Standard Size FC Weight Handling (effective March 16, 2026)
    // Note: FC Standard Size has Regional & National tiers only (no separate Local tier).
    // Local defaults to Regional rates for Standard Size; Heavy & Bulky has distinct Local rates.
    standardWeightHandlingByStep: {
      basic: {
        local: { upTo500g: 42, upTo1000g: 58, upTo2000g: 82, perKg2000To5000g: 24, perKgOver5000g: 13 },
        regional: { upTo500g: 42, upTo1000g: 58, upTo2000g: 82, perKg2000To5000g: 24, perKgOver5000g: 13 },
        national: { upTo500g: 69, upTo1000g: 89, upTo2000g: 126, perKg2000To5000g: 34, perKgOver5000g: 18 },
      },
      standard: {
        local: { upTo500g: 39, upTo1000g: 54, upTo2000g: 78, perKg2000To5000g: 24, perKgOver5000g: 13 },
        regional: { upTo500g: 39, upTo1000g: 54, upTo2000g: 78, perKg2000To5000g: 24, perKgOver5000g: 13 },
        national: { upTo500g: 65, upTo1000g: 85, upTo2000g: 122, perKg2000To5000g: 34, perKgOver5000g: 18 },
      },
      advanced: {
        local: { upTo500g: 37, upTo1000g: 52, upTo2000g: 76, perKg2000To5000g: 24, perKgOver5000g: 13 },
        regional: { upTo500g: 37, upTo1000g: 52, upTo2000g: 76, perKg2000To5000g: 24, perKgOver5000g: 13 },
        national: { upTo500g: 63, upTo1000g: 83, upTo2000g: 120, perKg2000To5000g: 34, perKgOver5000g: 18 },
      },
      premium: {
        local: { upTo500g: 37, upTo1000g: 52, upTo2000g: 76, perKg2000To5000g: 24, perKgOver5000g: 13 },
        regional: { upTo500g: 37, upTo1000g: 52, upTo2000g: 76, perKg2000To5000g: 24, perKgOver5000g: 13 },
        national: { upTo500g: 63, upTo1000g: 83, upTo2000g: 120, perKg2000To5000g: 34, perKgOver5000g: 18 },
      },
    },

    // Heavy & Bulky FC Weight Handling (effective March 16, 2026)
    heavyWeightHandlingByStep: {
      basic: {
        local: { baseUpTo12kg: 114, perKg12To25kg: 6, perKgOver25kg: 5 },
        regional: { baseUpTo12kg: 164, perKg12To25kg: 10, perKgOver25kg: 6 },
        national: { baseUpTo12kg: 304, perKg12To25kg: 18, perKgOver25kg: 12 },
      },
      standard: {
        local: { baseUpTo12kg: 110, perKg12To25kg: 6, perKgOver25kg: 5 },
        regional: { baseUpTo12kg: 160, perKg12To25kg: 10, perKgOver25kg: 6 },
        national: { baseUpTo12kg: 300, perKg12To25kg: 18, perKgOver25kg: 12 },
      },
      advanced: {
        local: { baseUpTo12kg: 108, perKg12To25kg: 6, perKgOver25kg: 5 },
        regional: { baseUpTo12kg: 158, perKg12To25kg: 10, perKgOver25kg: 6 },
        national: { baseUpTo12kg: 298, perKg12To25kg: 18, perKgOver25kg: 12 },
      },
      premium: {
        local: { baseUpTo12kg: 108, perKg12To25kg: 6, perKgOver25kg: 5 },
        regional: { baseUpTo12kg: 158, perKg12To25kg: 10, perKgOver25kg: 6 },
        national: { baseUpTo12kg: 298, perKg12To25kg: 18, perKgOver25kg: 12 },
      },
    },

    // FC Closing Fees (excluding Seller Flex) — effective September 7, 2026
    closingFeeGroups: {
      standard: {
        label: 'Standard FC (₹27 / ₹23 / ₹30 / ₹55)',
        upTo300: 27,
        upTo500: 23,
        upTo1000: 30,
        over1000: 55,
      },
      AC: {
        label: 'Groups A & C (₹21 / ₹19 / ₹30 / ₹55)',
        upTo300: 21,
        upTo500: 19,
        upTo1000: 30,
        over1000: 55,
      },
      BD: {
        label: 'Groups B & D (₹14 / ₹15 / ₹30 / ₹55)',
        upTo300: 14,
        upTo500: 15,
        upTo1000: 30,
        over1000: 55,
      },
      A: {
        label: 'Group A (0–300: ₹21, else Standard)',
        upTo300: 21,
        upTo500: 23,
        upTo1000: 30,
        over1000: 55,
      },
      B: {
        label: 'Group B (0–300: ₹14, else Standard)',
        upTo300: 14,
        upTo500: 23,
        upTo1000: 30,
        over1000: 55,
      },
      C: {
        label: 'Group C (301–500: ₹19, else Standard)',
        upTo300: 27,
        upTo500: 19,
        upTo1000: 30,
        over1000: 55,
      },
      D: {
        label: 'Group D (301–500: ₹15, else Standard)',
        upTo300: 27,
        upTo500: 15,
        upTo1000: 30,
        over1000: 55,
      },
      special75: {
        label: 'Large Appliances / Home Ent. (>₹1000: ₹75)',
        upTo300: 27,
        upTo500: 23,
        upTo1000: 30,
        over1000: 75,
      },
    },

    // FBA Customer Return Refund Fee (Seller Central G21531)
    refundFeeByStep: {
      general: {
        basic: { upTo300: 50, upTo500: 75, upTo1000: 100, over1000: 140 },
        standard: { upTo300: 45, upTo500: 70, upTo1000: 95, over1000: 130 },
        advanced: { upTo300: 40, upTo500: 65, upTo1000: 85, over1000: 110 },
        premium: { upTo300: 40, upTo500: 65, upTo1000: 85, over1000: 110 },
      },
      apparel_shoes: {
        basic: { upTo300: 30, upTo500: 45, upTo1000: 60, over1000: 84 },
        standard: { upTo300: 27, upTo500: 42, upTo1000: 57, over1000: 78 },
        advanced: { upTo300: 24, upTo500: 39, upTo1000: 51, over1000: 66 },
        premium: { upTo300: 24, upTo500: 39, upTo1000: 51, over1000: 66 },
      },
    },

    // FBA Long-Term Storage Fee (G200684750, eff. June 1, 2023)
    longTermStorage: {
      over150DaysPerCuFt: 552.5,
      over150DaysMinPerUnit: 20,
      over365DaysPerCuFt: 1105,
      over365DaysMinPerUnit: 40,
      premiumDiscountPct: 20,
    },

    // IXD Weight Handling Fee — Standard Size Flat Pan-India (G200651740)
    ixdWeightHandlingByStep: {
      basic: { upTo500g: 47, upTo1000g: 65, upTo2000g: 98, perKg2000To5000g: 28, perKgOver5000g: 14 },
      standard: { upTo500g: 43, upTo1000g: 61, upTo2000g: 94, perKg2000To5000g: 28, perKgOver5000g: 14 },
      advanced: { upTo500g: 42, upTo1000g: 60, upTo2000g: 93, perKg2000To5000g: 28, perKgOver5000g: 14 },
      premium: { upTo500g: 42, upTo1000g: 60, upTo2000g: 93, perKg2000To5000g: 28, perKgOver5000g: 14 },
    },

    // Easy Ship Standard Size Weight Handling — Flat Pan-India (effective March 16, 2026)
    easyShipStandardWeightHandlingByStep: {
      basic: { upTo500g: 59, upTo1000g: 79, upTo2000g: 116, perKg2000To5000g: 34, perKgOver5000g: 18 },
      standard: { upTo500g: 55, upTo1000g: 75, upTo2000g: 112, perKg2000To5000g: 34, perKgOver5000g: 18 },
      advanced: { upTo500g: 53, upTo1000g: 73, upTo2000g: 110, perKg2000To5000g: 34, perKgOver5000g: 18 },
      premium: { upTo500g: 53, upTo1000g: 73, upTo2000g: 110, perKg2000To5000g: 34, perKgOver5000g: 18 },
    },

    // Easy Ship Heavy & Bulky Weight Handling (Local / Regional / National; base 12 kg + per kg >12 kg)
    easyShipHeavyWeightHandlingByStep: {
      basic: {
        local: { baseUpTo12kg: 198, perKgOver12kg: 5 },
        regional: { baseUpTo12kg: 281.5, perKgOver12kg: 6 },
        national: { baseUpTo12kg: 375, perKgOver12kg: 12 },
      },
      standard: {
        local: { baseUpTo12kg: 192, perKgOver12kg: 5 },
        regional: { baseUpTo12kg: 277, perKgOver12kg: 6 },
        national: { baseUpTo12kg: 371, perKgOver12kg: 12 },
      },
      advanced: {
        local: { baseUpTo12kg: 186, perKgOver12kg: 5 },
        regional: { baseUpTo12kg: 275.5, perKgOver12kg: 6 },
        national: { baseUpTo12kg: 370, perKgOver12kg: 12 },
      },
      premium: {
        local: { baseUpTo12kg: 186, perKgOver12kg: 5 },
        regional: { baseUpTo12kg: 275.5, perKgOver12kg: 6 },
        national: { baseUpTo12kg: 370, perKgOver12kg: 12 },
      },
    },

    // Easy Ship Closing Fee (effective September 7, 2026: ₹2 / ₹23 / ₹48 / ₹79)
    easyShipClosingFee: {
      label: 'Easy Ship (₹2 / ₹23 / ₹48 / ₹79)',
      upTo300: 2,
      upTo500: 23,
      upTo1000: 48,
      over1000: 79,
    },

    heavyThresholds: {
      maxActualWeightG: 22500,
      maxLongestSideCm: 183,
      maxLengthPlusGirthCm: 300,
    },
    packagingAllowanceStandardG: 100,
    packagingAllowanceHeavyG: 500,
    storageRatePerCuFtMonth: 50,
    amazonFeesGstPct: 18,
    refundAdminPct: 20,
    refundAdminCap: 300,
    tcsRatePct: 0.5,
    tdsRatePct: 0.1,
  };

  // Representative Sept 2026 category presets (many categories carry 0% referral fee <= ₹1,000)
export const CATEGORY_PRESETS = [
    { id: 'custom', name: 'Custom / Manual Rate', zeroUpTo: null, overRate: null, closingGroup: null, refundCat: null },
    { id: 'home_kitchen', name: 'Kitchen / Cookware (0% ≤₹1k, 12.5% >₹1k)', zeroUpTo: 1000, overRate: 12.5, closingGroup: 'standard', refundCat: 'general' },
    { id: 'home_decor', name: 'Home Décor (0% ≤₹1k, 17% >₹1k)', zeroUpTo: 1000, overRate: 17, closingGroup: 'AC', refundCat: 'general' },
    { id: 'small_appliances', name: 'Small Appliances (0% ≤₹1k, 4.5% ≤₹5k, 8% >₹5k)', zeroUpTo: 1000, midUpTo: 5000, midRate: 4.5, overRate: 8, closingGroup: 'standard', refundCat: 'general' },
    { id: 'electronics_acc', name: 'Electronics & PC Acc. (0% ≤₹300, 5% ≤₹1k, 17% >₹1k)', zeroUpTo: 300, midUpTo: 1000, midRate: 5, overRate: 17, closingGroup: 'AC', refundCat: 'general' },
    { id: 'headsets_earphones', name: 'Headsets & Earphones (0% ≤₹1k, 18% >₹1k)', zeroUpTo: 1000, overRate: 18, closingGroup: 'standard', refundCat: 'general' },
    { id: 'power_banks', name: 'Power Banks & Chargers (0% ≤₹1k, 20.5% >₹1k)', zeroUpTo: 1000, overRate: 20.5, closingGroup: 'D', refundCat: 'general' },
    { id: 'apparel_tshirts', name: 'Apparel - Men\'s T-Shirts (0% ≤₹1k, 23% >₹1k)', zeroUpTo: 1000, overRate: 23, closingGroup: 'AC', refundCat: 'apparel_shoes' },
    { id: 'apparel_ethnic', name: 'Apparel - Ethnic Wear (0% ≤₹1k, 16.5% >₹1k)', zeroUpTo: 1000, overRate: 16.5, closingGroup: 'D', refundCat: 'apparel_shoes' },
    { id: 'shoes', name: 'Shoes (0% ≤₹1k, 8% >₹1k)', zeroUpTo: 1000, overRate: 8, closingGroup: 'standard', refundCat: 'apparel_shoes' },
    { id: 'backpacks_bags', name: 'Backpacks & Laptop Bags (0% ≤₹1k, 14.5% >₹1k)', zeroUpTo: 1000, overRate: 14.5, closingGroup: 'standard', refundCat: 'general' },
    { id: 'beauty_makeup', name: 'Beauty - Makeup (0% ≤₹1k, 7% >₹1k)', zeroUpTo: 1000, overRate: 7, closingGroup: 'standard', refundCat: 'general' },
    { id: 'health_ayurvedic', name: 'Health - Ayurvedic / Herbal (0% ≤₹1k, 7% >₹1k)', zeroUpTo: 1000, overRate: 7, closingGroup: 'BD', refundCat: 'general' },
    { id: 'grocery', name: 'Grocery - Herbs & Spices (0% ≤₹1k, 8% >₹1k)', zeroUpTo: 1000, overRate: 8, closingGroup: 'BD', refundCat: 'general' },
    { id: 'toys', name: 'Toys - Games & Puzzles (0% ≤₹1k, 12.5% >₹1k)', zeroUpTo: 1000, overRate: 12.5, closingGroup: 'standard', refundCat: 'general' },
    { id: 'books', name: 'Books (0% ≤₹250, 2% ≤₹500, 4% ≤₹1k, 13.5% >₹1k)', zeroUpTo: 250, overRate: 13.5, closingGroup: 'BD', refundCat: 'general' },
    { id: 'mobile_phones', name: 'Mobile Phones (5% flat)', zeroUpTo: 0, overRate: 5, closingGroup: 'standard', refundCat: 'general' },
  ];

export function getPresetReferralPct(presetId: string, priceIncGst: number) {
    const preset = CATEGORY_PRESETS.find((c) => c.id === presetId);
    if (!preset || preset.id === 'custom') return null;
    if (preset.id === 'books') {
      if (priceIncGst <= 250) return 0;
      if (priceIncGst <= 500) return 2;
      if (priceIncGst <= 1000) return 4;
      return 13.5;
    }
    if (preset.zeroUpTo !== null && preset.zeroUpTo > 0 && priceIncGst <= preset.zeroUpTo) return 0;
    if (preset.midUpTo && priceIncGst <= preset.midUpTo) return preset.midRate;
    return preset.overRate;
  }

export const DEFAULT_INPUTS: CalculatorInputs = {
    fulfillmentChannel: 'fba', // 'fba' | 'easy_ship'
    productName: '',
    sellingPriceIncGst: 0,
    salesGstPct: 18,
    productCostExGst: 0,
    purchaseGstPct: 18,
    packingCostExGst: 0,
    packingGstPct: 18,
    lengthCm: 0,
    widthCm: 0,
    heightCm: 0,
    actualWeightG: 0,

    stepLevel: 'standard', // 'basic' | 'standard' | 'advanced' | 'premium'
    categoryPreset: 'custom',
    referralFeePct: 0,
    closingFeeGroup: 'standard',
    closingFeeManual: 27,

    // FC Standard Size uses Regional & National tiers only (60% Regional / 40% National default).
    zoneMode: 'mix', // 'mix' | 'single' | 'pincode' | 'ixd'
    singleZone: 'national', // 'local' | 'regional' | 'national'
    zoneMixLocalPct: 0,
    zoneMixRegionalPct: 60,
    zoneMixNationalPct: 40,
    originPincode: '',
    destPincode: '',

    sizeTierOverride: 'auto', // 'auto' | 'standard' | 'heavy'
    volumetricCap2x: false,
    sioc: false, // Ship in Own Container -> 0g packaging allowance (G200651740)
    packagingAllowanceStandardG: DEFAULT_SCHEDULE.packagingAllowanceStandardG,
    packagingAllowanceHeavyG: DEFAULT_SCHEDULE.packagingAllowanceHeavyG,

    inboundShipmentCostExGst: 0,
    inboundUnitsPerShipment: 1,
    inboundGstPct: 18,

    unitsSoldPerMonth: 0,
    monthlyProfitTarget: 0,
    storageMode: 'auto', // 'auto' | 'inventory' | 'days'
    avgInventoryUnits: 0,
    avgDaysInInventory: 30,
    storageRatePerCuFtMonth: DEFAULT_SCHEDULE.storageRatePerCuFtMonth,
    includeLongTermStorage: true, // applies G200684750 only when impliedAvgDays > 150

    adSpendValue: 0,
    adSpendType: 'amount', // 'amount' | 'percent' | 'daily' | 'weekly' | 'monthly'
    adSpendGstPct: 18,
    promotionValue: 0, // Seller-funded buyer-facing promo/coupon discount (incl. GST)
    promotionType: 'amount', // 'amount' | 'percent'

    rtoRatePct: 5,
    customerReturnRatePct: 15,
    sellableReturnPct: 80,
    unsellableReturnPct: 20,
    refundWithoutReturnPct: 0,
    repackCostPerReturn: 0,
    refundFeeMode: 'general', // 'general' | 'apparel_shoes' | 'legacy20pct' | 'manual'
    refundFeeManual: 70,

    gstRegistered: true,
    amazonFeesGstPct: DEFAULT_SCHEDULE.amazonFeesGstPct,
    tcsRatePct: DEFAULT_SCHEDULE.tcsRatePct,
    tdsRatePct: DEFAULT_SCHEDULE.tdsRatePct,

    // Optional schedule overrides
    standardPickPackBase: DEFAULT_SCHEDULE.standardPickPack.baseUpTo1000g,
    heavyPickPackFlat: DEFAULT_SCHEDULE.heavyPickPackFlat,
    refundAdminPct: DEFAULT_SCHEDULE.refundAdminPct,
    refundAdminCap: DEFAULT_SCHEDULE.refundAdminCap,
    regionalRates: null, // null = follow active stepLevel schedule
    nationalRates: null,
    localRates: null,
    easyShipRates: null, // null = follow active stepLevel Easy Ship Standard schedule
  };

export const PRESETS = {
    example1: {
      productName: 'Example 1 — Standard Regional Product (10% Referral)',
      sellingPriceIncGst: 1000,
      salesGstPct: 18,
      productCostExGst: 600,
      purchaseGstPct: 18,
      packingCostExGst: 50,
      packingGstPct: 18,
      lengthCm: 10,
      widthCm: 5,
      heightCm: 10,
      actualWeightG: 700,
      stepLevel: 'standard',
      categoryPreset: 'custom',
      referralFeePct: 10,
      closingFeeGroup: 'standard',
      zoneMode: 'single',
      singleZone: 'regional',
      rtoRatePct: 0,
      customerReturnRatePct: 0,
      adSpendValue: 0,
      adSpendType: 'amount',
      unitsSoldPerMonth: 100,
      gstRegistered: true,
    },
    example2: {
      productName: 'Example 2 — Returns (10%) & Ads (5%)',
      sellingPriceIncGst: 1200,
      salesGstPct: 18,
      productCostExGst: 500,
      purchaseGstPct: 18,
      packingCostExGst: 30,
      packingGstPct: 18,
      lengthCm: 15,
      widthCm: 10,
      heightCm: 8,
      actualWeightG: 650,
      stepLevel: 'standard',
      categoryPreset: 'apparel_ethnic',
      referralFeePct: 16.5,
      closingFeeGroup: 'D',
      zoneMode: 'mix',
      zoneMixLocalPct: 0,
      zoneMixRegionalPct: 60,
      zoneMixNationalPct: 40,
      inboundShipmentCostExGst: 500,
      inboundUnitsPerShipment: 50,
      unitsSoldPerMonth: 150,
      storageMode: 'days',
      avgDaysInInventory: 30,
      adSpendValue: 5,
      adSpendType: 'percent',
      rtoRatePct: 5,
      customerReturnRatePct: 10,
      sellableReturnPct: 80,
      unsellableReturnPct: 20,
      refundWithoutReturnPct: 0,
      refundFeeMode: 'apparel_shoes',
      gstRegistered: true,
    },
    miniSealingMachine: {
      fulfillmentChannel: 'easy_ship',
      productName: '2 in 1 Mini Sealing Machine (404-7919481-2521929)',
      sellingPriceIncGst: 249,
      salesGstPct: 18,
      productCostExGst: 78,
      purchaseGstPct: 18,
      packingCostExGst: 10,
      packingGstPct: 0,
      lengthCm: 12,
      widthCm: 7,
      heightCm: 5,
      actualWeightG: 250,
      stepLevel: 'standard',
      categoryPreset: 'home_kitchen',
      referralFeePct: 0,
      closingFeeGroup: 'standard',
      rtoRatePct: 5,
      customerReturnRatePct: 15,
      adSpendValue: 0,
      adSpendType: 'amount',
      unitsSoldPerMonth: 0,
      gstRegistered: true,
      tcsRatePct: 0.5,
      tdsRatePct: 0,
    },
  } satisfies Record<string, CalculatorInputPatch>;
