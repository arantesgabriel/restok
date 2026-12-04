"use client";

import { useId } from "react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./household-loading.module.css";

export function HouseholdLoading({ name }: { name: string }) {
  const titleId = useId();
  return (
    <AccessibleDialog titleId={titleId} className={`restok-theme ${styles.overlay}`} onClose={() => {}}>
      <div aria-hidden="true" className={styles.skeleton}>
        <Skeleton rows={5} />
      </div>
      <div className={styles.message}>
        <div className={styles.icon} aria-hidden="true"><span /></div>
        <h2 id={titleId} tabIndex={-1} data-dialog-initial-focus>
          {name ? `Carregando ${name}…` : "Carregando a casa…"}
        </h2>
      </div>
    </AccessibleDialog>
  );
}
