import { cloneElement, type ReactElement } from "react";
import { legacyElements } from "../legacy-elements";

type FragmentName = keyof typeof legacyElements;
const TAB_FRAGMENTS = new Set<FragmentName>(["overview", "breakdown", "returns", "tax", "compare", "breakEven", "reference"]);

export function StaticMarkupFragment({ fragment, hidden = false }: { fragment: FragmentName; hidden?: boolean }) {
  const element = legacyElements[fragment];
  if (!TAB_FRAGMENTS.has(fragment)) return <div className="contents">{element}</div>;
  const panel = element as ReactElement<{ className?: string }>;
  const classes = (panel.props.className ?? "").split(/\s+/).filter((name) => name && name !== "hidden");
  if (hidden) classes.push("hidden");
  return <div className="contents">{cloneElement(panel, { className: classes.join(" ") })}</div>;
}


