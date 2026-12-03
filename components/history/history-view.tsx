"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronRight, ShoppingBasket } from "lucide-react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { useDialogClose } from "@/components/ui/use-dialog-close";
import type { ShoppingList } from "@/lib/types";
import { formatBRL, monthLabel, shortDate } from "@/lib/utils";
import { completedHistory, filterHistory, historyDate, historyMonths, historySummary, type HistoryPeriod } from "./history-model";
import styles from "./history.module.css";

const periods = [
  { kind: "all", label: "Todos os períodos" },
  { kind: "days", label: "Últimos 30 dias" },
  { kind: "months", label: "Últimos 3 meses" },
  { kind: "year", label: "Ano atual" },
  { kind: "custom", label: "Selecionar mês e ano" },
] as const;

export function HistoryView({ lists, onOpen, returnToId, period, onPeriodChange }: {
  lists: ShoppingList[];
  onOpen: (list: ShoppingList) => void;
  returnToId?: string | null;
  period: HistoryPeriod;
  onPeriodChange: (period: HistoryPeriod) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const [customOpen, setCustomOpen] = useState(false);
  const completed = completedHistory(lists);
  const now = new Date();
  const visible = filterHistory(completed, period, now);
  const total = visible.reduce((sum, list) => sum + historySummary(list).total, 0);
  const currentLabel = period.kind === "custom"
    ? monthLabel(new Date(period.year, period.month, 1).toISOString())
    : periods.find(option => option.kind === period.kind)?.label;

  useLayoutEffect(() => {
    (rows.current.get(returnToId ?? "") ?? heading.current)?.focus();
  }, [returnToId]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 ref={heading} tabIndex={-1}>Histórico de compras</h1>
          <p>Consulte suas compras e gastos anteriores.</p>
        </div>
        <div className={styles.period}>
          <ActionMenu label={`Período: ${currentLabel}`} triggerClassName={styles.trigger} menuClassName={styles.menu} items={periods.map(option => {
            const selected = option.kind === period.kind;
            return {
              label: option.label,
              selected,
              description: <>{option.label}{selected && <CheckCircle2 size={15} aria-hidden="true" />}</>,
              onSelect: () => option.kind === "custom" ? setCustomOpen(true) : onPeriodChange({ kind: option.kind }),
            };
          })}>
            <CalendarDays size={18} aria-hidden="true" /><span>{currentLabel}</span><ChevronDown size={16} aria-hidden="true" />
          </ActionMenu>
        </div>
      </header>
      <dl className={styles.overview} aria-live="polite">
        <div><dt>Total registrado</dt><dd>{formatBRL(total)}</dd></div>
        <div><dt>Compras<span className={styles.desktopLabel}> concluídas</span></dt><dd>{visible.length}</dd></div>
      </dl>
      {visible.length ? historyMonths(visible).map(month => (
        <section key={month.label} aria-label={month.label} className={styles.month}>
          <div className={styles.monthHeading}>
            <h2>{month.label}</h2>
            <span>{month.lists.length} {month.lists.length === 1 ? "compra" : "compras"}</span>
          </div>
          <ol className={styles.records}>{month.lists.map(list => {
            const { purchased, total } = historySummary(list);
            return (
              <li key={list.id}>
                <button type="button" className={styles.record}
                  ref={node => { if (node) rows.current.set(list.id, node); else rows.current.delete(list.id); }}
                  onClick={() => onOpen(list)}>
                  <span className={styles.recordInfo}>
                    <span className={styles.recordIcon}><ShoppingBasket size={17} aria-hidden="true" /></span>
                    <span className={styles.recordName}>{list.name}</span>
                    <span className={styles.meta}><time dateTime={historyDate(list)}>{shortDate(historyDate(list)).replace(" de ", " ").replace(".", "")}</time> · {list.items.length} {list.items.length === 1 ? "item" : "itens"}</span>
                  </span>
                  <span className={styles.counts}>{purchased} {purchased === 1 ? "comprado" : "comprados"}</span>
                  <span className={styles.recordTotal}>{formatBRL(total)}<ChevronRight size={16} aria-hidden="true" /></span>
                </button>
              </li>
            );
          })}</ol>
        </section>
      )) : (
        <section className={styles.empty}>
          <h2>{completed.length ? "Nenhuma compra neste período" : "Nenhuma compra concluída"}</h2>
          {!completed.length && <p>As compras finalizadas aparecem aqui.</p>}
        </section>
      )}
      {customOpen && <CustomPeriod period={period} now={now} completed={completed}
        onDismiss={() => setCustomOpen(false)} onApply={onPeriodChange} />}
    </div>
  );
}

function CustomPeriod({ period, now, completed, onDismiss, onApply }: {
  period: HistoryPeriod;
  now: Date;
  completed: ShoppingList[];
  onDismiss: () => void;
  onApply: (period: HistoryPeriod) => void;
}) {
  const formId = useId();
  const requestClose = useDialogClose();
  const initialDate = completed[0] ? new Date(historyDate(completed[0])) : now;
  const [month, setMonth] = useState(period.kind === "custom" ? period.month : initialDate.getMonth());
  const [year, setYear] = useState(period.kind === "custom" ? period.year : initialDate.getFullYear());
  const yearsInHistory = completed.map(list => new Date(historyDate(list)).getFullYear()).filter(Number.isFinite);
  const latest = Math.max(now.getFullYear(), year, ...yearsInHistory);
  const earliest = Math.min(now.getFullYear(), year, ...yearsInHistory);
  const years = Array.from({ length: latest - earliest + 1 }, (_, index) => latest - index);
  const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long" });
  const close = () => requestClose(onDismiss);

  return (
    <Sheet title="Selecionar mês e ano" onClose={close} panelClassName={styles.periodPanel}
      footer={<>
        <Button variant="secondary" onClick={close}>Cancelar</Button>
        <Button type="submit" form={formId}>Aplicar</Button>
      </>}>
      <form id={formId} className={styles.periodForm} onSubmit={event => {
        event.preventDefault();
        if (close()) onApply({ kind: "custom", month, year });
      }}>
        <Select label="Mês" value={month} onChange={event => setMonth(Number(event.target.value))}>
          {Array.from({ length: 12 }, (_, index) => {
            const name = monthFormatter.format(new Date(2026, index, 1));
            return <option key={index} value={index}>{name[0].toUpperCase() + name.slice(1)}</option>;
          })}
        </Select>
        <Select label="Ano" value={year} onChange={event => setYear(Number(event.target.value))}>
          {years.map(option => <option key={option}>{option}</option>)}
        </Select>
      </form>
    </Sheet>
  );
}
