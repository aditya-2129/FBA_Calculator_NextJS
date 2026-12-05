import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { calculate } from "@/domain/calculator";
import { fmtINR } from "@/domain/formatters";

type Result = ReturnType<typeof calculate>;
type NodeProps = { id?: string; children?: ReactNode; [key: string]: unknown };

function rows(result: Result): ReactNode {
  if (result.pricing.sellingPriceIncGst <= 0) {
    return <tr><td colSpan={3} className="empty-cell">Enter a selling price above ₹0 to view the Customer → Bank → Pocket cashflow bridge.</td></tr>;
  }
  const feesAndTax = result.fees.amazonFeesExGst + result.fees.amazonFeesGst;
  const tcs = result.taxes.tcsWithheld;
  const tds = result.taxes.tdsWithheld;
  const deductions = feesAndTax + tcs + tds;
  const sellerBase = result.costs.productCostExGst + result.costs.packingCostExGst + result.costs.inboundPerUnit + result.costs.adSpendExGst;
  const sellerGst = result.costs.purchaseGst + result.costs.packingGst + result.costs.inboundGst + result.costs.adSpendGst;
  const sellerCashOut = sellerBase + sellerGst;
  const amazonParts = [`Fees ${fmtINR(result.fees.amazonFeesExGst)}`, `GST ${fmtINR(result.fees.amazonFeesGst)}`];
  if (tcs > 0.004) amazonParts.push(`TCS ${fmtINR(tcs)}`);
  if (tds > 0.004) amazonParts.push(`TDS ${fmtINR(tds)}`);
  const sellerParts: string[] = [];
  if (result.costs.productCostExGst > 0.004) sellerParts.push("Supplier");
  if (result.costs.packingCostExGst > 0.004) sellerParts.push("Packing");
  if (result.costs.inboundPerUnit > 0.004) sellerParts.push("Inbound");
  if (result.costs.adSpendExGst > 0.004) sellerParts.push("Ads");
  const rowsData: { label: string; amount: string; amountClass?: string; detail: string; rowClass?: string }[] = [
    {
      label: "Step 1 — Customer Pays Amazon",
      amount: fmtINR(result.pricing.buyerPaidPriceIncGst),
      detail: result.pricing.promotionDiscountIncGst > 0.004
        ? `Buyer-paid checkout price (incl. ${result.inputs.salesGstPct}% GST, after promo)`
        : `Checkout price collected by Amazon (incl. ${result.inputs.salesGstPct}% GST)`,
    },
    {
      label: `Step 2 — Amazon Deducts (Fees + ${result.inputs.amazonFeesGstPct}% GST${tcs > 0.004 || tds > 0.004 ? " + TCS/TDS" : ""})`,
      amount: deductions > 0.0001 ? `-${fmtINR(deductions)}` : "₹0.00",
      amountClass: "num-deduct",
      detail: amazonParts.join(" + "),
    },
    { label: "Step 3 — Lands in Your Bank Account (Amazon Payout)", amount: fmtINR(result.profitability.bankPayoutRetained), detail: "Matches Est. Amazon Payout card above", rowClass: "row-bank-payout" },
    {
      label: "Step 4 — You Pay Out (Supplier + Packing + Inbound + Ads, incl. GST)",
      amount: sellerCashOut > 0.0001 ? `-${fmtINR(sellerCashOut)}` : "₹0.00",
      amountClass: "num-deduct",
      detail: sellerParts.length ? `${sellerParts.join(" + ")} (${fmtINR(sellerBase)} + ${fmtINR(sellerGst)} input GST)` : "No direct seller cash outflows",
    },
  ];
  if (result.inputs.gstRegistered) {
    const netGst = result.pricing.outputGst - result.costs.totalInputGst - tcs;
    rowsData.push(netGst >= -0.004
      ? { label: "Step 5 — Net Tax Settled with Govt (GSTR-3B after ITC & TCS)", amount: netGst > 0.004 ? `-${fmtINR(netGst)}` : "₹0.00", amountClass: "num-deduct", detail: `Output ${fmtINR(result.pricing.outputGst)} − ITC ${fmtINR(result.costs.totalInputGst)} − TCS ${fmtINR(tcs)}` }
      : { label: "Step 5 — Net GST / TCS Credit Retained (GSTR-3B)", amount: `+${fmtINR(-netGst)}`, amountClass: "num-credit", detail: `ITC ${fmtINR(result.costs.totalInputGst)} + TCS ${fmtINR(tcs)} exceeds Output ${fmtINR(result.pricing.outputGst)}` });
  } else {
    if (result.pricing.outputGst > 0.004) rowsData.push({ label: "Step 5 — Output GST Paid to Govt (Non-ITC)", amount: `-${fmtINR(result.pricing.outputGst)}`, amountClass: "num-deduct", detail: `Output GST (${result.inputs.salesGstPct}%) without ITC offset` });
    if (tcs > 0.004) rowsData.push({ label: `Step 5b — Add Back TCS Credit (Sec. 52 · ${result.inputs.tcsRatePct}%)`, amount: `+${fmtINR(tcs)}`, amountClass: "num-credit", detail: "Credited to GST Cash Ledger (reconciles Step 2 deduction)" });
    if (result.pricing.outputGst <= 0.004 && tcs <= 0.004) rowsData.push({ label: "Step 5 — Net Tax Settled with Govt", amount: "₹0.00", detail: "0% Output GST & 0% TCS" });
  }
  if (tds > 0.004) rowsData.push({ label: `Step 6 — Add Back TDS 194-O Credit (${result.inputs.tdsRatePct}%)`, amount: `+${fmtINR(tds)}`, amountClass: "num-credit", detail: "Claimed in ITR / Form 26AS (withheld in Step 2)" });
  const profit = result.profitability.profitPerRetainedSale;
  rowsData.push({ label: "= Final Net Profit Kept in Pocket", amount: fmtINR(profit), detail: "Matches Profit / Retained Sale card & table above", rowClass: profit >= 0 ? "row-profit" : "row-loss" });
  return rowsData.map((row) => (
    <tr key={row.label} className={row.rowClass ?? ""}>
      <td>{row.label}</td><td className={`num ${row.amountClass ?? ""}`}>{row.amount}</td><td>{row.detail}</td>
    </tr>
  ));
}

export function bindCashflowBridge(node: ReactNode, result: Result): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const props = node.props;
  if (props.id === "cashflowModePill") return cloneElement(node as ReactElement<NodeProps>, { children: result.inputs.gstRegistered ? "GST-Registered (ITC)" : "Non-GST (No ITC)" });
  if (props.id === "cashflowBridgeBody") return cloneElement(node as ReactElement<NodeProps>, { children: rows(result) });
  return cloneElement(node as ReactElement<NodeProps>, { children: Children.map(props.children, (child) => bindCashflowBridge(child, result)) });
}
