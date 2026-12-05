import Link from "next/link";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

export type FilterChip = { value: string; label: string; count: number };

type ListFiltersProps = {
  basePath: string;
  query: string;
  placeholder: string;
  chips: FilterChip[];
  /** Selected chip value; "" means all. */
  active: string;
  /** URL parameter that holds the chip value. */
  chipParam: string;
};

function href(basePath: string, params: Record<string, string>) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
  const text = search.toString();
  return text ? `${basePath}?${text}` : basePath;
}

/** Search box plus filter chips, driven by the URL so results can be linked and survive refreshes. */
export function ListFilters({ basePath, query, placeholder, chips, active, chipParam }: ListFiltersProps) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter">
        {chips.map((chip) => {
          const selected = chip.value === active;

          return (
            <Link
              key={chip.value || "all"}
              href={href(basePath, { q: query, [chipParam]: chip.value })}
              aria-current={selected ? "true" : undefined}
              className={cn(
                "rounded-full px-3 py-1 text-sm transition",
                selected ? "bg-ink text-canvas" : "text-ink/65 ring-1 ring-inset ring-ink/15 hover:bg-panel hover:text-ink"
              )}
            >
              {chip.label}
              <span className={cn("ml-1.5 tabular-nums", selected ? "text-canvas/70" : "text-ink/40")}>{chip.count}</span>
            </Link>
          );
        })}
      </div>

      <form action={basePath} className="relative lg:w-72">
        {active ? <input type="hidden" name={chipParam} value={active} /> : null}
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full rounded-lg border border-ink/15 bg-panel py-2 pl-9 pr-3 text-sm outline-none"
        />
      </form>
    </div>
  );
}
