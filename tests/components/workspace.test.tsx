import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { DashboardTabs } from "@/features/calculator/components/DashboardTabs";
import { InputPanel } from "@/features/calculator/components/InputPanel";
import { AppHeader } from "@/features/calculator/components/AppHeader";
import { OverviewTab } from "@/features/calculator/components/tabs/OverviewTab";
import { RatesDocsTab } from "@/features/calculator/components/tabs/RatesDocsTab";
import { BreakEvenTab } from "@/features/calculator/components/tabs/BreakEvenTab";
import { UnitBreakdownTab } from "@/features/calculator/components/tabs/UnitBreakdownTab";
import { ReturnsRtoTab } from "@/features/calculator/components/tabs/ReturnsRtoTab";
import { GstTaxTab } from "@/features/calculator/components/tabs/GstTaxTab";
import { InfoPopover } from "@/features/calculator/components/InfoPopover";
import { KpiStrip } from "@/features/calculator/components/KpiStrip";
import { CompareTab } from "@/features/calculator/components/tabs/CompareTab";
import { calculate, compareChannels } from "@/domain/calculator";
import { DEFAULT_INPUTS, DEFAULT_SCHEDULE, PRESETS } from "@/domain/schedule";
import { fmtINR } from "@/domain/formatters";

describe("calculator dashboard markup", () => {
  afterEach(cleanup);
  function StatefulTabs() {
    const [activeTab, setActiveTab] = useState(0);
    return <DashboardTabs activeTab={activeTab} onSelect={setActiveTab} />;
  }

  it("exposes seven React-controlled tabs with keyboard navigation", async () => {
    const user = userEvent.setup();
    render(<StatefulTabs />);

    const tabs = within(screen.getByRole("tablist", { name: "Dashboard views" })).getAllByRole("tab");
    expect(tabs).toHaveLength(7);
    expect(tabs.map((tab) => tab.textContent?.trim().replace(/\s+/g, " "))).toEqual([
      "Overview",
      "Unit Breakdown",
      "Returns & RTO 0%",
      "GST & Tax",
      "FBA vs. Easy Ship",
      "Break-Even & Pricing",
      "2026 Rates & Docs",
    ]);
    await user.click(tabs[4]!);
    expect(tabs[4]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(tabs[6]).toHaveAttribute("aria-selected", "true");
  });

  it("shows the calculated Returns & RTO badge only when rates are active", () => {
    const { rerender } = render(<DashboardTabs activeTab={2} onSelect={() => undefined} returnsBadge="5% RTO · 10% Ret" />);
    expect(document.getElementById("returnsTabBadge")).toHaveTextContent("5% RTO · 10% Ret");
    expect(document.getElementById("returnsTabBadge")).not.toHaveClass("hidden");

    rerender(<DashboardTabs activeTab={2} onSelect={() => undefined} returnsBadge={null} />);
    expect(document.getElementById("returnsTabBadge")).toHaveClass("hidden");
  });

  it("starts with a hidden tooltip container for hydration-safe initialization", () => {
    render(<InfoPopover tooltip={null} />);

    expect(screen.getByRole("tooltip", { hidden: true })).toHaveAttribute("aria-hidden", "true");
  });

  it("binds legacy form controls to reducer values and keeps zero fields blank", () => {
    render(<InputPanel inputs={DEFAULT_INPUTS} advancedOpen={false} result={calculate(DEFAULT_INPUTS)} />);

    for (const id of ["sellingPriceIncGst", "productCostExGst", "lengthCm", "widthCm", "heightCm", "actualWeightG", "monthlyProfitTarget", "avgInventoryUnits"]) {
      const input = document.getElementById(id);
      expect(input, `missing controlled input #${id}`).not.toBeNull();
      expect((input as HTMLInputElement).value).toBe("");
    }
    expect(document.getElementById("stepLevel")).toHaveValue("standard");
    expect(document.querySelector('input[name="fulfillmentChannel"][value="fba"]')).toBeChecked();
    expect(document.querySelector('input[name="fulfillmentChannel"][value="easy_ship"]')).not.toBeChecked();
    expect(document.getElementById("advancedSection")).not.toHaveAttribute("open");
  });

  it("renders category choices, active presets, advanced state, and STEP-specific rates from React", () => {
    const defaultRegional = DEFAULT_SCHEDULE.standardWeightHandlingByStep.standard.regional;
    const custom = { ...defaultRegional, upTo500g: 777 };
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example2, regionalRates: custom };
    const { rerender } = render(<InputPanel inputs={inputs} advancedOpen activePreset="example2" result={calculate(inputs)} />);

    expect(document.getElementById("categoryPreset")).toHaveValue("apparel_ethnic");
    expect(document.querySelectorAll("#categoryPreset option").length).toBeGreaterThan(10);
    expect(document.querySelector('#categoryPreset option[value="apparel_ethnic"]')).toHaveAttribute("title", expect.stringContaining("Apparel - Ethnic Wear"));
    expect(document.getElementById("btnExample2")).toHaveClass("is-active-preset");
    expect(document.getElementById("btnExample1")).not.toHaveClass("is-active-preset");
    expect(document.getElementById("btnToggleAdvanced")).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById("btnToggleAdvancedLabel")).toHaveTextContent("Hide Advanced Inputs");
    expect(document.querySelector('[name="regional_upTo500g"]')).toHaveValue(777);

    const advancedInputs = { ...inputs, stepLevel: "advanced" as const, regionalRates: null };
    rerender(<InputPanel inputs={advancedInputs} advancedOpen={false} activePreset={null} result={calculate(advancedInputs)} />);
    expect(document.getElementById("btnExample2")).not.toHaveClass("is-active-preset");
    expect(document.getElementById("btnToggleAdvanced")).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById("btnToggleAdvancedLabel")).toHaveTextContent("Show Advanced Inputs");
    expect(document.querySelector('[name="regional_upTo500g"]')).toHaveValue(DEFAULT_SCHEDULE.standardWeightHandlingByStep.advanced.regional.upTo500g);
  });

  it("renders the first validation error, invalid fields, and return-split warning in React", () => {
    const inputs = {
      ...DEFAULT_INPUTS,
      productCostExGst: -1,
      inboundShipmentCostExGst: 20,
      inboundUnitsPerShipment: 0,
      sellableReturnPct: 50,
      unsellableReturnPct: 20,
      refundWithoutReturnPct: 0,
    };
    render(<InputPanel inputs={inputs} advancedOpen={true} result={calculate(inputs)} />);

    expect(screen.getByRole("alert")).toHaveTextContent(/Product Cost/);
    expect(document.getElementById("productCostExGst")).toHaveClass("input-error");
    expect(document.getElementById("inboundUnitsPerShipment")).toHaveClass("input-error");
    expect(document.getElementById("returnSplitNote")).toHaveTextContent("Return outcome split totals 70.0%");
    expect((document.getElementById("returnSplitNote") as HTMLElement).style.color).not.toBe("");
  });

  it("skips hidden FBA validation in Easy Ship and reports visible inbound-unit errors", () => {
    const inboundErrorInputs = {
      ...DEFAULT_INPUTS,
      inboundShipmentCostExGst: 20,
      inboundUnitsPerShipment: 0,
    };
    const { rerender } = render(<InputPanel inputs={inboundErrorInputs} advancedOpen={true} result={calculate(inboundErrorInputs)} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Units in Inbound Shipment must be at least 1.");
    expect(document.getElementById("inboundUnitsPerShipment")).toHaveClass("input-error");

    const easyShipInputs = {
      ...inboundErrorInputs,
      fulfillmentChannel: "easy_ship" as const,
      inboundShipmentCostExGst: -20,
    };
    rerender(<InputPanel inputs={easyShipInputs} advancedOpen={true} result={calculate(easyShipInputs)} />);
    expect(document.getElementById("validationBanner")).toHaveClass("hidden");
    expect(document.getElementById("inboundShipmentCostExGst")).not.toHaveClass("input-error");
    expect(document.getElementById("inboundUnitsPerShipment")).not.toHaveClass("input-error");
  });

  it("renders channel, closing, zone, and storage visibility from React inputs", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.miniSealingMachine, storageMode: "inventory" as const, avgInventoryUnits: 24, inboundUnitsPerShipment: 3 };
    const { rerender } = render(<><AppHeader inputs={inputs} result={calculate(inputs)} /><InputPanel inputs={inputs} advancedOpen={false} result={calculate(inputs)} /></>);

    expect(document.getElementById("channelScopeBadge")).toHaveTextContent("Amazon.in · Easy Ship");
    expect(document.getElementById("channelScopeBadge")).toHaveClass("scope-badge-easyship");
    expect(document.getElementById("channelModePill")).toHaveTextContent("0g pack · ₹0 P&P & Storage");
    expect(document.getElementById("channelModePill")).toHaveClass("pill-tax");
    expect(document.getElementById("channelModeTipBtn")).toHaveAttribute("data-tip", expect.stringContaining("0 g Amazon packaging allowance"));
    expect(document.getElementById("closingFeeGroupWrap")).toHaveClass("hidden");
    expect(document.getElementById("easyShipClosingWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("easyShipClosingMode")).toHaveValue("easy_ship");
    expect(document.getElementById("closingFeeLabel")).toHaveAttribute("for", "easyShipClosingMode");
    expect(document.querySelector('#closingFeeGroup option[value="standard"]')).toHaveTextContent("Std FC (₹27)");
    expect(document.querySelector('#easyShipClosingMode option[value="easy_ship"]')).toHaveTextContent("Easy Ship (₹2)");
    expect(document.getElementById("zoneControlsWrap")).toHaveClass("hidden");
    expect(document.getElementById("easyShipStdZoneBanner")).not.toHaveClass("hidden");
    expect(document.getElementById("fbaRateTableWrap")).toHaveClass("hidden");
    expect(document.getElementById("easyShipRateTableWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("inboundUnitsFieldWrap")).toHaveClass("hidden");
    expect(document.getElementById("inboundUnitsPerShipment")).toHaveValue(24);
    expect(document.getElementById("avgInventoryWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("avgDaysWrap")).toHaveClass("hidden");
    expect(document.getElementById("storageGroupLegend")).toHaveTextContent("Units Sold / Month (Seller-stored)");

    const daysInputs = { ...inputs, fulfillmentChannel: "fba" as const, storageMode: "days" as const, closingFeeGroup: "manual" };
    rerender(<><AppHeader inputs={daysInputs} result={calculate(daysInputs)} /><InputPanel inputs={daysInputs} advancedOpen={false} result={calculate(daysInputs)} /></>);
    expect(document.getElementById("closingFeeGroupWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("easyShipClosingWrap")).toHaveClass("hidden");
    expect(document.getElementById("closingFeeManualWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("closingFeeLabel")).toHaveAttribute("for", "closingFeeGroup");
    expect(document.getElementById("avgInventoryWrap")).toHaveClass("hidden");
    expect(document.getElementById("avgDaysWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("inboundUnitsFieldWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("inboundUnitsPerShipment")).toHaveValue(3);
  });

  it("activates the GST chip and shows heavy-tier packaging and 0% GST cues", () => {
    const inputs = { ...DEFAULT_INPUTS, fulfillmentChannel: "easy_ship" as const, sizeTierOverride: "heavy" as const, salesGstPct: 0, gstRegistered: true };
    render(<><AppHeader inputs={inputs} result={calculate(inputs)} /><InputPanel inputs={inputs} advancedOpen={false} result={calculate(inputs)} /></>);

    expect(document.querySelector('.gst-chips .chip[data-val="0"]')).toHaveClass("active");
    expect(document.querySelector('.gst-chips .chip[data-val="18"]')).not.toHaveClass("active");
    expect(document.getElementById("exemptGstItcWarning")).not.toHaveClass("hidden");
    expect(document.getElementById("heavyRateOverrideNotice")).not.toHaveClass("hidden");
    expect(document.getElementById("zoneControlsWrap")).not.toHaveClass("hidden");
    expect(document.getElementById("easyShipStdZoneBanner")).toHaveClass("hidden");
    expect(document.getElementById("ixdZoneOption")).toBeDisabled();
    expect(document.getElementById("stdPackAllowWrap")).toHaveClass("opacity-60");
    expect(document.getElementById("heavyPackAllowWrap")).not.toHaveClass("opacity-60");
    expect(document.getElementById("channelModePill")).toHaveTextContent("0g pack · ₹0 P&P & Storage");
  });

  it("renders the blank-price KPI state and updates from pure calculation results", () => {
    const { rerender } = render(<KpiStrip result={calculate(DEFAULT_INPUTS)} />);
    expect(screen.getAllByText("AWAITING PRICE")).toHaveLength(2);
    expect(screen.getByText("Enter a selling price to calculate profit after returns")).toBeVisible();
    expect(document.getElementById("kpiRoiSub")).toHaveTextContent("Expected ROI: N/A · Invested: ₹0.00");

    const result = calculate(PRESETS.example1);
    rerender(<KpiStrip result={result} />);
    const retainedLabel = result.profitability.profitPerRetainedSale > 0.004 ? "PROFIT" : result.profitability.profitPerRetainedSale < -0.004 ? "LOSS" : "BREAK-EVEN";
    expect(document.getElementById("retainedStatusBadge")).toHaveTextContent(retainedLabel);
    expect(document.getElementById("kpiRetainedProfit")).toHaveTextContent(fmtINR(result.profitability.profitPerRetainedSale));
  });

  it("renders live pricing formulas from the calculation result", () => {
    render(<RatesDocsTab result={calculate(DEFAULT_INPUTS)} comparison={compareChannels(DEFAULT_INPUTS)} />);
    expect(document.getElementById("liveFormulasBox")).toHaveTextContent("Taxable Price =");
    expect(document.getElementById("liveFormulasBox")).toHaveTextContent("Chargeable Weight =");
  });

  it("renders break-even and sensitivity outputs from the calculation result", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example1 };
    render(<BreakEvenTab result={calculate(inputs)} />);
    expect(document.getElementById("breakEvenPrice")).toHaveTextContent("₹");
    expect(document.getElementById("breakEvenNote")).toHaveTextContent("break-even");
    expect(document.getElementById("sensitivityBody")?.querySelectorAll("tr").length).toBeGreaterThan(1);
  });

  it("renders the FBA versus Easy Ship empty state and active channel comparison", () => {
    const emptyInputs = { ...DEFAULT_INPUTS };
    const { rerender } = render(
      <CompareTab inputs={emptyInputs} comparison={compareChannels(emptyInputs)} />
    );

    expect(document.getElementById("compareWinnerBadge")).toHaveTextContent("Enter price to compare");
    expect(document.getElementById("compareBody")).toHaveTextContent("Enter a selling price above ₹0");
    expect(document.getElementById("compareVerdictBanner")).toHaveClass("hidden");

    const inputs = {
      ...DEFAULT_INPUTS,
      ...PRESETS.example2,
      promotionValue: 50,
      monthlyProfitTarget: 50_000,
      rtoRatePct: 5,
      customerReturnRatePct: 10,
    };
    rerender(<CompareTab inputs={inputs} comparison={compareChannels(inputs)} />);

    expect(document.getElementById("compareWinnerBadge")).not.toHaveTextContent("Enter price");
    expect(document.getElementById("compareVerdictBanner")).not.toHaveClass("hidden");
    expect(document.getElementById("cmpThFba")).toHaveClass("col-active");
    expect(document.getElementById("compareBody")).toHaveTextContent("Expected Profit (After 5% RTO & 10% Returns)");
    expect(document.getElementById("compareBody")).toHaveTextContent("Inbound Freight to FC");

    const easyShipInputs = { ...inputs, fulfillmentChannel: "easy_ship" as const };
    rerender(<CompareTab inputs={easyShipInputs} comparison={compareChannels(easyShipInputs)} />);
    expect(document.getElementById("cmpThEs")).toHaveClass("col-active");
    expect(document.getElementById("cmpThEs")).toHaveTextContent("Active");
  });

  it("preserves the dual-loss comparison verdict", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example1, productCostExGst: 100_000 };
    render(<CompareTab inputs={inputs} comparison={compareChannels(inputs)} />);

    expect(document.getElementById("compareWinnerBadge")).toHaveClass("pill-warning");
    expect(document.getElementById("compareVerdictBanner")).toHaveClass("is-loss-both");
    expect(document.getElementById("compareVerdictBanner")).toHaveTextContent("Both channels lose money at this price");
    expect(document.querySelectorAll("#compareBody .verdict-warning").length).toBeGreaterThan(0);
  });

  it("renders the cashflow bridge from the calculation result", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example1 };
    render(<UnitBreakdownTab result={calculate(inputs)} />);
    expect(document.getElementById("cashflowModePill")).toHaveTextContent("GST-Registered (ITC)");
    expect(document.getElementById("cashflowBridgeBody")).toHaveTextContent("Step 1 — Customer Pays Amazon");
    expect(document.getElementById("cashflowBridgeBody")).toHaveTextContent("Final Net Profit Kept in Pocket");
  });

  it("renders the legacy A-B-C unit waterfall and its conditional zero note", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example2, categoryPreset: "custom", referralFeePct: 0, promotionValue: 50, monthlyProfitTarget: 50_000 };
    const result = calculate(inputs);
    render(<UnitBreakdownTab result={result} />);

    const body = document.getElementById("breakdownBody");
    expect(document.getElementById("itcModePill")).toHaveTextContent("ITC Claimed");
    expect(body?.querySelectorAll("tr.row-section")).toHaveLength(3);
    expect(body).toHaveTextContent("A. Revenue (What You Earn ex-GST)");
    expect(body).toHaveTextContent("Listing Price (incl. GST)");
    expect(body).toHaveTextContent("Less: Promo / Coupon Discount (Seller-Funded)");
    expect(body).toHaveTextContent("B. Less: Amazon FBA Fees (Standard STEP, ex-GST)");
    expect(body).toHaveTextContent("C. Less: Your Product, Packing & Ad Costs");
    expect(body).toHaveTextContent("Net Profit per Retained Sale (A − B − C)");
    expect(body?.querySelectorAll("tr").length).toBeGreaterThan(13);
    expect(body?.querySelector("tr")?.querySelectorAll("td")).toHaveLength(1);
    expect(document.getElementById("breakdownHiddenZeroNote")).toHaveTextContent("₹0.00 items hidden:");
    expect(document.getElementById("breakdownHiddenZeroNote")).not.toHaveClass("hidden");
  });

  it("keeps the waterfall blank-price state and Easy Ship zero-hidden explanation", () => {
    const { rerender } = render(<UnitBreakdownTab result={calculate({ ...DEFAULT_INPUTS, sellingPriceIncGst: 0 })} />);
    expect(document.getElementById("breakdownBody")).toHaveTextContent("Enter a selling price above ₹0");
    expect(document.getElementById("breakdownHiddenZeroNote")).toHaveClass("hidden");
    expect(document.getElementById("breakdownHiddenZeroNote")).toBeEmptyDOMElement();

    const easyShip = { ...DEFAULT_INPUTS, ...PRESETS.example1, fulfillmentChannel: "easy_ship" as const, gstRegistered: false };
    rerender(<UnitBreakdownTab result={calculate(easyShip)} />);
    expect(document.getElementById("itcModePill")).toHaveTextContent("Non-GST (ITC Added to Cost)");
    expect(document.getElementById("breakdownBody")).toHaveTextContent("Amazon Easy Ship Fees");
    expect(document.getElementById("breakdownBody")).not.toHaveTextContent("Pick & Pack Fee (");
    expect(document.getElementById("breakdownHiddenZeroNote")).toHaveTextContent("Easy Ship N/A (Pick & Pack, Storage, Inbound)");
  });

  it("renders return outcome shares and tooltips from the calculation result", () => {
    const inputs = { ...DEFAULT_INPUTS, rtoRatePct: 5, customerReturnRatePct: 15 };
    render(<ReturnsRtoTab result={calculate(inputs)} />);
    expect(document.getElementById("returnsActivePill")).toHaveTextContent("5% RTO · 15% Return");
    expect(document.getElementById("returnsOutcomeBar")?.querySelectorAll(".anatomy-seg").length).toBe(3);
    expect(document.getElementById("returnsOutcomeLegend")).toHaveTextContent("Kept");
    expect(document.querySelectorAll("#returnsOutcomeLegend .info-tip")).toHaveLength(2);
  });

  it("renders calculated return fees, conditional outcomes, wipeout note, and formula", () => {
    const inputs = {
      ...DEFAULT_INPUTS,
      ...PRESETS.example1,
      rtoRatePct: 5,
      customerReturnRatePct: 10,
      sellableReturnPct: 50,
      unsellableReturnPct: 25,
      refundWithoutReturnPct: 25,
      refundFeeMode: "apparel_shoes" as const,
    };
    const result = calculate(inputs);
    render(<ReturnsRtoTab result={result} />);

    expect(document.getElementById("returnsBreakdownContent")).toHaveTextContent("Per No-Return Refund (25%)");
    expect(document.getElementById("returnsBreakdownContent")?.querySelector('button.info-tip[data-tip-title^="No-Return Refund"]')).toHaveAttribute("aria-label", "No-return refund breakdown");
    expect(document.getElementById("returnsFeeDetailsContent")).toHaveTextContent("Customer Return: Refund Fee (Apparel & Shoes · G21531)");
    expect(document.getElementById("returnsFeeDetailsContent")).toHaveTextContent("Reverse Shipping Fee (G201726020)");
    expect(document.getElementById("returnsFormulaBox")).toHaveTextContent(`= ${fmtINR(result.returnsModel.expectedProfitPerOrder)}`);

    const wipeout = document.getElementById("returnsWipeoutNote");
    if (result.profitability.profitPerRetainedSale > 0.01 && result.returnsModel.profitSellableReturn < -0.01) {
      expect(wipeout).not.toHaveClass("hidden");
      expect(wipeout).toHaveClass("returns-insight-box");
      expect(wipeout).toHaveTextContent("Impact:");
    } else {
      expect(wipeout).toHaveClass("hidden");
      expect(wipeout).toBeEmptyDOMElement();
    }
  });

  it("keeps the visible wipeout callout on the legacy card styling", () => {
    const inputs = { ...DEFAULT_INPUTS, ...PRESETS.example2, customerReturnRatePct: 10 };
    render(<ReturnsRtoTab result={calculate(inputs)} />);
    const wipeout = document.getElementById("returnsWipeoutNote");
    expect(wipeout).not.toHaveClass("hidden");
    expect(wipeout).toHaveClass("returns-insight-box");
  });

  it("renders GST, settlement, and exempt-supply tax messaging from the result", () => {
    const regularInputs = { ...DEFAULT_INPUTS, ...PRESETS.example1, gstRegistered: true };
    const regularResult = calculate(regularInputs);
    const { rerender } = render(<GstTaxTab result={regularResult} />);

    expect(document.getElementById("taxRegModePill")).toHaveTextContent("GST-Registered (ITC)");
    expect(document.getElementById("taxGstContent")).toHaveTextContent("Recoverable Input GST (ITC)");
    expect(document.getElementById("taxGstContent")).toHaveTextContent("Est. Cash Paid in GSTR-3B (after TCS credit)");
    expect(document.getElementById("taxSettlementContent")).toHaveTextContent("TDS Withheld (Sec. 194-O");
    expect(document.getElementById("taxSettlementContent")?.querySelectorAll("button.info-tip")).toHaveLength(4);

    const nonGstInputs = { ...regularInputs, gstRegistered: false };
    const nonGstResult = calculate(nonGstInputs);
    rerender(<GstTaxTab result={nonGstResult} />);
    expect(document.getElementById("taxRegModePill")).toHaveTextContent("Non-GST (No ITC)");
    expect(document.getElementById("taxGstContent")).not.toHaveTextContent("Est. Cash Paid in GSTR-3B");
    expect(document.querySelector('[data-tip-title="Input Tax Credit (ITC)"]')).toHaveAttribute("data-tip", expect.stringContaining("cannot claim ITC"));

    const exemptInputs = { ...regularInputs, salesGstPct: 0 };
    rerender(<GstTaxTab result={calculate(exemptInputs)} />);
    expect(document.getElementById("taxSummaryNote")).toHaveTextContent("Sec. 17(2) CGST");
  });

  it("renders price anatomy and its empty-state actions from calculation props", () => {
    const result = calculate(DEFAULT_INPUTS);
    const { rerender } = render(<OverviewTab inputs={DEFAULT_INPUTS} result={result} comparison={compareChannels(DEFAULT_INPUTS)} />);

    expect(document.getElementById("anatomySubtitle")).toHaveTextContent("Enter a selling price above ₹0");
    expect(document.querySelectorAll("#anatomyLegend [data-empty-action]")).toHaveLength(3);

    const exampleInputs = { ...DEFAULT_INPUTS, ...PRESETS.example1 };
    rerender(<OverviewTab inputs={exampleInputs} result={calculate(exampleInputs)} comparison={compareChannels(exampleInputs)} />);
    expect(document.getElementById("overviewItcPill")).toHaveTextContent("ITC Claimed");
    expect(document.getElementById("overviewProfitSummary")).toHaveTextContent("Selling Price (incl. 18% GST)");
    expect(document.getElementById("overviewWinnerBadge")).not.toHaveTextContent("Enter price");
    expect(document.getElementById("overviewDecisionSummary")).toHaveTextContent("Channel Profit Comparison (Avg. / Order)");
    expect(document.getElementById("overviewDecisionSummary")).toHaveTextContent("Avg. Bank Deposit / Order");

    const monthlyInputs = { ...exampleInputs, unitsSoldPerMonth: 100, rtoRatePct: 5, customerReturnRatePct: 15 };
    rerender(<OverviewTab inputs={monthlyInputs} result={calculate(monthlyInputs)} comparison={compareChannels(monthlyInputs)} />);
    expect(document.getElementById("monthlyCard")).not.toHaveClass("hidden");
    expect(document.getElementById("monthlyUnitsBadge")).toHaveTextContent("100 orders/mo");
    expect(document.getElementById("monthlyContent")).toHaveTextContent("Est. Monthly Profit (After Returns)");

    const targetInputs = { ...monthlyInputs, monthlyProfitTarget: 50_000 };
    rerender(<OverviewTab inputs={targetInputs} result={calculate(targetInputs)} comparison={compareChannels(targetInputs)} />);
    expect(document.getElementById("profitTargetCard")).not.toHaveClass("hidden");
    expect(document.getElementById("profitTargetBadge")).toHaveTextContent("Target: ₹50,000/mo");
    expect(document.getElementById("profitTargetContent")).toHaveTextContent(/Target Not Achievable|Total Orders Needed \/ Month/);
  });
});
