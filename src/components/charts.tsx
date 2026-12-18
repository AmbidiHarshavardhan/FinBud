"use client";
import clsx from "clsx";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { monthLabel } from "@/lib/format";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TipProps = { active?: boolean; payload?: readonly { payload?: any }[] };
type Fmt = (n: number, opts?: { compact?: boolean }) => string;

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="min-w-36 rounded-xl border border-line bg-surface px-3 py-2 text-[12px] shadow-lg">
      <p className="mb-1 font-medium text-ink">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 text-ink-2">
          <span className="flex items-center gap-1.5">
            {r.color && <span className="inline-block h-2 w-2 rounded-full" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="tabular font-medium text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

const axisProps = { tickLine: false, axisLine: false, fontSize: 12 } as const;

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={clsx("inline-block h-0.5 w-4 rounded", i.dashed && "border-t-2 border-dashed bg-transparent")} style={i.dashed ? { borderColor: i.color } : { background: i.color, height: 3 }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Net worth over time: one series, so no legend; a crosshair tooltip reads exact values. */
export function NetWorthChart({ points, fmt, height = 220 }: { points: { date: string; netWorth: number; assets: number; liabilities: number }[]; fmt: Fmt; height?: number }) {
  const data = points.map((p) => ({ ...p, label: new Date(p.date + "T00:00:00").toLocaleDateString(undefined, { month: "short", year: "2-digit" }) }));
  return (
    <div style={{ height }} role="img" aria-label="Net worth over time">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="nw" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--s1)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--s1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} width={56} tickFormatter={(v) => fmt(v, { compact: true })} />
          <Tooltip
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
            content={({ active, payload }: TipProps) =>
              active && payload?.length ? (
                <TooltipBox
                  title={new Date(payload[0].payload.date + "T00:00:00").toLocaleDateString(undefined, { dateStyle: "medium" })}
                  rows={[
                    { label: "Net worth", value: fmt(payload[0].payload.netWorth), color: "var(--s1)" },
                    { label: "Assets", value: fmt(payload[0].payload.assets) },
                    { label: "Debts", value: fmt(payload[0].payload.liabilities) },
                  ]}
                />
              ) : null
            }
          />
          <Area type="monotone" dataKey="netWorth" stroke="var(--s1)" strokeWidth={2} fill="url(#nw)" activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Income vs spending per month: two series side by side with a 2px gap. */
export function CashflowChart({ months, fmt, height = 240 }: { months: { month: string; income: number; spending: number }[]; fmt: Fmt; height?: number }) {
  const data = months.map((m) => ({ ...m, label: monthLabel(m.month) }));
  return (
    <div>
      <div className="mb-3">
        <Legend
          items={[
            { label: "Income", color: "var(--s1)" },
            { label: "Spending", color: "var(--s2)" },
          ]}
        />
      </div>
      <div style={{ height }} role="img" aria-label="Monthly income versus spending">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} width={56} tickFormatter={(v) => fmt(v, { compact: true })} />
            <Tooltip
              cursor={{ fill: "var(--surface-2)" }}
              content={({ active, payload }: TipProps) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={monthLabel(payload[0].payload.month, "long")}
                    rows={[
                      { label: "Income", value: fmt(payload[0].payload.income), color: "var(--s1)" },
                      { label: "Spending", value: fmt(payload[0].payload.spending), color: "var(--s2)" },
                      { label: "Left over", value: fmt(payload[0].payload.income - payload[0].payload.spending) },
                    ]}
                  />
                ) : null
              }
            />
            <Bar dataKey="income" fill="var(--s1)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="spending" fill="var(--s2)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** One-series bars (e.g. accidental spend per month). */
export function SimpleBars({ data, fmt, color = "var(--s2)", height = 180, label }: { data: { month: string; value: number }[]; fmt: Fmt; color?: string; height?: number; label: string }) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }));
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={48} tickFormatter={(v) => fmt(v, { compact: true })} />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={({ active, payload }: TipProps) =>
              active && payload?.length ? <TooltipBox title={monthLabel(payload[0].payload.month, "long")} rows={[{ label, value: fmt(payload[0].payload.value), color }]} /> : null
            }
          />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Remaining debt over time for up to three plans. */
export function PayoffChart({ series, fmt, height = 240 }: { series: { name: string; color: string; curve: number[]; dashed?: boolean }[]; fmt: Fmt; height?: number }) {
  const len = Math.max(0, ...series.map((s) => s.curve.length));
  const step = Math.max(1, Math.ceil(len / 120));
  const data: Record<string, number>[] = [];
  for (let m = 0; m <= len; m += step) {
    const row: Record<string, number> = { month: m };
    for (const s of series) row[s.name] = m === 0 ? (s.curve[0] ?? 0) : (s.curve[Math.min(m, s.curve.length) - 1] ?? 0);
    data.push(row);
  }
  return (
    <div>
      <div className="mb-3">
        <Legend items={series.map((s) => ({ label: s.name, color: s.color, dashed: s.dashed }))} />
      </div>
      <div style={{ height }} role="img" aria-label="Remaining debt by month for each payoff plan">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" {...axisProps} tickFormatter={(m) => (m % 12 === 0 ? `${m / 12}y` : `${m}m`)} minTickGap={24} />
            <YAxis {...axisProps} width={56} tickFormatter={(v) => fmt(v, { compact: true })} />
            <Tooltip
              cursor={{ stroke: "var(--axis)" }}
              content={({ active, payload }: TipProps) =>
                active && payload?.length ? (
                  <TooltipBox title={`Month ${payload[0].payload.month}`} rows={series.map((s) => ({ label: s.name, value: fmt(payload[0].payload[s.name] ?? 0), color: s.color }))} />
                ) : null
              }
            />
            {series.map((s) => (
              <Line key={s.name} type="monotone" dataKey={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "5 4" : undefined} dot={false} activeDot={{ r: 4 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Horizontal ranked bars in plain HTML, single hue, labeled directly. */
export function RankedBars({ rows, fmt, total, color = "var(--s1)" }: { rows: { label: string; value: number; sub?: string }[]; fmt: Fmt; total?: number; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-ink">{r.label}</span>
            <span className="tabular shrink-0 text-ink-2">
              <span className="font-medium text-ink">{fmt(r.value)}</span>
              {total ? ` · ${Math.round((r.value / total) * 100)}%` : r.sub ? ` · ${r.sub}` : ""}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2">
            <div className="h-2 rounded-full transition-[width] duration-500" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Financial health ring. Status color is paired with a text label. */
export function HealthRing({ score, size = 132 }: { score: number; size?: number }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone = score >= 70 ? "var(--good)" : score >= 45 ? "var(--warn)" : "var(--bad)";
  const label = score >= 80 ? "Excellent" : score >= 70 ? "Good" : score >= 45 ? "Fair" : "Needs work";
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Financial health ${score} out of 100, ${label}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} style={{ transition: "stroke-dashoffset .8s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tracking-tight">{score}</span>
        <span className="text-[11px] font-medium text-ink-2">{label}</span>
      </div>
    </div>
  );
}

/** Assets vs debts split bar. */
export function SplitBar({ assets, liabilities, fmt }: { assets: number; liabilities: number; fmt: Fmt }) {
  const total = assets + liabilities || 1;
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
        <div className="rounded-l-full" style={{ width: `${(assets / total) * 100}%`, background: "var(--asset)" }} />
        <div className="rounded-r-full" style={{ width: `${(liabilities / total) * 100}%`, background: "var(--liability)" }} />
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--asset)" }} /> Assets <b className="tabular font-medium text-ink">{fmt(assets)}</b>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--liability)" }} /> Debts <b className="tabular font-medium text-ink">{fmt(liabilities)}</b>
        </span>
      </div>
    </div>
  );
}
