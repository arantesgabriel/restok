import type { ShoppingItem, ShoppingList } from "@/lib/types";
import { latestPriceFor, listTotal, monthLabel } from "@/lib/utils";

export const historyDate = (list: ShoppingList) => list.finishedAt ?? list.startedAt;

export type HistoryPeriod =
  | { kind: "all" | "days" | "months" | "year" }
  | { kind: "custom"; month: number; year: number };

export function filterHistory(lists: ShoppingList[], period: HistoryPeriod, today: Date) {
  if (period.kind === "all") return lists;

  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  let from: Date;
  let until = new Date(year, month, day + 1);
  switch (period.kind) {
    case "days":
      from = new Date(year, month, day - 29);
      break;
    case "months": {
      const lastDay = new Date(year, month - 2, 0).getDate();
      from = new Date(year, month - 3, Math.min(day, lastDay));
      break;
    }
    case "year":
      from = new Date(year, 0, 1);
      until = new Date(year + 1, 0, 1);
      break;
    case "custom":
      from = new Date(period.year, period.month, 1);
      until = new Date(period.year, period.month + 1, 1);
      break;
  }
  return lists.filter(list => {
    const date = new Date(historyDate(list));
    return date >= from && date < until;
  });
}

export function completedHistory(lists: ShoppingList[]) {
  return lists.filter(list => list.status === "completed")
    .sort((a, b) => +new Date(historyDate(b)) - +new Date(historyDate(a)));
}

export function historyMonths(lists: ShoppingList[]) {
  const months: Array<{ label: string; lists: ShoppingList[] }> = [];
  for (const list of completedHistory(lists)) {
    const label = monthLabel(historyDate(list));
    const last = months.at(-1);
    if (last?.label === label) last.lists.push(list);
    else months.push({ label, lists: [list] });
  }
  return months;
}

export function historySummary(list: ShoppingList) {
  return {
    purchased: list.items.filter(item => item.status === "purchased").length,
    alreadyHave: list.items.filter(item => item.status === "already_have").length,
    pending: list.items.filter(item => item.status === "pending").length,
    withoutPrice: list.items.filter(item => item.status === "purchased" && item.unitPrice === undefined).length,
    total: listTotal(list),
  };
}

export function previousHistoryPrice(item: ShoppingItem, list: ShoppingList, lists: ShoppingList[]) {
  const date = +new Date(historyDate(list));
  return latestPriceFor(item.productId, lists.filter(candidate => candidate.status === "completed"
    && candidate.id !== list.id && +new Date(historyDate(candidate)) < date));
}
