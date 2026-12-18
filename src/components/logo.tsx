export function Logo({ size = 28, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" width={size} height={size} alt="" className="rounded-[9px]" />
      {withText && <span className="text-[17px] font-semibold tracking-tight text-ink">FinBud</span>}
    </span>
  );
}
