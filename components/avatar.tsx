import { cn, initials } from "@/lib/utils";

// Soft tints from the palette; a name always gets the same one.
const TINTS = [
  "bg-cerulean/40 text-ink",
  "bg-brand/15 text-brand",
  "bg-soil/15 text-soil",
  "bg-amber-200/70 text-amber-900",
  "bg-emerald-100 text-emerald-900"
];

function tintFor(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-semibold",
        size === "sm" ? "h-7 w-7 text-[11px]" : "h-9 w-9 text-xs",
        tintFor(name)
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Avatar followed by the person's name. */
export function PersonName({ name, label }: { name: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar name={name} />
      <span className="whitespace-nowrap text-ink">{label ?? name}</span>
    </span>
  );
}
