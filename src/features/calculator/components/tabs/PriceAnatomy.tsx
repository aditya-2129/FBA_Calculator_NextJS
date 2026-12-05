import type { ReactElement, ReactNode } from "react";
import { cloneElement, Children, isValidElement } from "react";
import type { CalculatorInputs } from "@/domain/types";
import { fmtINR } from "@/domain/formatters";
import { calculate } from "@/domain/calculator";

type CalculationResult = ReturnType<typeof calculate>;
type NodeProps = { id?: string; className?: string; children?: ReactNode; [key: string]: unknown };
type Segment = { label: string; value: number; color: string };

function getSegments(result: CalculationResult, inputs: CalculatorInputs): Segment[] {
  const cogsGst = inputs.gstRegistered ? 0 : result.costs.purchaseGst + result.costs.packingGst + result.costs.inboundGst;
  const feeGst = inputs.gstRegistered ? 0 : result.fees.amazonFeesGst;
  const adGst = inputs.gstRegistered ? 0 : result.costs.adSpendGst;
  const profit = result.profitability.profitPerRetainedSale;
  return [
    { label: "COGS & Prep", value: result.costs.productCostExGst + result.costs.packingCostExGst + result.costs.inboundPerUnit + cogsGst, color: "var(--seg-cogs)" },
    { label: inputs.fulfillmentChannel === "easy_ship" ? "Amazon Easy Ship Fees" : "Amazon FBA Fees", value: result.fees.amazonFeesExGst + feeGst, color: "var(--seg-fees)" },
    { label: "Ad Spend", value: result.costs.adSpendExGst + adGst, color: "var(--seg-ads)" },
    { label: "Output GST", value: result.pricing.outputGst, color: "var(--seg-gst)" },
    { label: profit >= 0 ? "Net Profit" : "Net Loss", value: Math.abs(profit), color: profit >= 0 ? "var(--seg-profit)" : "var(--seg-loss)" },
  ];
}

function contentFor(id: string, result: CalculationResult, inputs: CalculatorInputs): ReactNode | undefined {
  const gross = result.pricing.buyerPaidPriceIncGst;
  const profit = result.profitability.profitPerRetainedSale;
  if (id === "anatomySubtitle") {
    if (gross <= 0 && result.pricing.sellingPriceIncGst <= 0) return "Enter a selling price above ₹0 to visualize cost & profit shares";
    if (gross <= 0) return "Buyer-paid price is ₹0.00 after promo discount";
    return `Share of ${fmtINR(gross)}${result.pricing.promotionDiscountIncGst > 0.004 ? ` buyer-paid price (after ${fmtINR(result.pricing.promotionDiscountIncGst)} promo)` : " customer selling price"}${profit < 0 ? " (operating at a loss)" : ""}`;
  }
  if (id === "anatomyBar") {
    if (gross <= 0) return null;
    const active = getSegments(result, inputs).filter((segment) => segment.value > 0.004);
    const denominator = profit >= 0 ? gross : gross + Math.abs(profit);
    return active.map((segment) => (
      <div key={segment.label} className="anatomy-seg" style={{ width: `${((segment.value / denominator) * 100).toFixed(2)}%`, background: segment.color }} title={`${segment.label}: ${fmtINR(segment.value)}`} />
    ));
  }
  if (id === "anatomyLegend") {
    if (gross <= 0 && result.pricing.sellingPriceIncGst > 0) return null;
    if (gross <= 0) {
      return (
        <div className="w-full flex flex-col gap-2">
          <span>Enter your product&apos;s selling price, cost, dimensions &amp; weight above — or load a verified sample:</span>
          <div className="empty-cta-row">
            <button type="button" className="empty-cta-btn is-primary" data-empty-action="focus-price">Enter Selling Price</button>
            <button type="button" className="empty-cta-btn" data-empty-action="preset-mini">Try Mini Sealer (₹249)</button>
            <button type="button" className="empty-cta-btn" data-empty-action="preset-ex1">Try Example 1</button>
          </div>
        </div>
      );
    }
    return getSegments(result, inputs).filter((segment) => segment.value > 0.004).map((segment) => (
      <span key={segment.label} className="legend-item"><span className="legend-dot" style={{ background: segment.color }} /><span>{segment.label}: <strong>{fmtINR(segment.value)}</strong> ({((segment.value / gross) * 100).toFixed(1)}%)</span></span>
    ));
  }
  return undefined;
}

export function bindPriceAnatomy(node: ReactNode, result: CalculationResult, inputs: CalculatorInputs): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const props = node.props;
  const replacement = props.id ? contentFor(props.id, result, inputs) : undefined;
  const children = replacement === undefined
    ? Children.map(props.children, (child) => bindPriceAnatomy(child, result, inputs))
    : replacement;
  return cloneElement(node as ReactElement<NodeProps>, { children });
}
