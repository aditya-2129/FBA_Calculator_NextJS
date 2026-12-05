import { Children, cloneElement, isValidElement, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { legacyElements } from "../legacy-elements";

const TAB_IDS = ["overview", "breakdown", "returns", "tax", "compare", "breakeven", "reference"] as const;
const BUTTON_IDS = ["tabBtnOverview", "tabBtnBreakdown", "tabBtnReturns", "tabBtnTax", "tabBtnCompare", "tabBtnBreakEven", "tabBtnReference"] as const;

function updateReturnsBadge(node: ReactNode, label: string | null): ReactNode {
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Record<string, unknown>>;
  if (element.props.id === "returnsTabBadge") {
    return cloneElement(element, {
      className: label ? "tab-badge" : "tab-badge hidden",
      children: label ?? "0%",
    });
  }
  return cloneElement(element, undefined,
    ...Children.toArray(element.props.children as ReactNode).map((child) => updateReturnsBadge(child, label)));
}

export function DashboardTabs({ activeTab, onSelect, returnsBadge = null }: { activeTab: number; onSelect: (index: number) => void; returnsBadge?: string | null }) {
  const nav = legacyElements.tabs as ReactElement<{ children?: ReactNode }>;
  const children = Children.toArray(nav.props.children).map((child) => {
    if (!isValidElement(child) || child.type !== "button") return child;
    const element = child as ReactElement<Record<string, unknown>>;
    const index = TAB_IDS.indexOf(String(element.props["data-tab"]) as (typeof TAB_IDS)[number]);
    const selected = index === activeTab;
    const mapped = cloneElement(element, {
      className: selected ? "dash-tab active" : "dash-tab",
      "aria-selected": selected,
      onClick: () => onSelect(index),
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % TAB_IDS.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = TAB_IDS.length - 1;
        else return;
        event.preventDefault();
        const nextButtonId = BUTTON_IDS[nextIndex];
        if (nextButtonId) document.getElementById(nextButtonId)?.focus();
        onSelect(nextIndex);
      },
    });
    return index === 2 ? updateReturnsBadge(mapped, returnsBadge) : mapped;
  });
  return cloneElement(nav, undefined, ...children);
}
