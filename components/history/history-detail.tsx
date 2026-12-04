"use client";

import { useLayoutEffect, useRef } from "react";
import { ArrowLeft, Clock, House } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATEGORY_ORDER, type ShoppingItem, type ShoppingList } from "@/lib/types";
import { formatBRL, groupItems, itemSubtotal } from "@/lib/utils";
import { historyDate, historySummary } from "./history-model";
import styles from "./history.module.css";

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });

export function HistoryDetail({ list, onBack }: { list: ShoppingList; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = historySummary(list);
  const groups = groupItems(list.items);
  const date = historyDate(list);
  useLayoutEffect(() => { heading.current?.focus(); }, [list.id]);

  return (
    <div className={`${styles.page} ${styles.detail}`}>
      <div><Button variant="quiet" className={styles.back} onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />Histórico de compras
      </Button></div>
      <header className={styles.heading}>
        <h1 ref={heading} tabIndex={-1}>{list.name}</h1>
        <p><time dateTime={date}>{longDate.format(new Date(date))}</time> · {list.items.length} {list.items.length === 1 ? "item" : "itens"}</p>
      </header>
      <section className={styles.summary} aria-label="Resumo da compra concluída">
        <dl className={styles.detailTotals}>
          <div><dt>Total registrado</dt><dd>{formatBRL(summary.total)}</dd></div>
          <div><dt>Comprados</dt><dd>{summary.purchased}</dd></div>
          <div><dt>Já tínhamos</dt><dd>{summary.alreadyHave}</dd></div>
          <div><dt>Pendentes</dt><dd>{summary.pending}</dd></div>
        </dl>
        <p>Considera apenas os itens comprados com preço informado.</p>
      </section>
      {list.items.length ? CATEGORY_ORDER.map(category => groups[category]?.length ? (
        <section key={category} aria-label={category}>
          <h2 className={styles.category}>{category}</h2>
          <div className={styles.table} role="table" aria-label={`Itens de ${category}`}>
            <div className={styles.tableHeader} role="row">
              <span role="columnheader">Produto</span><span role="columnheader">Qtd.</span>
              <span role="columnheader">Preço unitário</span><span role="columnheader">Subtotal</span>
            </div>
            {groups[category].map(item => <HistoryItem key={item.id} item={item} />)}
          </div>
        </section>
      ) : null) : <p className={styles.meta}>Esta compra foi concluída sem itens.</p>}
    </div>
  );
}

function HistoryItem({ item }: { item: ShoppingItem }) {
  const purchased = item.status === "purchased";
  const price = purchased ? item.unitPrice : undefined;
  const pending = item.status === "pending";
  return (
    <div role="row" className={styles.item} data-household-placeholder>
      <div role="cell" className={styles.itemName}>
        <h3>{item.name}</h3>
      </div>
      <div role="cell" className={styles.quantity}>
        {!purchased && <span className={styles.exception} data-pending={pending || undefined}>
          {pending ? <Clock size={12} aria-hidden="true" /> : <House size={12} aria-hidden="true" />}
          {pending ? "Pendente" : "Já tínhamos"}
        </span>}
        <span>{item.quantity}<span className={styles.mobileUnit}> un.</span></span>
      </div>
      <div role="cell" className={styles.unitPrice} data-known={price !== undefined || undefined}>
        {price === undefined ? "—" : <>{formatBRL(price)}<span className={styles.mobileUnit}>/un.</span></>}
      </div>
      <div role="cell" className={styles.subtotal}>
        {price !== undefined ? formatBRL(itemSubtotal(item)) : purchased ? <span className={styles.unpriced}>Sem preço informado</span> : "—"}
      </div>
    </div>
  );
}
