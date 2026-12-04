"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { IconButton } from "./icon-button";
import styles from "./overlay.module.css";
export function Sheet({title,titleIcon,description,children,onClose,wide=false,formLayout=false,purchase=false,fitKeyboard=purchase,panelClassName,footer}:{title:string;titleIcon?:ReactNode;description?:string;children:ReactNode;onClose:()=>void;wide?:boolean;formLayout?:boolean;purchase?:boolean;fitKeyboard?:boolean;panelClassName?:string;footer?:ReactNode}) {
  const id=useId();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = panel.current?.closest("dialog");
    if (!fitKeyboard || !viewport || !dialog) return;
    const fitViewport = () => {
      if (Math.abs(viewport.scale - 1) < 0.01) {
        dialog.style.setProperty("--purchase-sheet-viewport-height", `${viewport.height}px`);
        dialog.style.setProperty("--purchase-sheet-viewport-top", `${viewport.offsetTop}px`);
      } else {
        dialog.style.removeProperty("--purchase-sheet-viewport-height");
        dialog.style.removeProperty("--purchase-sheet-viewport-top");
      }
      dialog.toggleAttribute("data-sheet-keyboard", Math.abs(viewport.scale - 1) < 0.01 && window.innerHeight - viewport.height > 100);
    };
    fitViewport();
    viewport.addEventListener("resize", fitViewport);
    viewport.addEventListener("scroll", fitViewport);
    window.addEventListener("resize", fitViewport);
    return () => {
      viewport.removeEventListener("resize", fitViewport);
      viewport.removeEventListener("scroll", fitViewport);
      window.removeEventListener("resize", fitViewport);
    };
  }, [fitKeyboard]);
  return <AccessibleDialog titleId={id} onClose={onClose} className={`restok-theme ${styles.dialog}`}>
    <section ref={panel} data-sheet-panel data-purchase-sheet={purchase || undefined} className={`${styles.panel} ${wide?styles.wide:""} ${formLayout?styles.formPanel:""} ${panelClassName ?? ""}`}>
      <header className={styles.header}>
        <div><h2 id={id} tabIndex={-1} data-dialog-initial-focus>{titleIcon}{title}</h2>{description ? <p>{description}</p> : null}</div>
        <IconButton label="Fechar" onClick={onClose} variant="quiet"><X size={18}/></IconButton>
      </header>
      <div data-sheet-body className={styles.body}>{children}</div>
      {footer ? <footer data-sheet-footer className={styles.footer}>{footer}</footer> : null}
    </section>
  </AccessibleDialog>;
}
