"use client";
import { Plus, Wallet, CreditCard } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress } from "@/components/ui";
import { EntityForm, useEditor } from "@/components/entity-form";
import { SplitBar } from "@/components/charts";
import { accountFields, ACCOUNT_TYPE_LABEL } from "@/lib/fields";
import { groupAccounts, isLiability } from "@/lib/finance/engine";
import { useFinance } from "@/lib/store/finance-context";
import type { Account } from "@/lib/finance/types";
import type { Item } from "@/lib/store/backend";
import { ordinal } from "@/lib/format";

export default function AccountsPage() {
  const { accounts, summary: s, fmt } = useFinance();
  const { assets, liabilities } = groupAccounts(accounts);
  const ed = useEditor();
  const kind = ed.item ? (isLiability(ed.item.type) ? "liability" : "asset") : ed.defaults?.type && isLiability(ed.defaults.type as Account["type"]) ? "liability" : "asset";

  return (
    <div>
      <PageHeader
        title="Accounts & debts"
        subtitle="Every balance you own and every amount you owe"
        actions={
          <>
            <Button variant="secondary" onClick={() => ed.add({ type: "CREDIT_CARD" })}>
              <Plus className="h-4 w-4" /> Add debt
            </Button>
            <Button onClick={() => ed.add({ type: "CHECKING" })}>
              <Plus className="h-4 w-4" /> Add account
            </Button>
          </>
        }
      />
      <Card className="mb-4">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[13px] font-medium text-ink-2">Net worth</p>
          <p className="text-3xl font-semibold tracking-tight">{fmt(s.netWorth)}</p>
        </div>
        <SplitBar assets={s.totalAssets} liabilities={s.totalLiabilities} fmt={fmt} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="What you own" subtitle={`${assets.length} accounts · ${fmt(s.totalAssets)}`} icon={<Wallet className="h-4 w-4" />} />
          {assets.length === 0 ? (
            <EmptyState icon={<Wallet className="h-5 w-5" />} title="No accounts yet" body="Add checking, savings, investments, retirement, crypto or property." action={<Button onClick={() => ed.add({ type: "CHECKING" })}>Add account</Button>} />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {assets.map((a) => (
                <Row key={a.id} a={a} onClick={() => ed.edit(a as unknown as Item)} fmt={fmt} share={s.totalAssets ? a.balance / s.totalAssets : 0} />
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="What you owe" subtitle={`${liabilities.length} debts · ${fmt(s.totalLiabilities)}${s.weightedApr != null ? ` · avg ${s.weightedApr.toFixed(1)}% APR` : ""}`} icon={<CreditCard className="h-4 w-4" />} />
          {liabilities.length === 0 ? (
            <EmptyState icon={<CreditCard className="h-5 w-5" />} title="No debts recorded" body="Add credit cards, loans, mortgages, student loans or money you owe someone." action={<Button variant="secondary" onClick={() => ed.add({ type: "CREDIT_CARD" })}>Add debt</Button>} />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {liabilities.map((a) => (
                <Row key={a.id} a={a} onClick={() => ed.edit(a as unknown as Item)} fmt={fmt} share={s.totalLiabilities ? a.balance / s.totalLiabilities : 0} />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <EntityForm
        open={ed.open}
        onClose={ed.close}
        title={ed.item ? `Edit ${ed.item.name}` : kind === "liability" ? "Add a debt" : "Add an account"}
        collection="accounts"
        fields={accountFields(kind)}
        initial={ed.item}
        defaults={ed.defaults}
      />
    </div>
  );
}

function Row({ a, onClick, fmt, share }: { a: Account; onClick: () => void; fmt: (n: number) => string; share: number }) {
  const debt = isLiability(a.type);
  const util = a.type === "CREDIT_CARD" && a.creditLimit ? a.balance / a.creditLimit : null;
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-surface-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[14px] font-medium">{a.name}</p>
            <Badge>{ACCOUNT_TYPE_LABEL[a.type]}</Badge>
            {a.apr != null && debt && <Badge tone={a.apr >= 15 ? "bad" : "neutral"}>{a.apr}% APR</Badge>}
          </div>
          <p className="mt-0.5 text-[12px] text-ink-3">
            {[a.institution, debt && a.minPayment ? `${fmt(a.minPayment)}/mo min` : null, debt && a.dueDay ? `due on the ${ordinal(a.dueDay)}` : null].filter(Boolean).join(" · ") || `${Math.round(share * 100)}% of total`}
          </p>
          {util != null && (
            <div className="mt-2 flex items-center gap-2">
              <Progress value={util} tone={util > 0.5 ? "bad" : util > 0.3 ? "warn" : "good"} className="h-1.5 max-w-48" label="Credit utilization" />
              <span className="text-[11px] text-ink-3">{Math.round(util * 100)}% of {fmt(a.creditLimit!)}</span>
            </div>
          )}
        </div>
        <p className="tabular shrink-0 text-[15px] font-semibold">{fmt(a.balance)}</p>
      </button>
    </li>
  );
}

