import { cloneElement, type ReactElement } from "react";
import type { calculate } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindReturnsOutcomes } from "./ReturnsOutcomes";
import { bindReturnsContent } from "./ReturnsTaxContent";

type Props = { hidden?: boolean; result: ReturnType<typeof calculate> };

export function ReturnsRtoTab({ hidden = false, result }: Props) {
  const panel = legacyElements.returns as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  return <div className="contents">{bindReturnsContent(bindReturnsOutcomes(base, result), result)}</div>;
}
