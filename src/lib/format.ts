const cache = new Map<string, Intl.NumberFormat>();

export function money(n: number, currency = "USD", opts: { compact?: boolean; cents?: boolean; sign?: boolean } = {}) {
  const key = `${currency}|${opts.compact}|${opts.cents}|${opts.sign}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      notation: opts.compact ? "compact" : "standard",
      maximumFractionDigits: opts.cents ? 2 : opts.compact ? 1 : 0,
      minimumFractionDigits: opts.cents ? 2 : 0,
      signDisplay: opts.sign ? "exceptZero" : "auto",
    });
    cache.set(key, f);
  }
  return f.format(Number.isFinite(n) ? n : 0);
}

export const percent = (n: number | null | undefined, digits = 0) =>
  n == null || !Number.isFinite(n) ? "–" : `${(n * 100).toFixed(digits)}%`;

export const monthLabel = (ym: string, style: "short" | "long" = "short") => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: style, year: style === "long" ? "numeric" : undefined });
};

export const dateLabel = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
};

export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
