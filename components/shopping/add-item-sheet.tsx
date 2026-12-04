"use client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { QuantityField as QuantityStepper } from "@/components/ui/quantity-field";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { parseMoney } from "@/lib/money";
import { isValidQuantity, parseQuantity } from "@/lib/quantity";
import { CATEGORY_ORDER,type CategoryName,type ShoppingItem } from "@/lib/types";
import { useId,useState,type FormEvent } from "react";
import styles from "./purchase-sheets.module.css";
const categoryOptions: CategoryName[] = [...CATEGORY_ORDER];
export type AddItemDraft = { name: string; quantityText: string; price: string; category: CategoryName; addToHome: boolean };
const emptyDraft: AddItemDraft = { name: "", quantityText: "1", price: "", category: "Outros", addToHome: false };

export function AddItemSheet({
  onClose,
  onAdd,
  draft: initialDraft,
  onDraftChange,
}: {
  onClose: () => boolean;
  draft?: AddItemDraft;
  onDraftChange?: (draft: AddItemDraft | undefined) => void;
  onAdd: (item: Omit<ShoppingItem, "id" | "sortOrder">, addToHome: boolean) => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState(initialDraft ?? emptyDraft);
  const { name, quantityText, price, category, addToHome } = draft;
  const quantity = parseQuantity(quantityText);
  function change(patch: Partial<AddItemDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    onDraftChange?.(next);
  }

  const [error, setError] = useState("");
  const parsedPrice = parseMoney(price);
  const numericPrice = parsedPrice.ok ? parsedPrice.value : undefined;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) { setError("Informe o nome do produto."); return; }
    if (!parsedPrice.ok) { setError("Informe um preço válido, igual ou maior que zero, com até duas casas decimais."); return; }
    if (!isValidQuantity(quantity)) return;
    if (!onClose()) return;
    onDraftChange?.(undefined);
    onAdd({ name: name.trim(), quantity: Math.max(1, quantity), category, unitPrice: numericPrice, status: numericPrice !== undefined ? "purchased" : "pending" }, addToHome);
  };
  return <Sheet purchase formLayout title="Adicionar item" onClose={onClose} footer={<Button type="submit" form={formId} className={styles.full}>Adicionar à compra</Button>}>
    <form id={formId} onSubmit={submit} className={styles.form}>
      {error && !error.startsWith("Informe um preço") ? <p role="alert" className={styles.error}>{error}</p> : null}
      <Field label="Nome do produto" initialFocus required value={name} onChange={(event) => change({ name: event.target.value })} placeholder="Ex.: Iogurte natural"  />
      <div className={`${styles.fields} ${styles.addFields}`}>
        <div><span className={styles.label} aria-hidden="true">Quantidade</span><div className={styles.quantityControl}><QuantityStepper quantity={quantity} rawValue={quantityText} onRawValueChange={value => change({ quantityText: value })} onChange={value => change({ quantityText: String(value) })} /></div></div>
        <Select label="Categoria" value={category} onChange={(event) => change({ category: event.target.value as CategoryName })}>{categoryOptions.map((option) => <option key={option}>{option}</option>)}</Select>
      </div>
      <MoneyField label="Preço unitário (opcional)" value={price} onValueChange={(value) => { change({ price: value }); setError(""); }} error={error.startsWith("Informe um preço") ? error : undefined} hint="Deixe vazio se ainda não souber. Zero é um preço conhecido." />
      <Checkbox checked={addToHome} onChange={(event) => change({ addToHome: event.target.checked })}>Adicionar aos produtos da casa<span className={styles.hint}>Fica disponível na próxima compra.</span></Checkbox>

    </form>
  </Sheet>;
}

