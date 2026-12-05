import { cloneElement, type ReactElement } from "react";
import type { calculate } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindBreakEvenResults } from "./BreakEvenResults";

type Props = { hidden?: boolean; result: ReturnType<typeof calculate> };

export function BreakEvenTab({ hidden = false, result }: Props) {
  const panel = legacyElements.breakEven as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  return <div className="contents">{bindBreakEvenResults(base, result)}</div>;
}
