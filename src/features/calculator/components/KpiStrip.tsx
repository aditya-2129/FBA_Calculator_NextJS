import { calculate } from "@/domain/calculator";
import { fmtINR, fmtPct } from "@/domain/formatters";

type CalculationResult = ReturnType<typeof calculate>;

function toneClass(value: number) {
  if (value > 0.004) return "is-profit";
  if (value < -0.004) return "is-loss";
  return "";
}

function toneLabel(value: number, profitLabel: string) {
  if (value > 0.004) return profitLabel;
  if (value < -0.004) return "LOSS";
  return "BREAK-EVEN";
}

export function KpiStrip({ result }: { result: CalculationResult }) {
  const hasPrice = result.pricing.sellingPriceIncGst > 0;
  const hasReturns = result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0;
  const retained = result.profitability.profitPerRetainedSale;
  const expected = result.returnsModel.expectedProfitPerOrder;

  return (
    <div className="kpi-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
      <article className={`kpi-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm ${hasPrice ? toneClass(retained) : ""}`} id="kpiRetainedCard">
        <div className="kpi-top"><span className="kpi-label">Profit / Retained Sale</span><span className="status-badge" id="retainedStatusBadge">{hasPrice ? toneLabel(retained, "PROFIT") : "AWAITING PRICE"}</span></div>
        <div className="kpi-value font-headline text-headline-lg tabular-nums" id="kpiRetainedProfit">{hasPrice ? fmtINR(retained) : "—"}</div>
        <div className="kpi-sub font-body text-body-sm text-light-on-surface-variant tabular-nums">
          Margin (taxable): <strong id="kpiMarginTaxable">{hasPrice ? fmtPct(result.profitability.profitMarginPct) : "—"}</strong> · On price: <span id="kpiMarginGross">{hasPrice ? fmtPct(result.profitability.profitMarginOnGrossPct) : "—"}</span>
        </div>
      </article>

      <article className={`kpi-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm ${hasPrice ? toneClass(expected) : ""}`} id="kpiExpectedCard">
        <div className="kpi-top"><span className="kpi-label">Expected Profit / Order</span><span className="status-badge" id="expectedStatusBadge">{hasPrice ? toneLabel(expected, "AFTER RETURNS") : "AWAITING PRICE"}</span></div>
        <div className="kpi-value font-headline text-headline-lg tabular-nums" id="kpiExpectedProfit">{hasPrice ? fmtINR(expected) : "—"}</div>
        <div className="kpi-sub font-body text-body-sm text-light-on-surface-variant tabular-nums" id="kpiExpectedSub">
          {hasPrice
            ? hasReturns
              ? `RTO ${result.inputs.rtoRatePct}% · Returns ${result.inputs.customerReturnRatePct}% (Margin ${fmtPct(result.returnsModel.expectedMarginPct)})`
              : "No RTO/returns configured (equals retained sale)"
            : "Enter a selling price to calculate profit after returns"}
        </div>
      </article>

      <article className="kpi-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
        <div className="kpi-top"><span className="kpi-label">Return on Investment</span><span className="pill pill-neutral">Per Unit</span></div>
        <div className="kpi-value font-headline text-headline-lg tabular-nums" id="kpiRoi">{fmtPct(result.profitability.roiPct)}</div>
        <div className="kpi-sub font-body text-body-sm text-light-on-surface-variant tabular-nums" id="kpiRoiSub">
          {hasReturns ? <>Expected ROI: <strong>{fmtPct(result.returnsModel.expectedRoiPct)}</strong> · </> : null}
          Invested: <strong id="kpiInvestedCost">{fmtINR(result.costs.investedCost)}</strong>
        </div>
      </article>

      <article className="kpi-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
        <div className="kpi-top"><span className="kpi-label">Est. Amazon Payout</span><span className="pill pill-tax">Bank Deposit</span></div>
        <div className="kpi-value font-headline text-headline-lg tabular-nums" id="kpiBankPayout">{hasPrice ? fmtINR(result.profitability.bankPayoutRetained) : "—"}</div>
        <div className="kpi-sub font-body text-body-sm text-light-on-surface-variant tabular-nums">
          Net ex-Output GST: <strong id="kpiNetSettlement">{hasPrice ? fmtINR(result.profitability.netSettlementExOutputGst) : "—"}</strong>
        </div>
      </article>
    </div>
  );
}
