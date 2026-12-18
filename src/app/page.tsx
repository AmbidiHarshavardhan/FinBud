import Link from "next/link";
import { Bell, Bot, ChartNoAxesCombined, LockKeyhole, MonitorSmartphone, Scale, Sparkles, TrendingDown, AlertTriangle } from "lucide-react";
import { Logo } from "@/components/logo";

const FEATURES = [
  { icon: Scale, title: "Know if you're ahead", body: "Balances, cards, loans, investments and benefits in one place. FinBud does the math and tells you, every month, whether you're positive or negative." },
  { icon: ChartNoAxesCombined, title: "A dashboard that explains", body: "Net worth trends, cash flow, category heatmaps and a financial health score that shows exactly what drives it." },
  { icon: Bot, title: "An AI coach that runs the numbers", body: "Ask “can I afford this?” or “how fast can I be debt-free?”. The agent simulates it on your real data and suggests next steps." },
  { icon: TrendingDown, title: "Debt payoff planner", body: "Compare avalanche and snowball strategies, see your debt-free date and the interest you save with every extra dollar." },
  { icon: AlertTriangle, title: "Track accidental expenses", body: "Flag surprises and see their true cost: share of income, days of work, and what they'd have grown to." },
  { icon: Bell, title: "Reminders in any calendar", body: "Every bill and payment, exported to Apple, Google or Outlook calendars, plus device notifications." },
  { icon: LockKeyhole, title: "Bank-grade sign-in", body: "Email verification, password reset and two-factor authentication with Microsoft Authenticator or any authenticator app." },
  { icon: MonitorSmartphone, title: "On every device", body: "Install it on iPhone, Android, Mac and Windows. Changes sync in real time." },
];

export default function Landing() {
  return (
    <div className="app-glow min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <Link href="/app/" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-ink shadow-sm hover:brightness-110">
          Open FinBud
        </Link>
      </header>

      <section className="mx-auto max-w-4xl px-5 pb-16 pt-14 text-center md:pt-24">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-medium text-ink-2">
          <Sparkles className="h-3.5 w-3.5 text-brand" /> Your AI money buddy
        </span>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-ink md:text-6xl">
          Every dollar, every debt,
          <br className="hidden md:block" /> <span className="bg-gradient-to-r from-[var(--brand)] to-[var(--s3)] bg-clip-text text-transparent">one clear picture.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-2">
          FinBud tracks your accounts, cards, loans, investments, benefits and expenses, shows whether you&apos;re winning each month, and coaches you with AI on what to do next.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/app/" className="rounded-xl bg-brand px-6 py-3 text-[15px] font-medium text-brand-ink shadow-lg shadow-brand/25 hover:brightness-110">
            Get started free
          </Link>
          <a href="#features" className="rounded-xl border border-line-strong bg-surface px-6 py-3 text-[15px] font-medium text-ink hover:bg-surface-2">
            See features
          </a>
        </div>
      </section>

      <section id="features" className="mx-auto grid max-w-6xl gap-4 px-5 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="mb-3 inline-flex rounded-xl bg-brand-soft p-2.5 text-brand">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="font-semibold tracking-tight text-ink">{f.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{f.body}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-line py-8 text-center text-[13px] text-ink-3">FinBud · Built on AWS Amplify · General guidance, not financial advice</footer>
    </div>
  );
}
