"use client";
import clsx from "clsx";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Bot,
  Flag,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Wallet,
  Repeat,
  LogOut,
  X,
  FlaskConical,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { EntityForm } from "./entity-form";
import { transactionDefaults, transactionFields } from "@/lib/fields";
import { useFinance } from "@/lib/store/finance-context";
import { Logo } from "./logo";

export const NAV = [
  { href: "/app/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/accounts/", label: "Accounts & debts", icon: Wallet },
  { href: "/app/cashflow/", label: "Income & bills", icon: Repeat },
  { href: "/app/transactions/", label: "Transactions", icon: ArrowLeftRight },
  { href: "/app/analytics/", label: "Analytics", icon: BarChart3 },
  { href: "/app/planner/", label: "Goals & payoff", icon: Flag },
  { href: "/app/reminders/", label: "Reminders", icon: Bell },
  { href: "/app/coach/", label: "AI coach", icon: Bot },
  { href: "/app/settings/", label: "Settings", icon: Settings },
];

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  const set = (t: "light" | "dark" | "system") => {
    localStorage.setItem("finbud:theme", t);
    const resolved = t === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
    document.documentElement.dataset.theme = resolved;
    setTheme(resolved);
  };
  return { theme, set };
}

function isActive(path: string, href: string) {
  const p = path.endsWith("/") ? path : path + "/";
  return href === "/app/" ? p === "/app/" : p.startsWith(href);
}

export function AppShell({ children, onSignOut, userLabel }: { children: React.ReactNode; onSignOut?: () => void; userLabel?: string }) {
  const path = usePathname() || "/app/";
  const { backend, ready } = useFinance();
  const { theme, set } = useTheme();
  const [drawer, setDrawer] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);

  useEffect(() => {
    // Keyboard shortcut: "n" logs a new transaction.
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) setQuickAdd(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navList = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          onClick={() => setDrawer(false)}
          className={clsx(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition",
            isActive(path, n.href) ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
          )}
        >
          <n.icon className="h-[18px] w-[18px]" />
          {n.label}
        </Link>
      ))}
    </nav>
  );

  const footer = (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      {userLabel && <p className="truncate px-3 text-[12px] text-ink-3">{userLabel}</p>}
      <div className="flex gap-1">
        <button onClick={() => set(theme === "dark" ? "light" : "dark")} className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-ink-2 hover:bg-surface-2" aria-label="Toggle dark mode">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Light" : "Dark"}
        </button>
        {onSignOut && (
          <button onClick={onSignOut} className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-ink-2 hover:bg-surface-2">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="app-glow min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r border-line bg-surface/70 p-4 backdrop-blur-xl lg:flex">
        <Link href="/app/" className="px-2 pt-1">
          <Logo />
        </Link>
        <button onClick={() => setQuickAdd(true)} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-brand-ink shadow-sm hover:brightness-110">
          <Plus className="h-4 w-4" /> Log transaction
          <kbd className="ml-1 rounded border border-white/30 px-1 text-[10px] opacity-80">N</kbd>
        </button>
        <div className="flex-1 overflow-y-auto">{navList}</div>
        {footer}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-page/80 px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)] backdrop-blur-xl lg:hidden">
        <Link href="/app/">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <button onClick={() => set(theme === "dark" ? "light" : "dark")} className="rounded-xl p-2 text-ink-2" aria-label="Toggle dark mode">
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button onClick={() => setDrawer(true)} className="rounded-xl p-2 text-ink-2" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 flex-col gap-4 border-l border-line bg-surface p-4 pt-[max(env(safe-area-inset-top),16px)]">
            <div className="flex items-center justify-between">
              <Logo />
              <button onClick={() => setDrawer(false)} className="rounded-xl p-2 text-ink-2" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navList}</div>
            {footer}
          </div>
        </div>
      )}

      <main className="px-4 pb-28 pt-5 md:px-8 lg:ml-64 lg:pb-12 lg:pt-8">
        <div className="mx-auto max-w-7xl">
          {backend.mode === "demo" && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-[13px] text-ink">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <p>
                <b>Demo mode.</b> You&apos;re exploring FinBud with sample data saved only in this browser. Once the AWS backend is deployed, people sign up, sign in with 2FA, and their data syncs securely across devices.
              </p>
            </div>
          )}
          {ready ? children : <LoadingSkeleton />}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/90 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl lg:hidden">
        {[NAV[0], NAV[1]].map((n) => (
          <Link key={n.href} href={n.href} className={clsx("flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium", isActive(path, n.href) ? "text-brand" : "text-ink-3")}>
            <n.icon className="h-5 w-5" />
            {n.href === "/app/" ? "Home" : "Accounts"}
          </Link>
        ))}
        <button onClick={() => setQuickAdd(true)} className="mx-auto -mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-brand-ink shadow-lg shadow-brand/30" aria-label="Log transaction">
          <Plus className="h-6 w-6" />
        </button>
        {[NAV[4], NAV[7]].map((n) => (
          <Link key={n.href} href={n.href} className={clsx("flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium", isActive(path, n.href) ? "text-brand" : "text-ink-3")}>
            <n.icon className="h-5 w-5" />
            {n.href === "/app/coach/" ? "Coach" : "Analytics"}
          </Link>
        ))}
      </nav>

      <EntityForm open={quickAdd} onClose={() => setQuickAdd(false)} title="Log a transaction" collection="transactions" fields={transactionFields} defaults={transactionDefaults()} />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="grid animate-pulse gap-4 md:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className={clsx("h-28 rounded-2xl bg-surface-2", i > 3 && "md:col-span-2 h-64")} />
      ))}
    </div>
  );
}
