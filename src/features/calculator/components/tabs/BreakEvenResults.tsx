import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { calculate } from "@/domain/calculator";
import { fmtINR, fmtPct } from "@/domain/formatters";
import { analyzePricingRegime } from "@/domain/pricing-regime";

type Result = ReturnType<typeof calculate>;
type NodeProps = { id?: string; className?: string; children?: ReactNode; [key: string]: unknown };

function breakEvenNote(result: Result): string {
  const price = result.pricing.sellingPriceIncGst;
  if (price <= 0) return "Enter a selling price above ₹0 to calculate break-even pricing and sensitivity.";
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  let note: string;
  if (result.breakEven.achievable) {
    const retainedBreakEvenPrice = result.breakEven.sellingPriceIncGst ?? 0;
    if (!hasReturns) {
      const regime = analyzePricingRegime(result, "retained");
      if (regime.inDeadZone) {
        if (regime.lowerWindowMax !== null && regime.tierBe !== null) {
          note = `Fee-cliff dead zone: At ${fmtINR(price)}, you lose ${fmtINR(Math.abs(regime.curProfit))}/order because crossing the fee tier raised Amazon fees. To turn profitable, either price inside the lower-fee window (${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}) OR raise price to at least ${fmtINR(regime.tierBe)}.`;
        } else if (regime.lowerWindowMax !== null) {
          note = `Fee-cliff dead zone: At ${fmtINR(price)}, you lose ${fmtINR(Math.abs(regime.curProfit))}/order because crossing the fee tier raised Amazon fees, and post-cliff break-even is not achievable. Price inside the lower-fee window (${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}) to stay profitable.`;
        } else {
            note = `Your ${fmtINR(price)} price is ${fmtINR(price - retainedBreakEvenPrice)} above the first break-even (${fmtINR(retainedBreakEvenPrice)}), but currently unprofitable due to a fee tier jump.`;
        }
      } else if (regime.aboveCliffWithDeadZone) {
        note = `Your ${fmtINR(price)} price has a +${fmtINR(regime.trueDownwardBuffer)} downward buffer above the ${fmtINR(regime.tierBe)} current-tier break-even (a separate lower-fee profitable window also exists at ${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}).`;
      } else {
        const buffer = price - retainedBreakEvenPrice;
        note = buffer >= 0
          ? `Your ${fmtINR(price)} price is ${fmtINR(buffer)} above break-even (taxable: ${fmtINR(result.breakEven.taxablePrice)}).`
          : `Your ${fmtINR(price)} price is ${fmtINR(-buffer)} below break-even — raise price or cut costs to turn profitable.`;
      }
    } else {
      note = `Minimum customer price (incl. ${result.inputs.salesGstPct}% GST) to cover costs if delivered (taxable: ${fmtINR(result.breakEven.taxablePrice)}).`;
    }
  } else {
    note = "Percentage fees/ads exceed 100% of selling price.";
  }

  if (hasReturns && result.breakEvenAfterReturns) {
    const after = result.breakEvenAfterReturns;
    if (after.achievable) {
      const safePrice = after.sellingPriceIncGst ?? 0;
      const regime = analyzePricingRegime(result, "expected");
      if (regime.inDeadZone) {
        if (regime.lowerWindowMax !== null && regime.tierBe !== null) {
          note = `Fee-cliff dead zone: At ${fmtINR(price)}, you lose ${fmtINR(Math.abs(regime.curProfit))}/order because crossing the fee tier raised Amazon fees. To turn profitable, either price inside the lower-fee window (${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}) OR raise price to at least ${fmtINR(regime.tierBe)}.`;
        } else if (regime.lowerWindowMax !== null) {
          note = `Fee-cliff dead zone: At ${fmtINR(price)}, you lose ${fmtINR(Math.abs(regime.curProfit))}/order because crossing the fee tier raised Amazon fees, and post-cliff break-even is not achievable. Price inside the lower-fee window (${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}) to stay profitable.`;
        } else {
          note = `At ${fmtINR(price)}, you lose ${fmtINR(Math.abs(regime.curProfit))}/order after crossing a fee tier above ${fmtINR(safePrice)}.`;
        }
      } else if (regime.aboveCliffWithDeadZone) {
        note = `Your ${fmtINR(price)} price has a +${fmtINR(regime.trueDownwardBuffer)} downward buffer above the ${fmtINR(regime.tierBe)} current-tier break-even (a separate lower-fee profitable window also exists at ${fmtINR(regime.globalBe)}–${fmtINR(regime.lowerWindowMax)}).`;
      } else {
        const buffer = price - safePrice;
        note = buffer >= 0
          ? `Your ${fmtINR(price)} price has a +${fmtINR(buffer)} safety buffer above the ${fmtINR(safePrice)} break-even (including ${result.inputs.rtoRatePct}% RTO & ${result.inputs.customerReturnRatePct}% returns).`
          : `Your ${fmtINR(price)} price is ${fmtINR(-buffer)} below the ${fmtINR(safePrice)} break-even needed to absorb ${result.inputs.rtoRatePct}% RTO & ${result.inputs.customerReturnRatePct}% returns.`;
      }
    } else {
      note = `After-returns break-even is not achievable at ${result.inputs.rtoRatePct}% RTO & ${result.inputs.customerReturnRatePct}% returns.`;
    }
  }
  return note;
}

function sensitivityRows(result: Result): ReactNode {
  if (result.pricing.sellingPriceIncGst <= 0 || result.sensitivity.length === 0) {
    return <tr><td colSpan={6} className="empty-cell">Enter a selling price above ₹0 to view sensitivity scenarios.</td></tr>;
  }
  return result.sensitivity.map((row) => {
    const current = row.deltaPct === 0;
    const label = current ? <>Current <span className="pill pill-user">Active</span></> : `${row.deltaPct > 0 ? "+" : ""}${row.deltaPct}% price`;
    const referralChanged = row.referralFeePct !== result.fees.referralFeePct;
    return (
      <tr key={row.deltaPct} className={current ? "row-current" : ""}>
        <td>{label}</td>
        <td className="num">{fmtINR(row.sellingPriceIncGst)}{referralChanged && <span className="pill pill-amazon !text-[10px] !py-0 !px-1.5 ml-1">{row.referralFeePct}% ref</span>}</td>
        <td className={`num ${row.profitPerRetainedSale >= 0 ? "text-profit" : "text-loss"}`}>{fmtINR(row.profitPerRetainedSale)}</td>
        <td className={`num ${row.expectedProfitPerOrder >= 0 ? "text-profit" : "text-loss"}`}>{fmtINR(row.expectedProfitPerOrder)}</td>
        <td className="num">{fmtPct(row.marginPct)}</td>
        <td className="num">{fmtPct(row.roiPct)}</td>
      </tr>
    );
  });
}

function replace(node: ReactNode, result: Result): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const props = node.props;
  if (props.id === "breakEvenAfterReturnsPill") {
    const classes = (props.className ?? "").split(/\s+/).filter(Boolean).filter((name) => name !== "hidden");
    if (result.inputs.rtoRatePct <= 0 && result.inputs.customerReturnRatePct <= 0) classes.push("hidden");
    return cloneElement(node as ReactElement<NodeProps>, { className: classes.join(" "), children: "After Returns" });
  }
  if (props.id === "breakEvenPrice") {
    const text = result.pricing.sellingPriceIncGst <= 0 ? "—" : result.breakEven.achievable ? fmtINR(result.breakEven.sellingPriceIncGst) : "Not achievable";
    return cloneElement(node as ReactElement<NodeProps>, { children: text });
  }
  if (props.id === "breakEvenAfterReturnsPrice") {
    const after = result.breakEvenAfterReturns;
    const text = result.pricing.sellingPriceIncGst <= 0 ? "—" : after?.achievable ? fmtINR(after.sellingPriceIncGst) : "Not achievable";
    return cloneElement(node as ReactElement<NodeProps>, { children: text });
  }
  if (props.id === "breakEvenNote") return cloneElement(node as ReactElement<NodeProps>, { children: breakEvenNote(result) });
  if (props.id === "sensitivityBody") return cloneElement(node as ReactElement<NodeProps>, { children: sensitivityRows(result) });
  return cloneElement(node as ReactElement<NodeProps>, { children: Children.map(props.children, (child) => replace(child, result)) });
}

export function bindBreakEvenResults(node: ReactNode, result: Result): ReactNode {
  return replace(node, result);
}
