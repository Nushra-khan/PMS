import { cn } from "@/lib/utils";

type BrandMarkProps = {
  /** "onDark" for the sidebar and sign-in panel, "onLight" for cream backgrounds. */
  tone?: "onDark" | "onLight";
  subtitle?: string;
  className?: string;
};

/** Serif "P" monogram with the product wordmark. */
export function BrandMark({ tone = "onDark", subtitle = "Performance management", className }: BrandMarkProps) {
  const onDark = tone === "onDark";

  return (
    <span className={cn("flex items-center gap-3", className)}>
      <span
        aria-hidden
        className={cn(
          "relative grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-2xl font-semibold italic leading-none",
          onDark ? "bg-canvas text-brand" : "bg-brand text-canvas"
        )}
      >
        P
        <span
          className={cn(
            "absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full",
            "bg-cerulean"
          )}
        />
      </span>
      <span>
        <span className="block font-display text-lg font-semibold leading-tight">PMS Pro</span>
        <span className={cn("block text-xs", onDark ? "text-white/50" : "text-ink/55")}>{subtitle}</span>
      </span>
    </span>
  );
}
