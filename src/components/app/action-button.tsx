"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types";

/** A button that runs a server action (optionally after a confirm), toasts the result and refreshes. */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "outline",
  size = "sm",
  redirectTo,
}: {
  action: () => Promise<ActionResult<unknown>>;
  children: React.ReactNode;
  confirm?: string;
  variant?: "outline" | "destructive" | "secondary" | "ghost" | "default";
  size?: "sm" | "default" | "lg" | "xs";
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
          if (res.ok) {
            toast.success(res.message ?? "Done.");
            if (redirectTo) router.push(redirectTo);
            else router.refresh();
          } else toast.error(res.error);
        });
      }}
    >
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
