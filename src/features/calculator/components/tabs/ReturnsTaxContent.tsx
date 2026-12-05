import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fmtINR } from "@/domain/formatters";
import type { calculate } from "@/domain/calculator";

type Result = ReturnType<typeof calculate>;
type NodeProps = { id?: string; className?: string; children?: ReactNode; [key: string]: unknown };
type Replacement = { children: ReactNode; className?: string };

function infoTip(title: string, body: string, label: string) {
  return (
    <button type="button" className="info-tip" data-tip-title={title} data-tip={body} aria-label={label} aria-expanded="false">i</button>
  );
}

function replaceContent(node: ReactNode, replacements: Record<string, Replacement>): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const replacement = node.props.id ? replacements[node.props.id] : undefined;
  if (replacement) {
    const props: Partial<NodeProps> = { children: replacement.children };
    if (replacement.className !== undefined) props.className = replacement.className;
    return cloneElement(node as ReactElement<NodeProps>, props);
  }
  return cloneElement(node as ReactElement<NodeProps>, {
    children: Children.map(node.props.children, (child) => replaceContent(child, replacements)),
  });
}

export function bindReturnsContent(node: ReactNode, result: Result): ReactNode {
  const rm = result.returnsModel;
  const easyShip = result.inputs.fulfillmentChannel === "easy_ship";
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  const nonReimbursedCoreFees = result.fees.closingFee + result.fees.pickAndPackFee
    + result.fees.weightHandlingFee + result.fees.storagePerUnitSold;
  const totalAmazonReturnInclGst = rm.nonReimbursedReturnAmazonFeesExGst + rm.nonReimbursedReturnAmazonFeesGst;
  const rtoLossDesc = easyShip
    ? result.costs.adSpendExGst > 0 ? "Packing + Ads lost" : "Packing lost"
    : result.costs.adSpendExGst > 0 ? "Inbound + Ads lost" : "Inbound lost";
  const feeGstMultiplier = result.inputs.gstRegistered ? 1 : 1 + result.inputs.amazonFeesGstPct / 100;
  const packGstFactor = result.inputs.gstRegistered ? 1 : 1 + result.inputs.packingGstPct / 100;
  const prodGstFactor = result.inputs.gstRegistered ? 1 : 1 + result.inputs.purchaseGstPct / 100;
  const sellableTip = `Referral (${fmtINR(rm.reimbursedReturnFeesExGst)}) is reimbursed, but Amazon retains Closing + Shipping${easyShip ? "" : " + P&P + Storage"} (${fmtINR(nonReimbursedCoreFees * feeGstMultiplier)}) and charges Refund Fee (${fmtINR(rm.refundAdminFee * feeGstMultiplier)}). Plus your packing (${fmtINR(result.costs.packingCostExGst * packGstFactor)})${result.inputs.repackCostPerReturn > 0 ? ` + repack (${fmtINR(result.inputs.repackCostPerReturn)})` : ""}${result.costs.adSpendExGst > 0 ? ` + ads (${fmtINR(result.costs.adSpendExGst)})` : ""}.`;
  const damagedTip = `Same fee & packing loss as a sellable return (${fmtINR(rm.profitSellableReturn)}), PLUS your product cost (${fmtINR(result.costs.productCostExGst * prodGstFactor)}) written off. Easy Ship damaged/swapped returns may qualify for SAFE-T claims.`;
  const noReturnTip = `Customer refunded without returning the item: product cost (${fmtINR(result.costs.productCostExGst * prodGstFactor)}) + non-reimbursed Amazon fees are lost (no repack cost incurred).`;
  const rtoTip = `Amazon reimburses 100% of Referral, Closing, Forward Shipping & Pick & Pack (${fmtINR(rm.reimbursedRtoFeesExGst)}) with ₹0 refund fee. You only lose ${easyShip ? "outer packing" : "inbound freight"}${result.costs.adSpendExGst > 0 ? " + ad spend" : ""}.`;
  const averageParts: string[] = [];
  if (rm.sellableFraction > 0) averageParts.push(`${Math.round(rm.sellableFraction * 100)}% × (${fmtINR(rm.profitSellableReturn)})`);
  if (rm.unsellableFraction > 0) averageParts.push(`${Math.round(rm.unsellableFraction * 100)}% × (${fmtINR(rm.profitUnsellableReturn)})`);
  if (rm.refundNoReturnFraction > 0) averageParts.push(`${Math.round(rm.refundNoReturnFraction * 100)}% × (${fmtINR(rm.profitRefundNoReturn)})`);
  const averageTip = `Weighted average across return outcomes: ${averageParts.join(" + ")} = ${fmtINR(rm.expectedReturnOutcomeProfit)}.`;
  const dragTip = `Average profit reduction per placed order caused by ${result.inputs.rtoRatePct}% RTO and ${result.inputs.customerReturnRatePct}% customer returns (${fmtINR(result.profitability.profitPerRetainedSale)} kept profit − ${fmtINR(rm.expectedProfitPerOrder)} expected profit).`;
  const refundLabels: Record<string, string> = {
    general: "Customer Return: Refund Fee (General · G21531)",
    apparel_shoes: "Customer Return: Refund Fee (Apparel & Shoes · G21531)",
    legacy20pct: "Customer Return: Refund Admin Fee (min ₹300, 20% ref)",
    manual: "Customer Return: Refund Fee (Manual)",
  };
  const refundLabel = refundLabels[result.inputs.refundFeeMode] ?? "Customer Return: Refund Fee";
  const retained = result.profitability.profitPerRetainedSale;
  const showWipeout = retained > 0.01 && rm.profitSellableReturn < -0.01;
  const wipeoutContent = showWipeout ? (
    hasReturns
      ? <><strong>Impact:</strong> 1 sellable return wipes out <strong>{(Math.abs(rm.profitSellableReturn) / retained).toFixed(1)}</strong> good orders (1 damaged wipes out <strong>{(Math.abs(rm.profitUnsellableReturn) / retained).toFixed(1)}</strong>) — average profit drops from <strong>{fmtINR(retained)}</strong> → <strong>{fmtINR(rm.expectedProfitPerOrder)}/order</strong>.</>
      : <><strong>Rule of thumb:</strong> At your current profit ({fmtINR(retained)}), 1 sellable return wipes out <strong>{(Math.abs(rm.profitSellableReturn) / retained).toFixed(1)}</strong> good orders (1 damaged wipes out <strong>{(Math.abs(rm.profitUnsellableReturn) / retained).toFixed(1)}</strong>).</>
  ) : null;
  const formula = `E[Profit] = (1 - ${rm.rtoRate.toFixed(2)}) × [(1 - ${rm.customerReturnRate.toFixed(2)})×(${result.profitability.profitPerRetainedSale.toFixed(2)}) + ${rm.customerReturnRate.toFixed(2)}×(${rm.expectedReturnOutcomeProfit.toFixed(2)})] + ${rm.rtoRate.toFixed(2)}×(${rm.profitRtoOrder.toFixed(2)}) `;

  const breakdown = <>
    <div className="kv-row"><span className="kv-label-with-tip">Per Sellable Return ({Math.round(rm.sellableFraction * 100)}%) {infoTip(`Sellable Return (${fmtINR(rm.profitSellableReturn)})`, sellableTip, "Sellable return breakdown")}</span><strong className={rm.profitSellableReturn < 0 ? "text-loss" : ""}>{fmtINR(rm.profitSellableReturn)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">Per Damaged Return ({Math.round(rm.unsellableFraction * 100)}%) {infoTip(`Damaged Return (${fmtINR(rm.profitUnsellableReturn)})`, damagedTip, "Damaged return breakdown")}</span><strong className={rm.profitUnsellableReturn < 0 ? "text-loss" : ""}>{fmtINR(rm.profitUnsellableReturn)}</strong></div>
    {rm.refundNoReturnFraction > 0 && <div className="kv-row"><span className="kv-label-with-tip">Per No-Return Refund ({Math.round(rm.refundNoReturnFraction * 100)}%) {infoTip(`No-Return Refund (${fmtINR(rm.profitRefundNoReturn)})`, noReturnTip, "No-return refund breakdown")}</span><strong className={rm.profitRefundNoReturn < 0 ? "text-loss" : ""}>{fmtINR(rm.profitRefundNoReturn)}</strong></div>}
    <div className="kv-row"><span className="kv-label-with-tip">Per RTO Order ({rtoLossDesc}) {infoTip(`RTO Order (${fmtINR(rm.profitRtoOrder)})`, rtoTip, "RTO breakdown")}</span><strong className={rm.profitRtoOrder < 0 ? "text-loss" : ""}>{fmtINR(rm.profitRtoOrder)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">Avg. Loss per Customer Return {infoTip("Weighted Avg. Loss per Return", averageTip, "Average customer return loss breakdown")}</span><strong className={rm.expectedReturnOutcomeProfit < 0 ? "text-loss" : ""}>{fmtINR(rm.expectedReturnOutcomeProfit)}</strong></div>
    <div className="kv-row kv-row-strong"><span className="kv-label-with-tip">Profit Lost to RTO &amp; Returns {infoTip("Profit Lost to RTO & Returns", dragTip, "Profit lost to RTO and returns explanation")}</span><strong className={rm.expectedReturnDragPerOrder > 0.004 ? "text-loss" : ""}>{rm.expectedReturnDragPerOrder > 0.004 ? `-${fmtINR(rm.expectedReturnDragPerOrder)}` : "₹0.00"}</strong></div>
  </>;
  const feeDetails = <>
    <div className="kv-row"><span>RTO Fee Reimbursement (100% · G202123990)</span><strong className="text-profit">{fmtINR(rm.reimbursedRtoFeesExGst)} (₹0 fee)</strong></div>
    <div className="kv-row"><span>Customer Return: Reimbursed Referral (100%)</span><strong className="text-profit">{fmtINR(rm.reimbursedReturnFeesExGst)}</strong></div>
    <div className="kv-row"><span>{refundLabel}</span><strong>{fmtINR(rm.refundAdminFee)}</strong></div>
    <div className="kv-row"><span>{easyShip ? "Retained Closing + Easy Ship WHF" : "Retained Closing + WHF + P&P + Storage"}</span><strong>{fmtINR(nonReimbursedCoreFees)}</strong></div>
    <div className="kv-row"><span>Reverse Shipping Fee (G201726020)</span><strong>₹0.00 (Waived)</strong></div>
    <div className="kv-row"><span>Total Amazon Return Charge (ex-GST / incl. {result.inputs.amazonFeesGstPct}%)</span><strong>{fmtINR(rm.nonReimbursedReturnAmazonFeesExGst)} / {fmtINR(totalAmazonReturnInclGst)}</strong></div>
  </>;
  const replacements: Record<string, Replacement> = {
    returnsBreakdownContent: { children: breakdown },
    returnsWipeoutNote: { children: wipeoutContent, className: showWipeout ? "returns-insight-box" : "returns-insight-box hidden" },
    returnsFeeDetailsContent: { children: feeDetails },
    returnsFormulaBox: { children: <>{formula}<span className="formula-nowrap">= {fmtINR(rm.expectedProfitPerOrder)}</span></> },
  };
  return replaceContent(node, replacements);
}

function taxContent(result: Result) {
  const tx = result.taxes;
  const rm = result.returnsModel;
  const outputGstTip = `${result.inputs.salesGstPct}% GST included in the ${fmtINR(result.pricing.buyerPaidPriceIncGst)} buyer-paid price (Taxable value: ${fmtINR(result.pricing.taxablePrice)}). You collect and remit this to the govt.`;
  const itcTip = result.inputs.gstRegistered
    ? `Input GST you can claim back in GSTR-3B: Product (${fmtINR(result.costs.purchaseGst)}) + Packing (${fmtINR(result.costs.packingGst)}) + Inbound (${fmtINR(result.costs.inboundGst)}) + Ads (${fmtINR(result.costs.adSpendGst)}) + Amazon Fees (${fmtINR(result.fees.amazonFeesGst)}).`
    : `GST registration is turned OFF — you cannot claim ITC (${fmtINR(result.costs.totalInputGst)}), so it is absorbed into your unit cost.`;
  const netGstTip = `Output GST (${fmtINR(tx.outputGst)}) minus Recoverable ITC (${fmtINR(tx.recoverableItc)}) = net GST liability before TCS cash ledger credit.`;
  const afterTcs = tx.netGstPayable - tx.tcsWithheld;
  const gstr3bCashTip = `Net GST Liability (${fmtINR(tx.netGstPayable)}) minus TCS already deposited into your GST Cash Ledger (${fmtINR(tx.tcsWithheld)}) = cash payable via GSTR-3B (matches Unit Breakdown Cashflow Bridge).`;
  const tcsTip = `Sec. 52 CGST (GL2PXU78SUSYQEE3): ${result.inputs.tcsRatePct}% of taxable sales (${fmtINR(result.pricing.taxablePrice)}), deposited by Amazon into your GST Electronic Cash Ledger — NOT a business expense. Reversed on customer returns & RTO.`;
  const tdsTip = `Sec. 194-O (GAAW3G7TSX4XYWAF): ${result.inputs.tdsRatePct}% on gross sales ex-GST (0% if set to 0 / exempt ≤₹5L FY for resident Ind/HUF; 5% without PAN). Not reversed on customer returns — claimed via Form 26AS / ITR.`;
  const keptPayoutTip = `Cash Amazon transfers to your bank for 1 delivered & kept order: ${fmtINR(result.pricing.buyerPaidPriceIncGst)} − Fees & GST (${fmtINR(result.fees.amazonFeesExGst + result.fees.amazonFeesGst)}) − TCS (${fmtINR(tx.tcsWithheld)}) − TDS (${fmtINR(tx.tdsWithheld)}).`;
  const expPayoutTip = `Average cash deposited per placed order (${fmtINR(rm.expectedBankPayoutPerOrder)}): the drop from ${fmtINR(result.profitability.bankPayoutRetained)} → ${fmtINR(rm.expectedBankPayoutPerOrder)} is driven by RTOs (₹0 payout) and return fee chargebacks on customer returns, not extra tax.`;
  const gstr3bValue = afterTcs >= -0.004
    ? fmtINR(Math.max(0, afterTcs))
    : `₹0.00 (${fmtINR(result.costs.totalInputGst + tx.tcsWithheld - tx.outputGst)} credit retained)`;
  const gstr3bRow = result.inputs.gstRegistered && tx.tcsWithheld > 0.004
    ? <div className="kv-row kv-row-strong"><span className="kv-label-with-tip">Est. Cash Paid in GSTR-3B (after TCS credit) {infoTip("GSTR-3B Cash Paid", gstr3bCashTip, "GSTR-3B cash paid info")}</span><strong>{gstr3bValue}</strong></div>
    : null;
  const taxGst = <>
    <div className="kv-row"><span className="kv-label-with-tip">Output GST Collected ({result.inputs.salesGstPct}%) {infoTip("Output GST Collected", outputGstTip, "Output GST info")}</span><strong>{fmtINR(tx.outputGst)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">Recoverable Input GST (ITC) {infoTip("Input Tax Credit (ITC)", itcTip, "ITC info")}</span><strong>{fmtINR(tx.recoverableItc)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">Net GST Liability (before TCS credit) {infoTip("Net GST Liability", netGstTip, "Net GST info")}</span><strong>{fmtINR(tx.netGstPayable)}</strong></div>
    {gstr3bRow}
  </>;
  const settlement = <>
    <div className="kv-row"><span className="kv-label-with-tip">TCS Withheld (Sec. 52 · {result.inputs.tcsRatePct}%) {infoTip("TCS (Sec. 52 CGST)", tcsTip, "TCS info")}</span><strong>{fmtINR(tx.tcsWithheld)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">TDS Withheld (Sec. 194-O · {result.inputs.tdsRatePct}%) {infoTip("TDS u/s 194-O", tdsTip, "TDS 194-O info")}</span><strong>{fmtINR(tx.tdsWithheld)}</strong></div>
    <div className="kv-row"><span className="kv-label-with-tip">Bank Payout (1 Kept Order) {infoTip("Bank Payout (1 Kept Order)", keptPayoutTip, "Kept bank payout info")}</span><strong>{fmtINR(result.profitability.bankPayoutRetained)}</strong></div>
    <div className="kv-row kv-row-strong"><span className="kv-label-with-tip">Avg. Bank Payout / Order (incl. RTO &amp; Returns) {infoTip("Avg. Bank Payout / Order", expPayoutTip, "Expected payout info")}</span><strong>{fmtINR(rm.expectedBankPayoutPerOrder)}</strong></div>
  </>;
  const exempt = result.inputs.salesGstPct === 0 && result.inputs.gstRegistered
    ? <> <strong>Sec. 17(2) CGST:</strong> On 0% GST (exempt) supplies, ITC on Amazon fees &amp; inputs is generally not claimable unless you also have taxable supplies.</>
    : null;
  const note = <><strong>Note:</strong> TCS ({result.inputs.tcsRatePct}%) &amp; TDS ({result.inputs.tdsRatePct}%) are tax credits (GST Cash Ledger / Form 26AS) — <em>not</em> business expenses. TDS 194-O is not reversed on customer returns.{exempt}</>;
  return { taxGst, settlement, note };
}

export function bindTaxContent(node: ReactNode, result: Result): ReactNode {
  const content = taxContent(result);
  return replaceContent(node, {
    taxRegModePill: { children: result.inputs.gstRegistered ? "GST-Registered (ITC)" : "Non-GST (No ITC)" },
    taxGstContent: { children: content.taxGst },
    taxSettlementContent: { children: content.settlement },
    taxSummaryNote: { children: content.note },
  });
}
