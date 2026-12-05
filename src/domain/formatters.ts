import { CATEGORY_PRESETS, DEFAULT_SCHEDULE, getPresetReferralPct } from './schedule';
import { computeClosingFee, computeRefundFee } from './calculator';
import type { CalculatorInputs, FulfillmentChannel } from './types';

export function fmtINR(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return '—';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return sign + '₹' + abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtPct(num: number | null | undefined, digits = 2): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return 'N/A';
  return num.toFixed(digits) + '%';
}

export function formatCategoryLabel(cat: { id: string; name: string } | null | undefined): string {
  if (!cat || cat.id === 'custom') return cat ? cat.name : '';
  const map: Record<string, string> = {
    home_kitchen: 'Kitchen / Cookware · 0% ≤₹1k, 12.5%',
    home_decor: 'Home Décor · 0% ≤₹1k, 17%',
    small_appliances: 'Small Appliances · 0% ≤₹1k, 4.5%/8%',
    electronics_acc: 'Electronics & PC Acc. · 0% ≤₹300, 5%/17%',
    headsets_earphones: 'Headsets & Earphones · 0% ≤₹1k, 18%',
    power_banks: 'Power Banks & Chargers · 0% ≤₹1k, 20.5%',
    apparel_tshirts: "Apparel - Men's T-Shirts · 0% ≤₹1k, 23%",
    apparel_ethnic: 'Apparel - Ethnic Wear · 0% ≤₹1k, 16.5%',
    shoes: 'Shoes · 0% ≤₹1k, 8%',
    backpacks_bags: 'Backpacks & Bags · 0% ≤₹1k, 14.5%',
    beauty_makeup: 'Beauty - Makeup · 0% ≤₹1k, 7%',
    health_ayurvedic: 'Health - Ayurvedic · 0% ≤₹1k, 7%',
    grocery: 'Grocery - Herbs & Spices · 0% ≤₹1k, 8%',
    toys: 'Toys - Games & Puzzles · 0% ≤₹1k, 12.5%',
    books: 'Books · 0–4% ≤₹1k, 13.5%',
    mobile_phones: 'Mobile Phones · 5% flat',
  };
  return map[cat.id] || cat.name;
}

export function formatFeeBadge(fee: number): string {
  return Number.isInteger(fee) ? `₹${fee}` : `₹${fee.toFixed(2)}`;
}

const fbaClosingBaseLabels: Record<string, string> = {
  standard: 'Std FC', AC: 'Grp A&C', BD: 'Grp B&D', A: 'Grp A', B: 'Grp B', C: 'Grp C', D: 'Grp D',
  special75: 'Appliances', manual: 'Manual Override (₹)',
};
const refundBaseLabels: Record<string, string> = {
  general: 'General', apparel_shoes: 'Apparel & Shoes', legacy20pct: 'Legacy (min ₹300, 20% ref)', manual: 'Manual Override (₹)',
};

export function getClosingFeeOptionLabels(buyerPaidPrice: number, hasPrice: boolean, _channel: FulfillmentChannel): Record<string, string> {
  void _channel;
  const labels: Record<string, string> = {};
  for (const [value, base] of Object.entries(fbaClosingBaseLabels)) {
    if (value === 'manual' || !hasPrice) labels[value] = base;
    else labels[value] = `${base} (${formatFeeBadge(computeClosingFee(buyerPaidPrice, { fulfillmentChannel: 'fba', closingFeeGroup: value }))})`;
  }
  labels.easy_ship = !hasPrice
    ? 'Easy Ship'
    : `Easy Ship (${formatFeeBadge(computeClosingFee(buyerPaidPrice, { fulfillmentChannel: 'easy_ship', closingFeeGroup: 'standard' }))})`;
  return labels;
}

export interface RefundLabelOptions {
  buyerPaidPrice: number;
  hasPrice: boolean;
  stepLevel: CalculatorInputs['stepLevel'];
  categoryPreset: string;
  referralFeePct: number;
  refundFeeManual: number;
}

export function getRefundFeeOptionLabels(options: RefundLabelOptions): Record<string, string> {
  const { buyerPaidPrice, hasPrice, stepLevel, categoryPreset } = options;
  const rawRefPct = Math.max(0, options.referralFeePct || 0);
  const effectiveRefPct = categoryPreset && categoryPreset !== 'custom'
    ? getPresetReferralPct(categoryPreset, buyerPaidPrice) ?? rawRefPct
    : rawRefPct;
  const referralFee = buyerPaidPrice * (effectiveRefPct / 100);
  const result: Record<string, string> = {};
  for (const [value, base] of Object.entries(refundBaseLabels)) {
    if (value === 'manual' || !hasPrice) {
      result[value] = base;
    } else {
      const fee = computeRefundFee(buyerPaidPrice, referralFee, {
        refundFeeMode: value,
        stepLevel,
        refundAdminPct: DEFAULT_SCHEDULE.refundAdminPct,
        refundAdminCap: DEFAULT_SCHEDULE.refundAdminCap,
        refundFeeManual: options.refundFeeManual,
      } as CalculatorInputs);
      const label = value === 'legacy20pct' ? 'Legacy 20%' : base;
      result[value] = `${label} (${formatFeeBadge(fee)})`;
    }
  }
  return result;
}

export const categoryPresetChoices = CATEGORY_PRESETS;
