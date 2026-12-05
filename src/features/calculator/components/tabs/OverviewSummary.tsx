import { cloneElement, Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { calculate, compareChannels } from "@/domain/calculator";
import { fmtINR } from "@/domain/formatters";
import { analyzePricingRegime } from "@/domain/pricing-regime";

type CalculationResult = ReturnType<typeof calculate>;
type Comparison = ReturnType<typeof compareChannels>;
type NodeProps = { id?: string; className?: string; children?: ReactNode; [key: string]: unknown };

function profitRows(result: CalculationResult) {
  const inputs = result.inputs;
  const feeGst = inputs.gstRegistered ? 0 : result.fees.amazonFeesGst;
  const directCosts = result.costs.productCostExGst + result.costs.packingCostExGst + result.costs.inboundPerUnit;
  const directGst = inputs.gstRegistered ? 0 : result.costs.purchaseGst + result.costs.packingGst + result.costs.inboundGst;
  const ads = result.costs.adSpendExGst + (inputs.gstRegistered ? 0 : result.costs.adSpendGst);
  const retained = result.profitability.profitPerRetainedSale;
  const promo = result.pricing.promotionDiscountIncGst;
  return [
    { label: promo > 0.004 ? `Buyer-Paid Price (after ${fmtINR(promo)} promo)` : `Selling Price (incl. ${inputs.salesGstPct}% GST)`, value: result.pricing.buyerPaidPriceIncGst },
    { label: "Taxable Value (ex-GST)", value: result.pricing.taxablePrice },
    { label: `Amazon Fees (${inputs.fulfillmentChannel === "easy_ship" ? "Easy Ship" : "FBA"})`, value: result.fees.amazonFeesExGst + feeGst },
    { label: "Product, Prep & Inbound", value: directCosts + directGst },
    { label: "Ad Spend", value: ads },
    { label: "Net Profit / Retained Sale", value: retained, strong: true, className: retained >= 0 ? "text-profit" : "text-loss" },
  ];
}

function winnerBadge(comparison: Comparison) {
  const hasPrice = comparison.fba.pricing.sellingPriceIncGst > 0;
  const bothLose = hasPrice && comparison.fba.returnsModel.expectedProfitPerOrder < -0.004 && comparison.easyShip.returnsModel.expectedProfitPerOrder < -0.004;
  if (!hasPrice) return { className: "pill pill-neutral tabular-nums", text: "Enter price" };
  if (bothLose) {
    if (comparison.winner === "tie") return { className: "pill pill-warning tabular-nums", text: `Both lose ~${fmtINR(Math.abs(comparison.easyShip.returnsModel.expectedProfitPerOrder))}` };
    const shortName = comparison.winner === "easy_ship" ? "Easy Ship" : "FBA";
    return { className: "pill pill-warning tabular-nums", text: `${shortName} loses ${fmtINR(Math.abs(comparison.expectedDiff))} less` };
  }
  if (comparison.winner === "easy_ship") return { className: "pill pill-tax tabular-nums", text: `Easy Ship +${fmtINR(comparison.expectedDiff)}/order` };
  if (comparison.winner === "fba") return { className: "pill pill-amazon tabular-nums", text: `FBA +${fmtINR(-comparison.expectedDiff)}/order` };
  return { className: "pill pill-neutral tabular-nums", text: "Equal profit" };
}

function InfoTip({ title, tip, label }: { title: string; tip: string; label: string }) {
  return <button type="button" className="info-tip" data-tip-title={title} data-tip={tip} aria-label={label} aria-expanded="false">i</button>;
}

function decisionRows(result: CalculationResult, comparison: Comparison) {
  const hasPrice = result.pricing.sellingPriceIncGst > 0;
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  const isEasyShip = result.inputs.fulfillmentChannel === "easy_ship";
  const activeChannelLabel = isEasyShip ? "Easy Ship" : "FBA";
  const fbaExpected = comparison.fba.returnsModel.expectedProfitPerOrder;
  const easyShipExpected = comparison.easyShip.returnsModel.expectedProfitPerOrder;
  const retained = result.profitability.profitPerRetainedSale;
  const expected = result.returnsModel.expectedProfitPerOrder;
  const drag = result.returnsModel.expectedReturnDragPerOrder;
  const dragLabel = drag > 0.004 ? `-${fmtINR(drag)}` : "₹0.00";
  const breakEvenLabel = !hasPrice ? "—" : result.breakEven.achievable ? fmtINR(result.breakEven.sellingPriceIncGst) : "Not achievable";
  const safePriceLabel = !hasPrice ? "—" : result.breakEvenAfterReturns?.achievable ? fmtINR(result.breakEvenAfterReturns.sellingPriceIncGst) : "Not achievable";
  const activePill = <span className="pill pill-neutral !text-[10px] !py-0 !px-1.5 ml-1">Active</span>;
  const lowestTip = "Minimum selling price (incl. GST) to break even if 100% of orders are delivered and kept.";
  const safeTip = "Minimum selling price (incl. GST) to break even after absorbing your active RTO & customer return rates.";
  const dragTip = `Kept profit ${fmtINR(retained)} − Avg profit ${fmtINR(expected)} = ${dragLabel}/order`;
  const depositTip = "Average cash deposited to your bank per order placed (after RTOs and return fee deductions).";
  return (
    <>
      <div className="kv-subhead">Channel Profit Comparison (Avg. / Order)</div>
      <div className="kv-row"><span>If sold via FBA{!isEasyShip ? activePill : null}</span><strong className={fbaExpected >= 0 ? "text-profit" : "text-loss"}>{fmtINR(fbaExpected)}</strong></div>
      <div className="kv-row"><span>If sold via Easy Ship{isEasyShip ? activePill : null}</span><strong className={easyShipExpected >= 0 ? "text-profit" : "text-loss"}>{fmtINR(easyShipExpected)}</strong></div>
      <div className="kv-subhead">Minimum Safe Price &amp; Return Impact ({activeChannelLabel})</div>
      <div className="kv-row"><span className="kv-label-with-tip">Lowest Price (0% returns) <InfoTip title="Lowest Price (0% returns)" tip={lowestTip} label="Lowest price info" /></span><strong>{breakEvenLabel}</strong></div>
      {hasReturns && <div className="kv-row"><span className="kv-label-with-tip">Safe Price (incl. RTO &amp; returns) <InfoTip title="Safe Price (incl. RTO & returns)" tip={safeTip} label="Safe price info" /></span><strong>{safePriceLabel}</strong></div>}
      {hasReturns && <div className="kv-row"><span className="kv-label-with-tip">Profit Lost to RTO &amp; Returns <InfoTip title="Profit Lost to RTO & Returns" tip={dragTip} label="Profit lost to returns info" /></span><strong className={drag > 0.004 ? "text-loss" : ""}>{dragLabel}</strong></div>}
      <div className="kv-row"><span className="kv-label-with-tip">Avg. Bank Deposit / Order <InfoTip title="Avg. Bank Deposit / Order" tip={depositTip} label="Average bank deposit info" /></span><strong>{fmtINR(result.returnsModel.expectedBankPayoutPerOrder)}</strong></div>
    </>
  );
}

function monthlyProjection(result: CalculationResult) {
  const projection = result.monthlyProjection;
  if (!projection) return null;
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  const hasAds = projection.monthlyAdSpendTotal > 0;
  const ltsfTotal = result.fees.storageLongTermPerUnit * projection.unitsSold;
  const fourthSub = hasAds
    ? projection.monthlyStorageTotal > 0.004 ? `FBA Storage: ${fmtINR(projection.monthlyStorageTotal)}` : ""
    : ltsfTotal > 0.004 ? `Incl. ${fmtINR(ltsfTotal)} LTSF (>150d)` : "";
  const monthlyProfit = projection.expectedMonthlyProfit;
  return (
    <>
      <div className="monthly-stat">
        <span>{hasReturns ? "Placed Order Value (incl. GST)" : "Gross Revenue (incl. GST)"}</span>
        <strong>{fmtINR(projection.grossRevenue)}</strong>
        {hasReturns && <small className="monthly-stat-sub">Realized kept: {fmtINR(projection.realizedGrossRevenue)} ({Math.round(projection.keptUnits)} kept)</small>}
      </div>
      <div className="monthly-stat">
        <span>{hasReturns ? "Placed Taxable Value (ex-GST)" : "Taxable Sales (ex-GST)"}</span>
        <strong>{fmtINR(projection.taxableRevenue)}</strong>
        {hasReturns && <small className="monthly-stat-sub">Realized kept: {fmtINR(projection.realizedTaxableRevenue)}</small>}
      </div>
      <div className="monthly-stat">
        <span>{hasReturns ? "Est. Monthly Profit (After Returns)" : "Est. Monthly Profit"}</span>
        <strong className={monthlyProfit >= 0 ? "text-profit" : "text-loss"}>{fmtINR(monthlyProfit)}</strong>
        {hasReturns && <small className="monthly-stat-sub">If 100% kept: {fmtINR(projection.profitRetainedOnly)}</small>}
      </div>
      <div className="monthly-stat">
        <span>{hasAds ? "Est. Monthly Ad Spend (ex-GST)" : result.inputs.fulfillmentChannel === "easy_ship" ? "Est. Monthly Storage (Easy Ship)" : "Est. Monthly FBA Storage"}</span>
        <strong>{fmtINR(hasAds ? projection.monthlyAdSpendTotal : projection.monthlyStorageTotal)}</strong>
        {fourthSub && <small className="monthly-stat-sub">{fourthSub}</small>}
      </div>
    </>
  );
}

function profitTarget(result: CalculationResult): ReactNode {
  const target = result.profitTarget;
  if (!target?.active) return null;
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  if (!target.achievable) {
    const breakEven = hasReturns ? result.breakEvenAfterReturns : result.breakEven;
    let breakEvenNote: ReactNode;
    if (result.pricing.sellingPriceIncGst > 0) {
      const regime = analyzePricingRegime(result, hasReturns ? "expected" : "retained");
      if (regime.inDeadZone && regime.lowerWindowMax !== null) {
        breakEvenNote = regime.tierBe !== null
          ? <> Fee-cliff dead zone: lower price into the <strong>{fmtINR(regime.globalBe)}–{fmtINR(regime.lowerWindowMax)}</strong> lower-fee window OR raise price to at least <strong>{fmtINR(regime.tierBe)}</strong>.</>
          : <> Fee-cliff dead zone: lower price into the <strong>{fmtINR(regime.globalBe)}–{fmtINR(regime.lowerWindowMax)}</strong> lower-fee window (post-cliff break-even is not achievable).</>;
      } else {
        breakEvenNote = breakEven?.achievable
          ? <> Current {hasReturns ? "after-returns " : ""}break-even price: <strong>{fmtINR(breakEven.sellingPriceIncGst)}</strong>.</>
          : " Break-even price is not achievable with current percentage fees/return rates.";
      }
    } else {
      breakEvenNote = breakEven?.achievable
        ? <> Current {hasReturns ? "after-returns " : ""}break-even price: <strong>{fmtINR(breakEven.sellingPriceIncGst)}</strong>.</>
        : " Break-even price is not achievable with current percentage fees/return rates.";
    }
    const reason = result.pricing.sellingPriceIncGst <= 0
      ? <>Target cannot be achieved because the selling price is ₹0.00.{breakEvenNote}</>
      : result.pricing.buyerPaidPriceIncGst <= 0
        ? <>Target cannot be achieved because the post-promo buyer-paid price is ₹0.00.{breakEvenNote}</>
        : <>Target cannot be achieved at the current selling price ({fmtINR(result.pricing.sellingPriceIncGst)}) because profit per order is ≤ ₹0 ({fmtINR(target.unitContribution ?? result.returnsModel.expectedProfitPerOrder)}).{breakEvenNote}</>;
    return <div className="loss-bg"><strong className="text-loss">Target Not Achievable:</strong> {reason}</div>;
  }

  const retainedUnitsPerMonth = target.retainedUnitsPerMonth ?? 0;
  const ordersPerMonth = target.ordersPerMonth ?? 0;
  const ordersPerDay = target.ordersPerDay ?? 0;
  const ordersPerDayExact = target.ordersPerDayExact ?? 0;
  const retainedSub = hasReturns && target.retainedOnlyOrdersPerMonth !== null && target.retainedOnlyOrdersPerMonth < ordersPerMonth
    ? `${retainedUnitsPerMonth.toLocaleString("en-IN")} net kept sales (vs ${target.retainedOnlyOrdersPerMonth.toLocaleString("en-IN")} at 0% returns)`
    : `${retainedUnitsPerMonth.toLocaleString("en-IN")} net kept sales`;
  const costParts: string[] = [];
  if (result.costs.productCostExGst > 0) costParts.push("Product");
  if (result.costs.packingCostExGst > 0) costParts.push("prep");
  if (result.costs.inboundPerUnit > 0) costParts.push("inbound");
  if ((target.fixedMonthlyAdCost ?? 0) > 0 || result.costs.adSpendExGst > 0) costParts.push("ads");
  if (!result.inputs.gstRegistered && result.costs.investedCost > 0) costParts.push("input GST");
  const capitalDescription = costParts.length ? costParts.join(" + ") : "No upfront product/prep cost";
  return (
    <>
      <div className="monthly-stat"><span>Total Orders Needed / Month</span><strong className="text-profit">{ordersPerMonth.toLocaleString("en-IN")} orders</strong><small className="monthly-stat-sub">{retainedSub}</small></div>
      <div className="monthly-stat"><span>Daily Orders Needed</span><strong>{ordersPerDay.toLocaleString("en-IN")} / day</strong><small className="monthly-stat-sub">{ordersPerDayExact.toFixed(1)} / day exact (30-day mo)</small></div>
      <div className="monthly-stat"><span>Required Monthly Revenue</span><strong>{fmtINR(target.requiredGrossRevenue)}</strong><small className="monthly-stat-sub">Incl. {result.inputs.salesGstPct}% GST{result.pricing.promotionDiscountIncGst > 0 ? " (post-promo)" : ""}</small></div>
      <div className="monthly-stat"><span>Est. Monthly Capital Needed</span><strong>{fmtINR(target.requiredInvestment)}</strong><small className="monthly-stat-sub">{capitalDescription}</small></div>
    </>
  );
}

function liveFormulas(result: CalculationResult): ReactNode {
  const price = result.pricing;
  const weights = result.weights;
  const fees = result.fees;
  const easyShip = result.inputs.fulfillmentChannel === "easy_ship";
  const allowance = easyShip ? "0 g (Easy Ship: seller-packed)" : `${Math.round(weights.allowanceG)} g allowance`;
  const priceExpression = price.promotionDiscountIncGst > 0.004
    ? `(${price.sellingPriceIncGst.toFixed(2)} - ${price.promotionDiscountIncGst.toFixed(2)} promo = ${price.buyerPaidPriceIncGst.toFixed(2)})`
    : price.sellingPriceIncGst.toFixed(2);
  const lines = [
    `Taxable Price = ${priceExpression} / (1 + ${result.inputs.salesGstPct}/100) = ${fmtINR(price.taxablePrice)} (Output GST = ${fmtINR(price.outputGst)})`,
    `Volumetric Weight = (${result.inputs.lengthCm} × ${result.inputs.widthCm} × ${result.inputs.heightCm}) / 5000 = ${weights.volumetricWeightKg.toFixed(3)} kg (${Math.round(weights.volumetricWeightG)} g)`,
    `Chargeable Weight = ${weights.cappedBy2x ? "2× Cap " : ""}max(${Math.round(weights.volumetricWeightG)} g, ${Math.round(result.inputs.actualWeightG)} g) + ${allowance} = ${Math.round(weights.chargeableWeightG)} g [${result.sizeTier.tierLabel}]`,
    `${easyShip ? "Easy Ship" : "Amazon FBA"} Fees (ex-GST) = Ref(${fees.referralFee.toFixed(2)}) + Close(${fees.closingFee.toFixed(2)}) + P&P(${fees.pickAndPackFee.toFixed(2)}) + Ship(${fees.weightHandlingFee.toFixed(2)}) + Stor(${fees.storagePerUnitSold.toFixed(2)}) = ${fmtINR(fees.amazonFeesExGst)} (+${result.inputs.amazonFeesGstPct}% GST = ${fmtINR(fees.amazonFeesGst)})`,
    `Retained Profit = ${price.taxablePrice.toFixed(2)} - ${result.costs.totalCostPerUnit.toFixed(2)} = ${fmtINR(result.profitability.profitPerRetainedSale)}`,
  ];
  return lines.map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>);
}

function replacementFor(id: string, result: CalculationResult, comparison: Comparison): ReactNode | undefined {
  if (id === "overviewItcPill") return result.inputs.gstRegistered ? "ITC Claimed" : "Non-GST (ITC Lost)";
  if (id === "overviewDecisionSummary") return decisionRows(result, comparison);
  if (id === "monthlyUnitsBadge") {
    const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
    return `${result.inputs.unitsSoldPerMonth} ${hasReturns ? "orders/mo" : "units/mo"}`;
  }
  if (id === "monthlyContent") return monthlyProjection(result);
  if (id === "profitTargetBadge") {
    const target = result.profitTarget;
    if (!target?.active) return "";
    const amount = Number.isInteger(target.targetMonthlyProfit) ? `₹${target.targetMonthlyProfit.toLocaleString("en-IN")}` : fmtINR(target.targetMonthlyProfit);
    return `Target: ${amount}/mo`;
  }
  if (id === "profitTargetBasis") return result.profitTarget?.active ? result.profitTarget.basisLabel || "" : "";
  if (id === "profitTargetContent") return profitTarget(result);
  if (id === "liveFormulasBox") return liveFormulas(result);
  if (id === "overviewProfitSummary") {
    return profitRows(result).map((row) => (
      <div key={row.label} className={`kv-row${row.strong ? " kv-row-strong" : ""}`}>
        <span>{row.label}</span><strong className={row.className}>{fmtINR(row.value)}</strong>
      </div>
    ));
  }
  return undefined;
}

export function bindOverviewSummary(node: ReactNode, result: CalculationResult, comparison: Comparison): ReactNode {
  function bind(current: ReactNode): ReactNode {
    if (!isValidElement<NodeProps>(current)) return current;
    const props = current.props;
    if (props.id === "monthlyCard") {
      const classes = (props.className ?? "").split(/\s+/).filter(Boolean).filter((name) => name !== "hidden");
      if (!result.monthlyProjection) classes.push("hidden");
      const children = Children.map(props.children, bind);
      return cloneElement(current as ReactElement<NodeProps>, { className: classes.join(" "), children });
    }
    if (props.id === "profitTargetCard") {
      const classes = (props.className ?? "").split(/\s+/).filter(Boolean).filter((name) => name !== "hidden");
      if (!result.profitTarget?.active) classes.push("hidden");
      const children = Children.map(props.children, bind);
      return cloneElement(current as ReactElement<NodeProps>, { className: classes.join(" "), children });
    }
    if (props.id === "profitTargetContent") {
      const target = result.profitTarget;
      const className = !target?.active ? props.className : target.achievable ? "monthly-grid" : "";
      return cloneElement(current as ReactElement<NodeProps>, { className, children: target?.active ? profitTarget(result) : null });
    }
    if (props.id === "overviewWinnerBadge") {
      const badge = winnerBadge(comparison);
      return cloneElement(current as ReactElement<NodeProps>, { className: badge.className, children: badge.text });
    }
    const value = props.id ? replacementFor(props.id, result, comparison) : undefined;
    const children = value === undefined ? Children.map(props.children, bind) : value;
    return cloneElement(current as ReactElement<NodeProps>, { children });
  }
  return bind(node);
}
