import { cloneElement, type ReactElement } from "react";
import type { calculate, compareChannels } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindOverviewSummary } from "./OverviewSummary";

type Props = { hidden?: boolean; result: ReturnType<typeof calculate>; comparison: ReturnType<typeof compareChannels> };

export function RatesDocsTab({ hidden = false, result, comparison }: Props) {
  const panel = legacyElements.reference as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  return <div className="contents">{bindOverviewSummary(base, result, comparison)}</div>;
}
