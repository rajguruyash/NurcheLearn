"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";
import { Logo } from "./logo";
import { signOut } from "@/actions/auth";
import { cn } from "@/lib/utils";

const NAV = {
  admin: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/progress", label: "Teacher progress", icon: BarChart3 },
    { href: "/admin/teachers", label: "Teachers", icon: Users },
    { href: "/admin/modules", label: "Training modules", icon: BookOpen },
    { href: "/admin/assignments", label: "Assignments", icon: ClipboardList },
  ],
  teacher: [
    { href: "/teacher", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/teacher/training", label: "My training", icon: GraduationCap },
  ],
} as const;

function NavLinks({ role, onNavigate }: { role: "admin" | "teacher"; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {NAV[role].map((item) => {
        const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({
  role,
  name,
  email,
  children,
}: {
  role: "admin" | "teacher";
  name: string;
  email: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar p-4 lg:flex">
        <div className="px-2 pb-6 pt-2">
          <Logo />
        </div>
        <NavLinks role={role} />
        <div className="mt-auto rounded-xl bg-secondary p-3 text-xs text-secondary-foreground">
          <p className="font-medium capitalize">{role} workspace</p>
          <p className="mt-0.5 text-muted-foreground">Teacher training before live classes.</p>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar p-4 shadow-xl">
            <div className="flex items-center justify-between px-2 pb-6 pt-2">
              <Logo />
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-md p-1.5 hover:bg-muted">
                <X className="size-5" />
              </button>
            </div>
            <NavLinks role={role} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <button aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-md p-1.5 hover:bg-muted lg:hidden">
            <Menu className="size-5" />
          </button>
          <div className="lg:hidden">
            <Logo size={26} withName={false} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">
                <span className="capitalize">{role}</span> · {email}
              </p>
            </div>
            <span
              aria-hidden
              className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
            >
              {initials}
            </span>
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}


