import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectControl, controlClass } from "./fields";

export interface FilterSelect {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}

/** Server-rendered GET form: filters live in the URL, so they survive refresh and can be shared. */
export function FilterBar({
  action,
  q,
  placeholder,
  selects = [],
}: {
  action: string;
  q: string;
  placeholder: string;
  selects?: FilterSelect[];
}) {
  const active = q || selects.some((s) => s.value);
  return (
    <form action={action} method="get" className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input name="q" defaultValue={q} placeholder={placeholder} aria-label="Search" className={`${controlClass} h-9 pl-9`} />
      </div>
      {selects.map((s) => (
        <SelectControl key={s.name} name={s.name} defaultValue={s.value} aria-label={s.label} className="sm:w-44">
          {s.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectControl>
      ))}
      <Button type="submit" size="lg">Apply</Button>
      {active && (
        <Link href={action} className="text-sm text-muted-foreground hover:text-foreground">
          Clear
        </Link>
      )}
    </form>
  );
}
