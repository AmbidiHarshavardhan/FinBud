"use client";
import clsx from "clsx";
import { AlertTriangle, ArrowLeftRight, Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, inputCls, PageHeader, Segmented } from "@/components/ui";
import { EntityForm, useEditor } from "@/components/entity-form";
import { transactionDefaults, transactionFields } from "@/lib/fields";
import { lastNMonths, monthKey } from "@/lib/finance/engine";
import { dateLabel, monthLabel } from "@/lib/format";
import { useFinance } from "@/lib/store/finance-context";
import type { Item } from "@/lib/store/backend";
import type { Transaction } from "@/lib/finance/types";

type Filter = "all" | "EXPENSE" | "INCOME" | "major" | "accidental";

export default function TransactionsPage() {
  const { transactions, fmt, update } = useFinance();
  const ed = useEditor();
  const months = lastNMonths(12).reverse();
  const [month, setMonth] = useState<string>(months[0]);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return transactions
      .filter((t) => month === "all" || monthKey(t.date) === month)
      .filter((t) => (filter === "all" ? true : filter === "major" ? t.isMajor : filter === "accidental" ? t.isAccidental : t.kind === filter))
      .filter((t) => !query || t.description.toLowerCase().includes(query) || t.category.toLowerCase().includes(query))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  }, [transactions, month, filter, q]);

  const income = list.filter((t) => t.kind === "INCOME").reduce((a, t) => a + t.amount, 0);
  const spend = list.filter((t) => t.kind === "EXPENSE").reduce((a, t) => a + t.amount, 0);

  const groups = new Map<string, Transaction[]>();
  for (const t of list) groups.set(t.date, [...(groups.get(t.date) ?? []), t]);

  const toggle = (t: Transaction, key: "isMajor" | "isAccidental") => update("transactions", { ...(t as unknown as Item), [key]: !t[key] });

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Log every expense; flag the big ones and the accidents"
        actions={
          <Button onClick={() => ed.add(transactionDefaults())}>
            <Plus className="h-4 w-4" /> Log transaction
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <select className={inputCls + " md:w-44"} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m, "long")}
            </option>
          ))}
          <option value="all">All time</option>
        </select>
        <div className="overflow-x-auto">
          <Segmented
            label="Filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "EXPENSE", label: "Spent" },
              { value: "INCOME", label: "Earned" },
              { value: "major", label: "Major" },
              { value: "accidental", label: "Unplanned" },
            ]}
          />
        </div>
        <div className="relative md:ml-auto md:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className={inputCls + " pl-9"} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search transactions" />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-[12px] text-ink-2">Earned</p>
          <p className="tabular mt-1 text-lg font-semibold text-good-text md:text-xl">{fmt(income)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[12px] text-ink-2">Spent</p>
          <p className="tabular mt-1 text-lg font-semibold md:text-xl">{fmt(spend)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[12px] text-ink-2">Net</p>
          <p className={clsx("tabular mt-1 text-lg font-semibold md:text-xl", income - spend >= 0 ? "text-good-text" : "text-bad")}>{fmt(income - spend, { sign: true })}</p>
        </Card>
      </div>

      <Card className="p-2 md:p-3">
        {list.length === 0 ? (
          <div className="p-3">
            <EmptyState icon={<ArrowLeftRight className="h-5 w-5" />} title="No transactions here" body="Log purchases as they happen (press N anywhere) to see trends and catch overspending early." />
          </div>
        ) : (
          [...groups.entries()].map(([date, items]) => (
            <div key={date} className="mb-1">
              <p className="sticky top-14 z-10 bg-surface px-3 pb-1 pt-3 text-[12px] font-semibold uppercase tracking-wide text-ink-3 lg:top-0">{dateLabel(date, { weekday: "short", month: "short", day: "numeric" })}</p>
              <ul>
                {items.map((t) => (
                  <li key={t.id} className="group flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-surface-2">
                    <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => ed.edit(t as unknown as Item)}>
                      <div className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-semibold", t.kind === "INCOME" ? "bg-good-soft text-good-text" : "bg-surface-2 text-ink-2 group-hover:bg-surface")}>
                        {t.category.slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium">{t.description}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
                          {t.category}
                          {t.isMajor && <Badge tone="info">Major</Badge>}
                          {t.isAccidental && <Badge tone="warn">Unplanned</Badge>}
                        </div>
                      </div>
                    </button>
                    {t.kind === "EXPENSE" && (
                      <div className="hidden gap-0.5 group-hover:flex">
                        <button onClick={() => toggle(t, "isMajor")} className={clsx("rounded-lg p-1.5 hover:bg-surface", t.isMajor ? "text-info" : "text-ink-3")} title="Mark as major" aria-label="Toggle major">
                          <Star className="h-4 w-4" />
                        </button>
                        <button onClick={() => toggle(t, "isAccidental")} className={clsx("rounded-lg p-1.5 hover:bg-surface", t.isAccidental ? "text-warn" : "text-ink-3")} title="Mark as unplanned" aria-label="Toggle unplanned">
                          <AlertTriangle className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <p className={clsx("tabular shrink-0 text-[14px] font-semibold", t.kind === "INCOME" && "text-good-text")}>
                      {t.kind === "INCOME" ? "+" : "−"}
                      {fmt(t.amount, { cents: t.amount % 1 !== 0 })}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Card>

      <EntityForm open={ed.open} onClose={ed.close} title={ed.item ? "Edit transaction" : "Log a transaction"} collection="transactions" fields={transactionFields} initial={ed.item} defaults={ed.defaults} />
    </div>
  );
}
