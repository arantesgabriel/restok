import { ArrowDownAZ, Check, ListFilter, SlidersHorizontal } from "lucide-react";
import type { RefObject } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { statusLabel } from "@/lib/utils";
import type { useShoppingView } from "./use-shopping-view";
import styles from "./shopping.module.css";

export function ShoppingToolbar({ view, searchRef }: { view: ReturnType<typeof useShoppingView>; searchRef: RefObject<HTMLInputElement | null> }) {
  const modeIsCategory = view.shopViewMode === "category";

  return (
    <div className={styles.toolbar}>
      <div className={styles.searchRow}>
        <SearchField label="Buscar na lista" value={view.query} onValueChange={view.setQuery} inputRef={searchRef} />
        <ActionMenu
          label={`Organizar lista — atualmente ${modeIsCategory ? "por categoria" : view.shopViewMode === "list" ? "na ordem da compra" : "por nome A–Z"}`}
          triggerClassName={styles.organize}
          menuClassName={styles.organizeMenu}
          items={[
            { label: "Ordem da compra", selected: view.shopViewMode === "list", icon: view.shopViewMode === "list" ? <Check size={16} /> : <ListFilter size={16} />, onSelect: () => view.setShopViewMode("list") },
            { label: "Ordenar por nome A–Z", selected: view.shopViewMode === "alphabetical", icon: view.shopViewMode === "alphabetical" ? <Check size={16} /> : <ArrowDownAZ size={16} />, onSelect: () => view.setShopViewMode("alphabetical") },
            { label: "Agrupar por categoria", selected: modeIsCategory, icon: modeIsCategory ? <Check size={16} /> : <ListFilter size={16} />, onSelect: () => view.setShopViewMode("category") },
          ]}
        >
          {modeIsCategory ? <ListFilter size={18} aria-hidden="true" /> : view.shopViewMode === "alphabetical" ? <ArrowDownAZ size={18} aria-hidden="true" /> : <SlidersHorizontal size={18} aria-hidden="true" />}
          <span>Organizar</span>
        </ActionMenu>
      </div>
      <div role="group" aria-label="Filtros da lista" className={styles.filters}>
        {(["all", "pending", "purchased", "already_have"] as const).map((value) => (
          <Button
            key={value}
            variant="quiet"
            className={styles.filter}
            aria-pressed={view.filter === value}
            onClick={() => view.setFilter(value)}
          >
            {value === "all" ? "Todos" : value === "pending" ? "Pendentes" : value === "purchased" ? "Comprados" : statusLabel(value)}
          </Button>
        ))}
      </div>
    </div>
  );
}
