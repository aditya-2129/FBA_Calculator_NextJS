"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent, type MouseEvent } from "react";
import * as calculator from "@/domain/calculator";
import * as csvExport from "@/domain/csv-export";
import { AppHeader } from "./components/AppHeader";
import { InputPanel } from "./components/InputPanel";
import { KpiStrip } from "./components/KpiStrip";
import { DashboardTabs } from "./components/DashboardTabs";
import { OverviewTab } from "./components/tabs/OverviewTab";
import { UnitBreakdownTab } from "./components/tabs/UnitBreakdownTab";
import { ReturnsRtoTab } from "./components/tabs/ReturnsRtoTab";
import { GstTaxTab } from "./components/tabs/GstTaxTab";
import { CompareTab } from "./components/tabs/CompareTab";
import { BreakEvenTab } from "./components/tabs/BreakEvenTab";
import { RatesDocsTab } from "./components/tabs/RatesDocsTab";
import { InfoPopover, type ActiveTooltip } from "./components/InfoPopover";
import { AppFooter } from "./components/AppFooter";
import { toEngineInputs, useCalculatorState } from "./useCalculatorState";
import type { CalculatorInputs } from "@/domain/types";
import { DEFAULT_SCHEDULE } from "@/domain/schedule";

const TAB_NAMES = ["overview", "breakdown", "returns", "tax", "compare", "breakeven", "reference"] as const;
const TAB_BUTTON_IDS = ["tabBtnOverview", "tabBtnBreakdown", "tabBtnReturns", "tabBtnTax", "tabBtnCompare", "tabBtnBreakEven", "tabBtnReference"] as const;

export function CalculatorWorkspace() {
  const { state: calculatorState, dispatch } = useCalculatorState();
  const engineInputs = useMemo(() => toEngineInputs(calculatorState.inputs), [calculatorState.inputs]);
  const calculationResult = useMemo(() => calculator.calculate(engineInputs), [engineInputs]);
  const channelComparison = useMemo(() => calculator.compareChannels(engineInputs), [engineInputs]);
  const [tooltip, setTooltip] = useState<ActiveTooltip | null>(null);
  const [promoFocusRequest, setPromoFocusRequest] = useState(0);
  const completedPromoFocusRequest = useRef(0);
  const returnsBadge = calculatorState.inputs.rtoRatePct > 0 && calculatorState.inputs.customerReturnRatePct > 0
    ? `${calculatorState.inputs.rtoRatePct}% RTO · ${calculatorState.inputs.customerReturnRatePct}% Ret`
    : calculatorState.inputs.rtoRatePct > 0
      ? `${calculatorState.inputs.rtoRatePct}% RTO`
      : calculatorState.inputs.customerReturnRatePct > 0
        ? `${calculatorState.inputs.customerReturnRatePct}% Ret`
        : null;

  useEffect(() => {
    if (promoFocusRequest <= completedPromoFocusRequest.current || !calculatorState.advancedOpen) return;
    const promoInput = document.getElementById("promotionValue");
    promoInput?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    promoInput?.focus();
    completedPromoFocusRequest.current = promoFocusRequest;
  }, [calculatorState.advancedOpen, promoFocusRequest]);

  function openTooltip(anchor: HTMLButtonElement, pinned: boolean) {
    const body = anchor.dataset.tip;
    if (!body) return;
    if (tooltip?.anchor !== anchor) tooltip?.anchor.setAttribute("aria-expanded", "false");
    anchor.setAttribute("aria-expanded", "true");
    setTooltip({
      anchor,
      title: anchor.dataset.tipTitle ?? anchor.getAttribute("aria-label")?.replace(/\s*info$/i, "") ?? "",
      body,
      pinned,
    });
  }

  function closeTooltip() {
    tooltip?.anchor.setAttribute("aria-expanded", "false");
    setTooltip(null);
  }

  function exportCsv() {
    const report = csvExport.generateCsvReport(toEngineInputs(calculatorState.inputs));
    const blob = new Blob([report.content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = report.filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function onWorkspaceMouseOver(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLButtonElement>(".info-tip");
    if (anchor && !tooltip?.pinned && tooltip?.anchor !== anchor) openTooltip(anchor, false);
  }

  function onWorkspaceMouseOut(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLButtonElement>(".info-tip");
    if (!anchor || tooltip?.anchor !== anchor || tooltip.pinned) return;
    if (event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget)) return;
    closeTooltip();
  }

  function onWorkspaceFocus(event: FocusEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLButtonElement>(".info-tip");
    if (anchor && tooltip?.anchor !== anchor) openTooltip(anchor, false);
  }

  function onWorkspaceBlur(event: FocusEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLButtonElement>(".info-tip");
    if (!anchor || tooltip?.anchor !== anchor || tooltip.pinned) return;
    if (event.relatedTarget instanceof Node && anchor.contains(event.relatedTarget)) return;
    closeTooltip();
  }

  function onWorkspaceKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && tooltip) closeTooltip();
  }

  function onInputChange(event: ChangeEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (!target.name || (target instanceof HTMLInputElement && target.type === "radio" && !target.checked)) return;
    if (target.name === "fulfillmentChannel") {
      dispatch({ type: "channel", value: target.value === "easy_ship" ? "easy_ship" : "fba" });
      return;
    }
    if (target.name === "stepLevel") {
      dispatch({ type: "step", value: target.value as CalculatorInputs["stepLevel"] });
      return;
    }
    if (target.name === "easyShipClosingMode") {
      dispatch({ type: "easyShipClosing", value: target.value });
      return;
    }
    const rateMatch = /^(local|regional|national|easyShip)_(upTo500g|upTo1000g|upTo2000g|perKg2000To5000g|perKgOver5000g)$/.exec(target.name);
    if (rateMatch) {
      const group = rateMatch[1] as "local" | "regional" | "national" | "easyShip";
      const key = rateMatch[2] as "upTo500g" | "upTo1000g" | "upTo2000g" | "perKg2000To5000g" | "perKgOver5000g";
      const ratesKey = group === "easyShip" ? "easyShipRates" : `${group}Rates` as "localRates" | "regionalRates" | "nationalRates";
      const baseRates = group === "easyShip"
        ? DEFAULT_SCHEDULE.easyShipStandardWeightHandlingByStep[calculatorState.inputs.stepLevel]
        : DEFAULT_SCHEDULE.standardWeightHandlingByStep[calculatorState.inputs.stepLevel][group];
      const currentRates = calculatorState.inputs[ratesKey] ?? baseRates;
      dispatch({ type: "patch", name: ratesKey, value: { ...currentRates, [key]: target.value === "" ? baseRates[key] : Number(target.value) } });
      return;
    }
    if (!(target.name in calculatorState.inputs)) return;
    const name = target.name as keyof CalculatorInputs;
    const value = target instanceof HTMLInputElement && target.type === "checkbox"
      ? target.checked
      : target instanceof HTMLInputElement && target.type === "number"
        ? target.value === "" ? 0 : Number(target.value)
        : target.value;
    dispatch({ type: "patch", name, value: value as CalculatorInputs[keyof CalculatorInputs] });
  }

  function onWorkspaceClick(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const emptyAction = event.target.closest<HTMLButtonElement>("[data-empty-action]")?.dataset.emptyAction;
    if (emptyAction === "focus-price") document.getElementById("sellingPriceIncGst")?.focus();
    else if (emptyAction === "preset-mini") document.getElementById("btnPresetMiniSealer")?.click();
    else if (emptyAction === "preset-ex1") document.getElementById("btnExample1")?.click();
    if (emptyAction) return;
    const tipButton = event.target.closest<HTMLButtonElement>(".info-tip");
    if (tipButton) {
      event.preventDefault();
      if (tooltip?.anchor === tipButton && tooltip.pinned) closeTooltip();
      else openTooltip(tipButton, true);
      return;
    }
    if (tooltip?.pinned) closeTooltip();
    const jumpTarget = event.target.closest<HTMLElement>("[data-jump-tab]");
    if (jumpTarget) {
      const index = TAB_NAMES.indexOf(jumpTarget.dataset.jumpTab as (typeof TAB_NAMES)[number]);
      if (index >= 0) {
        selectTab(index);
        document.querySelector(".dashboard-tabs")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return;
    }
    const target = event.target.closest("button");
    if (!target) return;
    if (target.id === "activePromoChip") {
      setPromoFocusRequest((request) => request + 1);
      dispatch({ type: "advanced", value: true });
      return;
    }
    if (target.id === "btnDisableGstFromWarning") {
      dispatch({ type: "patch", name: "gstRegistered", value: false });
      return;
    }
    if (target.matches('.gst-chips .chip')) {
      const value = Number(target.dataset.val);
      if (Number.isFinite(value)) dispatch({ type: "patch", name: "salesGstPct", value });
      return;
    }
    if (target.id === "btnExportCsv") exportCsv();
    else if (target.id === "btnExample1") dispatch({ type: "preset", name: "example1" });
    else if (target.id === "btnExample2") dispatch({ type: "preset", name: "example2" });
    else if (target.id === "btnPresetMiniSealer") dispatch({ type: "preset", name: "miniSealingMachine" });
    else if (target.id === "btnReset") dispatch({ type: "reset" });
    else if (target.id === "btnToggleAdvanced") dispatch({ type: "advanced", value: !calculatorState.advancedOpen });
  }

  function selectTab(index: number) {
    dispatch({ type: "tab", value: index });
    const buttonId = TAB_BUTTON_IDS[index];
    if (buttonId) document.getElementById(buttonId)?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-light-surface"
      data-calculator-hydrated={calculatorState.hydrated}
      data-ui-storage-mode={calculatorState.inputs.storageMode}
      data-ui-active-preset={calculatorState.activePreset ?? "none"}
      data-ui-advanced-open={calculatorState.advancedOpen}
      data-ui-active-tab={calculatorState.activeTab}
      onChange={onInputChange}
      onClick={onWorkspaceClick}
      onMouseOver={onWorkspaceMouseOver}
      onMouseOut={onWorkspaceMouseOut}
      onFocusCapture={onWorkspaceFocus}
      onBlurCapture={onWorkspaceBlur}
      onKeyDown={onWorkspaceKeyDown}
    >
      <AppHeader inputs={calculatorState.inputs} result={calculationResult} />
      <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-page-margin py-4 sm:py-gutter-xl flex flex-col gap-gutter-lg">
        <InputPanel inputs={calculatorState.inputs} advancedOpen={calculatorState.advancedOpen} activePreset={calculatorState.activePreset} result={calculationResult} />
        <hr className="border-0 border-t border-light-outline-variant" />
        <section
          className="results-column w-full flex flex-col gap-gutter-lg min-w-0"
          aria-label="Profitability calculation results"
          aria-live="polite"
        >
          <KpiStrip result={calculationResult} />
          <DashboardTabs activeTab={calculatorState.activeTab} onSelect={selectTab} returnsBadge={returnsBadge} />
          <OverviewTab hidden={calculatorState.activeTab !== 0} inputs={engineInputs} result={calculationResult} comparison={channelComparison} />
          <UnitBreakdownTab hidden={calculatorState.activeTab !== 1} result={calculationResult} />
          <ReturnsRtoTab hidden={calculatorState.activeTab !== 2} result={calculationResult} />
          <GstTaxTab hidden={calculatorState.activeTab !== 3} result={calculationResult} />
          <CompareTab hidden={calculatorState.activeTab !== 4} inputs={engineInputs} comparison={channelComparison} />
          <BreakEvenTab hidden={calculatorState.activeTab !== 5} result={calculationResult} />
          <RatesDocsTab hidden={calculatorState.activeTab !== 6} result={calculationResult} comparison={channelComparison} />
        </section>
      </main>
      <AppFooter />
      <InfoPopover tooltip={tooltip} />
    </div>
  );
}


