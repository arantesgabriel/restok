import { Plus } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import type { Product } from "@/lib/types";
import styles from "./products.module.css";

export function ProductRow({ product, onToggle, onEdit, onAdd }: {
  product: Product;
  onToggle: () => void;
  onEdit: () => void;
  onAdd?: () => void;
}) {
  return (
    <article className={styles.row} data-product-row>
      <button type="button" aria-label={`Editar ${product.name}`} onClick={onEdit} className={styles.identity}>
        <span className={styles.name}>{product.name}</span>
        <span className={styles.meta}>{product.category} · {product.defaultQuantity} un.</span>
      </button>
      <div className={styles.rowActions}>
        <button type="button" role="switch" aria-checked={product.active} aria-label={`${product.name} na próxima compra`} data-product-toggle-id={product.id} onClick={onToggle} className={styles.switch}>
          <span aria-hidden="true" />
        </button>
        <div className={styles.currentPurchase}>
          {product.active && onAdd && <IconButton label={`Adicionar ${product.name} à compra atual`} onClick={onAdd}><Plus size={17} /></IconButton>}
        </div>
      </div>
    </article>
  );
}