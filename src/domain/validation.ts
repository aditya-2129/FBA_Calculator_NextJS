import type { CalculatorInputs } from './types';

export const NUMERIC_FIELD_NAMES = [
  'sellingPriceIncGst', 'salesGstPct', 'productCostExGst', 'purchaseGstPct', 'packingCostExGst',
  'packingGstPct', 'lengthCm', 'widthCm', 'heightCm', 'actualWeightG', 'referralFeePct',
  'closingFeeManual', 'zoneMixLocalPct', 'zoneMixRegionalPct', 'zoneMixNationalPct',
  'packagingAllowanceStandardG', 'packagingAllowanceHeavyG', 'inboundShipmentCostExGst',
  'inboundUnitsPerShipment', 'inboundGstPct', 'unitsSoldPerMonth', 'monthlyProfitTarget',
  'avgInventoryUnits', 'avgDaysInInventory', 'storageRatePerCuFtMonth', 'adSpendValue',
  'adSpendGstPct', 'promotionValue', 'rtoRatePct', 'customerReturnRatePct', 'sellableReturnPct',
  'unsellableReturnPct', 'refundWithoutReturnPct', 'repackCostPerReturn', 'refundFeeManual',
  'amazonFeesGstPct', 'tcsRatePct', 'tdsRatePct', 'standardPickPackBase',
] as const satisfies readonly (keyof CalculatorInputs)[];

export type ValidationValues = Partial<Record<keyof CalculatorInputs, string | number | boolean | null | undefined>>;

export interface ValidationOptions {
  hiddenFields?: ReadonlySet<string>;
  labels?: Readonly<Record<string, string>>;
}

export interface ValidationResult {
  errors: string[];
  firstError: string | null;
  returnSplit: { total: number; text: string; warning: boolean };
}

export function validateInputs(values: ValidationValues, options: ValidationOptions = {}): ValidationResult {
  const errors: string[] = [];
  const channel = values.fulfillmentChannel === 'easy_ship' ? 'easy_ship' : 'fba';
  for (const field of NUMERIC_FIELD_NAMES) {
    if (options.hiddenFields?.has(field)) continue;
    const raw = values[field];
    if (raw === null || raw === undefined || String(raw).trim() === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      const label = options.labels?.[field] ?? field;
      errors.push(`"${label.replace('*', '').trim()}" cannot be negative.`);
    }
  }

  const inboundUnits = Number(values.inboundUnitsPerShipment ?? '');
  const inboundCost = Number(values.inboundShipmentCostExGst ?? '');
  if (channel !== 'easy_ship' && inboundUnits < 1 && inboundCost > 0) {
    errors.push('Units in Inbound Shipment must be at least 1.');
  }

  const total =
    (Number(values.sellableReturnPct) || 0) +
    (Number(values.unsellableReturnPct) || 0) +
    (Number(values.refundWithoutReturnPct) || 0);
  const returnSplit = total <= 0
    ? { total, text: 'Return outcome split is 0% (defaulting to 100% Sellable).', warning: true }
    : Math.abs(total - 100) > 0.01
      ? { total, text: `Return outcome split totals ${total.toFixed(1)}% (auto-normalized to 100% in calculation).`, warning: true }
      : { total, text: 'Return outcome split: 100% balanced.', warning: false };

  return { errors, firstError: errors[0] ?? null, returnSplit };
}
