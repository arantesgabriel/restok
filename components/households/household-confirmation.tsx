"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check, CircleCheck } from "lucide-react";
import { AuthError } from "@/components/auth/auth-error";
import { AuthFrame } from "@/components/auth/auth-frame";
import { Button } from "@/components/ui/button";
import styles from "./onboarding.module.css";

export function OnboardingSteps({ done = false }: { done?: boolean }) {
  return <ol className={styles.steps} aria-label="Etapas da configuração">
    {["Conta", "Casa", "Pronto"].map((step, index) => {
      const current = index === (done ? 2 : 1);
      return <li key={step} aria-current={current ? "step" : undefined}>
        <span aria-hidden="true">{done || index === 0 ? <Check size={14} /> : index + 1}</span>{step}
      </li>;
    })}
  </ol>;
}

export function HouseholdConfirmation({ kind, name, busy, error, onContinue }: {
  kind: "create" | "invite";
  name?: string;
  busy?: boolean;
  error?: string | null;
  onContinue: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  const description: ReactNode = kind === "create"
    ? <>{name} foi criada. Agora você pode organizar suas compras e convidar quem mora com você.</>
    : "Você já pode organizar as compras junto com as outras pessoas da casa.";
  return <AuthFrame panel="done">
    <OnboardingSteps done />
    <span className={styles.successIcon}><CircleCheck aria-hidden="true" /></span>
    <header className={styles.heading}>
      <h1 ref={title} tabIndex={-1}>Sua casa está pronta!</h1>
      <p>{description}</p>
    </header>
    {error && <AuthError id="household-confirmation-error">{error}</AuthError>}
    <Button busy={busy} onClick={onContinue}>{busy ? "Carregando casa…" : error ? "Tentar carregar a casa" : "Ir para a casa"}</Button>
  </AuthFrame>;
}
