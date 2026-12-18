"use client";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Bell, Landmark, PiggyBank, Shield, Sparkles, TrendingUp, CreditCard, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, Progress, Stat, StatusIcon } from "@/components/ui";
import { CashflowChart, HealthRing, NetWorthChart, RankedBars, SplitBar } from "@/components/charts";
import { useFinance } from "@/lib/store/finance-context";
import { dateLabel, percent } from "@/lib/format";
import { toISODate } from "@/lib/finance/engine";
import { forecastGoals } from "@/lib/finance/simulate";
import type { Insight } from "@/lib/finance/insights";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const f = useFinance();
  const { summary: s, fmt } = f;
  const [aiInsights, setAiInsights] = useState<Insight[] | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const trend = useMemo(() => {
    const today = toISODate(new Date());
    const pts = f.snapshots.filter((x) => x.date !== today).map((x) => ({ date: x.date, netWorth: x.netWorth, assets: x.assets, liabilities: x.liabilities }));
    pts.push({ date: today, netWorth: s.netWorth, assets: s.totalAssets, liabilities: s.totalLiabilities });
    return pts;
  }, [f.snapshots, s]);
  const prev = trend.length > 1 ? trend[trend.length - 2] : null;
  const delta = prev ? s.netWorth - prev.netWorth : null;

  const goals = forecastGoals(f.goals, s.monthlySurplus).slice(0, 3);
  const empty = f.accounts.length === 0 && f.incomes.length === 0 && f.expenses.length === 0;

  async function deeper() {
    setAiBusy(true);
    setAiNote(null);
    try {
      const r = await f.backend.askCoach("insights", [], f.snapshot());
      if (r.insights?.length) setAiInsights(r.insights.map((i, k) => ({ id: `ai-${k}`, severity: (["critical", "warning", "good", "info"].includes(i.severity) ? i.severity : "info") as Insight["severity"], title: i.title, detail: i.detail })));
      if (r.provider === "rules") setAiNote("AI key not set up yet, so these come from FinBud's built-in rules.");
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : "Couldn't reach the AI coach.");
    } finally {
      setAiBusy(false);
    }
  }

  const insights = aiInsights ?? f.insights;
  const name = f.profile?.displayName;

  if (empty)
    return (
      <div>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{greeting()}{name ? `, ${name}` : ""} 👋</h1>
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Let's map your money"
          body="Add your bank accounts, cards, loans and income. FinBud instantly shows your net worth, whether you're ahead each month, and what to do next."
          action={
            <Link href="/app/accounts/">
              <Button>Add your first account</Button>
            </Link>
          }
        />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm text-ink-2">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">
            {greeting()}
            {name ? `, ${name}` : ""}
          </h1>
        </div>
        <Badge tone={s.status === "negative" ? "bad" : "good"} className="px-3 py-1 text-[12px]">
          {s.status === "negative" ? <ArrowDownRight className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
          {s.status === "negative" ? "Spending more than you earn" : "On the positive side"}
        </Badge>
      </div>

      {/* Row 1: hero */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <p className="text-[13px] font-medium text-ink-2">Net worth</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <p className="text-4xl font-semibold tracking-tight md:text-5xl">{fmt(s.netWorth)}</p>
            {delta != null && Math.abs(delta) >= 1 && (
              <span className={clsx("text-sm font-medium", delta >= 0 ? "text-good-text" : "text-bad")}>
                {delta >= 0 ? "▲" : "▼"} {fmt(Math.abs(delta))} since {dateLabel(prev!.date)}
              </span>
            )}
          </div>
          <div className="mt-6">
            <SplitBar assets={s.totalAssets} liabilities={s.totalLiabilities} fmt={fmt} />
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <p className="text-[13px] font-medium text-ink-2">Every month you&apos;re…</p>
          <p className={clsx("mt-1 text-3xl font-semibold tracking-tight", s.monthlySurplus >= 0 ? "text-good-text" : "text-bad")}>
            {s.monthlySurplus >= 0 ? "+" : "−"}
            {fmt(Math.abs(s.monthlySurplus))}
          </p>
          <ul className="mt-4 flex flex-col gap-1.5 text-[13px]">
            {[
              ["Income", s.monthlyIncome, "+"],
              ["Bills & subscriptions", s.monthlyRecurring, "−"],
              ["Debt payments", s.monthlyDebtPayments, "−"],
              ["Everyday spending (3-mo avg)", s.monthlyVariableSpend, "−"],
            ].map(([label, v, sign]) => (
              <li key={label as string} className="flex justify-between text-ink-2">
                <span>{label}</span>
                <span className="tabular text-ink">
                  {sign}
                  {fmt(v as number)}
                </span>
              </li>
            ))}
          </ul>
          {s.monthlyBenefits > 0 && <p className="mt-3 text-[12px] text-ink-3">Plus {fmt(s.monthlyBenefits)}/mo in employer benefits not counted as cash.</p>}
        </Card>

        <Card className="flex flex-col items-center justify-center gap-3 lg:col-span-3">
          <p className="self-start text-[13px] font-medium text-ink-2">Financial health</p>
          <HealthRing score={s.healthScore} />
          <Link href="/app/analytics/" className="text-[12px] font-medium text-brand hover:underline">
            See what drives it →
          </Link>
        </Card>
      </div>

      {/* Row 2: KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Cash on hand" value={fmt(s.liquidCash)} sub="Checking, savings, wallets" icon={<Landmark className="h-4 w-4" />} />
        <Stat label="Invested" value={fmt(s.invested)} sub="Brokerage, retirement, crypto" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat
          label="Credit used"
          value={percent(s.creditUtilization)}
          sub={s.creditLimitTotal > 0 ? `${fmt(s.creditCardDebt)} of ${fmt(s.creditLimitTotal)}` : "Add card limits to track"}
          tone={s.creditUtilization != null && s.creditUtilization > 0.3 ? "bad" : "neutral"}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <Stat
          label="Emergency fund"
          value={s.emergencyMonths == null ? "–" : `${s.emergencyMonths.toFixed(1)} mo`}
          sub="Months your cash covers"
          tone={s.emergencyMonths != null && s.emergencyMonths < 3 ? "bad" : "neutral"}
          icon={<Shield className="h-4 w-4" />}
        />
      </div>

      {/* Row 3: trend + insights */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Net worth trend" subtitle="Recorded automatically each day you open FinBud" />
          <NetWorthChart points={trend} fmt={fmt} />
        </Card>
        <Card className="lg:col-span-5">
          <CardHeader
            title="What to do next"
            subtitle={aiInsights ? "From your AI coach" : "Based on your numbers"}
            icon={<Sparkles className="h-4 w-4 text-brand" />}
            action={
              <Button size="sm" variant="secondary" onClick={deeper} disabled={aiBusy}>
                {aiBusy ? "Thinking…" : "Ask AI"}
              </Button>
            }
          />
          <ul className="flex flex-col gap-3">
            {insights.slice(0, 4).map((i) => (
              <li key={i.id} className="flex gap-2.5">
                <StatusIcon severity={i.severity} className="mt-0.5" />
                <div>
                  <p className="text-[14px] font-medium leading-snug">{i.title}</p>
                  {i.detail && <p className="mt-0.5 text-[13px] text-ink-2">{i.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
          {aiNote && <p className="mt-3 text-[12px] text-ink-3">{aiNote}</p>}
        </Card>
      </div>

      {/* Row 4: cash flow + upcoming */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader title="Income vs spending" subtitle="Last 12 months of logged transactions" />
          <CashflowChart months={s.monthlyFlows} fmt={fmt} />
        </Card>
        <Card className="lg:col-span-4">
          <CardHeader
            title="Coming up"
            subtitle="Next 2 weeks"
            icon={<Bell className="h-4 w-4" />}
            action={
              <Link href="/app/reminders/" className="text-[12px] font-medium text-brand hover:underline">
                All
              </Link>
            }
          />
          <UpcomingList />
        </Card>
      </div>

      {/* Row 5 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Spending this month" subtitle={`${fmt(s.thisMonth.spending)} so far`} />
          {s.spendingByCategory.length ? (
            <RankedBars rows={s.spendingByCategory.slice(0, 6).map((c) => ({ label: c.category, value: c.amount }))} total={s.thisMonth.spending} fmt={fmt} />
          ) : (
            <p className="text-sm text-ink-2">No expenses logged this month yet.</p>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Goals"
            icon={<PiggyBank className="h-4 w-4" />}
            action={
              <Link href="/app/planner/" className="text-[12px] font-medium text-brand hover:underline">
                Plan
              </Link>
            }
          />
          {goals.length ? (
            <ul className="flex flex-col gap-4">
              {goals.map((g) => (
                <li key={g.goal.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium">
                      {g.goal.emoji} {g.goal.name}
                    </span>
                    <span className="tabular text-ink-2">
                      {fmt(g.goal.savedAmount)} / {fmt(g.goal.targetAmount)}
                    </span>
                  </div>
                  <Progress value={g.progress} tone={g.onTrack === false ? "warn" : "good"} label={`${g.goal.name} progress`} />
                  <p className="mt-1 text-[12px] text-ink-3">
                    {g.remaining === 0 ? "Done! 🎉" : g.monthsAtCurrentPace != null ? `~${g.monthsAtCurrentPace} months at your current pace` : "Free up monthly surplus to fund this"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">Set a goal to see how fast you&apos;ll get there.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Major expenses" subtitle="Big or flagged purchases" />
          <ul className="flex flex-col divide-y divide-line">
            {s.majorExpenses.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.description}</p>
                  <p className="text-[12px] text-ink-3">
                    {dateLabel(t.date)} · {t.category}
                    {t.isAccidental && " · unplanned"}
                  </p>
                </div>
                <span className="tabular shrink-0 font-medium">{fmt(t.amount)}</span>
              </li>
            ))}
            {s.majorExpenses.length === 0 && <li className="py-2 text-sm text-ink-2">Nothing big yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function UpcomingList() {
  const { upcoming, fmt } = useFinance();
  const [now] = useState(() => Date.now());
  const today = toISODate(new Date(now));
  const in14 = toISODate(new Date(now + 14 * 864e5));
  const items = upcoming.filter((u) => u.date <= in14).slice(0, 6);
  if (!items.length) return <p className="text-sm text-ink-2">Nothing due in the next two weeks.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((u) => {
        const days = Math.round((new Date(u.date + "T00:00:00").getTime() - new Date(today + "T00:00:00").getTime()) / 864e5);
        return (
          <li key={u.id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
            <div className="flex w-10 shrink-0 flex-col items-center leading-none">
              <span className="text-[10px] uppercase text-ink-3">{dateLabel(u.date, { month: "short" })}</span>
              <span className="text-lg font-semibold">{u.date.slice(8)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{u.title}</p>
              <p className="text-[12px] text-ink-3">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}{u.autopay ? " · autopay" : ""}</p>
            </div>
            {u.amount != null && <span className="tabular text-[13px] font-medium">{fmt(u.amount)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
