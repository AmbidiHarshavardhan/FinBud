"use client";
import clsx from "clsx";
import { AlertTriangle, Activity, Grid3x3 } from "lucide-react";
import { useMemo } from "react";
import { Card, CardHeader, PageHeader, Progress, StatusIcon } from "@/components/ui";
import { CashflowChart, HealthRing, SimpleBars } from "@/components/charts";
import { lastNMonths, monthKey } from "@/lib/finance/engine";
import { dateLabel, monthLabel, percent } from "@/lib/format";
import { useFinance } from "@/lib/store/finance-context";

// Sequential blue ramp (light→dark) for the category heatmap.
const RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

export default function AnalyticsPage() {
  const { summary: s, transactions, fmt } = useFinance();
  const a = s.accidental;

  const heat = useMemo(() => {
    const months = lastNMonths(6);
    const cats = new Map<string, number[]>();
    for (const t of transactions) {
      if (t.kind !== "EXPENSE") continue;
      const i = months.indexOf(monthKey(t.date));
      if (i < 0) continue;
      if (!cats.has(t.category)) cats.set(t.category, months.map(() => 0));
      cats.get(t.category)![i] += t.amount;
    }
    const rows = [...cats.entries()].map(([category, values]) => ({ category, values, total: values.reduce((x, y) => x + y, 0) })).sort((x, y) => y.total - x.total).slice(0, 10);
    const max = Math.max(1, ...rows.flatMap((r) => r.values));
    return { months, rows, max };
  }, [transactions]);

  const ratios = [
    { label: "Savings rate", value: percent(s.savingsRate), ok: s.savingsRate != null && s.savingsRate >= 0.2, warn: s.savingsRate != null && s.savingsRate >= 0.1, target: "20%+ is great" },
    { label: "Debt-to-income", value: percent(s.debtToIncome), ok: s.debtToIncome != null && s.debtToIncome <= 0.2, warn: s.debtToIncome != null && s.debtToIncome <= 0.36, target: "Under 20% is healthy" },
    { label: "Credit utilization", value: percent(s.creditUtilization), ok: s.creditUtilization == null || s.creditUtilization <= 0.1, warn: s.creditUtilization != null && s.creditUtilization <= 0.3, target: "Under 10% is ideal" },
    { label: "Emergency fund", value: s.emergencyMonths == null ? "–" : `${s.emergencyMonths.toFixed(1)} months`, ok: (s.emergencyMonths ?? 0) >= 6, warn: (s.emergencyMonths ?? 0) >= 3, target: "3–6 months of expenses" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Analytics" subtitle="Trends, ratios and the true cost of surprises" />

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader title="Financial health" subtitle="How your score is built" icon={<Activity className="h-4 w-4" />} />
          <div className="flex items-center gap-5">
            <HealthRing score={s.healthScore} size={112} />
            <ul className="flex flex-1 flex-col gap-2.5">
              {s.healthBreakdown.map((b) => (
                <li key={b.label}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="text-ink-2">{b.label}</span>
                    <span className="tabular font-medium">
                      {b.score}/{b.max}
                    </span>
                  </div>
                  <Progress value={b.score / b.max} tone={b.score / b.max >= 0.7 ? "good" : b.score / b.max >= 0.4 ? "warn" : "bad"} className="h-1.5" label={b.label} />
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card className="lg:col-span-8">
          <CardHeader title="Key ratios" subtitle="The numbers lenders and planners look at" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ratios.map((r) => {
              const sev = r.ok ? "good" : r.warn ? "warning" : "critical";
              return (
                <div key={r.label} className="rounded-xl bg-surface-2 p-3">
                  <div className="flex items-center gap-1.5">
                    <StatusIcon severity={sev} />
                    <p className="text-[12px] font-medium text-ink-2">{r.label}</p>
                  </div>
                  <p className="mt-2 text-xl font-semibold tracking-tight">{r.value}</p>
                  <p className="mt-1 text-[11px] text-ink-3">{r.target}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Income vs spending, 12 months" subtitle={`Average spending ${fmt(s.monthlyVariableSpend)}/mo in logged transactions`} />
        <CashflowChart months={s.monthlyFlows} fmt={fmt} height={280} />
      </Card>

      <Card>
        <CardHeader title="Where the money goes" subtitle="Top categories over the last 6 months (darker = more)" icon={<Grid3x3 className="h-4 w-4" />} />
        {heat.rows.length === 0 ? (
          <p className="text-sm text-ink-2">Log some expenses to see category trends.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-[3px] text-[12px]">
              <thead>
                <tr>
                  <th className="text-left font-medium text-ink-3">Category</th>
                  {heat.months.map((m) => (
                    <th key={m} className="font-medium text-ink-3">
                      {monthLabel(m)}
                    </th>
                  ))}
                  <th className="text-right font-medium text-ink-3">6-mo total</th>
                </tr>
              </thead>
              <tbody>
                {heat.rows.map((r) => (
                  <tr key={r.category}>
                    <td className="pr-2 font-medium">{r.category}</td>
                    {r.values.map((v, i) => {
                      const step = v === 0 ? -1 : Math.min(RAMP.length - 1, Math.floor((v / heat.max) * RAMP.length));
                      return (
                        <td key={i} title={`${r.category}, ${monthLabel(heat.months[i], "long")}: ${fmt(v)}`} className={clsx("tabular h-9 rounded-md text-center", step >= 3 ? "text-white" : "text-[#0b0b0b]")} style={{ background: step < 0 ? "var(--surface-2)" : RAMP[step] }}>
                          {v > 0 ? fmt(v, { compact: true }) : ""}
                        </td>
                      );
                    })}
                    <td className="tabular text-right font-medium">{fmt(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Accidental & unplanned expenses" subtitle="Flag surprises when you log them to see their real impact" icon={<AlertTriangle className="h-4 w-4 text-warn" />} />
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Mini label="Last 12 months" value={fmt(a.last12Months)} sub={`${a.count} surprises`} />
            <Mini label="Share of income" value={percent(a.shareOfIncome, 1)} sub="of a year's take-home" />
            <Mini label="Work it took" value={a.workDays == null ? "–" : `${a.workDays.toFixed(1)} days`} sub="of take-home pay" />
            <Mini label="If invested instead" value={fmt(a.opportunityCost10y)} sub="in 10 years at 7%" />
          </div>
          <SimpleBars data={s.monthlyFlows.map((m) => ({ month: m.month, value: m.accidental }))} fmt={fmt} label="Unplanned spending" />
        </Card>
        <Card className="lg:col-span-5">
          <CardHeader title="Biggest surprises" subtitle="Consider an “oops fund” sized to cover these" />
          {a.biggest.length === 0 ? (
            <p className="text-sm text-ink-2">No unplanned expenses flagged in the last year. 🎉</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {a.biggest.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.description}</p>
                    <p className="text-[12px] text-ink-3">
                      {dateLabel(t.date, { month: "short", day: "numeric", year: "numeric" })} · {t.category}
                    </p>
                  </div>
                  <span className="tabular font-semibold">{fmt(t.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          {a.last12Months > 0 && (
            <div className="mt-4 rounded-xl bg-warn-soft px-3 py-2.5 text-[13px]">
              Setting aside <b>{fmt(Math.ceil(a.last12Months / 12 / 10) * 10)}/month</b> would cover a year like this one without touching your cards.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-[12px] text-ink-2">{label}</p>
      <p className="mt-1 text-lg font-semibold tracking-tight">{value}</p>
      <p className="text-[11px] text-ink-3">{sub}</p>
    </div>
  );
}
