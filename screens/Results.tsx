import { useMemo } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { topPlans } from "../knapsack";
import { DEFAULT_BUDGET, peso, useStore } from "../store";
import { Button, EmptyState, LinkButton, Panel, PanelHeader, PageHeader, Progress } from "../ui";

export default function Results() {
  const { meals, budget, solution, setBudget, clearMeals } = useStore();
  const { selected, selectedIdx, totalCost, totalValue, remaining } = solution;

  const alternatives = useMemo(() => topPlans(meals, budget, 3).filter((p) => {
    const bestKey = [...selectedIdx].sort((a, b) => a - b).join(",");
    const key = [...p.idx].sort((a, b) => a - b).join(",");
    return key !== bestKey;
  }), [meals, budget, selectedIdx]);

  if (!meals.length) {
    return (
      <div>
        <PageHeader title="Results" />
        <Panel>
          <EmptyState title="No meal plan yet" body="Add food items and a budget in the Meal Planner to get your optimal plan." action={<LinkButton to="/planner" variant="primary">Go to Meal Planner</LinkButton>} />
        </Panel>
      </div>
    );
  }

  const skipped = meals.filter((_, i) => !selectedIdx.includes(i));
  const usedPct = budget > 0 ? Math.round((totalCost / budget) * 100) : 0;
  const scorePerPeso = totalCost > 0 ? (totalValue / totalCost).toFixed(2) : "0.00";
  const summary = [
    { label: "Total budget", value: peso(budget) },
    { label: "Total cost", value: peso(totalCost) },
    { label: "Remaining budget", value: peso(remaining) },
    { label: "Meals selected", value: String(selected.length) },
  ];

  const startOver = () => {
    clearMeals();
    setBudget(DEFAULT_BUDGET);
  };

  return (
    <div>
      <PageHeader
        title="Results"
        description="Optimization summary from the 0/1 Knapsack Dynamic Programming solution."
        action={
          <>
            <Button variant="ghost" onClick={startOver}><RotateCcw className="size-4" /> Start over</Button>
            <LinkButton to="/visualization"><Sparkles className="size-4" /> See how it was computed</LinkButton>
          </>
        }
      />

      <Panel className="p-6">
        <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="lg:pr-8 lg:border-r lg:border-border">
            <p className="text-sm font-semibold text-muted">Total nutrition score</p>
            <p className="text-6xl font-extrabold tracking-tight tabular-nums text-primary">{totalValue}</p>
            <p className="mt-2 text-sm text-muted">{scorePerPeso} points per peso spent</p>
          </div>
          <div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {summary.map((s) => <div key={s.label}><dt className="text-sm text-muted">{s.label}</dt><dd className="text-xl font-bold tabular-nums">{s.value}</dd></div>)}
            </dl>
            <div className="mt-5">
              <div className="flex justify-between text-sm mb-2"><span className="font-semibold">Budget used</span><span className="text-muted tabular-nums">{usedPct}%</span></div>
              <Progress value={totalCost} max={budget} label="Budget used" />
            </div>
          </div>
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr] items-start">
        <Panel>
          <PanelHeader title="Selected food items" />
          {selected.length ? (
            <ul className="px-5 pb-2">
              {selected.map((m) => (
                <li key={m.id} className="animate-rise-in flex items-center gap-3 py-3 border-t border-border">
                  <Check className="size-4 text-primary shrink-0" strokeWidth={2.5} aria-hidden />
                  <span className="flex-1"><span className="font-semibold">{m.name}</span>{m.category && <span className="ml-2 text-sm text-muted">{m.category}</span>}</span>
                  <span className="text-sm text-muted tabular-nums">value {m.value}</span>
                  <span className="font-mono tabular-nums w-16 text-right">{peso(m.price)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-muted">No food item fits a {peso(budget)} budget. The cheapest costs {peso(Math.min(...meals.map((m) => m.price)))}.</p>
          )}
        </Panel>

        <Panel>
          <PanelHeader title={<>Not selected <span className="text-muted font-semibold">{skipped.length}</span></>} />
          {skipped.length ? (
            <ul className="px-5 pb-3 max-h-96 overflow-y-auto">
              {skipped.map((m) => <li key={m.id} className="flex justify-between gap-4 py-2.5 border-t border-border text-sm text-muted"><span>{m.name}</span><span className="font-mono tabular-nums whitespace-nowrap">{peso(m.price)} · {m.value}</span></li>)}
            </ul>
          ) : <p className="px-5 pb-5 text-sm text-muted">Every food item fits your budget.</p>}
        </Panel>
      </div>

      <Panel className="mt-6 p-6">
        <h2 className="text-base font-bold tracking-tight">Why this plan?</h2>
        <p className="mt-2 text-sm text-muted leading-relaxed">
          SmartMeal evaluated the available food items as a 0/1 Knapsack problem. Each meal can be taken once or skipped,
          and the Dynamic Programming table keeps the highest nutrition score possible for each budget. The plan above is the
          highest-scoring combination that stays within {peso(budget)}.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-subtle p-4"><p className="text-xs text-muted">Budget constraint</p><p className="mt-1 font-semibold">{peso(totalCost)} ≤ {peso(budget)}</p></div>
          <div className="rounded-lg bg-subtle p-4"><p className="text-xs text-muted">Optimization target</p><p className="mt-1 font-semibold">Highest nutrition score</p></div>
          <div className="rounded-lg bg-subtle p-4"><p className="text-xs text-muted">Unused budget</p><p className="mt-1 font-semibold">{peso(remaining)}</p></div>
        </div>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader title={<>Close alternative plans <span className="text-muted font-semibold">{alternatives.length}</span></>} />
        {alternatives.length ? (
          <div className="grid gap-4 px-5 pb-5 md:grid-cols-3">
            {alternatives.map((plan, index) => (
              <div key={`${plan.idx.join("-")}-${index}`} className="rounded-xl border border-border p-4">
                <p className="text-xs font-semibold text-muted uppercase tracking-wide">Alternative {index + 1}</p>
                <p className="mt-2 font-semibold leading-snug">{plan.idx.map((i) => meals[i].name).join(" + ")}</p>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">Cost</dt><dd className="font-mono">{peso(plan.cost)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Remaining</dt><dd className="font-mono">{peso(budget - plan.cost)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Nutrition score</dt><dd className="font-mono font-semibold">{plan.value}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-5 pb-5 text-sm text-muted">No distinct alternative plan was found for this input. Try adding more food items.</p>
        )}
      </Panel>
    </div>
  );
}
