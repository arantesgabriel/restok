"use client";

import { useState, type ComponentProps } from "react";
import { AddItemSheet, type AddItemDraft } from "./add-item-sheet";
import { ItemEditorSheet, type ItemEditorDraft } from "./item-editor-sheet";

type EditorProps = ComponentProps<typeof ItemEditorSheet>;

// The caller keys this component to the account, household and active purchase.
export function PurchaseItemSheets({ item, lists, addOpen, closeAdd, closeEditor, onAdd, onSave }: {
  item?: EditorProps["item"];
  lists: EditorProps["lists"];
  addOpen: boolean;
  closeAdd: () => boolean;
  closeEditor: () => boolean;
  onAdd: ComponentProps<typeof AddItemSheet>["onAdd"];
  onSave: EditorProps["onSave"];
}) {
  const [addDraft, setAddDraft] = useState<AddItemDraft>();
  const [itemDrafts, setItemDrafts] = useState(() => new Map<string, ItemEditorDraft>());

  function changeItemDraft(id: string, draft: ItemEditorDraft | undefined) {
    setItemDrafts(current => {
      const next = new Map(current);
      if (draft) next.set(id, draft);
      else next.delete(id);
      return next;
    });
  }

  return <>
    {item && <ItemEditorSheet key={item.id} item={item} lists={lists} onClose={closeEditor} onSave={onSave}
      draft={itemDrafts.get(item.id)} onDraftChange={draft => changeItemDraft(item.id, draft)} />}
    {addOpen && <AddItemSheet onClose={closeAdd} onAdd={onAdd} draft={addDraft} onDraftChange={setAddDraft} />}
  </>;
}
