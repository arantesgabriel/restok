import Link from "next/link";
import type { ReactNode } from "react";
import { Check, House, ListChecks, Users } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { RestokTheme } from "@/components/ui/theme";
import { hasSignupViewTransition } from "./signup-motion";
import styles from "./auth.module.css";

const features = [
  { Icon: ListChecks, title: "Listas de compras compartilhadas", text: "Todos veem, adicionam e marcam os itens." },
  { Icon: House, title: "Organização da casa", text: "Mantenha as compras de quem mora junto em dia." },
  { Icon: Users, title: "Convites simples", text: "Compartilhe a casa com outras pessoas." },
];

function ShoppingPreview() {
  return <div className={styles.preview}>
    <div className={styles.previewHeading}>
      <span className={styles.previewHome}><House size={22} /></span>
      <div><strong>Lista de compras</strong><small>Nossa casa</small></div>
      <div className={styles.avatars}><span>A</span><span>M</span><span>L</span></div>
    </div>
    <ul>
      {[["Leite", "2 un."], ["Pão", "1 pacote"], ["Frutas", "4 un."]].map(([name, quantity], index) =>
        <li key={name}><span className={styles.previewCheck}>{index === 0 && <Check size={12} />}</span><span>{name}</span><small>{quantity}</small></li>
      )}
    </ul>
  </div>;
}

export function AuthFrame({ children, panel, animate = false }: {
  children: ReactNode;
  panel?: "access" | "setup" | "done";
  animate?: boolean;
}) {
  const onboarding = panel === "setup" || panel === "done";
  return <RestokTheme>
    <main className={styles.page} data-panel={panel} data-enter={(animate && !hasSignupViewTransition()) || undefined}>
      <div className={styles.pane}><div className={styles.content}>
        <Link href="/" className={styles.brand} aria-label="Página inicial do Restok"><BrandMark compact /></Link>
        {children}
      </div></div>
      {panel && <aside className={styles.panel} aria-hidden="true">
        <div className={styles.panelContent}>
          {onboarding && <div className={styles.panelBrand}><BrandMark compact /></div>}
          <h2>{panel === "done" ? <>Uma casa, um<br />novo começo.</> : onboarding ? <>Sua casa, mais<br />organizada.</> : <>Organize sua casa<br />com mais leveza.</>}</h2>
          <p>{panel === "done" ? "Tudo pronto para compartilhar a rotina da sua casa." : onboarding ? "Organize as compras e convide quem divide a rotina com você." : "Listas de compras compartilhadas, organização e convites para quem mora com você. Tudo em um só lugar."}</p>
          {onboarding ? <ul className={styles.features}>{features.map(({ Icon, title, text }) =>
            <li key={title}><span><Icon size={19} /></span><div><strong>{title}</strong><small>{text}</small></div></li>
          )}</ul> : <ShoppingPreview />}
        </div>
        <p className={styles.signature}>{onboarding ? "Cada pessoa, sua conta. A casa é compartilhada." : "As compras da casa, em um só lugar."}</p>
      </aside>}
    </main>
  </RestokTheme>;
}
