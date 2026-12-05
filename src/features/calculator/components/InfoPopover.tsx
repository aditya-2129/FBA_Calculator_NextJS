"use client";

import { useEffect, useRef, useState } from "react";

export type ActiveTooltip = {
  anchor: HTMLButtonElement;
  title: string;
  body: string;
  pinned: boolean;
};

export function InfoPopover({ tooltip }: { tooltip: ActiveTooltip | null }) {
  const element = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 12, top: 12 });

  useEffect(() => {
    if (!tooltip || !element.current) return;
    const reposition = () => {
      const anchorRect = tooltip.anchor.getBoundingClientRect();
      const popoverRect = element.current?.getBoundingClientRect();
      if (!popoverRect) return;
      const pad = 12;
      let left = anchorRect.left + anchorRect.width / 2 - popoverRect.width / 2;
      left = Math.max(pad, Math.min(window.innerWidth - popoverRect.width - pad, left));
      let top = anchorRect.top - popoverRect.height - 8;
      if (top < pad) top = Math.min(window.innerHeight - popoverRect.height - pad, anchorRect.bottom + 8);
      setPosition({ left: Math.round(left), top: Math.round(top) });
    };
    reposition();
    window.addEventListener("scroll", reposition, { passive: true, capture: true });
    window.addEventListener("resize", reposition, { passive: true });
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [tooltip]);

  return (
    <div
      ref={element}
      id="uiInfoPopover"
      className={`ui-info-popover${tooltip ? "" : " hidden"}`}
      role="tooltip"
      aria-hidden={!tooltip}
      style={{ left: position.left, top: position.top }}
    >
      {tooltip?.title ? <strong>{tooltip.title}</strong> : null}
      {tooltip ? <span>{tooltip.body}</span> : null}
    </div>
  );
}
