import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { calculatorReducer, initialCalculatorState, toEngineInputs, CALCULATOR_STORAGE_KEY, useCalculatorState } from "@/features/calculator/useCalculatorState";
import { DEFAULT_INPUTS } from "@/domain/schedule";

function HydrationProbe() {
  const { state } = useCalculatorState();
  return <span data-hydrated={state.hydrated}>ready</span>;
}

describe("calculator state reducer", () => {
  it("keeps inventory as the UI default and sends auto storage to the engine at zero inventory", () => {
    expect(initialCalculatorState.inputs.storageMode).toBe("inventory");
    expect(toEngineInputs(initialCalculatorState.inputs).storageMode).toBe("auto");
  });

  it("uses inventory mode and synchronizes inbound units when inventory is positive", () => {
    const inputs = { ...initialCalculatorState.inputs, avgInventoryUnits: 12, inboundUnitsPerShipment: 3 };
    const engine = toEngineInputs(inputs);
    expect(engine.storageMode).toBe("inventory");
    expect(engine.inboundUnitsPerShipment).toBe(12);
  });

  it("synchronizes category referral from the post-promo buyer-paid price", () => {
    const state = {
      ...initialCalculatorState,
      inputs: { ...DEFAULT_INPUTS, storageMode: "inventory" as const, categoryPreset: "apparel_ethnic", sellingPriceIncGst: 1050, promotionValue: 50 },
    };
    const next = calculatorReducer(state, { type: "patch", name: "promotionValue", value: 50 });
    expect(next.inputs.referralFeePct).toBe(0);
    const overThreshold = calculatorReducer(next, { type: "patch", name: "sellingPriceIncGst", value: 1250 });
    expect(overThreshold.inputs.referralFeePct).toBe(16.5);
  });

  it("switches to the custom category when referral is edited manually", () => {
    const state = { ...initialCalculatorState, inputs: { ...initialCalculatorState.inputs, categoryPreset: "apparel_ethnic" } };
    expect(calculatorReducer(state, { type: "patch", name: "referralFeePct", value: 7 }).inputs.categoryPreset).toBe("custom");
  });

  it("applies linked closing and refund defaults when a category is selected", () => {
    const next = calculatorReducer(initialCalculatorState, { type: "patch", name: "categoryPreset", value: "apparel_ethnic" });
    expect(next.inputs.closingFeeGroup).toBe("D");
    expect(next.inputs.refundFeeMode).toBe("apparel_shoes");
    expect(next.inputs.referralFeePct).toBe(0);
  });

  it("resets rate overrides when the STEP schedule changes", () => {
    const state = { ...initialCalculatorState, inputs: { ...initialCalculatorState.inputs, localRates: { upTo500g: 1, upTo1000g: 2, upTo2000g: 3, perKg2000To5000g: 4, perKgOver5000g: 5 } } };
    const next = calculatorReducer(state, { type: "step", value: "premium" });
    expect(next.inputs.stepLevel).toBe("premium");
    expect(next.inputs.localRates).toBeNull();
  });

  it("keeps edited rates until a STEP change, then restores that STEP schedule defaults", () => {
    const standard = { ...initialCalculatorState.inputs, localRates: { upTo500g: 777, upTo1000g: 2, upTo2000g: 3, perKg2000To5000g: 4, perKgOver5000g: 5 } };
    const edited = calculatorReducer(initialCalculatorState, { type: "patch", name: "localRates", value: standard.localRates });
    expect(edited.inputs.localRates?.upTo500g).toBe(777);
    const changed = calculatorReducer(edited, { type: "step", value: "premium" });
    expect(changed.inputs.localRates).toBeNull();
    expect(calculatorReducer(changed, { type: "step", value: "standard" }).inputs.localRates).toBeNull();
  });

  it("resets IXD when the selected channel or tier makes IXD unavailable", () => {
    const ixdState = { ...initialCalculatorState, inputs: { ...initialCalculatorState.inputs, zoneMode: "ixd" as const } };
    expect(calculatorReducer(ixdState, { type: "channel", value: "easy_ship" }).inputs.zoneMode).toBe("mix");
    const heavy = calculatorReducer(initialCalculatorState, { type: "patch", name: "zoneMode", value: "ixd" });
    expect(calculatorReducer(heavy, { type: "patch", name: "sizeTierOverride", value: "heavy" }).inputs.zoneMode).toBe("mix");
    const hydrated = calculatorReducer(initialCalculatorState, { type: "hydrate", value: { fulfillmentChannel: "easy_ship", zoneMode: "ixd" } });
    expect(hydrated.inputs.zoneMode).toBe("mix");
  });

  it("remembers the prior FC group across Easy Ship manual closing selection", () => {
    const state = { ...initialCalculatorState, inputs: { ...initialCalculatorState.inputs, closingFeeGroup: "D" } };
    const manual = calculatorReducer(state, { type: "easyShipClosing", value: "manual" });
    expect(manual.inputs.closingFeeGroup).toBe("manual");
    expect(manual.prevFcGroup).toBe("D");
    expect(calculatorReducer(manual, { type: "easyShipClosing", value: "easy_ship" }).inputs.closingFeeGroup).toBe("D");
  });

  it("opens Advanced Inputs for Example 2 and keeps the preset inventory-days behavior", () => {
    const next = calculatorReducer(initialCalculatorState, { type: "preset", name: "example2" });
    expect(next.advancedOpen).toBe(true);
    expect(next.activePreset).toBe("example2");
    expect(next.inputs.storageMode).toBe("days");
  });

  it("reset restores input defaults while preserving legacy disclosure, tab, and Easy Ship group UI state", () => {
    const state = {
      ...initialCalculatorState,
      advancedOpen: true,
      activeTab: 4,
      prevFcGroup: "BD",
      activePreset: "example2" as const,
    };
    const next = calculatorReducer(state, { type: "reset" });

    expect(next.inputs).toEqual({ ...DEFAULT_INPUTS, storageMode: "inventory" });
    expect(next.activePreset).toBeNull();
    expect(next.advancedOpen).toBe(true);
    expect(next.activeTab).toBe(4);
    expect(next.prevFcGroup).toBe("BD");
  });

  it("hydrates persisted state without changing the saved UI storage mode", () => {
    const next = calculatorReducer(initialCalculatorState, { type: "hydrate", value: { storageMode: "inventory", avgInventoryUnits: 0, closingFeeGroup: "manual", prevFcGroup: "BD" } });
    expect(next.hydrated).toBe(true);
    expect(next.inputs.storageMode).toBe("inventory");
    expect(next.prevFcGroup).toBe("BD");
  });

  it("hydrates from localStorage after the initial render and persists reducer snapshots", async () => {
    window.localStorage.setItem(CALCULATOR_STORAGE_KEY, JSON.stringify({ storageMode: "inventory", avgInventoryUnits: 0, productName: "Saved SKU" }));
    expect(renderToString(<HydrationProbe />)).toContain('data-hydrated="false"');
    const { result } = renderHook(() => useCalculatorState());
    await waitFor(() => expect(result.current.state.hydrated).toBe(true));
    expect(result.current.state.inputs.productName).toBe("Saved SKU");
    expect(result.current.state.inputs.storageMode).toBe("inventory");

    act(() => result.current.dispatch({ type: "patch", name: "productName", value: "Updated SKU" }));
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(CALCULATOR_STORAGE_KEY) ?? "{}").productName).toBe("Updated SKU"));
  });
});
