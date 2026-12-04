"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, Mail, MailCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { AuthFrame } from "./auth-frame";
import { AuthError } from "./auth-error";
import { PasswordField } from "./password-field";
import { useLoginForm } from "./use-login-form";
import styles from "./auth.module.css";

export function LoginForm() {
  const view = useLoginForm();
  const heading = useRef<HTMLHeadingElement>(null);
  const changedScreen = useRef(false);
  const { recovery, isSignUp } = view;

  useEffect(() => {
    if (changedScreen.current || recovery || isSignUp) heading.current?.focus();
    changedScreen.current = true;
  }, [recovery, isSignUp]);

  const describedBy = view.error ? "login-error" : undefined;
  const email = <div className={styles.withIcon}><Mail size={17} aria-hidden="true" /><Field id="email" label="E-mail" type="email" required autoComplete="email"
    autoCapitalize="none" disabled={view.busy} aria-invalid={view.emailInvalid || undefined}
    aria-describedby={describedBy} value={view.email} onChange={event => view.setEmail(event.target.value)}
    placeholder="voce@exemplo.com" /></div>;
  const error = view.error && <AuthError id="login-error">{view.error}</AuthError>;

  if (recovery === "sent") return <AuthFrame>
    <span className={styles.successIcon}><MailCheck aria-hidden="true" /></span>
    <header className={styles.heading}>
      <h1 tabIndex={-1} ref={heading}>Confira seu e-mail</h1>
      <p className={styles.muted}>Se houver uma conta vinculada a esse e-mail, você receberá um link para redefinir sua senha.</p>
    </header>
    <Button variant="secondary" onClick={() => view.showRecovery("request")}>Informar outro e-mail</Button>
    <Button variant="quiet" onClick={() => view.showRecovery(null)}>Voltar para o login</Button>
  </AuthFrame>;

  if (recovery === "request") return <AuthFrame>
    <Button className={styles.back} variant="quiet" disabled={view.busy} onClick={() => view.showRecovery(null)}><ArrowLeft size={16} />Voltar para o login</Button>
    <header className={styles.heading}>
      <h1 id="recovery-title" tabIndex={-1} ref={heading}>Esqueceu a senha?</h1>
      <p className={styles.muted}>Informe o e-mail da sua conta para receber as instruções de recuperação.</p>
    </header>
    <form onSubmit={view.sendReset} className={styles.form} aria-labelledby="recovery-title" aria-busy={view.resetting}>
      {email}
      {error}
      <Button type="submit" busy={view.resetting}>{view.resetting ? "Enviando…" : "Enviar link de recuperação"}</Button>
    </form>
  </AuthFrame>;

  if (view.accountCreated) return <AuthFrame panel="access">
    <header className={styles.heading}>
      <h1 ref={view.successTitleRef} tabIndex={-1} aria-describedby="login-success-detail">Confira seu email</h1>
      <p id="login-success-detail" className={styles.muted}>{view.message}</p>
    </header>
    <Button variant="secondary" onClick={view.switchMode}>Voltar para o login</Button>
  </AuthFrame>;

  return <AuthFrame panel="access">
    <header className={styles.heading}>
      <h1 id="login-title" ref={heading} tabIndex={-1}>{isSignUp ? "Crie sua conta" : "Entre na sua conta"}</h1>
      <p className={styles.muted}>{isSignUp ? "Use seu nome e e-mail. Depois, crie uma casa ou aceite um convite." : "Acesse suas casas e organize suas próximas compras."}</p>
    </header>
    <form onSubmit={view.submit} className={styles.form} aria-labelledby="login-title" aria-busy={view.busy}>
      <p className={styles.sr} role="status">{view.loading ? isSignUp ? "Criando..." : "Entrando..." : ""}</p>
      {isSignUp && <div className={styles.withIcon}><UserRound size={17} aria-hidden="true" /><Field id="name" label="Seu nome" required maxLength={80} autoComplete="name"
        placeholder="Como podemos chamar você?" disabled={view.busy} value={view.name}
        onChange={event => view.setName(event.target.value)} aria-describedby={describedBy}
        aria-invalid={view.error?.startsWith("Informe seu nome") || undefined} /></div>}
      {email}
      <PasswordField key={isSignUp ? "signup" : "login"} id="password" label="Senha" required minLength={6}
        placeholder="Digite sua senha" autoComplete={isSignUp ? "new-password" : "current-password"}
        hint={isSignUp ? "Use pelo menos 6 caracteres." : undefined} disabled={view.busy}
        aria-invalid={view.passwordInvalid || undefined} aria-describedby={describedBy}
        value={view.password} onChange={event => view.setPassword(event.target.value)} />
      <div className={styles.meta}>
        <Checkbox checked={view.rememberEmail} disabled={view.busy} onChange={event => view.setRememberEmail(event.target.checked)}>Lembrar e-mail</Checkbox>
        {!isSignUp && <Button variant="quiet" onClick={() => view.showRecovery("request")} disabled={view.busy}>Esqueceu a senha?</Button>}
      </div>
      {error}
      <Button type="submit" busy={view.loading}>{view.loading ? isSignUp ? "Criando..." : "Entrando..." : isSignUp ? "Criar conta" : "Entrar"}</Button>
      <p className={styles.switch}>
        {isSignUp ? "Já tem conta?" : "Não tem conta?"}
        <Button variant="quiet" disabled={view.busy} onClick={view.switchMode}>{isSignUp ? "Entrar" : "Criar conta"}</Button>
      </p>
    </form>
  </AuthFrame>;
}
