"use client";
import clsx from "clsx";
import { BellRing, CalendarPlus, ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/ui";
import { EntityForm, useEditor } from "@/components/entity-form";
import { reminderFields } from "@/lib/fields";
import { buildICS, googleCalendarUrl, outlookCalendarUrl, type CalendarEvent } from "@/lib/finance/calendar";
import { upcomingPayments, type UpcomingPayment } from "@/lib/finance/insights";
import { toISODate, toMonthly } from "@/lib/finance/engine";
import { dateLabel } from "@/lib/format";
import { useFinance } from "@/lib/store/finance-context";
import type { Item } from "@/lib/store/backend";
import type { FinanceData, Frequency } from "@/lib/finance/types";

const KIND_TONE: Record<string, "info" | "bad" | "warn" | "good" | "neutral"> = { BILL: "info", DEBT: "bad", CARD: "warn", SAVINGS: "good", OTHER: "neutral" };
const KIND_LABEL: Record<string, string> = { BILL: "Bill", DEBT: "Loan", CARD: "Card", SAVINGS: "Savings", OTHER: "Other" };

/** One calendar event per recurring obligation (not per occurrence). */
function recurringEvents(data: FinanceData, fmt: (n: number) => string): CalendarEvent[] {
  const now = new Date();
  const next = (day: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), Math.min(day, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()));
    if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setMonth(d.getMonth() + 1);
    return toISODate(d);
  };
  const ev: CalendarEvent[] = [];
  for (const e of data.expenses)
    if (e.dueDay) ev.push({ uid: `exp-${e.id}`, title: `Pay ${e.name} (${fmt(e.amount)})`, date: next(e.dueDay), frequency: e.frequency === "ONCE" ? "ONCE" : "MONTHLY", description: `${e.category} · ${fmt(toMonthly(e.amount, e.frequency))}/mo${e.autopay ? " · on autopay" : ""}` });
  for (const a of data.accounts)
    if (!a.archived && a.dueDay && a.balance > 0 && a.minPayment != null)
      ev.push({ uid: `acc-${a.id}`, title: `${a.name} payment (min ${fmt(a.minPayment)})`, date: next(a.dueDay), frequency: "MONTHLY", description: `Balance ${fmt(a.balance)}${a.apr ? ` at ${a.apr}% APR` : ""}. Paying more than the minimum saves interest.` });
  for (const r of data.reminders) if (!r.done) ev.push({ uid: `rem-${r.id}`, title: r.title + (r.amount ? ` (${fmt(r.amount)})` : ""), date: r.dueDate, frequency: r.frequency as Frequency, description: r.notes ?? undefined });
  return ev;
}

export default function RemindersPage() {
  const finance = useFinance();
  const { reminders, fmt } = finance;
  const ed = useEditor();
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [notif, setNotif] = useState<NotificationPermission | "unsupported">(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));

  const data: FinanceData = finance;
  const occurrences = useMemo(() => upcomingPayments(data, 120), [data]);
  const events = useMemo(() => recurringEvents(data, fmt), [data, fmt]);

  const monthDays = useMemo(() => {
    const first = new Date(cursor);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // Monday first
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);
  const byDate = new Map<string, UpcomingPayment[]>();
  for (const o of occurrences) byDate.set(o.date, [...(byDate.get(o.date) ?? []), o]);
  const [now] = useState(() => Date.now());
  const today = toISODate(new Date(now));
  const in30 = toISODate(new Date(now + 30 * 864e5));

  function downloadICS() {
    const blob = new Blob([buildICS(events)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "finbud-payments.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function enableNotifications() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setNotif(p);
    if (p === "granted") new Notification("FinBud reminders are on", { body: "We'll nudge you when a payment is due within 2 days.", icon: "/icon-192.png" });
  }

  const next30 = occurrences.filter((o) => o.date <= in30);
  const total30 = next30.reduce((a, o) => a + (o.amount ?? 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Reminders"
        subtitle="Never miss a bill, card payment or loan installment"
        actions={
          <>
            <Button variant="secondary" onClick={downloadICS}>
              <Download className="h-4 w-4" /> Export to calendar
            </Button>
            <Button onClick={() => ed.add({ kind: "BILL", frequency: "MONTHLY", dueDate: today })}>
              <Plus className="h-4 w-4" /> Reminder
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
                Today
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-ink-3">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="pb-1">
                {d}
              </div>
            ))}
            {monthDays.map((d) => {
              const iso = toISODate(d);
              const items = byDate.get(iso) ?? [];
              const inMonth = d.getMonth() === cursor.getMonth();
              return (
                <div key={iso} className={clsx("flex min-h-16 flex-col gap-0.5 rounded-lg border p-1 text-left md:min-h-20", iso === today ? "border-brand bg-brand-soft" : "border-line", !inMonth && "opacity-40")}>
                  <span className={clsx("text-[11px]", iso === today ? "font-semibold text-brand" : "text-ink-2")}>{d.getDate()}</span>
                  {items.slice(0, 2).map((i) => (
                    <span key={i.id} title={`${i.title}${i.amount ? ` · ${fmt(i.amount)}` : ""}`} className="truncate rounded bg-surface-2 px-1 py-0.5 text-[10px] font-medium text-ink">
                      {i.title}
                    </span>
                  ))}
                  {items.length > 2 && <span className="text-[10px] text-ink-3">+{items.length - 2} more</span>}
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Next 30 days" subtitle={`${next30.length} payments · ${fmt(total30)}`} />
            <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
              {next30.map((o) => {
                const ev: CalendarEvent = { uid: o.id, title: o.title + (o.amount ? ` (${fmt(o.amount)})` : ""), date: o.date, frequency: "ONCE" };
                return (
                  <li key={o.id} className="rounded-xl bg-surface-2 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] font-medium">{o.title}</p>
                      {o.amount != null && <span className="tabular text-[13px] font-semibold">{fmt(o.amount)}</span>}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[12px] text-ink-3">
                      <span>{dateLabel(o.date, { weekday: "short", month: "short", day: "numeric" })}</span>
                      <Badge tone={KIND_TONE[o.kind]}>{KIND_LABEL[o.kind]}</Badge>
                      {o.autopay && <Badge>Autopay</Badge>}
                      <span className="ml-auto flex gap-2">
                        <a className="hover:text-brand" href={googleCalendarUrl(ev)} target="_blank" rel="noopener noreferrer" title="Add to Google Calendar">
                          Google
                        </a>
                        <a className="hover:text-brand" href={outlookCalendarUrl(ev)} target="_blank" rel="noopener noreferrer" title="Add to Outlook">
                          Outlook
                        </a>
                      </span>
                    </div>
                  </li>
                );
              })}
              {next30.length === 0 && <li className="text-sm text-ink-2">Nothing due. Add due days to bills and debts to see them here.</li>}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Sync to your calendars" icon={<CalendarPlus className="h-4 w-4" />} />
            <p className="text-[13px] text-ink-2">
              <b>Export to calendar</b> downloads one file with {events.length} repeating reminders (alerts 2 days before and on the day). Open it with Apple Calendar, Outlook, or import it in Google Calendar (Settings → Import), Proton, Fastmail and more.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-[13px]">
                <BellRing className="h-4 w-4 text-brand" />
                Device notifications
              </div>
              {notif === "granted" ? (
                <Badge tone="good">On</Badge>
              ) : notif === "unsupported" ? (
                <Badge>Not supported</Badge>
              ) : notif === "denied" ? (
                <Badge tone="warn">Blocked in browser</Badge>
              ) : (
                <Button size="sm" onClick={enableNotifications}>
                  Turn on
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      {reminders.length > 0 && (
        <Card>
          <CardHeader title="Your custom reminders" subtitle="Bills and debts with due days are reminded automatically; these are extra" />
          <ul className="flex flex-col divide-y divide-line">
            {reminders.map((r) => (
              <li key={r.id}>
                <button onClick={() => ed.edit(r as unknown as Item)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
                  <Badge tone={KIND_TONE[r.kind]}>{KIND_LABEL[r.kind]}</Badge>
                  <span className="flex-1 truncate text-[14px] font-medium">{r.title}</span>
                  <span className="text-[12px] text-ink-3">
                    {dateLabel(r.dueDate)} · {r.frequency.toLowerCase()}
                  </span>
                  {r.amount != null && <span className="tabular text-[14px] font-semibold">{fmt(r.amount)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <EntityForm open={ed.open} onClose={ed.close} title={ed.item ? "Edit reminder" : "New reminder"} collection="reminders" fields={reminderFields} initial={ed.item} defaults={ed.defaults} />
    </div>
  );
}
