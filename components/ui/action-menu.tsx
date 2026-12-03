"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./button";
import styles from "./overlay.module.css";
export type ActionMenuItem={id?:string;label:string;icon?:ReactNode;onSelect:()=>void;selected?:boolean;description?:ReactNode;separator?:boolean;disabled?:boolean};
export function ActionMenu({label,children,items,triggerClassName,menuClassName,placement="end",onOpen,compactDialog}:{label:string;children:ReactNode;items:ActionMenuItem[];triggerClassName?:string;menuClassName?:string;placement?:"end"|"start"|"side";onOpen?:()=>void;compactDialog?:{open:boolean;onOpen:()=>void}}) {
  const [open,setOpen]=useState(false),[position,setPosition]=useState({top:0,left:0,maxHeight:0});
  const id=useId(),trigger=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null);
  const openAtEnd=useRef(false);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = menu.current?.offsetWidth || Math.min(272, innerWidth - 16);
      const height = Math.min(menu.current?.scrollHeight ?? items.length * 44 + 16, innerHeight - 16);
      const left = placement === "side" ? rect.right + 24 : placement === "start" ? rect.left : rect.right - width;
      const top = placement === "side" ? Math.max(8, rect.top - 12) : rect.bottom + 8 + height <= innerHeight ? rect.bottom + 8 : Math.max(8, rect.top - height - 8);
      setPosition({ top, left: Math.max(8, Math.min(left, innerWidth - width - 8)), maxHeight: innerHeight - top - 8 });
    };
    place();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    if (menu.current) observer?.observe(menu.current);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, items.length, placement]);
  useEffect(()=>{if(!open)return;const entries=menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)");const initial=openAtEnd.current?entries?.[entries.length-1]:entries?.[0];initial?.focus();const key=(event:globalThis.KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setOpen(false);trigger.current?.focus();}else if(event.key==="Tab"){setOpen(false);trigger.current?.focus();}};const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!menu.current?.contains(event.target)&&!trigger.current?.contains(event.target))setOpen(false);};document.addEventListener("keydown",key);document.addEventListener("pointerdown",outside);return()=>{document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",outside);};},[open]);
  function move(event:KeyboardEvent<HTMLDivElement>){
    if(event.key === "Escape" || event.key === "Tab") {
      event.stopPropagation();
      if(event.key === "Escape") event.preventDefault();
      setOpen(false); trigger.current?.focus(); return;
    }
    const buttons=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)")??[]);const current=buttons.indexOf(document.activeElement as HTMLButtonElement);const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:event.key==="ArrowDown"?(current+1)%buttons.length:event.key==="ArrowUp"?(current-1+buttons.length)%buttons.length:-1;if(next<0)return;event.preventDefault();buttons[next]?.focus();}
  const show = (atEnd = false) => {
    onOpen?.();
    if (compactDialog && !window.matchMedia("(min-width: 1024px)").matches) {
      compactDialog.onOpen();
      return;
    }
    openAtEnd.current = atEnd;
    setOpen(true);
  };
  return <>
    <Button ref={trigger} variant="secondary" aria-label={label} title={label} aria-haspopup={compactDialog ? undefined : "menu"} aria-expanded={open || Boolean(compactDialog?.open)} aria-controls={open ? id : undefined} className={triggerClassName}
      onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          show(event.key === "ArrowUp");
        }
      }} onClick={() => { if (open) setOpen(false); else show(); }}>{children}</Button>
    {open ? createPortal(
      <div ref={menu} id={id} role="menu" aria-label={label} onKeyDown={move} className={`restok-theme ${styles.menu} ${menuClassName ?? ""}`} style={position}>
        {items.map(item => <button key={item.id ?? item.label} type="button" role="menuitem" tabIndex={-1} aria-current={item.selected || undefined} disabled={item.disabled} data-separated={item.separator || undefined} className={styles.menuitem}
          onClick={() => { setOpen(false); trigger.current?.focus(); item.onSelect(); }}>{item.icon}{item.description ?? item.label}</button>)}
      </div>, trigger.current?.closest("dialog") ?? document.body,
    ) : null}
  </>;
}
