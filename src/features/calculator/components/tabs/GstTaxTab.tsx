import { cloneElement, type ReactElement } from "react";
import { calculate } from "@/domain/calculator";
import { legacyElements } from "../../legacy-elements";
import { bindTaxContent } from "./ReturnsTaxContent";

type Props = { hidden?: boolean; result: ReturnType<typeof calculate> };

export function GstTaxTab({ hidden = false, result }: Props) {
  const panel = legacyElements.tax as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  const base = cloneElement(panel, { className: classes.join(" ") });
  return <div className="contents">{bindTaxContent(base, result)}</div>;
}
