import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { solveKnapsack, type Meal, type Solution } from "./knapsack";
import { useScreenInit } from "./useScreenInit";

export const EXAMPLE_MEALS: Omit<Meal, "id">[] = [
    { name: "Adobo", price: 150, value: 75, category: "Lunch" },
  { name: "Sinigang", price: 200, value: 150, category: "Lunch" },
  { name: "Fried Rice", price: 70, value: 55, category: "Breakfast" },
  { name: "Tapsilog", price: 120, value: 85, category: "Breakfast" },
  { name: "Longsilog", price: 110, value: 75, category: "Breakfast" },
  { name: "Tocilog", price: 115, value: 70, category: "Breakfast" },
  { name: "Bangsilog", price: 130, value: 100, category: "Breakfast" },
  { name: "Corned Beef Silog", price: 125, value: 70, category: "Breakfast" },
  { name: "Chicken Inasal", price: 160, value: 90, category: "Lunch" },
  { name: "Chicken Tinola", price: 140, value: 110, category: "Lunch" },
  { name: "Kare-Kare", price: 220, value: 130, category: "Lunch" },
  { name: "Bistek Tagalog", price: 180, value: 95, category: "Lunch" },
  { name: "Pork Sinigang", price: 190, value: 135, category: "Lunch" },
  { name: "Chicken Curry", price: 170, value: 100, category: "Lunch" },
  { name: "Pinakbet", price: 120, value: 140, category: "Vegetable" },
  { name: "Chopsuey", price: 130, value: 145, category: "Vegetable" },
  { name: "Ginisang Gulay", price: 100, value: 120, category: "Vegetable" },
  { name: "Tortang Talong", price: 90, value: 110, category: "Vegetable" },
  { name: "Pancit Canton", price: 100, value: 80, category: "Noodles" },
  { name: "Pancit Bihon", price: 110, value: 90, category: "Noodles" },
  { name: "Chicken Mami", price: 100, value: 85, category: "Noodles" },
  { name: "Siomai Rice", price: 80, value: 65, category: "Snack/Meal" },
  { name: "Chicken Sandwich", price: 90, value: 70, category: "Sandwich" },
  { name: "Tuna Sandwich", price: 95, value: 85, category: "Sandwich" },
  { name: "Egg Sandwich", price: 70, value: 65, category: "Sandwich" },
  { name: "Burger", price: 120, value: 60, category: "Sandwich" },
  { name: "Chicken Burger", price: 130, value: 75, category: "Sandwich" },
  { name: "Fish Fillet", price: 150, value: 115, category: "Dinner" },
  { name: "Grilled Bangus", price: 170, value: 125, category: "Dinner" },
  { name: "Fried Chicken", price: 140, value: 80, category: "Dinner" },
];

export const DEFAULT_BUDGET = 150;
export const MAX_MEALS = 12;
export const MAX_BUDGET = 5000;

let seq = 0;
const newId = () => `meal-${++seq}`;
const withIds = (list: Omit<Meal, "id">[]) => list.map((m) => ({ ...m, id: newId() }));

export type Toast = { id: number; message: string; undo?: () => void };

type Store = {
  budget: number;
  setBudget: (b: number) => void;
  meals: Meal[];
  addMeal: (m: Omit<Meal, "id">) => void;
  updateMeal: (m: Meal) => void;
  deleteMeal: (id: string) => void;
  loadExample: () => void;
  clearMeals: () => void;
  solution: Solution;
  toast: Toast | null;
  dismissToast: () => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const init = useScreenInit();
  const [budget, setBudget] = useState<number>(
    typeof init.budget === "number" ? init.budget : DEFAULT_BUDGET,
  );
  const [meals, setMeals] = useState<Meal[]>(() => (init.empty ? [] : withIds(EXAMPLE_MEALS)));
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    const t = { id: Date.now(), message, undo };
    setToast(t);
    timer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 4000);
  }, []);

  const dismissToast = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const addMeal = useCallback((m: Omit<Meal, "id">) => {
    setMeals((prev) => [...prev, { ...m, id: newId() }]);
  }, []);

  const updateMeal = useCallback((m: Meal) => {
    setMeals((prev) => prev.map((x) => (x.id === m.id ? m : x)));
  }, []);

  const mealsRef = useRef(meals);
  mealsRef.current = meals;

  const deleteMeal = useCallback(
    (id: string) => {
      const prev = mealsRef.current;
      const idx = prev.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const removed = prev[idx];
      setMeals(prev.filter((x) => x.id !== id));
      showToast(`${removed.name} deleted`, () => {
        setMeals((cur) => {
          const copy = [...cur];
          copy.splice(Math.min(idx, copy.length), 0, removed);
          return copy;
        });
        dismissToast();
      });
    },
    [showToast, dismissToast],
  );

  const loadExample = useCallback(() => setMeals(withIds(EXAMPLE_MEALS)), []);

  const clearMeals = useCallback(() => {
    const snapshot = mealsRef.current;
    if (!snapshot.length) return;
    setMeals([]);
    showToast(`${snapshot.length} ${snapshot.length === 1 ? "meal" : "meals"} cleared`, () => {
      setMeals(snapshot);
      dismissToast();
    });
  }, [showToast, dismissToast]);

  const solution = useMemo(() => solveKnapsack(meals, budget), [meals, budget]);

  const value = useMemo(
    () => ({ budget, setBudget, meals, addMeal, updateMeal, deleteMeal, loadExample, clearMeals, solution, toast, dismissToast }),
    [budget, meals, addMeal, updateMeal, deleteMeal, loadExample, clearMeals, solution, toast, dismissToast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

export const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;
