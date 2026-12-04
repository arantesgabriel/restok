"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { House, Users } from "lucide-react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { getSignupTransitionFinished } from "@/components/auth/signup-motion";
import { AuthError } from "@/components/auth/auth-error";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { HouseholdConfirmation, OnboardingSteps } from "./household-confirmation";
import { acceptHouseholdInvite, createHousehold } from "@/lib/supabase/data";
import styles from "./onboarding.module.css";

export function HouseholdOnboarding({
  profileName,
  animate = false,
  onSignOut,
  inviteToken,
  inviteFailed,
  onActivate,
}: {
  profileName: string | null;
  email: string | null;
  inviteToken: string;
  animate?: boolean;
  onSignOut?: () => Promise<boolean>;
  inviteFailed: boolean;
  onActivate: (householdId: string) => Promise<boolean>;
}) {
  const firstName = profileName?.trim().split(/\s+/)[0];
  const [householdName, setHouseholdName] = useState(firstName ? `Casa de ${firstName}` : "Minha casa");
  const [token, setToken] = useState(inviteToken);
  const [created, setCreated] = useState<{ id: string; kind: "create" | "invite"; name?: string } | null>(null);
  const [mode, setMode] = useState<"create" | "invite">(inviteToken || inviteFailed ? "invite" : "create");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const motion = animate && window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)").matches;
    if (!motion) { title.current?.focus(); return; }
    const transitionFinished = getSignupTransitionFinished();
    if (transitionFinished) {
      let cancelled = false;
      void transitionFinished.then(() => { if (!cancelled) title.current?.focus(); });
      return () => { cancelled = true; };
    }
    const timeout = window.setTimeout(() => title.current?.focus(), 660);
    return () => window.clearTimeout(timeout);
  }, [animate]);
  const [busy, setBusy] = useState<"create" | "invite" | "activate" | "signout" | null>(null);
  const [error, setError] = useState<string | null>(inviteFailed ? "Não foi possível aceitar esse convite. Confira o link ou cole um convite válido abaixo." : null);
  const lock = useRef(false);

  const activate = async (householdId: string) => {
    setBusy("activate");
    setError(null);
    try {
      if (!(await onActivate(householdId))) {
        setError("A casa está pronta, mas não carregou. Tente novamente.");
      }
    } catch {
      setError("A casa está pronta, mas não carregou. Verifique sua conexão e tente novamente.");
    } finally {
      setBusy(null);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const create = mode === "create";
    const value = (create ? householdName : token).trim();
    if (!value || lock.current || created) return;
    lock.current = true;
    setBusy(mode);
    setError(null);
    try {
      const id = create ? await createHousehold(value) : await acceptHouseholdInvite(value);
      if (id) {
        setCreated({ id, kind: mode, name: create ? value : undefined });
      } else {
        setError(create ? "Não foi possível criar a casa. Confira o nome e tente novamente." : "Esse convite é inválido, expirou, já foi usado ou foi revogado.");
      }
    } catch {
      setError(create ? "Não foi possível criar a casa. Verifique sua conexão e tente novamente." : "Não foi possível validar o convite. Verifique sua conexão e tente novamente.");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  if (created) return <HouseholdConfirmation kind={created.kind} name={created.name} busy={busy === "activate"}
    error={error} onContinue={() => {
      if (lock.current) return;
      lock.current = true;
      void activate(created.id).finally(() => { lock.current = false; });
    }} />;

  const create = mode === "create";
  const signOut = async () => {
    if (!onSignOut || lock.current) return;
    lock.current = true;
    setBusy("signout");
    try {
      if (!(await onSignOut())) setError("Não foi possível encerrar a sessão. Tente novamente.");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  return <AuthFrame panel="setup" animate={animate}>
    <OnboardingSteps />
    <header className={styles.heading}>
      <h1 ref={title} tabIndex={-1}>Escolha como começar</h1>
      <p>Crie uma casa ou entre em uma com um convite.</p>
    </header>
    <div className={styles.choices} role="group" aria-label="Como começar">
      {([
        { value: "create", title: "Criar uma casa", detail: "Você poderá convidar quem mora com você.", Icon: House },
        { value: "invite", title: "Entrar com convite", detail: "Participe de uma casa que já existe.", Icon: Users },
      ] as const).map(({ value, title, detail, Icon }) => <label className={styles.choice} key={value}>
        <input type="radio" name="household-setup" value={value} checked={mode === value} disabled={busy !== null}
          aria-label={title} onChange={() => { setMode(value); setError(null); }} />
        <span className={styles.choiceIcon}><Icon size={18} aria-hidden="true" /></span>
        <span><strong>{title}</strong><small>{detail}</small></span>
      </label>)}
    </div>
    <form className={styles.form} onSubmit={submit}
      aria-label={create ? "Criar uma casa" : "Entrar com convite"} aria-busy={busy !== null}>
      {create ? <Field key="house-name" label="Nome da casa" required maxLength={80} value={householdName}
        hint="Você poderá alterar o nome depois." disabled={busy !== null}
        aria-invalid={Boolean(error) || undefined} aria-describedby={error ? "onboarding-error" : undefined}
        onChange={event => setHouseholdName(event.target.value)} />
        : <Field key="house-invite" label="Código do convite" value={token} required autoComplete="off"
          placeholder="Cole o código aqui" hint="Use o código compartilhado por alguém da casa."
          disabled={busy !== null} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? "onboarding-error" : undefined}
          onChange={event => setToken(event.target.value)} />}
      {error && <AuthError id="onboarding-error">{error}</AuthError>}
      <Button type="submit" busy={busy === mode} disabled={busy !== null || !(create ? householdName : token).trim()}>
        {create ? busy === "create" ? "Criando…" : "Criar casa" : busy === "invite" ? "Validando…" : "Entrar na casa"}
      </Button>
    </form>
    <footer className={styles.footer}>
      <span>Cada pessoa tem sua própria conta.</span>
      {onSignOut && <Button variant="quiet" busy={busy === "signout"} disabled={busy !== null} onClick={() => void signOut()}>Sair da conta</Button>}
    </footer>
  </AuthFrame>;
}
