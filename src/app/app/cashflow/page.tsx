"use client";
import { Gift, Plus, Receipt, Banknote } from "lucide-react";
import clsx from "clsx";
import { useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { EntityForm, useEditor, type FieldDef } from "@/components/entity-form";
import { benefitFields, expenseFields, FREQUENCY_OPTIONS, incomeFields } from "@/lib/fields";
import { toMonthly } from "@/lib/finance/engine";
import { useFinance } from "@/lib/store/finance-context";
import type { CollectionName, Item } from "@/lib/store/backend";
import { ordinal } from "@/lib/format";

const freqLabel = (f: string) => FREQUENCY_OPTIONS.find((o) => o.value === f)?.label ?? f;

export default function CashflowPage() {
  const { incomes, expenses, benefits, summary: s, fmt } = useFinance();
  const ed = useEditor();
  const [col, setCol] = useCollection();

  const open = (c: CollectionName, item?: Item, defaults?: Record<string, unknown>) => {
    setCol(c);
    if (item) ed.edit(item);
    else ed.add(defaults);
  };

  // 50/30/20 budget check
  const needs = s.monthlyEssential + s.monthlyDebtPayments;
  const wants = s.monthlyRecurring - s.monthlyEssential + s.monthlyVariableSpend;
  const save = Math.max(0, s.monthlySurplus);
  const rule = [
    { label: "Needs", value: needs, target: 0.5, hint: "Rent, utilities, insurance, minimum debt payments" },
    { label: "Wants", value: wants, target: 0.3, hint: "Dining, shopping, subscriptions, fun" },
    { label: "Savings & extra debt", value: save, target: 0.2, hint: "What's left to save or invest" },
  ];

  const byCategory = new Map<string, typeof expenses>();
  for (const e of [...expenses].sort((a, b) => toMonthly(b.amount, b.frequency) - toMonthly(a.amount, a.frequency))) {
    byCategory.set(e.category, [...(byCategory.get(e.category) ?? []), e]);
  }

  const forms: Record<string, { fields: FieldDef[]; title: string; defaults: Record<string, unknown> }> = {
    incomes: { fields: incomeFields, title: "income", defaults: { frequency: "MONTHLY" } },
    expenses: { fields: expenseFields, title: "bill or expense", defaults: { frequency: "MONTHLY", category: "Housing" } },
    benefits: { fields: benefitFields, title: "employer benefit", defaults: { kind: "RETIREMENT_MATCH" } },
  };
  const form = forms[col];

  return (
    <div>
      <PageHeader
        title="Income & bills"
        subtitle="What comes in, what goes out every month, and your perks"
        actions={
          <>
            <Button variant="secondary" onClick={() => open("incomes", undefined, forms.incomes.defaults)}>
              <Plus className="h-4 w-4" /> Income
            </Button>
            <Button onClick={() => open("expenses", undefined, forms.expenses.defaults)}>
              <Plus className="h-4 w-4" /> Bill
            </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardHeader title="50 / 30 / 20 check" subtitle={s.monthlyIncome > 0 ? `How your ${fmt(s.monthlyIncome)} monthly income is split` : "Add income to see your split"} />
        <div className="grid gap-4 md:grid-cols-3">
          {rule.map((r) => {
            const share = s.monthlyIncome > 0 ? r.value / s.monthlyIncome : 0;
            const over = r.label === "Savings & extra debt" ? share < r.target : share > r.target;
            return (
              <div key={r.label} className="rounded-xl bg-surface-2 p-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] font-medium">{r.label}</p>
                  <Badge tone={s.monthlyIncome === 0 ? "neutral" : over ? "warn" : "good"}>
                    {s.monthlyIncome === 0 ? "–" : over ? (r.label.startsWith("Savings") ? "Below" : "Above") : "On target"} · goal {Math.round(r.target * 100)}%
                  </Badge>
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight">
                  {Math.round(share * 100)}% <span className="text-[14px] font-normal text-ink-2">· {fmt(r.value)}</span>
                </p>
                <div className="relative mt-3 h-2 rounded-full bg-surface">
                  <div className={clsx("h-2 rounded-full", over ? "bg-warn" : "bg-good")} style={{ width: `${Math.min(100, share * 100)}%` }} />
                  <div className="absolute top-[-3px] h-[14px] w-0.5 bg-ink" style={{ left: `${r.target * 100}%` }} title="Target" />
                </div>
                <p className="mt-2 text-[12px] text-ink-3">{r.hint}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <CardHeader title="Income" subtitle={`${fmt(s.monthlyIncome)} / month`} icon={<Banknote className="h-4 w-4" />} action={<Button size="sm" variant="ghost" onClick={() => open("incomes", undefined, forms.incomes.defaults)}><Plus className="h-4 w-4" /></Button>} />
            {incomes.length === 0 ? (
              <EmptyState icon={<Banknote className="h-5 w-5" />} title="No income yet" body="Add your take-home pay and any side income." />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {incomes.map((i) => (
                  <ListRow key={i.id} title={i.name} sub={`${fmt(i.amount)} ${freqLabel(i.frequency).toLowerCase()}${i.payDay ? ` · paid on the ${ordinal(i.payDay)}` : ""}`} value={fmt(toMonthly(i.amount, i.frequency))} suffix="/mo" onClick={() => open("incomes", i as unknown as Item)} />
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Employer benefits" subtitle={`${fmt(s.monthlyBenefits)} / month of extra value`} icon={<Gift className="h-4 w-4" />} action={<Button size="sm" variant="ghost" onClick={() => open("benefits", undefined, forms.benefits.defaults)}><Plus className="h-4 w-4" /></Button>} />
            {benefits.length === 0 ? (
              <EmptyState icon={<Gift className="h-5 w-5" />} title="No benefits recorded" body="401(k) match, health insurance, HSA, stock plans and stipends are part of your pay too." />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {benefits.map((b) => (
                  <ListRow key={b.id} title={b.name} sub={b.kind.replaceAll("_", " ").toLowerCase()} value={fmt(b.monthlyValue)} suffix="/mo" onClick={() => open("benefits", b as unknown as Item)} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="lg:col-span-7">
          <CardHeader title="Bills & recurring expenses" subtitle={`${expenses.length} items · ${fmt(s.monthlyRecurring)} / month`} icon={<Receipt className="h-4 w-4" />} />
          {expenses.length === 0 ? (
            <EmptyState icon={<Receipt className="h-5 w-5" />} title="No bills yet" body="Add rent, utilities, gym, insurance, subscriptions. FinBud reminds you before each due date." action={<Button onClick={() => open("expenses", undefined, forms.expenses.defaults)}>Add a bill</Button>} />
          ) : (
            <div className="flex flex-col gap-5">
              {[...byCategory.entries()].map(([cat, list]) => (
                <div key={cat}>
                  <div className="mb-1 flex items-baseline justify-between px-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">{cat}</p>
                    <p className="tabular text-[12px] text-ink-3">{fmt(list.reduce((a, e) => a + toMonthly(e.amount, e.frequency), 0))}/mo</p>
                  </div>
                  <ul className="flex flex-col divide-y divide-line">
                    {list.map((e) => (
                      <ListRow
                        key={e.id}
                        title={e.name}
                        badges={[e.essential ? "Essential" : null, e.autopay ? "Autopay" : null]}
                        sub={`${fmt(e.amount)} ${freqLabel(e.frequency).toLowerCase()}${e.dueDay ? ` · due on the ${ordinal(e.dueDay)}` : ""}`}
                        value={fmt(toMonthly(e.amount, e.frequency))}
                        suffix="/mo"
                        onClick={() => open("expenses", e as unknown as Item)}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {form && <EntityForm open={ed.open} onClose={ed.close} title={`${ed.item ? "Edit" : "Add"} ${form.title}`} collection={col} fields={form.fields} initial={ed.item} defaults={ed.defaults} />}
    </div>
  );
}

function useCollection() {
  return useState<CollectionName>("expenses");
}

function ListRow({ title, sub, value, suffix, onClick, badges }: { title: string; sub: string; value: string; suffix?: string; onClick: () => void; badges?: (string | null)[] }) {
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-[14px] font-medium">{title}</p>
            {badges?.filter(Boolean).map((b) => (
              <Badge key={b}>{b}</Badge>
            ))}
          </div>
          <p className="mt-0.5 text-[12px] text-ink-3">{sub}</p>
        </div>
        <p className="tabular shrink-0 text-[14px] font-semibold">
          {value}
          {suffix && <span className="text-[12px] font-normal text-ink-3">{suffix}</span>}
        </p>
      </button>
    </li>
  );
}
