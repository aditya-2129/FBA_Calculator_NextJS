"use client";

import { useEffect, useReducer } from "react";
import { DEFAULT_INPUTS, CATEGORY_PRESETS, PRESETS, getPresetReferralPct } from "@/domain/schedule";
import { classifySizeTier } from "@/domain/calculator";
import type { CalculatorInputPatch, CalculatorInputs, StepLevel } from "@/domain/types";

export const CALCULATOR_STORAGE_KEY = "amazon_in_fba_calc_state_v2";

export type CalculatorUiState = {
  inputs: CalculatorInputs;
  activePreset: "example1" | "example2" | "miniSealingMachine" | null;
  advancedOpen: boolean;
  activeTab: number;
  prevFcGroup: string;
  hydrated: boolean;
};

export type CalculatorAction =
  | { type: "hydrate"; value: unknown }
  | { type: "patch"; name: keyof CalculatorInputs; value: CalculatorInputs[keyof CalculatorInputs] }
  | { type: "preset"; name: keyof typeof PRESETS }
  | { type: "reset" }
  | { type: "channel"; value: CalculatorInputs["fulfillmentChannel"] }
  | { type: "step"; value: StepLevel }
  | { type: "easyShipClosing"; value: string }
  | { type: "advanced"; value: boolean }
  | { type: "tab"; value: number };

const UI_DEFAULTS: CalculatorInputs = { ...DEFAULT_INPUTS, storageMode: "inventory" };

export const initialCalculatorState: CalculatorUiState = {
  inputs: UI_DEFAULTS,
  activePreset: null,
  advancedOpen: false,
  activeTab: 0,
  prevFcGroup: "standard",
  hydrated: false,
};

function mergePersisted(value: unknown): CalculatorInputs {
  if (!value || typeof value !== "object" || Array.isArray(value)) return UI_DEFAULTS;
  const raw = value as CalculatorInputPatch;
  const merged = {
    ...DEFAULT_INPUTS,
    ...raw,
    storageMode: raw.storageMode === "days" ? "days" : "inventory",
  } as CalculatorInputs;
  return normalizeDisabledIxdZone(merged);
}

function normalizeDisabledIxdZone(inputs: CalculatorInputs): CalculatorInputs {
  if (inputs.zoneMode !== "ixd") return inputs;
  const heavy = classifySizeTier(inputs).isHeavy;
  return inputs.fulfillmentChannel === "easy_ship" || heavy ? { ...inputs, zoneMode: "mix" } : inputs;
}

function buyerPaidPrice(inputs: CalculatorInputs) {
  const price = Math.max(0, inputs.sellingPriceIncGst);
  const discount = inputs.promotionType === "percent"
    ? price * (Math.min(100, Math.max(0, inputs.promotionValue)) / 100)
    : Math.max(0, inputs.promotionValue);
  return Math.max(0, price - Math.min(price, discount));
}

function withPresetReferral(inputs: CalculatorInputs) {
  const preset = CATEGORY_PRESETS.find((item) => item.id === inputs.categoryPreset);
  if (!preset || preset.id === "custom") return inputs;
  const referral = getPresetReferralPct(preset.id, buyerPaidPrice(inputs));
  return referral === null ? inputs : { ...inputs, referralFeePct: referral };
}

function sanitizePatch(inputs: CalculatorInputs, name: keyof CalculatorInputs, value: CalculatorInputs[keyof CalculatorInputs]) {
  const next = { ...inputs, [name]: value } as CalculatorInputs;
  if (name === "referralFeePct") next.categoryPreset = "custom";
  if (name === "categoryPreset") {
    const preset = CATEGORY_PRESETS.find((item) => item.id === String(value));
    if (preset && preset.id !== "custom") {
      if (preset.closingGroup) next.closingFeeGroup = preset.closingGroup;
      if (preset.refundCat) next.refundFeeMode = preset.refundCat as CalculatorInputs["refundFeeMode"];
    }
    return withPresetReferral(next);
  }
  if (name === "sellingPriceIncGst" || name === "promotionValue" || name === "promotionType") return withPresetReferral(next);
  return normalizeDisabledIxdZone(next);
}

export function calculatorReducer(state: CalculatorUiState, action: CalculatorAction): CalculatorUiState {
  switch (action.type) {
    case "hydrate": {
      const inputs = mergePersisted(action.value);
      const stored = action.value && typeof action.value === "object" ? action.value as Record<string, unknown> : {};
      return {
        ...state,
        inputs,
        prevFcGroup: typeof stored.prevFcGroup === "string" ? stored.prevFcGroup : inputs.closingFeeGroup,
        hydrated: true,
      };
    }
    case "patch":
      return {
        ...state,
        inputs: sanitizePatch(state.inputs, action.name, action.value),
        activePreset: null,
      };
    case "preset":
      return {
        ...state,
        inputs: { ...DEFAULT_INPUTS, storageMode: "inventory", ...PRESETS[action.name] } as CalculatorInputs,
        activePreset: action.name,
        advancedOpen: action.name === "example2" ? true : state.advancedOpen,
      };
    case "reset":
      return {
        ...initialCalculatorState,
        inputs: UI_DEFAULTS,
        activeTab: state.activeTab,
        advancedOpen: state.advancedOpen,
        prevFcGroup: state.prevFcGroup,
        hydrated: true,
      };
    case "channel":
      return { ...state, inputs: normalizeDisabledIxdZone({ ...state.inputs, fulfillmentChannel: action.value }), activePreset: null };
    case "step":
      return {
        ...state,
        inputs: {
          ...state.inputs,
          stepLevel: action.value,
          localRates: null,
          regionalRates: null,
          nationalRates: null,
          easyShipRates: null,
        },
        activePreset: null,
      };
    case "easyShipClosing": {
      if (action.value === "manual") {
        const prevFcGroup = state.inputs.closingFeeGroup === "manual" ? state.prevFcGroup : state.inputs.closingFeeGroup;
        return { ...state, prevFcGroup, inputs: { ...state.inputs, closingFeeGroup: "manual" }, activePreset: null };
      }
      return { ...state, inputs: { ...state.inputs, closingFeeGroup: state.prevFcGroup || "standard" }, activePreset: null };
    }
    case "advanced":
      return { ...state, advancedOpen: action.value };
    case "tab":
      return { ...state, activeTab: action.value };
  }
}

export function toEngineInputs(inputs: CalculatorInputs): CalculatorInputs {
  if (inputs.storageMode !== "inventory") return inputs;
  if (inputs.avgInventoryUnits <= 0) return { ...inputs, storageMode: "auto" };
  return {
    ...inputs,
    storageMode: "inventory",
    inboundUnitsPerShipment: Math.max(1, inputs.avgInventoryUnits),
  };
}

export function useCalculatorState() {
  const [state, dispatch] = useReducer(calculatorReducer, initialCalculatorState);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CALCULATOR_STORAGE_KEY);
      dispatch({ type: "hydrate", value: saved ? JSON.parse(saved) as unknown : null });
    } catch {
      dispatch({ type: "hydrate", value: null });
    }
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    try {
      window.localStorage.setItem(CALCULATOR_STORAGE_KEY, JSON.stringify({ ...state.inputs, prevFcGroup: state.prevFcGroup }));
    } catch {
      // Storage can be disabled or full; the calculator remains usable in memory.
    }
  }, [state]);

  return { state, dispatch } as const;
}
