import { cn } from "@/lib/utils";

/**
 * Brand monogram. To use a real logo later: drop `public/images/logo.png`
 * and swap the inner <span> for <Image src="/images/logo.png" ... />.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-accent-soft font-display text-lg font-semibold text-ink",
        className,
      )}
    >
      HT
      <span
        aria-hidden="true"
        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent"
      />
    </span>
  );
}
