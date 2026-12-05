import { Children, cloneElement, isValidElement, type CSSProperties, type ReactNode } from "react";
import { legacyElements } from "../legacy-elements";
import { categoryPresetChoices, formatCategoryLabel, fmtINR, getClosingFeeOptionLabels, getRefundFeeOptionLabels } from "@/domain/formatters";
import { DEFAULT_SCHEDULE } from "@/domain/schedule";
import { NUMERIC_FIELD_NAMES, validateInputs } from "@/domain/validation";
import type { calculate } from "@/domain/calculator";
import type { CalculatorInputs } from "@/domain/types";

const BLANK_WHEN_ZERO = new Set([
  "sellingPriceIncGst",
  "productCostExGst",
  "lengthCm",
  "widthCm",
  "heightCm",
  "actualWeightG",
  "monthlyProfitTarget",
  "avgInventoryUnits",
]);

type CalculationResult = ReturnType<typeof calculate>;
type PresetKey = "example1" | "example2" | "miniSealingMachine" | null;
type Props = { inputs: CalculatorInputs; advancedOpen: boolean; activePreset?: PresetKey; result: CalculationResult };
type ElementProps = { name?: string; id?: string; type?: string; children?: ReactNode; [key: string]: unknown };
type ValidationElementProps = { name?: string; id?: string; type?: string; className?: string; htmlFor?: string; children?: ReactNode; "aria-label"?: string; [key: string]: unknown };

type DynamicOutput = { children?: ReactNode; hidden?: boolean; color?: string; className?: string; htmlFor?: string; "data-tip"?: string; "aria-expanded"?: string; disabled?: boolean; value?: string | number };

function outputFor(id: string, result: CalculationResult, uiInputs: CalculatorInputs, advancedOpen: boolean): DynamicOutput | undefined {
  const promo = result.pricing.promotionDiscountIncGst;
  const easy = uiInputs.fulfillmentChannel === "easy_ship";
  const heavy = result.sizeTier.isHeavy;
  const showZones = !easy || heavy;
  const storage = uiInputs.storageMode;
  const storedInventory = storage === "inventory" && uiInputs.avgInventoryUnits > 0;
  const modeDesc = easy
    ? "Easy Ship: You store & pack at your premises; Amazon picks up & delivers (₹0 Pick & Pack, ₹0 Storage, ₹0 Inbound, 0 g Amazon packaging allowance)."
    : "FBA (Amazon FC): Amazon stores, picks & packs at FC (+100g Std / +500g H&B packaging allowance unless SIOC).";
  if (id === "stepBadge") return { children: `${result.inputs.stepLevel.charAt(0).toUpperCase()}${result.inputs.stepLevel.slice(1)} STEP` };
  if (id === "btnToggleAdvanced") return { "aria-expanded": advancedOpen ? "true" : "false" };
  if (id === "btnToggleAdvancedLabel") return { children: advancedOpen ? "Hide Advanced Inputs" : "Show Advanced Inputs" };
  if (id === "categoryPreset") return { children: categoryPresetChoices.map((choice) => <option key={choice.id} value={choice.id} title={choice.name}>{formatCategoryLabel(choice)}</option>) };
  if (id === "channelScopeBadge") return { children: easy ? "Amazon.in · Easy Ship" : "Amazon.in · FBA (FC)", className: easy ? "scope-badge scope-badge-easyship" : "scope-badge" };
  if (id === "channelModePill") return easy
    ? { children: "0g pack · ₹0 P&P & Storage", className: "pill pill-tax" }
    : uiInputs.sioc
      ? { children: "SIOC 0g · P&P + Storage", className: "pill pill-amazon" }
      : heavy
        ? { children: "+500g H&B pack · P&P + Storage", className: "pill pill-amazon" }
        : { children: "+100g FC pack · P&P + Storage", className: "pill pill-amazon" };
  if (id === "channelModeTipBtn") return { "data-tip": modeDesc };
  if (id === "channelModeNote") return { children: modeDesc };
  if (id === "closingFeeLabel") return { htmlFor: easy ? "easyShipClosingMode" : "closingFeeGroup" };
  if (id === "closingFeeGroupWrap") return { hidden: easy };
  if (id === "easyShipClosingWrap") return { hidden: !easy };
  if (id === "easyShipClosingMode") return { value: uiInputs.closingFeeGroup === "manual" ? "manual" : "easy_ship" };
  if (id === "closingFeeManualWrap") return { hidden: uiInputs.closingFeeGroup !== "manual" };
  if (id === "easyShipStdZoneBanner") return { hidden: showZones };
  if (id === "zoneControlsWrap") return { hidden: !showZones };
  if (id === "ixdZoneOption") return { hidden: easy || heavy, disabled: easy || heavy };
  if (id === "refundFeeManualWrap") return { hidden: uiInputs.refundFeeMode !== "manual" };
  if (id === "zoneMixPanel") return { hidden: !showZones || uiInputs.zoneMode !== "mix" };
  if (id === "singleZonePanel") return { hidden: !showZones || uiInputs.zoneMode !== "single" };
  if (id === "pincodeZonePanel") return { hidden: !showZones || uiInputs.zoneMode !== "pincode" };
  if (id === "zoneSubpanelSlot") return { hidden: !showZones || uiInputs.zoneMode === "ixd" };
  if (id === "avgDaysWrap") return { hidden: storage !== "days" };
  if (id === "avgInventoryWrap") return { hidden: storage !== "inventory" };
  if (id === "inboundUnitsFieldWrap") return { hidden: easy || storedInventory };
  if (id === "fbaStorageInboundGrid") return { className: `grid grid-cols-1 sm:grid-cols-2 ${storedInventory ? "lg:grid-cols-2" : "lg:grid-cols-3"} gap-x-4 gap-y-3 items-start` };
  if (id === "storageGroupLegend") return { children: easy ? "Units Sold / Month (Seller-stored)" : "Units Sold / Month" };
  if (id === "fbaRateTableWrap") return { hidden: easy };
  if (id === "easyShipRateTableWrap") return { hidden: !easy };
  if (id === "heavyRateOverrideNotice") return { hidden: !heavy };
  if (id === "rateOverrideSummary") return { children: easy ? "Edit Easy Ship Standard Weight-Handling Rates (₹ ex-GST)" : "Edit Zonal Weight-Handling Rate Table (₹ ex-GST)" };
  if (id === "stdPackAllowWrap") return { className: `h10-field fba-only-field${heavy ? " opacity-60" : ""}` };
  if (id === "heavyPackAllowWrap") return { className: `h10-field fba-only-field${heavy ? "" : " opacity-60"}` };
  if (id === "exemptGstItcWarning") return { hidden: uiInputs.salesGstPct !== 0 || !uiInputs.gstRegistered };
  if (id === "closingFeeGroup") return { hidden: easy };
  if (id === "salesGstPct") return undefined;
  if (id === "lblTaxablePrice") return { children: fmtINR(result.pricing.taxablePrice) };
  if (id === "activePromoChip") return {
    hidden: promo <= 0.004,
    children: promo > 0.004 ? `After ${fmtINR(promo)} promo → ${fmtINR(result.pricing.buyerPaidPriceIncGst)}` : "",
  };
  if (id === "statVolWeight") return { children: `${Math.round(result.weights.volumetricWeightG)} g` };
  if (id === "statChargeWeight") return { children: `${Math.round(result.weights.chargeableWeightG)} g` };
  if (id === "statChargePackCue") {
    const allowance = Math.round(result.weights.allowanceG || 0);
    const visible = result.inputs.fulfillmentChannel !== "easy_ship" && allowance > 0;
    return { hidden: !visible, children: visible ? ` (+${allowance}g pack)` : "" };
  }
  if (id === "statVolumeFt3") return { children: `${result.weights.volumeFt3.toFixed(4)} ft³` };
  if (id === "statSizeTier") return { children: result.sizeTier.tierLabel };
  if (id === "advSummaryChip") {
    const parts: string[] = [];
    if (result.inputs.rtoRatePct > 0 || result.inputs.customerReturnRatePct > 0) parts.push(`${result.inputs.rtoRatePct}% RTO · ${result.inputs.customerReturnRatePct}% Ret`);
    if (result.costs.adSpendExGst > 0) parts.push("Ads");
    if (result.pricing.promotionDiscountIncGst > 0.004) parts.push(`Promo -₹${Math.round(result.pricing.promotionDiscountIncGst)}`);
    if (result.inputs.unitsSoldPerMonth > 0) parts.push(`${result.inputs.unitsSoldPerMonth} u/mo`);
    if (result.costs.inboundPerUnit > 0) parts.push("Inbound");
    if (!result.inputs.gstRegistered) parts.push("Non-GST");
    return { children: parts.length ? parts.join(" · ") : "0% Ret · Defaults" };
  }
  if (id === "pincodeResultNote") return { children: result.inputs.zoneMode === "pincode" ? result.zoneWeights.pincodeInfo?.reason ?? "" : "Enter two 6-digit Indian PIN codes." };
  if (id === "zoneMixNote") {
    if (result.inputs.zoneMode !== "mix") return { children: "FC Standard Size uses Regional & National tiers." };
    const sum = result.inputs.zoneMixLocalPct + result.inputs.zoneMixRegionalPct + result.inputs.zoneMixNationalPct;
    return { children: sum === 100 ? `Active blend: ${result.zoneWeights.label}` : `Sum is ${sum}% — normalized automatically to ${result.zoneWeights.label}` };
  }
  if (id === "adSpendResolvedNote") {
    const type = result.inputs.adSpendType;
    const periodic = type === "daily" || type === "weekly" || type === "monthly";
    if (result.costs.adSpendNeedsMonthlyUnits) return { hidden: false, color: "#b45309", children: "Enter Units Sold / Month to split ads per order." };
    if (periodic && result.inputs.adSpendValue > 0) return {
      hidden: false,
      children: `= ${fmtINR(result.costs.adSpendExGst)} / order (${fmtINR(result.costs.adSpendMonthlyTotal)}/mo ÷ ${result.inputs.unitsSoldPerMonth})`,
    };
    return { hidden: true, children: "" };
  }
  if (id === "storageResolvedNote" && result.inputs.fulfillmentChannel !== "easy_ship") {
    if (result.weights.volumeFt3 <= 0) return { color: "", children: "= ₹0.00 / unit — enter dimensions" };
    if (result.inputs.storageMode === "inventory" && result.inputs.unitsSoldPerMonth <= 0) return {
      color: "#b45309",
      children: `Enter Units Sold / Month to split avg inventory (using 1 mo fallback = ${fmtINR(result.fees.storagePerUnitSold)} / unit).`,
    };
    const ltsf = result.fees.storageLongTermPerUnit > 0.004 ? " incl. LTSF" : "";
    let duration = "30 days";
    if (result.inputs.storageMode === "days") duration = `${result.inputs.avgDaysInInventory} days`;
    else if ((result.inputs.storageMode === "inventory" || (result.inputs.storageMode === "auto" && result.inputs.avgInventoryUnits > 0)) && result.inputs.unitsSoldPerMonth > 0) {
      duration = `~${Math.round((result.inputs.avgInventoryUnits / result.inputs.unitsSoldPerMonth) * 30)} days`;
    }
    return { color: "", children: `= ${fmtINR(result.fees.storagePerUnitSold)} / unit (${duration}${ltsf})` };
  }
  if (id === "inboundResolvedNote") {
    if (result.inputs.fulfillmentChannel === "easy_ship" || result.inputs.inboundShipmentCostExGst <= 0) return { hidden: true, children: "" };
    const syncFromInventory = uiInputs.storageMode === "inventory" && result.inputs.avgInventoryUnits > 0;
    const units = syncFromInventory ? Math.max(1, result.inputs.avgInventoryUnits) : result.inputs.inboundUnitsPerShipment;
    const noun = units === 1 ? "unit" : "units";
    const divisor = syncFromInventory ? `÷ ${units} stored ${noun}` : `÷ ${units} ${noun}`;
    return { hidden: false, children: `= ${fmtINR(result.costs.inboundPerUnit)} / unit (${divisor} · +${result.inputs.inboundGstPct}% GST)` };
  }
  return undefined;
}

const RATE_GROUPS = { local: "localRates", regional: "regionalRates", national: "nationalRates", easyShip: "easyShipRates" } as const;
type RateGroup = keyof typeof RATE_GROUPS;
type RateKey = "upTo500g" | "upTo1000g" | "upTo2000g" | "perKg2000To5000g" | "perKgOver5000g";

function rateField(name: string): { group: RateGroup; key: RateKey } | null {
  const match = /^(local|regional|national|easyShip)_(upTo500g|upTo1000g|upTo2000g|perKg2000To5000g|perKgOver5000g)$/.exec(name);
  if (!match) return null;
  return { group: match[1] as RateGroup, key: match[2] as RateKey };
}

function rateValue(inputs: CalculatorInputs, group: RateGroup, key: RateKey): number {
  const inputGroup = RATE_GROUPS[group];
  const custom = inputs[inputGroup];
  if (custom && custom[key] !== undefined) return custom[key];
  if (group === "easyShip") return DEFAULT_SCHEDULE.easyShipStandardWeightHandlingByStep[inputs.stepLevel][key];
  return DEFAULT_SCHEDULE.standardWeightHandlingByStep[inputs.stepLevel][group][key];
}

function bindInputs(node: ReactNode, inputs: CalculatorInputs, advancedOpen: boolean, activePreset: PresetKey, result: CalculationResult, optionLabels: Record<string, string>): ReactNode {
  if (!isValidElement<ElementProps>(node)) return node;
  const props = node.props;
  if (node.type === "option" && props.value !== undefined && optionLabels[String(props.value)]) {
    return cloneElement(node as React.ReactElement<ElementProps>, { children: optionLabels[String(props.value)] });
  }
  const output = props.id ? outputFor(props.id, result, inputs, advancedOpen) : undefined;
  const children = output?.children !== undefined
    ? output.children
    : Children.map(props.children, (child) => bindInputs(child, inputs, advancedOpen, activePreset, result, optionLabels));
  const nextProps: Record<string, unknown> = {};
  if (props.children !== undefined || output?.children !== undefined) nextProps.children = children;
  const originalClass = (props.className as string | undefined) ?? "";
  const hidden = output?.hidden ?? false;
  const fbaOnly = originalClass.split(/\s+/).some((name) => name === "fba-only-group" || name === "fba-only-field");
  if (output?.hidden !== undefined || fbaOnly || output?.className !== undefined) {
    const classes = (output?.className ?? originalClass).split(/\s+/).filter(Boolean).filter((name) => name !== "hidden");
    if (hidden || (fbaOnly && inputs.fulfillmentChannel === "easy_ship")) classes.push("hidden");
    nextProps.className = classes.join(" ");
  }
  if (output?.htmlFor !== undefined) nextProps.htmlFor = output.htmlFor;
  if (output?.["data-tip"] !== undefined) nextProps["data-tip"] = output["data-tip"];
  if (output?.disabled !== undefined) nextProps.disabled = output.disabled;
  if (output?.["aria-expanded"] !== undefined) nextProps["aria-expanded"] = output["aria-expanded"];
  if (output?.value !== undefined && node.type === "select") nextProps.value = output.value;
  const chipVal = props["data-val"];
  if (node.type === "button" && props.className && String(props.className).split(/\s+/).includes("chip") && chipVal !== undefined) {
    const classes = String(props.className).split(/\s+/).filter((name) => name && name !== "active");
    if (Number(chipVal) === inputs.salesGstPct) classes.push("active");
    nextProps.className = classes.join(" ");
  }
  if (node.type === "button" && props.id === "btnExample1" && activePreset === "example1") nextProps.className = `${String(props.className ?? "")} is-active-preset`;
  if (node.type === "button" && props.id === "btnExample2" && activePreset === "example2") nextProps.className = `${String(props.className ?? "")} is-active-preset`;
  if (node.type === "button" && props.id === "btnPresetMiniSealer" && activePreset === "miniSealingMachine") nextProps.className = `${String(props.className ?? "")} is-active-preset`;
  if (output?.color !== undefined) nextProps.style = { ...(props.style as CSSProperties | undefined), color: output.color };

  if (node.type === "details" && props.id === "advancedSection") nextProps.open = advancedOpen;
  if ((node.type === "input" || node.type === "select" || node.type === "textarea") && props.name) {
    const fieldRate = rateField(props.name);
    if (node.type === "input" && fieldRate) {
      nextProps.value = String(rateValue(inputs, fieldRate.group, fieldRate.key));
      nextProps.defaultValue = undefined;
      nextProps.onChange = () => {};
      return cloneElement(node, nextProps);
    }
    const name = props.name as keyof CalculatorInputs;
    const value = inputs[name];
    if (props.type === "checkbox") {
      nextProps.checked = Boolean(value);
      nextProps.defaultChecked = undefined;
      nextProps.onChange = () => {};
    } else if (props.type === "radio") {
      const optionValue = props.value ?? props.defaultValue;
      nextProps.checked = value === optionValue;
      nextProps.value = optionValue;
      nextProps.defaultChecked = undefined;
      nextProps.defaultValue = undefined;
      nextProps.onChange = () => {};
    } else if (node.type === "select") {
      nextProps.value = output?.value !== undefined ? String(output.value) : String(value ?? "");
      nextProps.defaultValue = undefined;
      nextProps.onChange = () => {};
    } else if (value !== undefined && typeof value !== "object") {
      const renderedValue = name === "inboundUnitsPerShipment" && inputs.storageMode === "inventory" && inputs.avgInventoryUnits > 0
        ? Math.max(1, inputs.avgInventoryUnits)
        : value;
      nextProps.value = props.type === "number" && renderedValue === 0 && BLANK_WHEN_ZERO.has(String(name)) ? "" : String(renderedValue);
      nextProps.defaultValue = undefined;
      nextProps.onChange = () => {};
    }
  }
  return cloneElement(node, nextProps);
}

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (!isValidElement<ValidationElementProps>(node)) return "";
  if (node.type === "button" && (node.props.className as string | undefined)?.split(/\s+/).includes("info-tip")) return "";
  return plainText(node.props.children);
}

function collectLabels(node: ReactNode, labels: Record<string, string>) {
  if (!isValidElement<ValidationElementProps>(node)) return;
  const props = node.props;
  if (node.type === "label" && props.htmlFor) {
    labels[props.htmlFor] = plainText(props.children).replace("*", "").trim();
  }
  Children.forEach(props.children, (child) => collectLabels(child, labels));
}

function collectFields(node: ReactNode, hiddenFields: Set<string>, labels: Record<string, string>, hidden = false) {
  if (!isValidElement<ValidationElementProps>(node)) return;
  const props = node.props;
  const isHidden = hidden || (props.className as string | undefined)?.split(/\s+/).includes("hidden") === true;
  if (node.type === "input" && props.type === "number" && props.name) {
    const name = props.name;
    if (isHidden) hiddenFields.add(name);
    if (!labels[name]) labels[name] = labels[String(props.id)] ?? String(props["aria-label"] ?? name);
  }
  Children.forEach(props.children, (child) => collectFields(child, hiddenFields, labels, isHidden));
}

function applyValidation(node: ReactNode, firstError: string | null, splitNote: { text: string; warning: boolean }, invalidFields: ReadonlySet<string>): ReactNode {
  if (!isValidElement<ValidationElementProps>(node)) return node;
  const props = node.props;
  const nextProps: Record<string, unknown> = {};
  const children = props.children === undefined
    ? undefined
    : Children.map(props.children, (child) => applyValidation(child, firstError, splitNote, invalidFields));
  if (children !== undefined) nextProps.children = children;
  if (props.id === "validationBanner") {
    const classes = (props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
    if (!firstError) classes.push("hidden");
    nextProps.className = classes.join(" ");
    nextProps.children = firstError ?? "";
  } else if (props.id === "returnSplitNote") {
    nextProps.children = splitNote.text;
    nextProps.style = { ...(props.style as CSSProperties | undefined), color: splitNote.warning ? "#b45309" : "" };
  } else if (node.type === "input" && props.type === "number" && props.name) {
    const classes = (props.className ?? "").split(/\s+/).filter((name) => name && name !== "input-error");
    if (invalidFields.has(props.name)) classes.push("input-error");
    nextProps.className = classes.join(" ");
  }
  return cloneElement(node, nextProps);
}

export function bindHeaderInputs(inputs: CalculatorInputs, result: CalculationResult): ReactNode {
  return bindInputs(legacyElements.header, inputs, false, null, result, {});
}

export function InputPanel({ inputs, advancedOpen, activePreset = null, result }: Props) {
  const discount = inputs.promotionType === "percent"
    ? inputs.sellingPriceIncGst * Math.min(100, inputs.promotionValue) / 100
    : inputs.promotionValue;
  const buyerPaidPrice = Math.max(0, inputs.sellingPriceIncGst - Math.min(inputs.sellingPriceIncGst, discount));
  const hasPrice = inputs.sellingPriceIncGst > 0;
  const optionLabels = {
    ...getClosingFeeOptionLabels(buyerPaidPrice, hasPrice, inputs.fulfillmentChannel),
    ...getRefundFeeOptionLabels({ buyerPaidPrice, hasPrice, stepLevel: inputs.stepLevel, categoryPreset: inputs.categoryPreset, referralFeePct: inputs.referralFeePct, refundFeeManual: inputs.refundFeeManual }),
  };
  const panel = bindInputs(legacyElements.inputPanel, inputs, advancedOpen, activePreset, result, optionLabels);
  const hiddenFields = new Set<string>();
  const labels: Record<string, string> = {};
  collectLabels(panel, labels);
  collectFields(panel, hiddenFields, labels);
  const validationValues: Record<string, string | number | boolean> = { fulfillmentChannel: inputs.fulfillmentChannel };
  for (const name of NUMERIC_FIELD_NAMES) validationValues[name] = inputs[name] as number;
  const validation = validateInputs(validationValues, { hiddenFields, labels });
  const invalidFields = new Set<string>();
  for (const [name, value] of Object.entries(validationValues)) {
    if (hiddenFields.has(name) || value === null || value === undefined || String(value).trim() === "") continue;
    if (typeof value === "number" && value < 0) invalidFields.add(name);
  }
  if (validation.errors.includes("Units in Inbound Shipment must be at least 1.")) invalidFields.add("inboundUnitsPerShipment");
  return <div className="contents">{applyValidation(panel, validation.firstError, validation.returnSplit, invalidFields)}</div>;
}

