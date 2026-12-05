import type { ReactNode } from "react";
import { compareChannels } from "@/domain/calculator";
import { fmtINR } from "@/domain/formatters";
import type { CalculatorInputs } from "@/domain/types";

type ChannelComparison = ReturnType<typeof compareChannels>;

type ComparisonRow =
  | { section: string }
  | {
      label: string;
      sub?: string;
      fba: string;
      es: string;
      verdict: ReactNode;
      fbaCls?: string;
      esCls?: string;
      rowCls?: string;
    };

type CompareTabProps = {
  inputs: CalculatorInputs;
  comparison: ChannelComparison;
  hidden?: boolean;
};

export function CompareTab({ inputs, comparison: cmp, hidden = false }: CompareTabProps) {
  const activeChannel = inputs.fulfillmentChannel === "easy_ship" ? "easy_ship" : "fba";
  const fbaColCls = activeChannel === "fba" ? "num col-active" : "num";
  const esColCls = activeChannel === "easy_ship" ? "num col-active" : "num";
  const hasPrice = cmp.fba.pricing.sellingPriceIncGst > 0;
  const hasReturns = inputs.rtoRatePct > 0 || inputs.customerReturnRatePct > 0;
  const fbaExpected = cmp.fba.returnsModel.expectedProfitPerOrder;
  const esExpected = cmp.easyShip.returnsModel.expectedProfitPerOrder;
  const bothLose = hasPrice && fbaExpected < -0.004 && esExpected < -0.004;
  const absDiff = Math.abs(cmp.expectedDiff);

  let winnerLabel = "Enter price to compare";
  let winnerClass = "pill pill-neutral tabular-nums";
  if (hasPrice && bothLose) {
    winnerClass = "pill pill-warning tabular-nums";
    winnerLabel = cmp.winner === "tie"
      ? `Equal loss (~${fmtINR(Math.abs(esExpected))})`
      : `Better option: ${cmp.winner === "easy_ship" ? "Easy Ship" : "FBA"} (loses ${fmtINR(absDiff)} less)`;
  } else if (hasPrice && cmp.winner === "easy_ship") {
    winnerClass = "pill pill-tax tabular-nums";
    winnerLabel = `Winner: Easy Ship (+${fmtINR(cmp.expectedDiff)} / order)`;
  } else if (hasPrice && cmp.winner === "fba") {
    winnerClass = "pill pill-amazon tabular-nums";
    winnerLabel = `Winner: FBA (+${fmtINR(-cmp.expectedDiff)} / order)`;
  } else if (hasPrice) {
    winnerLabel = "Equal expected profit";
  }

  function buildWhy(winner: string) {
    const reasons: string[] = [];
    const closeDiff = cmp.fba.fees.closingFee - cmp.easyShip.fees.closingFee;
    const shipDiff = cmp.fba.fees.weightHandlingFee - cmp.easyShip.fees.weightHandlingFee;
    const pnpStorDiff = cmp.fba.fees.pickAndPackFee + cmp.fba.fees.storagePerUnitSold
      - cmp.easyShip.fees.pickAndPackFee - cmp.easyShip.fees.storagePerUnitSold;

    if (winner === "easy_ship") {
      if (closeDiff > 0.004) reasons.push(`saves ${fmtINR(closeDiff)} on Closing Fee`);
      if (pnpStorDiff > 0.004) reasons.push(`saves ${fmtINR(pnpStorDiff)} on Pick & Pack + Storage`);
      if (shipDiff > 0.004) reasons.push(`saves ${fmtINR(shipDiff)} on Shipping`);
      if (cmp.fba.costs.inboundPerUnit > 0.004) reasons.push("₹0 FC Inbound");
    } else {
      if (shipDiff < -0.004) reasons.push(`saves ${fmtINR(-shipDiff)} on Shipping`);
      if (closeDiff < -0.004) reasons.push(`saves ${fmtINR(-closeDiff)} on Closing Fee`);
    }
    return reasons.length ? ` — ${reasons.slice(0, 2).join(" and ")}` : "";
  }

  function fmtVerdict(esVal: number, fbaVal: number, mode: "higher_better" | "lower_better" | "lower_price" = "higher_better"): ReactNode {
    const diff = esVal - fbaVal;
    if (Math.abs(diff) < 0.005) return <span className="verdict-pill verdict-tie">Same</span>;
    const esWins = mode === "lower_better" || mode === "lower_price" ? diff < 0 : diff > 0;
    const absAmt = fmtINR(Math.abs(diff));
    if (mode === "lower_price") {
      return esWins
        ? <span className="verdict-pill verdict-es">Easy Ship {absAmt} lower</span>
        : <span className="verdict-pill verdict-fba">FBA {absAmt} lower</span>;
    }
    if (mode === "lower_better") {
      return esWins
        ? <span className="verdict-pill verdict-es">Easy Ship saves {absAmt}</span>
        : <span className="verdict-pill verdict-fba">FBA saves {absAmt}</span>;
    }
    if (esVal < -0.004 && fbaVal < -0.004) {
      return esWins
        ? <span className="verdict-pill verdict-warning">Easy Ship loses {absAmt} less</span>
        : <span className="verdict-pill verdict-warning">FBA loses {absAmt} less</span>;
    }
    return esWins
      ? <span className="verdict-pill verdict-es">Easy Ship +{absAmt}</span>
      : <span className="verdict-pill verdict-fba">FBA +{absAmt}</span>;
  }

  const weightDiff = Math.round(cmp.easyShip.weights.chargeableWeightG - cmp.fba.weights.chargeableWeightG);
  const weightVerdict = weightDiff === 0
    ? <span className="verdict-pill verdict-tie">Same</span>
    : weightDiff < 0
      ? <span className="verdict-pill verdict-es">Easy Ship {Math.abs(weightDiff)} g lighter</span>
      : <span className="verdict-pill verdict-fba">FBA {weightDiff} g lighter</span>;
  const fbaPnpStor = cmp.fba.fees.pickAndPackFee + cmp.fba.fees.storagePerUnitSold;
  const esPnpStor = cmp.easyShip.fees.pickAndPackFee + cmp.easyShip.fees.storagePerUnitSold;
  const fbaBe = cmp.fba.breakEven.achievable ? fmtINR(cmp.fba.breakEven.sellingPriceIncGst ?? 0) : "N/A";
  const esBe = cmp.easyShip.breakEven.achievable ? fmtINR(cmp.easyShip.breakEven.sellingPriceIncGst ?? 0) : "N/A";
  const beVerdict = cmp.fba.breakEven.achievable && cmp.easyShip.breakEven.achievable
    ? fmtVerdict(cmp.easyShip.breakEven.sellingPriceIncGst ?? 0, cmp.fba.breakEven.sellingPriceIncGst ?? 0, "lower_price")
    : <span className="verdict-pill verdict-tie">—</span>;

  const rows: ComparisonRow[] = [
    { section: "Weight & Amazon Fees (ex-GST)" },
    {
      label: "Billable Weight",
      sub: "FBA adds +100g/+500g pack unless SIOC",
      fba: `${Math.round(cmp.fba.weights.chargeableWeightG)} g`,
      es: `${Math.round(cmp.easyShip.weights.chargeableWeightG)} g`,
      verdict: weightVerdict,
    },
    ...(cmp.fba.fees.referralFee > 0.004 || cmp.easyShip.fees.referralFee > 0.004
      ? [{
          label: "Referral Fee",
          fba: fmtINR(cmp.fba.fees.referralFee),
          es: fmtINR(cmp.easyShip.fees.referralFee),
          verdict: fmtVerdict(cmp.easyShip.fees.referralFee, cmp.fba.fees.referralFee, "lower_better"),
        } satisfies ComparisonRow]
      : []),
    {
      label: "Closing Fee",
      fba: fmtINR(cmp.fba.fees.closingFee),
      es: fmtINR(cmp.easyShip.fees.closingFee),
      verdict: fmtVerdict(cmp.easyShip.fees.closingFee, cmp.fba.fees.closingFee, "lower_better"),
    },
    {
      label: "Shipping (Weight Handling)",
      fba: fmtINR(cmp.fba.fees.weightHandlingFee),
      es: fmtINR(cmp.easyShip.fees.weightHandlingFee),
      verdict: fmtVerdict(cmp.easyShip.fees.weightHandlingFee, cmp.fba.fees.weightHandlingFee, "lower_better"),
    },
    {
      label: "Pick & Pack + FBA Storage",
      fba: fmtINR(fbaPnpStor),
      es: fmtINR(esPnpStor),
      verdict: fmtVerdict(esPnpStor, fbaPnpStor, "lower_better"),
    },
    ...(cmp.fba.costs.inboundPerUnit > 0.004
      ? [{
          label: "Inbound Freight to FC",
          fba: fmtINR(cmp.fba.costs.inboundPerUnit),
          es: fmtINR(0),
          verdict: fmtVerdict(0, cmp.fba.costs.inboundPerUnit, "lower_better"),
        } satisfies ComparisonRow]
      : []),
    {
      label: "Total Amazon Fees (ex-GST)",
      fba: fmtINR(cmp.fba.fees.amazonFeesExGst),
      es: fmtINR(cmp.easyShip.fees.amazonFeesExGst),
      verdict: fmtVerdict(cmp.easyShip.fees.amazonFeesExGst, cmp.fba.fees.amazonFeesExGst, "lower_better"),
      rowCls: "row-total",
    },
    { section: "Profit, Payout & Break-Even" },
    {
      label: "Net Profit (If Delivered)",
      fba: fmtINR(cmp.fba.profitability.profitPerRetainedSale),
      fbaCls: cmp.fba.profitability.profitPerRetainedSale >= 0 ? "" : "text-loss",
      es: fmtINR(cmp.easyShip.profitability.profitPerRetainedSale),
      esCls: cmp.easyShip.profitability.profitPerRetainedSale >= 0 ? "" : "text-loss",
      verdict: fmtVerdict(cmp.easyShip.profitability.profitPerRetainedSale, cmp.fba.profitability.profitPerRetainedSale),
      rowCls: hasReturns ? "" : "row-total",
    },
    ...(hasReturns
      ? [{
          label: `Expected Profit (After ${inputs.rtoRatePct}% RTO & ${inputs.customerReturnRatePct}% Returns)`,
          fba: fmtINR(fbaExpected),
          fbaCls: fbaExpected >= 0 ? "text-profit" : "text-loss",
          es: fmtINR(esExpected),
          esCls: esExpected >= 0 ? "text-profit" : "text-loss",
          verdict: fmtVerdict(esExpected, fbaExpected),
          rowCls: "row-total",
        } satisfies ComparisonRow]
      : []),
    {
      label: "Bank Payout (If Delivered)",
      fba: fmtINR(cmp.fba.profitability.bankPayoutRetained),
      es: fmtINR(cmp.easyShip.profitability.bankPayoutRetained),
      verdict: fmtVerdict(cmp.easyShip.profitability.bankPayoutRetained, cmp.fba.profitability.bankPayoutRetained),
    },
    { label: "Break-Even Price (incl. GST)", fba: fbaBe, es: esBe, verdict: beVerdict },
  ];

  let verdict: ReactNode = null;
  let verdictClass = "compare-verdict hidden";
  if (hasPrice) {
    verdictClass = "compare-verdict";
    if (bothLose) {
      verdictClass += " is-loss-both";
      if (cmp.winner === "tie") {
        verdict = <><strong>Both channels lose money at this price</strong> — Both channels lose ~{fmtINR(Math.abs(esExpected))} per order.</>;
      } else {
        const winner = cmp.winner === "easy_ship" ? "Easy Ship" : "FBA";
        const loser = cmp.winner === "easy_ship" ? "FBA" : "Easy Ship";
        const winnerProfit = cmp.winner === "easy_ship" ? esExpected : fbaExpected;
        const loserProfit = cmp.winner === "easy_ship" ? fbaExpected : esExpected;
        verdict = <><strong>Both channels lose money at this price</strong> — {winner} loses {fmtINR(absDiff)} less per order ({fmtINR(winnerProfit)} vs {fmtINR(loserProfit)} on {loser}){buildWhy(cmp.winner)}.</>;
      }
    } else if (cmp.winner === "easy_ship") {
      verdictClass += " is-es";
      verdict = <><strong>Easy Ship earns {fmtINR(cmp.expectedDiff)} more per order</strong> ({fmtINR(esExpected)} vs {fmtINR(fbaExpected)} on FBA){buildWhy("easy_ship")}.</>;
    } else if (cmp.winner === "fba") {
      verdictClass += " is-fba";
      verdict = <><strong>FBA (FC) earns {fmtINR(-cmp.expectedDiff)} more per order</strong> ({fmtINR(fbaExpected)} vs {fmtINR(esExpected)} on Easy Ship){buildWhy("fba")}.</>;
    } else {
      verdict = <><strong>Equal profitability:</strong> Both channels yield ~{fmtINR(esExpected)} per order.</>;
    }
  }

  return (
    <div className={`tab-panel flex flex-col gap-gutter-lg${hidden ? " hidden" : ""}`} id="tabPanelCompare" role="tabpanel" aria-labelledby="tabBtnCompare">
      <section className="rl-card compare-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md" aria-label="FBA vs Easy Ship comparison">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">FBA (FC) vs. Easy Ship Comparison</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant" id="compareSubtitle">Side-by-side fees, profit &amp; break-even for the exact same product</p>
          </div>
          <span className={winnerClass} id="compareWinnerBadge">{winnerLabel}</span>
        </header>
        <div className={verdictClass} id="compareVerdictBanner">{verdict}</div>
        <div className="table-wrap border border-light-outline-variant rounded overflow-hidden">
          <table className="data-table compare-table" aria-label="FBA vs Easy Ship metrics">
            <thead>
              <tr>
                <th>What&apos;s Compared</th>
                <th className={fbaColCls} id="cmpThFba">FBA (FC){activeChannel === "fba" && <> <span className="pill pill-neutral">Active</span></>}</th>
                <th className={esColCls} id="cmpThEs">Easy Ship{activeChannel === "easy_ship" && <> <span className="pill pill-neutral">Active</span></>}</th>
                <th className="num">Which Is Better?</th>
              </tr>
            </thead>
            <tbody id="compareBody">
              {hasPrice ? rows.map((row, index) => "section" in row
                ? <tr className="row-section" key={`section-${index}`}><td colSpan={4}>{row.section}</td></tr>
                : <tr className={row.rowCls ?? ""} key={row.label}>
                    <td>{row.label}{row.sub && <span className="cmp-sub">{row.sub}</span>}</td>
                    <td className={`${fbaColCls}${row.fbaCls ? ` ${row.fbaCls}` : ""}`}>{row.fba}</td>
                    <td className={`${esColCls}${row.esCls ? ` ${row.esCls}` : ""}`}>{row.es}</td>
                    <td className="num">{row.verdict}</td>
                  </tr>)
                : <tr><td colSpan={4} className="empty-cell">Enter a selling price above ₹0 (or load a preset above) to compare FBA (FC) vs. Easy Ship side by side.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
