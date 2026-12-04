import type { RemoteContext } from "../../lib/supabase/data";
import type { Product, ShoppingList } from "../../lib/types";
import { evidenceState } from "./fixtures";

const scenario = new URLSearchParams(window.location.search).get("scenario") ?? "long";
const catalog = scenario.startsWith("catalogo");
const history = scenario.startsWith("historico");
const people = scenario.startsWith("pessoas");
const refined = scenario === "compra-refinada" || scenario === "compra-refinada-vazia" || catalog || history || people;
const state = evidenceState(scenario === "compra-refinada" ? "demo-v6" : scenario === "compra-refinada-vazia" ? "empty" : scenario);
if (history) {
  const source = evidenceState("demo-v6").lists[0];
  const template = { ...source, id: "history-august", name: "Compras de Agosto", status: "completed" as const, startedAt: "2026-08-04T12:00:00Z", finishedAt: "2026-08-04T15:00:00Z" };
  const items: ShoppingList["items"] = [
    { id: "cebola", name: "Cebola", category: "Alimentos", quantity: 5, unitPrice: 3.96, status: "purchased", sortOrder: 0 },
    { id: "arroz", name: "Arroz", category: "Alimentos", quantity: 1, status: "already_have", sortOrder: 1 },
    { id: "azeite", name: "Azeite", category: "Alimentos", quantity: 1, status: "pending", sortOrder: 2 },
    { id: "banana", name: "Banana prata", category: "Alimentos", quantity: 1, status: "purchased", sortOrder: 3 },
    { id: "agua", name: "Água", category: "Bebidas", quantity: 1, unitPrice: 0, status: "purchased", sortOrder: 4 },
  ];
  state.lists = scenario === "historico-vazio" ? [] : scenario === "historico-itens"
    ? [{ ...template, id: "history-mixed", name: "Compra da semana", items }]
    : [{ ...template, items: source.items.map(item => ({ ...item, status: "purchased" })) }];
}
if (catalog) {
  state.products = scenario === "catalogo-vazio" ? [] : [
    { id: "agua", name: "Água com Gás (fardo)", category: "Bebidas", defaultQuantity: 24, active: true },
    { id: "picanha", name: "Picanha suína", category: "Alimentos", defaultQuantity: 1, active: true },
    { id: "cebola", name: "Cebola", category: "Alimentos", defaultQuantity: 1, active: true },
    { id: "leite", name: "Leite condensado", category: "Alimentos", defaultQuantity: 3, active: true },
    ...["Arroz", "Azeite", "Batata palha", "Chimichurri"].map((name, index): Product => ({
      id: `fora-${index}`, name, category: "Alimentos", defaultQuantity: 1, active: false,
    })),
    { id: "sabonete", name: "Sabonete", category: "Higiene", defaultQuantity: 1, active: false },
  ];
}
let releaseLoad: (() => void) | undefined;
const loadGate = scenario === "loading" ? new Promise<void>(resolve => { releaseLoad = resolve; }) : Promise.resolve();
export const releaseEvidenceLoad = () => releaseLoad?.();
let writeAttempt = 0;
let releaseWrite: (() => void) | undefined;
export const releaseEvidenceWrite = () => releaseWrite?.();
const context = { userId: "fixture-person", householdId: "fixture-house", householdName: refined ? "Minha casa" : scenario === "demo-v6" ? "Nossa Casa" : "Casa ilustrativa", profileName: refined ? "Pessoa QA Restok" : "Pessoa de teste", email: null, role: scenario === "pessoas-admin" ? "admin" : scenario === "pessoas-membro" ? "member" : "owner", client: {} } as RemoteContext;
const houses = [{ id: context.householdId, name: context.householdName, role: context.role, createdAt: "2026-01-01" }];
if (refined) houses.push(
  { id: "fixture-parents", name: "Casa dos pais", role: "member", createdAt: "2026-01-02" },
  { id: "fixture-apartment", name: "Apartamento", role: "owner", createdAt: "2026-01-03" },
);
export const activeHouseholdStorageKey = (userId: string) => `restok-active-household:${userId}`;
export const resolveRemoteContext = async (preferredId?: string | null) => {
  const house = houses.find(({ id }) => id === preferredId);
  return house ? { ...context, householdId: house.id, householdName: house.name, role: house.role } : context;
};
export const loadCurrentProfile = async () => ({ userId: context.userId, email: null, displayName: context.profileName });
export const loadUserHouseholds = async () => houses;
export const loadRemoteState = async (target = context) => {
  await loadGate;
  return scenario === "error" ? null : { ...target, state: target.householdId === context.householdId ? structuredClone(state) : evidenceState("empty") };
};
export const persistProfileName = async () => true;
export const persistProduct = async (product: Product) => {
  if (scenario === "catalogo-falha" && ++writeAttempt === 1) {
    return { ok: false, message: "Falha simulada da fixture." } as const;
  }
  state.products = state.products.some(row => row.id === product.id)
    ? state.products.map(row => row.id === product.id ? product : row)
    : [...state.products, product];
  return { ok: true, synced: true } as const; // Fixture response only; no backend.
};
export const persistList = async (list: ShoppingList) => {
  if (scenario === "retry") {
    if (++writeAttempt === 1) return {ok:false,message:"Falha simulada da fixture."} as const;
    await new Promise<void>(resolve => {releaseWrite=resolve;});
  }
  state.lists = state.lists.map((row) => row.id === list.id ? list : row);
  return { ok: true, synced: true } as const; // Fixture response only; no backend.
};
export const createShoppingListWithItems = async (list: ShoppingList) => {
  state.lists = [list, ...state.lists.map((row) => ({ ...row, status: "completed" as const }))];
  return { ok: true, synced: true } as const; // Fixture response only; no backend.
};
export const loadHouseholdMembers = async (householdId?: string) => scenario === "pessoas-erro" ? null : [
  { userId: context.userId, displayName: context.profileName, role: houses.find(house => house.id === householdId)?.role ?? context.role, isSelf: true, joinedAt: "2026-01-01" },
  ...["A", "B"].slice(0, householdId === "fixture-apartment" ? 0 : householdId === "fixture-parents" ? 1 : 2).map((suffix) => ({ userId: `fixture-${suffix}`, displayName: `Participante com nome longo ${"Compartilhado ".repeat(4)}${suffix}`.padEnd(80, suffix).slice(0, 80), role: "member", isSelf: false, joinedAt: "2026-01-01" })),
];
export const loadHouseholdInvites = async () => [];
export const acceptHouseholdInvite = async () => null;
export const createHousehold = async () => null;
export const createHouseholdInvite = async () => scenario === "pessoas" ? "convite-ficticio" : null;
export const revokeHouseholdInvite = async () => false;
export const changeHouseholdMemberRole = async () => false;
export const removeHouseholdMember = async () => false;
export const leaveHousehold = async () => false;
export const transferHouseholdOwnership = async () => false;

export const deleteShoppingItem = async (itemId:string,listId:string) => {state.lists=state.lists.map(list=>list.id===listId ? {...list,items:list.items.filter(item=>item.id!==itemId)} : list);return {ok:true,synced:true} as const;};
