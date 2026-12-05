import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { calculate } from "@/domain/calculator";
import { fmtPct } from "@/domain/formatters";

type Result = ReturnType<typeof calculate>;
type NodeProps = { id?: string; children?: ReactNode; [key: string]: unknown };
type Slice = { label: string; pct: number; color: string; tip?: string };

function slices(result: Result): Slice[] {
  const returns = result.returnsModel;
  return [
    { label: "Kept", pct: (1 - returns.rtoRate) * (1 - returns.customerReturnRate) * 100, color: "var(--seg-profit)" },
    { label: "Returned", pct: (1 - returns.rtoRate) * returns.customerReturnRate * 100, color: "var(--seg-fees)", tip: "Delivered to customer and returned later. Referral is reimbursed, but Closing, Shipping & Refund Fee are charged." },
    { label: "RTO", pct: returns.rtoRate * 100, color: "var(--seg-cogs)", tip: "Undelivered / customer rejected before delivery. Amazon reimburses 100% of Referral, Closing, Shipping & Pick & Pack." },
  ];
}

function replace(node: ReactNode, result: Result): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const props = node.props;
  if (props.id === "returnsActivePill") {
    const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
    return cloneElement(node as ReactElement<NodeProps>, { children: hasReturns ? `${result.inputs.rtoRatePct}% RTO · ${result.inputs.customerReturnRatePct}% Return` : "0% Returns Configured" });
  }
  if (props.id === "returnsOutcomeBar") {
    const visible = slices(result).filter((slice) => slice.pct > 0.05);
    return cloneElement(node as ReactElement<NodeProps>, { children: visible.map((slice) => (
      <div key={slice.label} className="anatomy-seg" style={{ width: `${slice.pct.toFixed(2)}%`, background: slice.color }} title={`${slice.label}: ${slice.pct.toFixed(2)}%`} />
    )) });
  }
  if (props.id === "returnsOutcomeLegend") {
    return cloneElement(node as ReactElement<NodeProps>, { children: slices(result).map((slice) => {
      const deliveryNote = slice.label === "Returned" && result.inputs.rtoRatePct > 0 && result.inputs.customerReturnRatePct > 0
        ? ` (${result.inputs.customerReturnRatePct}% of delivered)`
        : "";
      return (
        <span key={slice.label} className="legend-item">
          <span className="legend-dot" style={{ background: slice.color }} />
          <span>{slice.label}: <strong>{fmtPct(slice.pct)}</strong>{deliveryNote}{slice.tip && <button type="button" className="info-tip" data-tip-title={`${slice.label} (${slice.pct.toFixed(2)}%)`} data-tip={slice.tip} aria-label={`${slice.label} info`} aria-expanded="false">i</button>}</span>
        </span>
      );
    }) });
  }
  return cloneElement(node as ReactElement<NodeProps>, { children: Children.map(props.children, (child) => replace(child, result)) });
}

export function bindReturnsOutcomes(node: ReactNode, result: Result): ReactNode {
  return replace(node, result);
}
