"use client";

import { Check, ChevronDown, House, Settings } from "lucide-react";
import { useRef, useState } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useDialogClose } from "@/components/ui/use-dialog-close";
import { loadHouseholdMembers } from "@/lib/supabase/data";
import type { HouseholdSummary } from "@/lib/types";
import styles from "./purchase-house-switcher.module.css";

export function PurchaseHouseSwitcher({ name, activeId, households, onSelect, onManage, textTrigger = false, selectionError }: {
  name: string;
  activeId?: string;
  households: HouseholdSummary[];
  onSelect: (id: string) => Promise<boolean>;
  onManage?: () => void;
  textTrigger?: boolean;
  selectionError?: string;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string>();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const pending = useRef(false);
  const requestClose = useDialogClose();
  const close = () => textTrigger ? setMobileOpen(false) : requestClose(() => setMobileOpen(false));

  const loadCounts = async () => {
    const entries = await Promise.allSettled(households.map(async (household) => {
      const members = await loadHouseholdMembers(household.id);
      return members ? [household.id, members.length] as const : null;
    }));
    setCounts(Object.fromEntries(entries.flatMap((entry) => entry.status === "fulfilled" && entry.value ? [entry.value] : [])));
  };

  const select = async (id: string) => {
    if (pending.current) return;
    if (id === activeId) {
      if (mobileOpen) close();
      return;
    }
    pending.current = true;
    setPendingId(id);
    try {
      if (await onSelect(id) && mobileOpen) setMobileOpen(false);
    } finally {
      pending.current = false;
      setPendingId(undefined);
    }
  };

  const options = households.map((household) => {
    const selected = household.id === activeId;
    const count = counts[household.id];
    const caption = household.id === pendingId ? "Carregando casa…" : count === undefined ? null : `${count} ${count === 1 ? "pessoa" : "pessoas"}`;
    return {
      household,
      selected,
      content: <><span className={styles.icon}><House size={15} /></span><span className={styles.identity}><strong>{household.name}</strong>{caption ? <small>{caption}</small> : null}</span>{selected ? <Check className={styles.check} size={14} aria-hidden="true" /> : null}</>,
    };
  });

  return <>
    <ActionMenu label={textTrigger ? "Trocar casa" : `Casas e pessoas: ${name}`} placement={textTrigger ? "end" : "side"} triggerClassName={textTrigger ? styles.textTrigger : styles.trigger} menuClassName={styles.menu}
      onOpen={() => void loadCounts()} compactDialog={{ open: mobileOpen, onOpen: () => setMobileOpen(true) }}
      items={[
        ...options.map(({ household, selected, content }) => ({ id: household.id, label: household.name, description: content, selected, disabled: Boolean(pendingId), onSelect: () => void select(household.id) })),
        ...(onManage ? [{ label: "Gerenciar casas", icon: <Settings size={16} />, separator: true, onSelect: onManage }] : []),
      ]}
    >{textTrigger ? "Trocar casa" : <><House size={16} className={styles.triggerIcon} /><span className={styles.triggerName}>{name}</span><ChevronDown size={13} aria-hidden="true" /></>}</ActionMenu>
    {mobileOpen ? <Sheet purchase title="Trocar casa" onClose={close} panelClassName={pendingId ? styles.pendingPicker : undefined}>
      {selectionError && <p role="alert">{selectionError}</p>}
      <ul className={styles.houses} aria-label="Suas casas">
        {options.map(({ household, selected, content }) => <li key={household.id}>
          <Button variant="quiet" className={styles.house} aria-current={selected || undefined} disabled={Boolean(pendingId)} onClick={() => void select(household.id)}>{content}</Button>
        </li>)}
      </ul>
      {onManage && <Button variant="quiet" className={styles.manage} onClick={() => requestClose(() => { setMobileOpen(false); onManage(); })}><Settings size={16} />Gerenciar casas</Button>}
    </Sheet> : null}
  </>;
}
