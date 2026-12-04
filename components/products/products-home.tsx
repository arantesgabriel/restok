"use client";

import { useRef, useState } from "react";
import { ArrowDownAZ, ArrowDownZA, Plus, Search, ShoppingBasket, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SearchField } from "@/components/ui/search-field";
import { ActionMenu } from "@/components/ui/action-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { LIST_BATCH_SIZE, ShowMore } from "@/components/ui/show-more";
import type { CategoryName, Product } from "@/lib/types";
import type { NameSortDirection } from "@/lib/utils";
import { ProductRow } from "./product-row";
import { useProductView } from "./use-product-view";
import styles from "./products.module.css";

type Props = {
  products: Product[];
  categorySort: Partial<Record<CategoryName, NameSortDirection>>;
  onToggleCategorySort: (category: CategoryName) => void;
  onAddProduct: () => void;
  onAddToPurchase?: (product: Product) => void;
  onToggleProduct: (id: string, selected: boolean) => void;
  onEditProduct: (product: Product) => void;
};

export function ProductsHome({ products, categorySort, onToggleCategorySort, onAddProduct, onToggleProduct, onEditProduct, onAddToPurchase }: Props) {
  const view = useProductView(products, categorySort);
  const search = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [change, setChange] = useState<{ product: Product; selected: boolean; undone: boolean } | null>(null);
  const filter = JSON.stringify([view.query, view.category, view.viewMode]);
  const [limits, setLimits] = useState({ filter, selected: LIST_BATCH_SIZE, outside: LIST_BATCH_SIZE });
  const selectedLimit = limits.filter === filter ? limits.selected : LIST_BATCH_SIZE;
  const outsideLimit = limits.filter === filter ? limits.outside : LIST_BATCH_SIZE;
  const selected = view.viewMode === "category" ? view.grouped.flatMap(section => section.products)
    : view.viewMode === "list" ? view.active : view.sorted;
  const selectedIds = new Set(selected.slice(0, selectedLimit).map(product => product.id));
  const empty = products.length === 0;
  const noResults = !empty && view.resultCount === 0;
  const categories = [...new Set(products.map(product => product.category))];

  function select(product: Product, selected: boolean, undone = false) {
    setChange({ product, selected, undone });
    onToggleProduct(product.id, selected);
    window.requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const switches = page.current?.querySelectorAll<HTMLButtonElement>("[data-product-toggle-id]");
      const moved = Array.from(switches ?? []).find(control => control.dataset.productToggleId === product.id);
      (moved ?? page.current?.querySelector<HTMLElement>(selected ? "#selected-products" : "#outside-products"))?.focus();
    });
  }

  function showMore(section: "selected" | "outside") {
    const firstAdded = section === "selected" ? selected[selectedLimit] : view.inactive[outsideLimit];
    setLimits({
      filter,
      selected: selectedLimit + (section === "selected" ? LIST_BATCH_SIZE : 0),
      outside: outsideLimit + (section === "outside" ? LIST_BATCH_SIZE : 0),
    });
    window.requestAnimationFrame(() => {
      const switches = page.current?.querySelectorAll<HTMLButtonElement>("[data-product-toggle-id]");
      Array.from(switches ?? []).find(control => control.dataset.productToggleId === firstAdded?.id)?.focus();
    });
  }

  function renderRow(product: Product) {
    return <ProductRow key={product.id} product={product}
      onEdit={() => onEditProduct(product)}
      onToggle={() => select(product, !product.active)}
      onAdd={onAddToPurchase ? () => onAddToPurchase(product) : undefined} />;
  }

  return (
    <div ref={page} className={styles.page} data-catalog-empty={empty || noResults || undefined}>
      <header className={styles.heading}>
        <h1>Produtos da casa</h1>
        {!empty && <Button className={styles.desktopAdd} onClick={onAddProduct}><Plus size={16} />Novo produto</Button>}
      </header>
      <div className={styles.toolbar}>
        <SearchField inputRef={search} label="Buscar produtos da casa" value={view.query} onValueChange={view.setQuery} />
        <ActionMenu label="Organizar produtos" triggerClassName={styles.organize} menuClassName={styles.menu} items={[
          { label: "Ordem do catálogo", selected: view.viewMode === "list", onSelect: () => view.setViewMode("list") },
          { label: "Agrupar por categoria", selected: view.viewMode === "category", onSelect: () => view.setViewMode("category") },
          { label: "Ordenar por nome A–Z", selected: view.viewMode === "alphabetical", onSelect: () => view.setViewMode("alphabetical") },
        ]}><SlidersHorizontal size={18} /></ActionMenu>
      </div>
      <div className={styles.chips} role="group" aria-label="Categorias dos produtos">
        {(["Todos", ...categories] as const).map(category => (
          <Button key={category} variant="secondary" aria-pressed={view.category === category} onClick={() => view.setCategory(category)}>{category}</Button>
        ))}
      </div>

      {empty || noResults ? (
        <div className={styles.empty} aria-live="polite">
          <EmptyState
            icon={empty ? <ShoppingBasket size={18} /> : <Search size={18} />}
            title={empty ? "Seu catálogo está vazio" : "Nenhum produto encontrado"}
            description={empty ? "Adicione seu primeiro produto para começar." : undefined}
            action={empty ? <Button onClick={onAddProduct}>Novo produto</Button> : (
              <Button onClick={() => { view.setQuery(""); view.setCategory("Todos"); search.current?.focus(); }}>
                Limpar busca e filtros
              </Button>
            )}
          />
        </div>
      ) : (
        <div className={styles.sections}>
          <section aria-labelledby="selected-products">
            <div className={styles.sectionHeading}>
              <h2 id="selected-products" tabIndex={-1}>Selecionados para a próxima compra</h2>
              <ProductCount count={view.active.length} />
            </div>
            <p className={styles.description}>Incluídos automaticamente na próxima compra.</p>
            {view.active.length > 0 && (view.viewMode === "category" ? (
              <div className={styles.groups}>
                {view.grouped.filter(section => section.products.some(product => selectedIds.has(product.id))).map(section => (
                  <section key={section.category} className={styles.category}>
                    <header className={styles.categoryHeading}>
                      <h3>{section.category}</h3>
                      <IconButton label={`${section.category} em ordem ${section.direction === "desc" ? "Z–A" : "A–Z"}. Alternar ordem alfabética`} aria-pressed={section.direction === "desc"} onClick={() => onToggleCategorySort(section.category)}>
                        {section.direction === "desc" ? <ArrowDownZA size={16} /> : <ArrowDownAZ size={16} />}
                      </IconButton>
                    </header>
                    <div className={styles.rows}>{section.products.filter(product => selectedIds.has(product.id)).map(renderRow)}</div>
                  </section>
                ))}
              </div>
            ) : (
              <div className={styles.rows}>{selected.slice(0, selectedLimit).map(renderRow)}</div>
            ))}
            {selected.length > selectedLimit && <div className={styles.more}>
              <ShowMore remaining={selected.length - selectedLimit} label="produtos selecionados" onClick={() => showMore("selected")} />
            </div>}
          </section>
          <section className={styles.outside} aria-labelledby="outside-products">
            <div className={styles.sectionHeading}>
              <h2 id="outside-products" tabIndex={-1}>Fora da próxima compra</h2>
              <ProductCount count={view.inactive.length} />
            </div>
            {view.inactive.length > 0 && <div className={styles.rows}>{view.inactive.slice(0, outsideLimit).map(renderRow)}</div>}
            {view.inactive.length > outsideLimit && <div className={styles.more}>
              <ShowMore remaining={view.inactive.length - outsideLimit} label="produtos fora da próxima compra" onClick={() => showMore("outside")} />
            </div>}
          </section>
          {change && (
            <div className={styles.selectionFeedback}>
              <span role="status">{change.product.name} {change.undone
                ? change.selected ? "voltou para a próxima compra." : "voltou para fora da próxima compra."
                : change.selected ? "incluído na próxima compra." : "removido da próxima compra."}</span>
              {!change.undone && <Button variant="quiet" onClick={() => select(change.product, !change.selected, true)}>Desfazer</Button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ProductCount({ count }: { count: number }) {
  return <span>{count} {count === 1 ? "produto" : "produtos"}</span>;
}
