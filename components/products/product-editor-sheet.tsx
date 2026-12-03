"use client";

import { useId, useState, type FormEvent } from "react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { QuantityField } from "@/components/ui/quantity-field";
import { CATEGORY_ORDER, type CategoryName, type Product } from "@/lib/types";
import { isValidQuantity } from "@/lib/quantity";
import styles from "./products.module.css";

export function ProductEditorSheet({ product, onClose, onSave }: {
  product?: Product;
  onClose: () => boolean;
  onSave: (product: Omit<Product, "id" | "active">, id?: string) => void;
}) {
  const formId = useId();
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<CategoryName | "">(product?.category ?? "");
  const [quantity, setQuantity] = useState(product?.defaultQuantity ?? 1);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim() && category && isValidQuantity(quantity) && onClose()) {
      onSave({ name: name.trim(), category, defaultQuantity: quantity }, product?.id);
    }
  }

  return (
    <Sheet title={product ? "Editar produto" : "Novo produto"}
      description={product ? "Alterações válidas para as próximas compras." : "Defina como o produto aparece nas próximas compras."}
      onClose={onClose} fitKeyboard panelClassName={styles.editor}
      footer={<Button type="submit" form={formId}>{product ? "Salvar alterações" : "Adicionar produto"}</Button>}>
      <form id={formId} className={styles.form} onSubmit={submit}>
        <Field label="Nome do produto" required value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Água com gás" />
        <Select label="Categoria" required value={category} onChange={event => setCategory(event.target.value as CategoryName | "")}>
          <option value="" disabled>Selecione uma categoria</option>
          {CATEGORY_ORDER.map(option => <option key={option}>{option}</option>)}
        </Select>
        <div className={styles.quantity}>
          <div>Quantidade padrão <small>Por compra</small></div>
          <QuantityField quantity={quantity} onChange={setQuantity} />
        </div>
      </form>
    </Sheet>
  );
}
