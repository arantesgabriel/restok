"use client";

import { useId, useRef, useState } from "react";
import { House, Plus } from "lucide-react";
import { PurchaseHouseSwitcher } from "@/components/app/purchase-house-switcher";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { changeHouseholdMemberRole, leaveHousehold, removeHouseholdMember, revokeHouseholdInvite, transferHouseholdOwnership } from "@/lib/supabase/data";
import { MemberIdentity, MemberRow, type MemberAction } from "./member-row";
import { formatDate, inviteStatus, roleLabel } from "./household-model";
import { useHouseholdManager, type ManagerProps } from "./use-household-manager";
import styles from "./households.module.css";

type Confirmation = MemberAction | { kind: "leave" | "blocked" } | { kind: "revoke"; id: string };
type Dialog = Confirmation | { kind: "create" | "invite" };

const confirmationCopy = {
  remove: ["Remover pessoa?", "Remover pessoa", "Essa pessoa perderá o acesso aos dados desta casa.", "Pessoa removida da casa."],
  transfer: ["Transferir propriedade?", "Transferir propriedade", "Esta pessoa será proprietária da casa. Você passará a ser administrador.", "Propriedade transferida."],
  role: ["Alterar papel", "Alterar papel", "", "Papel atualizado."],
  revoke: ["Revogar convite?", "Revogar convite", "O convite deixará de funcionar e não poderá ser usado.", "Convite revogado."],
  leave: ["Sair desta casa?", "Sair desta casa", "Você perderá o acesso aos dados desta casa.", "Você saiu da casa."],
  blocked: ["Transfira a propriedade antes de sair", "Entendi", "Você é a única pessoa proprietária. Transfira a propriedade para outra pessoa para poder sair desta casa.", ""],
} as const;

export function HouseholdManager(props: ManagerProps & { inline?: boolean }) {
  const view = useHouseholdManager(props);
  const house = props.activeHousehold;
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [newName, setNewName] = useState("");
  const [role, setRole] = useState<"member" | "admin">("admin");
  const formId = useId();
  const returnFocus = useRef<HTMLElement | null>(null);
  const peopleHeading = useRef<HTMLHeadingElement>(null);

  function open(action: Dialog, trigger?: HTMLElement | null) {
    returnFocus.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    view.clearError();
    if (action.kind === "role" && "member" in action) setRole(action.member.role === "admin" ? "member" : "admin");
    setDialog(action);
  }

  function closeDialog() {
    setDialog(null);
    const trigger = returnFocus.current;
    requestAnimationFrame(() => {
      const destination = trigger?.isConnected ? trigger : peopleHeading.current;
      destination?.focus();
    });
  }

  function dismiss() {
    if (view.busy) return;
    if (dialog?.kind === "invite") view.setCreatedLink("");
    view.clearError();
    closeDialog();
  }

  async function confirm(action: Confirmation) {
    if (action.kind === "blocked") { dismiss(); return; }
    if (action.kind === "leave" && view.lastOwner) return;
    const operation = () => {
      switch (action.kind) {
        case "role": return changeHouseholdMemberRole(house.id, action.member.userId, role);
        case "transfer": return transferHouseholdOwnership(house.id, action.member.userId);
        case "remove": return removeHouseholdMember(house.id, action.member.userId);
        case "revoke": return revokeHouseholdInvite(action.id);
        default: return leaveHousehold(house.id);
      }
    };
    if (await view.perform(operation, confirmationCopy[action.kind][3])) {
      if (action.kind === "leave") {
        setDialog(null);
        props.onClose();
      } else closeDialog();
    }
  }

  function renderDialog() {
    if (!dialog) return null;
    const error = view.error && <p role="alert" className={styles.error}>{view.error}</p>;
    if (dialog.kind === "create") {
      return <Sheet title="Nova casa" panelClassName={styles.dialogPanel} onClose={dismiss} fitKeyboard footer={<>
        <Button variant="quiet" disabled={view.busy} onClick={dismiss}>Cancelar</Button>
        <Button type="submit" form={formId} busy={view.busy} disabled={!newName.trim() && !view.pendingHouseholdId}>
          {view.pendingHouseholdId ? "Tentar carregar a casa" : "Criar casa"}
        </Button>
      </>}>
        <form id={formId} className={styles.form} onSubmit={event => {
          event.preventDefault();
          if (view.pendingHouseholdId) void view.retryCreated();
          else if (newName.trim()) void view.create(newName);
        }}>
          <Field label="Nome da nova casa" required maxLength={80} disabled={view.busy || Boolean(view.pendingHouseholdId)}
            value={newName} onChange={event => setNewName(event.target.value)} />
          <p className={styles.meta}>Até 80 caracteres.</p>
          {error}
        </form>
      </Sheet>;
    }
    if (dialog.kind === "invite") {
      if (!view.createdLink && !view.error) return null;
      const created = Boolean(view.createdLink);
      return <Sheet title={created ? "Convite criado" : "Não foi possível criar o convite"} panelClassName={styles.dialogPanel}
        onClose={dismiss} footer={created ? <>
          <Button variant="quiet" disabled={view.busy} onClick={dismiss}>Ocultar link</Button>
          <Button onClick={() => void view.copyInvite()}>Copiar link</Button>
        </> : <Button onClick={dismiss}>Entendi</Button>}>
        <div className={styles.form}>
          {created && <>
            <Field label="Link do convite" readOnly value={view.createdLink} onFocus={event => event.currentTarget.select()} />
            <p className={styles.meta}>Válido por 14 dias e só pode ser usado uma vez.</p>
            <p className={styles.meta}>O link fica visível apenas nesta tela.</p>
          </>}
          {error}
        </div>
      </Sheet>;
    }
    const action = dialog as Confirmation;
    const [title, label, description] = confirmationCopy[action.kind];
    const safe = action.kind === "role" || action.kind === "blocked";
    return <Sheet title={title} panelClassName={styles.dialogPanel} onClose={dismiss} footer={<>
      {action.kind !== "blocked" && <Button variant="quiet" disabled={view.busy} onClick={dismiss}>Cancelar</Button>}
      <Button variant={safe ? "primary" : "danger"} className={safe ? undefined : styles.destructive}
        busy={view.busy} onClick={() => void confirm(action)}>{label}</Button>
    </>}>
      <div className={styles.form}>
        {"member" in action ? <MemberIdentity member={action.member} houseName={house.name} /> : <strong className={styles.name}>{house.name}</strong>}
        {action.kind === "role" ? <>
          <Select label="Novo papel" value={role} disabled={view.busy} onChange={event => setRole(event.target.value as typeof role)}>
            <option value="member">Membro</option><option value="admin">Administrador</option>
          </Select>
          <p className={styles.meta}>O novo papel será {roleLabel(role)}.</p>
        </> : <p className={styles.meta}>{description}</p>}
        {action.kind === "transfer" && <p className={styles.error}>Revise a pessoa selecionada antes de confirmar.</p>}
        {error}
      </div>
    </Sheet>;
  }

  const content = <div className={styles.manager}>
    {!dialog && view.error && <p className={styles.error} role="alert">{view.error}</p>}
    <section className={styles.section} aria-labelledby={`${formId}-house`}>
      <div className={styles.sectionHeading}>
        <h2 id={`${formId}-house`}>Casa atual</h2>
        {props.enabled && <Button variant="quiet" className={styles.quietAction} disabled={view.busy} onClick={() => open({ kind: "create" })}><Plus size={15} />Nova casa</Button>}
      </div>
      <div className={styles.activeHouseCard}>
        <House size={18} aria-hidden="true" />
        <div><p className={styles.name}>{house.name}</p><p className={styles.meta}>
          {view.loading ? "Carregando pessoas…" : view.loadError ? "Participantes indisponíveis" : `${view.members.length} ${view.members.length === 1 ? "pessoa" : "pessoas"}`} · {roleLabel(house.role)}
        </p></div>
        {props.enabled && <PurchaseHouseSwitcher name={house.name} activeId={house.id} households={props.households}
          onSelect={view.select} textTrigger selectionError={!dialog ? view.error : undefined} />}
      </div>
    </section>

    <section className={styles.section} aria-labelledby={`${formId}-people`}>
      <div className={styles.sectionHeading}>
        <h2 id={`${formId}-people`} ref={peopleHeading} tabIndex={-1}>Pessoas{!view.loading && !view.loadError && ` · ${view.members.length}`}</h2>
        {view.canInvite && props.enabled && <Button busy={view.busy && dialog?.kind === "invite"} disabled={view.busy || view.loading || view.loadError}
          onClick={() => { open({ kind: "invite" }); void view.makeInvite(); }}>Criar convite</Button>}
      </div>
      {!props.enabled ? <p className={styles.stateCard}>Conecte sua conta para carregar pessoas e convites.</p>
        : view.loading ? <p role="status" className={styles.stateCard}>Carregando pessoas…</p>
        : view.loadError ? <div role="alert" className={styles.stateCard}>
          <p>Não foi possível carregar as pessoas e convites.</p>
          <Button variant="secondary" onClick={() => void view.refresh()}>Tentar novamente</Button>
        </div> : view.members.length ? <ul className={styles.members}>{view.members.map(member => (
          <MemberRow key={member.userId} member={member} houseName={house.name} role={house.role}
            enabled={props.enabled} busy={view.busy} onAction={open} />
        ))}</ul> : <p className={styles.stateCard}>Nenhuma pessoa encontrada nesta casa.</p>}
    </section>

    {view.canInvite && props.enabled && <section className={styles.section} aria-labelledby={`${formId}-invites`}>
      <h2 id={`${formId}-invites`}>Convites recentes</h2>
      {view.loading ? <p className={styles.stateCard}>Carregando convites…</p>
        : view.loadError ? <p className={styles.stateCard}>Convites indisponíveis até recarregar as pessoas.</p>
        : view.invites.length ? <ul className={styles.invites}>{view.invites.map(invite => {
          const status = inviteStatus(invite);
          return <li key={invite.id} data-household-placeholder>
            <div><p className={styles.name}>{status}</p><p className={styles.meta}>Criado em {formatDate(invite.createdAt)} · vence em {formatDate(invite.expiresAt)}</p></div>
            {status === "Ativo" && <Button variant="quiet" className={styles.quietAction} disabled={view.busy}
              onClick={() => open({ kind: "revoke", id: invite.id })}>Revogar</Button>}
          </li>;
        })}</ul> : <p className={styles.stateCard}>Nenhum convite encontrado.</p>}
    </section>}

    {props.enabled && view.members.some(member => member.isSelf) && <section className={styles.participation}>
      <h2>Participação na casa</h2>
      {view.lastOwner
        ? <Button variant="quiet" className={styles.blockedAction} disabled={view.busy} onClick={() => open({ kind: "blocked" })}>Transfira a propriedade antes de sair desta casa.</Button>
        : <Button variant="secondary" className={styles.dangerText} disabled={view.busy} onClick={() => open({ kind: "leave" })}>Sair desta casa</Button>}
    </section>}
    {renderDialog()}
  </div>;

  return props.inline ? <>
    <header className={styles.pageHeading}><h1>Pessoas da casa</h1><p>Gerencie a casa e quem tem acesso a ela.</p></header>
    {content}
  </> : <Sheet title="Casas e pessoas" onClose={props.onClose} panelClassName={`${styles.dialogPanel} ${styles.contextPanel}`}>{content}</Sheet>;
}
