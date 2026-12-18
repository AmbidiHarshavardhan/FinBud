"use client";
import { Flag, Plus, TrendingDown, Sprout } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress, Segmented } from "@/components/ui";
import { EntityForm, useEditor } from "@/components/entity-form";
import { PayoffChart } from "@/components/charts";
import { goalFields } from "@/lib/fields";
import { forecastGoals, projectSavings, simulatePayoff } from "@/lib/finance/simulate";
import { isLiability } from "@/lib/finance/engine";
import { dateLabel } from "@/lib/format";
import { useFinance } from "@/lib/store/finance-context";
import type { Item } from "@/lib/store/backend";

export default function PlannerPage() {
  const { goals, accounts, summary: s, fmt } = useFinance();
  const ed = useEditor();
  const hasDebt = accounts.some((a) => !a.archived && isLiability(a.type) && a.balance > 0);
  const defaultExtra = Math.max(0, Math.round((s.monthlySurplus * 0.5) / 10) * 10);
  const [extra, setExtra] = useState<number>(defaultExtra);
  const [strategy, setStrategy] = useState<"avalanche" | "snowball">("avalanche");
  const [saveMonthly, setSaveMonthly] = useState<number>(Math.max(0, Math.round(s.monthlySurplus / 50) * 50));
  const [years, setYears] = useState(5);

  const plans = useMemo(() => {
    const base = simulatePayoff(accounts, 0, "avalanche");
    const av = simulatePayoff(accounts, extra, "avalanche");
    const sb = simulatePayoff(accounts, extra, "snowball");
    return { base, av, sb };
  }, [accounts, extra]);
  const chosen = strategy === "avalanche" ? plans.av : plans.sb;
  const saved = Number.isFinite(plans.base.months) ? plans.base.totalInterest - chosen.totalInterest : null;

  const forecasts = forecastGoals(goals, s.monthlySurplus);
  const proj = projectSavings(s.liquidCash, saveMonthly, years * 12, 0.045);
  const projInvest = projectSavings(s.invested, saveMonthly, years * 12, 0.07);
  const sliderMax = Math.max(500, Math.ceil(Math.max(s.monthlySurplus, 0) / 100) * 100 * 2);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Goals & payoff"
        subtitle="Plan debt freedom and savings with live what-if math"
        actions={
          <Button onClick={() => ed.add({ emoji: "🎯", savedAmount: 0 })}>
            <Plus className="h-4 w-4" /> New goal
          </Button>
        }
      />

      <Card>
        <CardHeader title="Debt payoff simulator" subtitle="Minimums on everything, then extra money to one debt at a time" icon={<TrendingDown className="h-4 w-4" />} />
        {!hasDebt ? (
          <EmptyState icon={<TrendingDown className="h-5 w-5" />} title="Debt-free!" body="No debts recorded. Add cards or loans under Accounts to plan payoff." />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-4">
              <div>
                <label htmlFor="extra" className="flex justify-between text-[13px] font-medium text-ink-2">
                  Extra per month <span className="tabular text-ink">{fmt(extra)}</span>
                </label>
                <input id="extra" type="range" min={0} max={sliderMax} step={10} value={extra} onChange={(e) => setExtra(Number(e.target.value))} className="mt-2 w-full accent-[var(--brand)]" />
                <p className="mt-1 text-[12px] text-ink-3">Your monthly surplus is {fmt(s.monthlySurplus)}.</p>
              </div>
              <Segmented
                label="Strategy"
                value={strategy}
                onChange={setStrategy}
                options={[
                  { value: "avalanche", label: "Avalanche (save most)" },
                  { value: "snowball", label: "Snowball (quick wins)" },
                ]}
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-surface-2 p-3">
                  <p className="text-[12px] text-ink-2">Debt-free</p>
                  <p className="mt-1 text-lg font-semibold">{chosen.neverPaysOff ? "Never" : chosen.debtFreeDate ? dateLabel(chosen.debtFreeDate, { month: "short", year: "numeric" }) : "–"}</p>
                  <p className="text-[11px] text-ink-3">{Number.isFinite(chosen.months) ? `${chosen.months} months` : "payments < interest"}</p>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <p className="text-[12px] text-ink-2">Total interest</p>
                  <p className="mt-1 text-lg font-semibold">{fmt(chosen.totalInterest)}</p>
                  <p className="text-[11px] text-good-text">{saved != null && saved > 1 ? `saves ${fmt(saved)}` : " "}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-3">Payoff order</p>
                <ol className="flex flex-col gap-1.5">
                  {chosen.order.map((o, i) => (
                    <li key={o.name} className="flex items-center justify-between text-[13px]">
                      <span>
                        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand">{i + 1}</span>
                        {o.name}
                      </span>
                      <span className="text-ink-3">month {o.paidOffMonth}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="lg:col-span-8">
              <PayoffChart
                fmt={fmt}
                series={[
                  { name: "Avalanche", color: "var(--s1)", curve: [s.totalLiabilities, ...plans.av.curve] },
                  { name: "Snowball", color: "var(--s2)", curve: [s.totalLiabilities, ...plans.sb.curve] },
                  { name: "Minimums only", color: "var(--ink-3)", curve: [s.totalLiabilities, ...plans.base.curve], dashed: true },
                ]}
                height={300}
              />
            </div>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Goals" subtitle="Forecast assumes your surplus is split evenly across open goals" icon={<Flag className="h-4 w-4" />} />
          {goals.length === 0 ? (
            <EmptyState icon={<Flag className="h-5 w-5" />} title="No goals yet" body="Emergency fund, a trip, a car, a home: set a target and FinBud tracks your pace." action={<Button onClick={() => ed.add({ emoji: "🎯", savedAmount: 0 })}>Create a goal</Button>} />
          ) : (
            <ul className="flex flex-col gap-3">
              {forecasts.map((g) => (
                <li key={g.goal.id}>
                  <button onClick={() => ed.edit(g.goal as unknown as Item)} className="w-full rounded-xl border border-line p-4 text-left transition hover:bg-surface-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        <span className="mr-1.5 text-lg">{g.goal.emoji || "🎯"}</span>
                        {g.goal.name}
                      </p>
                      {g.remaining === 0 ? <Badge tone="good">Reached</Badge> : g.onTrack === true ? <Badge tone="good">On track</Badge> : g.onTrack === false ? <Badge tone="warn">Behind</Badge> : null}
                    </div>
                    <div className="mt-3 flex items-baseline justify-between text-[13px]">
                      <span className="tabular">
                        <b>{fmt(g.goal.savedAmount)}</b> <span className="text-ink-3">of {fmt(g.goal.targetAmount)}</span>
                      </span>
                      <span className="text-ink-2">{Math.round(g.progress * 100)}%</span>
                    </div>
                    <Progress value={g.progress} tone={g.onTrack === false ? "warn" : "good"} className="mt-2" label={`${g.goal.name} progress`} />
                    <p className="mt-2 text-[12px] text-ink-3">
                      {g.remaining === 0
                        ? "You did it!"
                        : [
                            g.goal.targetDate ? `Target ${dateLabel(g.goal.targetDate, { month: "short", year: "numeric" })}` : null,
                            g.requiredMonthly != null ? `needs ${fmt(g.requiredMonthly)}/mo` : null,
                            g.monthsAtCurrentPace != null ? `~${g.monthsAtCurrentPace} months at current pace` : "no surplus to fund it yet",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Grow your money" subtitle="What steady saving turns into" icon={<Sprout className="h-4 w-4" />} />
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="save" className="flex justify-between text-[13px] font-medium text-ink-2">
                Save per month <span className="tabular text-ink">{fmt(saveMonthly)}</span>
              </label>
              <input id="save" type="range" min={0} max={Math.max(1000, sliderMax)} step={25} value={saveMonthly} onChange={(e) => setSaveMonthly(Number(e.target.value))} className="mt-2 w-full accent-[var(--brand)]" />
            </div>
            <Segmented
              label="Years"
              value={String(years) as "1" | "5" | "10" | "20"}
              onChange={(v) => setYears(Number(v))}
              options={[
                { value: "1", label: "1 yr" },
                { value: "5", label: "5 yrs" },
                { value: "10", label: "10 yrs" },
                { value: "20", label: "20 yrs" },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="text-[12px] text-ink-2">High-yield savings (4.5%)</p>
                <p className="mt-1 text-xl font-semibold">{fmt(proj.finalBalance)}</p>
                <p className="text-[11px] text-ink-3">+{fmt(proj.growth)} interest</p>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="text-[12px] text-ink-2">Index fund (~7%)</p>
                <p className="mt-1 text-xl font-semibold">{fmt(projInvest.finalBalance)}</p>
                <p className="text-[11px] text-ink-3">+{fmt(projInvest.growth)} growth</p>
              </div>
            </div>
            <p className="text-[12px] text-ink-3">Starts from your current cash ({fmt(s.liquidCash)}) and investments ({fmt(s.invested)}). Returns are illustrative, not guaranteed.</p>
          </div>
        </Card>
      </div>

      <EntityForm open={ed.open} onClose={ed.close} title={ed.item ? "Edit goal" : "New goal"} collection="goals" fields={goalFields} initial={ed.item} defaults={ed.defaults} />
    </div>
  );
}
