import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import type { calculate } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindCashflowBridge } from "./CashflowBridge";
import { fmtINR } from "@/domain/formatters";

type Props = { hidden?: boolean; result: ReturnType<typeof calculate> };
type Result = ReturnType<typeof calculate>;
type NodeProps = { id?: string; children?: ReactNode; className?: string; [key: string]: unknown };
type Row = { section?: string; label?: string; amount?: string; gst?: ReactNode; basis?: ReactNode; className?: string };

function breakdownRows(res: Result): { rows: Row[]; hidden: string[] } {
  const easy = res.inputs.fulfillmentChannel === "easy_ship";
  const promo = res.pricing.promotionDiscountIncGst > 0.004;
  const feeGstRate = res.inputs.amazonFeesGstPct / 100;
  const refPct = res.fees.referralFeePct ?? res.inputs.referralFeePct;
  const zone = easy && !res.sizeTier.isHeavy
    ? `Easy Ship Pan-India Flat @ ${Math.round(res.weights.chargeableWeightG)}g`
    : `${res.zoneWeights.label} @ ${Math.round(res.weights.chargeableWeightG)}g`;
  const closingLabel = res.inputs.closingFeeGroup === "manual" ? "Closing Fee (MANUAL)" : easy ? "Closing Fee (EASY SHIP)" : `Closing Fee (${res.inputs.closingFeeGroup.toUpperCase()})`;
  const hidden: string[] = [];
  const pos = (v: number) => v > 0.0001 ? `+${fmtINR(v)}` : fmtINR(v);
  const deduct = (v: number) => v > 0.0001 ? `-${fmtINR(v)}` : "₹0.00";
  const user = (label: string) => <span className="pill pill-user">{label}</span>;
  const amazon = (label: string) => <span className="pill pill-amazon">{label}</span>;
  const rows: Row[] = [
    { section: "A. Revenue (What You Earn ex-GST)" },
    { label: promo ? "Listing Price (incl. GST)" : "Selling Price (Customer Pays, incl. GST)", amount: pos(res.pricing.sellingPriceIncGst), gst: "—", basis: user("User Input") },
  ];
  if (promo) rows.push({ label: "Less: Promo / Coupon Discount (Seller-Funded)", amount: deduct(res.pricing.promotionDiscountIncGst), gst: "—", basis: <>{user("Price Discount")} Reduces buyer-paid price</> });
  rows.push(
    { label: `Less: Output GST (${res.inputs.salesGstPct}% — goes to Govt)`, amount: deduct(res.pricing.outputGst), gst: <span className="text-light-on-surface-variant">{fmtINR(res.pricing.outputGst)} owed</span>, basis: <>{<span className="pill pill-tax">Tax Rule</span>} Pass-through to Govt</> },
    { label: "A. Taxable Revenue (Your Sales ex-GST)", amount: fmtINR(res.pricing.taxablePrice), gst: "—", basis: promo ? `${fmtINR(res.pricing.buyerPaidPriceIncGst)} buyer-paid − ${fmtINR(res.pricing.outputGst)}` : `${fmtINR(res.pricing.sellingPriceIncGst)} − ${fmtINR(res.pricing.outputGst)}`, className: "row-subtotal" },
    { section: `B. Less: Amazon ${easy ? "Easy Ship" : "FBA"} Fees (${res.inputs.stepLevel[0]!.toUpperCase()}${res.inputs.stepLevel.slice(1)} STEP, ex-GST)` },
  );
  const feeRows: Row[] = [];
  if (res.fees.referralFee > 0.004) feeRows.push({ label: `Referral Fee (${refPct}% of buyer-paid price)`, amount: deduct(res.fees.referralFee), gst: fmtINR(res.fees.referralFee * feeGstRate), basis: <>{user("Category %")} Applied to buyer-paid price</> });
  else hidden.push(refPct === 0 ? "Referral (0%)" : "Referral Fee");
  if (res.fees.closingFee > 0.004) feeRows.push({ label: closingLabel, amount: deduct(res.fees.closingFee), gst: fmtINR(res.fees.closingFee * feeGstRate), basis: <>{amazon(easy ? "Easy Ship" : "Amazon Rate")} {easy ? "Tiered (₹2/₹23/₹48/₹79)" : `Tiered by ${promo ? "buyer-paid price" : "selling price"}`}</> });
  else hidden.push("Closing Fee");
  if (!easy) {
    if (res.fees.pickAndPackFee > 0.004) feeRows.push({ label: `Pick & Pack Fee (${res.sizeTier.tierLabel})`, amount: deduct(res.fees.pickAndPackFee), gst: fmtINR(res.fees.pickAndPackFee * feeGstRate), basis: <>{amazon("Amazon Rate")} Billing wt {Math.round(res.weights.billingWeightG)}g</> });
    else hidden.push("Pick & Pack Fee");
  }
  if (res.fees.weightHandlingFee > 0.004) feeRows.push({ label: easy ? "Easy Ship Weight-Handling Fee" : "Weight-Handling / Outbound Shipping", amount: deduct(res.fees.weightHandlingFee), gst: fmtINR(res.fees.weightHandlingFee * feeGstRate), basis: <>{amazon("Amazon Rate")} {zone}</> });
  else hidden.push("Weight-Handling Fee");
  if (!easy) {
    if (res.fees.storagePerUnitSold > 0.004) feeRows.push({ label: `FBA Storage Fee (₹${res.inputs.storageRatePerCuFtMonth}/ft³/mo)`, amount: deduct(res.fees.storagePerUnitSold), gst: fmtINR(res.fees.storagePerUnitSold * feeGstRate), basis: <>{amazon("Amazon Rate")} {res.fees.storageBasisLabel}</> });
    else hidden.push("FBA Storage");
  }
  rows.push(...feeRows);
  const bTotal = res.inputs.gstRegistered ? res.fees.amazonFeesExGst : res.fees.amazonFeesExGst + res.fees.amazonFeesGst;
  rows.push({ label: "B. Total Amazon Fees", amount: deduct(bTotal), gst: res.inputs.gstRegistered ? <>{fmtINR(res.fees.amazonFeesGst)} ITC</> : <span className="text-light-on-surface-variant">Incl. in cost</span>, basis: res.inputs.gstRegistered ? "Sum of active Amazon fees" : `Active fees (${fmtINR(res.fees.amazonFeesExGst)}) + ${fmtINR(res.fees.amazonFeesGst)} GST`, className: "row-subtotal" });
  rows.push({ section: "C. Less: Your Product, Packing & Ad Costs" });
  const sellerRows: Row[] = [];
  const sellerLabels: string[] = [];
  if (res.costs.productCostExGst > 0.004) { sellerLabels.push("Product"); sellerRows.push({ label: "Product Purchase Cost (ex-GST)", amount: deduct(res.costs.productCostExGst), gst: fmtINR(res.costs.purchaseGst), basis: <>{user("User Input")} Purchase GST {res.inputs.purchaseGstPct}%</> }); } else hidden.push("Product Cost");
  if (res.costs.packingCostExGst > 0.004) { sellerLabels.push("Packing"); sellerRows.push({ label: "Packing & Prep Cost (ex-GST)", amount: deduct(res.costs.packingCostExGst), gst: fmtINR(res.costs.packingGst), basis: <>{user("User Input")} Packing GST {res.inputs.packingGstPct}%</> }); } else hidden.push("Packing Cost");
  if (!easy) { if (res.costs.inboundPerUnit > 0.004) { sellerLabels.push("Inbound"); sellerRows.push({ label: "Inbound Freight to FC (ex-GST)", amount: deduct(res.costs.inboundPerUnit), gst: fmtINR(res.costs.inboundGst), basis: <>{user("User Input")} Shipment cost / units</> }); } else hidden.push("Inbound Freight"); }
  if (res.costs.adSpendExGst > 0.004) {
    sellerLabels.push("Ads"); const t = res.inputs.adSpendType; const v = res.inputs.adSpendValue;
    const basis = t === "daily" ? <>{user("Daily")} {fmtINR(v)}/day × 30 ÷ {res.inputs.unitsSoldPerMonth} units</> : t === "weekly" ? <>{user("Weekly")} {fmtINR(v)}/wk ÷ {res.inputs.unitsSoldPerMonth} units/mo</> : t === "monthly" ? <>{user("Monthly")} {fmtINR(v)}/mo ÷ {res.inputs.unitsSoldPerMonth} units</> : t === "percent" ? user(`${v}% of ${promo ? "buyer-paid" : "price"}`) : user("User Input");
    sellerRows.push({ label: "Ad Spend per Sale (ex-GST)", amount: deduct(res.costs.adSpendExGst), gst: fmtINR(res.costs.adSpendGst), basis });
  } else hidden.push("Ad Spend");
  rows.push(...sellerRows);
  const sellerBase = res.costs.productCostExGst + res.costs.packingCostExGst + res.costs.inboundPerUnit + res.costs.adSpendExGst;
  const sellerGst = res.costs.purchaseGst + res.costs.packingGst + res.costs.inboundGst + res.costs.adSpendGst;
  const cTotal = res.inputs.gstRegistered ? sellerBase : sellerBase + sellerGst;
  rows.push({ label: "C. Total Seller Costs", amount: deduct(cTotal), gst: res.inputs.gstRegistered ? <>{fmtINR(sellerGst)} ITC</> : <span className="text-light-on-surface-variant">Incl. in cost</span>, basis: sellerLabels.length ? `${sellerLabels.join(" + ")}${res.inputs.gstRegistered ? "" : " + GST"}` : "No seller costs entered", className: "row-subtotal" });
  const profit = res.profitability.profitPerRetainedSale;
  rows.push(
    { label: "Total Deductions (B + C)", amount: deduct(bTotal + cTotal), gst: res.inputs.gstRegistered ? <>{fmtINR(res.costs.totalInputGst)} ITC</> : <>Incl. {fmtINR(res.costs.totalInputGst)} GST</>, basis: `Amazon (${deduct(bTotal)}) + Seller (${deduct(cTotal)})`, className: "row-total" },
    { label: "Net Profit per Retained Sale (A − B − C)", amount: fmtINR(profit), gst: res.inputs.gstRegistered ? <>Net GST: {fmtINR(res.taxes.netGstPayable)}</> : <>Output GST: {fmtINR(res.pricing.outputGst)}</>, basis: `${fmtINR(res.pricing.taxablePrice)} − ${fmtINR(res.costs.totalCostPerUnit)} = ${fmtINR(profit)}`, className: profit >= 0 ? "row-profit" : "row-loss" },
  );
  if (easy) hidden.push("Easy Ship N/A (Pick & Pack, Storage, Inbound)");
  return { rows, hidden };
}

function bindBreakdown(node: ReactNode, result: Result): ReactNode {
  if (!isValidElement<NodeProps>(node)) return node;
  const props = node.props;
  if (props.id === "itcModePill") return cloneElement(node as ReactElement<NodeProps>, { children: result.inputs.gstRegistered ? "ITC Claimed" : "Non-GST (ITC Added to Cost)" });
  if (props.id === "breakdownBody") {
    if (result.pricing.sellingPriceIncGst <= 0) return cloneElement(node as ReactElement<NodeProps>, { children: <tr><td colSpan={4} className="empty-cell">Enter a selling price above ₹0 to view the A − B − C profit waterfall.</td></tr> });
    const { rows } = breakdownRows(result);
    return cloneElement(node as ReactElement<NodeProps>, { children: rows.map((row, index) => row.section
      ? <tr key={`section-${index}`} className="row-section"><td colSpan={4}>{row.section}</td></tr>
      : <tr key={row.label} className={row.className ?? ""}><td>{row.label}</td><td className="num">{row.amount}</td><td className="num">{row.gst}</td><td>{row.basis}</td></tr>) });
  }
  if (props.id === "breakdownHiddenZeroNote") {
    const classes = (props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
    if (result.pricing.sellingPriceIncGst <= 0) return cloneElement(node as ReactElement<NodeProps>, { className: [...classes, "hidden"].join(" "), children: "" });
    const { hidden } = breakdownRows(result);
    if (!hidden.length) classes.push("hidden");
    return cloneElement(node as ReactElement<NodeProps>, { className: classes.join(" "), children: hidden.length ? `₹0.00 items hidden: ${hidden.join(", ")}.` : "" });
  }
  return cloneElement(node as ReactElement<NodeProps>, { children: Children.map(props.children, (child) => bindBreakdown(child, result)) });
}

export function UnitBreakdownTab({ hidden = false, result }: Props) {
  const panel = legacyElements.breakdown as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  return <div className="contents">{bindCashflowBridge(bindBreakdown(base, result), result)}</div>;
}
