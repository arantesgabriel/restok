import { Ellipsis } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { HouseholdMember, HouseholdRole } from "@/lib/types";
import { formatDate, memberLabel, memberPermissions, roleLabel } from "./household-model";
import styles from "./households.module.css";

export type MemberAction = { kind: "remove" | "transfer" | "role"; member: HouseholdMember };

export function MemberIdentity({ member, houseName }: { member: HouseholdMember; houseName?: string }) {
  const name = member.displayName?.trim();
  const initials = name?.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toLocaleUpperCase("pt-BR") ?? "?";
  return <div className={styles.person}>
    <span className={styles.avatar} aria-hidden="true">{initials}</span>
    <div className={styles.identity}>
      <p className={styles.name}>{member.isSelf && name ? <>{name} <span>(<span>Você</span>)</span></> : memberLabel(member)}</p>
      {houseName ? <p className={styles.meta}>{houseName} · {roleLabel(member.role)}</p> : <>
        <p className={styles.joined}>Desde {formatDate(member.joinedAt)}</p>
        <p className={styles.mobileRole}>{roleLabel(member.role)}</p>
      </>}
    </div>
  </div>;
}

export function MemberRow({ member, houseName, role, busy, enabled, onAction }: {
  member: HouseholdMember; houseName: string; role: HouseholdRole; busy: boolean; enabled: boolean;
  onAction: (action: MemberAction, trigger: HTMLButtonElement | null) => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const permissions = memberPermissions(role, member);
  const options: { kind: MemberAction["kind"]; label: string }[] = [];
  if (permissions.changeRole) options.push({ kind: "role", label: "Alterar papel" });
  if (permissions.transfer) options.push({ kind: "transfer", label: "Transferir propriedade" });
  if (permissions.remove) options.push({ kind: "remove", label: "Remover pessoa" });
  function select(kind: MemberAction["kind"]) {
    setOpen(false);
    onAction({ kind, member }, row.current?.querySelector<HTMLButtonElement>(":scope > button") ?? null);
  }
  function label(option: typeof options[number]): ReactNode {
    return <span className={option.kind === "remove" ? styles.dangerText : undefined}>{option.label}</span>;
  }
  return <li ref={row} className={styles.member} data-household-member-row>
    <MemberIdentity member={member} />
    <span className={styles.desktopRole}>{roleLabel(member.role)}</span>
    {enabled && options.length > 0 && <ActionMenu label={`Ações de ${memberLabel(member)}`}
      triggerClassName={styles.personTrigger} menuClassName={styles.personMenu}
      compactDialog={{ open, onOpen: () => { if (!busy) setOpen(true); } }}
      items={options.map(option => ({
        label: option.label, description: label(option), disabled: busy, onSelect: () => select(option.kind),
      }))}><Ellipsis size={19} aria-hidden="true" /></ActionMenu>}
    {open && <Sheet title="Ações da pessoa" panelClassName={styles.dialogPanel} onClose={() => setOpen(false)}>
      <MemberIdentity member={member} houseName={houseName} />
      <div className={styles.personOptions}>{options.map(option => (
        <Button key={option.kind} variant="quiet" disabled={busy} onClick={() => select(option.kind)}>{label(option)}</Button>
      ))}</div>
    </Sheet>}
  </li>;
}
