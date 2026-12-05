import { calculate, evaluateScenario } from './calculator';
import type { CalculatorInputs } from './types';

export type PricingRegimeMetric = 'retained' | 'expected';
export type CalculatorResult = ReturnType<typeof calculate>;

export interface PricingRegime {
  curPrice: number;
  curProfit: number;
  globalBe: number | null;
  tierBe: number | null;
  lowerWindowMax: number | null;
  inDeadZone: boolean;
  aboveCliffWithDeadZone: boolean;
  trueDownwardBuffer: number | null;
}

export function analyzePricingRegime(res: CalculatorResult, metric: PricingRegimeMetric): PricingRegime {
  const curPrice = res.pricing.sellingPriceIncGst;
  const beObj = metric === 'expected' ? res.breakEvenAfterReturns : res.breakEven;
  const globalBe = beObj && beObj.achievable ? beObj.sellingPriceIncGst : null;
  const maxPrice = 10_000_000;
  const baseThresholds = [250, 300, 500, 1000, 5000, 25000, 100000];
  const pointSet = new Set<number>([0, maxPrice, ...baseThresholds]);
  if (res.inputs.promotionValue > 0) {
    for (const boundary of baseThresholds) {
      let shifted: number | null = null;
      if (res.inputs.promotionType === 'amount') shifted = boundary + res.inputs.promotionValue;
      else if (res.inputs.promotionType === 'percent' && res.inputs.promotionValue < 100) {
        shifted = boundary / (1 - res.inputs.promotionValue / 100);
      }
      if (shifted !== null && Number.isFinite(shifted) && shifted > 0 && shifted < maxPrice) {
        pointSet.add(Math.round(shifted * 100) / 100);
      }
    }
  }
  const points = Array.from(pointSet).sort((a, b) => a - b);
  const profitAt = (price: number): number => {
    const scenario = evaluateScenario({ ...res.inputs, sellingPriceIncGst: price } satisfies CalculatorInputs);
    return metric === 'expected'
      ? scenario.returnsModel.expectedProfitPerOrder
      : scenario.profitability.profitPerRetainedSale;
  };

  let currentIndex = points.length - 2;
  for (let index = 0; index < points.length - 1; index++) {
    if (curPrice <= (points[index + 1] ?? maxPrice)) {
      currentIndex = index;
      break;
    }
  }

  const curProfit = profitAt(curPrice);
  let tierBe: number | null = null;
  for (let index = currentIndex; index < points.length - 1; index++) {
    const point = points[index] ?? 0;
    const bracketStart = point === 0 ? 0.01 : Math.round((point + 0.01) * 100) / 100;
    const bracketEnd = points[index + 1] ?? maxPrice;
    if (bracketStart > bracketEnd) continue;
    if (profitAt(bracketEnd) >= 0) {
      if (profitAt(bracketStart) >= 0) {
        tierBe = Math.ceil(bracketStart * 100 - 1e-9) / 100;
      } else {
        let low = bracketStart;
        let high = bracketEnd;
        for (let iteration = 0; iteration < 48; iteration++) {
          const mid = (low + high) / 2;
          if (profitAt(mid) >= 0) high = mid;
          else low = mid;
        }
        tierBe = Math.ceil(high * 100 - 1e-9) / 100;
      }
      break;
    }
  }

  let lowerWindowMax: number | null = null;
  if (globalBe !== null && globalBe < (points[currentIndex] ?? 0)) {
    for (let index = currentIndex; index >= 0; index--) {
      const point = points[index];
      if (point !== undefined && point >= globalBe && profitAt(point) >= 0) {
        lowerWindowMax = point;
        break;
      }
    }
  }

  const inDeadZone = globalBe !== null && curPrice > globalBe + 0.01 && curProfit < -0.004;
  const aboveCliffWithDeadZone =
    globalBe !== null &&
    curProfit >= -0.004 &&
    tierBe !== null &&
    tierBe > globalBe + 0.05 &&
    lowerWindowMax !== null &&
    profitAt(Math.round((lowerWindowMax + 0.01) * 100) / 100) < -0.004;
  const trueDownwardBuffer = curProfit >= -0.004 && tierBe !== null ? curPrice - tierBe : null;

  return { curPrice, curProfit, globalBe, tierBe, lowerWindowMax, inDeadZone, aboveCliffWithDeadZone, trueDownwardBuffer };
}
