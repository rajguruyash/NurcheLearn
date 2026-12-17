import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "good" | "warn";
}) {
  return (
    <Card className="flex-row items-start justify-between gap-2 p-4 shadow-sm sm:gap-3 sm:p-5">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
      <span
        className={cn(
          "hidden size-10 shrink-0 items-center justify-center rounded-xl sm:flex",
          tone === "good" && "bg-emerald-50 text-emerald-700",
          tone === "warn" && "bg-amber-50 text-amber-700",
          tone === "default" && "bg-secondary text-primary",
        )}
      >
        <Icon className="size-5" />
      </span>
    </Card>
  );
}
