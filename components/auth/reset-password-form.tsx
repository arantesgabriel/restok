"use client";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AuthFrame } from "./auth-frame";
import { AuthError } from "./auth-error";
import { PasswordField } from "./password-field";
import styles from "./auth.module.css";
export function ResetPasswordForm() {
  const [updated,setUpdated]=useState(false);
  const title=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{if(updated)title.current?.focus();},[updated]);
  const [password,setPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [error,setError]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);
  const lock=useRef(false);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(lock.current)return;setError(null);
    if(password!==confirmation){setError("As senhas não coincidem.");return;}
    lock.current=true;setSaving(true);
    try{
      const client=getSupabaseBrowserClient();
      if(!client){setError("A autenticação está indisponível no momento. Tente novamente mais tarde.");return;}
      const result=await client.auth.updateUser({password});
      if(result.error){setError("Este link expirou ou já foi usado. Solicite uma nova redefinição e tente novamente.");return;}
      setPassword("");setConfirmation("");setUpdated(true);
    }catch{setError("Não foi possível atualizar a senha. Verifique sua conexão e tente novamente.");}
    finally{lock.current=false;setSaving(false);}
  };
  if(updated) return <AuthFrame>
    <span className={styles.successIcon}><CircleCheck aria-hidden="true" /></span>
    <header className={styles.heading}><h1 ref={title} tabIndex={-1}>Senha atualizada</h1><p className={styles.muted}>Você já pode entrar na sua conta com a nova senha.</p></header>
    <Link href="/login" className={styles.primaryLink}>Voltar para o login</Link>
    <Link href="/app?flow=onboarding" className={styles.back}>Continuar para o Restok</Link>
  </AuthFrame>;
  return <AuthFrame><Link href="/login" className={styles.back}><ArrowLeft size={16} />Voltar para o login</Link><header className={styles.heading}><h1 id="reset-title">Escolha uma nova senha</h1><p className={styles.muted}>Use uma senha segura para proteger sua conta.</p></header>
    <form className={styles.form} onSubmit={submit} aria-labelledby="reset-title" aria-busy={saving}>
      <p className={styles.sr} role="status">{saving ? "Salvando…" : ""}</p>
      <PasswordField id="new-password" label="Nova senha" placeholder="Digite sua senha" hint="Use pelo menos 6 caracteres." required minLength={6} autoComplete="new-password" disabled={saving} aria-invalid={Boolean(error)} aria-describedby={error ? "reset-error" : undefined} value={password} onChange={event=>setPassword(event.target.value)}/>
      <PasswordField placeholder="Digite sua senha" id="confirm-password" label="Confirme a nova senha" required minLength={6} autoComplete="new-password" disabled={saving} aria-invalid={Boolean(error)} aria-describedby={error ? "reset-error" : undefined} value={confirmation} onChange={event=>setConfirmation(event.target.value)}/>
      {error ? <AuthError id="reset-error">{error}</AuthError> : null}
      <Button type="submit" busy={saving}>{saving ? "Salvando…" : "Atualizar senha"}</Button>
      {error?.startsWith("Este link") && <Link href="/login?flow=recovery" className={styles.back}>Solicitar um novo link</Link>}
    </form></AuthFrame>;
}
