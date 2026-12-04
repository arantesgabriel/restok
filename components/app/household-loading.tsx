"use client";

import { useEffect, useId, useRef } from "react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { RestokIcon } from "@/components/ui/brand-mark";
import styles from "./household-loading.module.css";

export function HouseholdLoading({ name, arrived, onFinish }: { name: string; arrived: boolean; onFinish: () => void }) {
  const titleId = useId();
  const slot = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!arrived) return;
    const mark = logo.current;
    const start = slot.current?.getBoundingClientRect();
    const target = document.querySelector("[data-restok-sidebar-mark]")?.getBoundingClientRect();
    if (!mark?.animate || !start?.width || !target?.width || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onFinish();
      return;
    }

    const x = target.left + target.width / 2 - (start.left + start.width / 2);
    const y = target.top + target.height / 2 - (start.top + start.height / 2);
    const travel = mark.animate([
      { transform: "scale(1.75)" },
      { transform: `translate(${x}px, ${y}px) scale(${target.width / start.width})` },
    ], { duration: 360, easing: "cubic-bezier(.2,.75,.3,1)", fill: "forwards" });
    travel.onfinish = onFinish;
    return () => {
      travel.onfinish = null;
      travel.cancel();
    };
  }, [arrived, onFinish]);

  return (
    <AccessibleDialog titleId={titleId} className={`restok-theme ${styles.overlay}`} onClose={() => {}}>
      <h2 id={titleId} className={styles.label} tabIndex={-1} data-dialog-initial-focus>
        {name ? `Carregando ${name}…` : "Carregando a casa…"}
      </h2>
      <div className={styles.loading} data-arrived={arrived || undefined} aria-hidden="true">
        <div ref={slot} className={styles.logoSlot}>
          <div ref={logo} className={styles.travel}>
            <RestokIcon />
            {!arrived && <div className={styles.loadingBadge}><div className={styles.indicator}><span /><span /><span /></div></div>}
          </div>
        </div>
      </div>
    </AccessibleDialog>
  );
}
