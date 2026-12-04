import { Button } from "./button";

export const LIST_BATCH_SIZE = 10;

export function ShowMore({ remaining, label, onClick }: {
  remaining: number;
  label: string;
  onClick: () => void;
}) {
  if (remaining <= 0) return null;
  const count = Math.min(remaining, LIST_BATCH_SIZE);
  return <Button variant="quiet" aria-label={`Mostrar mais ${count} ${label}`} onClick={onClick}>
    Mostrar mais {count}
  </Button>;
}
