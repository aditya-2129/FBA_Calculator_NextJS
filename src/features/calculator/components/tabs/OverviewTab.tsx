import { cloneElement, type ReactElement } from "react";
import type { CalculatorInputs } from "@/domain/types";
import type { calculate, compareChannels } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindPriceAnatomy } from "./PriceAnatomy";
import { bindOverviewSummary } from "./OverviewSummary";

type Props = { hidden?: boolean; inputs: CalculatorInputs; result: ReturnType<typeof calculate>; comparison: ReturnType<typeof compareChannels> };

export function OverviewTab({ hidden = false, inputs, result, comparison }: Props) {
  const panel = legacyElements.overview as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  const withAnatomy = bindPriceAnatomy(base, result, inputs);
  const bound = bindOverviewSummary(withAnatomy, result, comparison);
  return <div className="contents">{bound}</div>;
}
