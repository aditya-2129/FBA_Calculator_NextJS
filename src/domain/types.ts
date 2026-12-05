export type FulfillmentChannel = 'fba' | 'easy_ship';
export type StepLevel = 'basic' | 'standard' | 'advanced' | 'premium';
export type Zone = 'local' | 'regional' | 'national';
export type ZoneMode = 'mix' | 'single' | 'pincode' | 'ixd';
export type ZoneResolution = { valid: boolean; zone: Zone; reason: string };

export interface ZoneRates {
  upTo500g: number;
  upTo1000g: number;
  upTo2000g: number;
  perKg2000To5000g: number;
  perKgOver5000g: number;
  per5KgOver5000g?: number;
}

export type RawZoneRates = ZoneRates | (Partial<ZoneRates> & { per5KgOver5000g?: number }) | null;

export interface CalculatorInputs {
  fulfillmentChannel: FulfillmentChannel;
  productName: string;
  sellingPriceIncGst: number;
  salesGstPct: number;
  productCostExGst: number;
  purchaseGstPct: number;
  packingCostExGst: number;
  packingGstPct: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  actualWeightG: number;
  stepLevel: StepLevel;
  categoryPreset: string;
  referralFeePct: number;
  closingFeeGroup: string;
  closingFeeManual: number;
  zoneMode: ZoneMode;
  singleZone: Zone;
  zoneMixLocalPct: number;
  zoneMixRegionalPct: number;
  zoneMixNationalPct: number;
  originPincode: string;
  destPincode: string;
  sizeTierOverride: 'auto' | 'standard' | 'heavy';
  volumetricCap2x: boolean;
  sioc: boolean;
  packagingAllowanceStandardG: number;
  packagingAllowanceHeavyG: number;
  inboundShipmentCostExGst: number;
  inboundUnitsPerShipment: number;
  inboundGstPct: number;
  unitsSoldPerMonth: number;
  monthlyProfitTarget: number;
  storageMode: 'auto' | 'inventory' | 'days';
  avgInventoryUnits: number;
  avgDaysInInventory: number;
  storageRatePerCuFtMonth: number;
  includeLongTermStorage: boolean;
  adSpendValue: number;
  adSpendType: 'amount' | 'percent' | 'daily' | 'weekly' | 'monthly';
  adSpendGstPct: number;
  promotionValue: number;
  promotionType: 'amount' | 'percent';
  rtoRatePct: number;
  customerReturnRatePct: number;
  sellableReturnPct: number;
  unsellableReturnPct: number;
  refundWithoutReturnPct: number;
  repackCostPerReturn: number;
  refundFeeMode: 'general' | 'apparel_shoes' | 'legacy20pct' | 'manual';
  refundFeeManual: number;
  gstRegistered: boolean;
  amazonFeesGstPct: number;
  tcsRatePct: number;
  tdsRatePct: number;
  standardPickPackBase: number;
  heavyPickPackFlat: number;
  refundAdminPct: number;
  refundAdminCap: number;
  regionalRates: RawZoneRates;
  nationalRates: RawZoneRates;
  localRates: RawZoneRates;
  easyShipRates: RawZoneRates;
}

export type CalculatorInputPatch = Partial<CalculatorInputs> | Record<string, unknown>;
