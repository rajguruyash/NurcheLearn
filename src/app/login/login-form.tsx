"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/app/fields";
import { requestOtp, verifyOtp } from "@/actions/auth";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    start(async () => {
      const res = await requestOtp(email);
      if (!res.ok) return setError(res.error);
      setInfo(res.message ?? null);
      setCode("");
      setStep("code");
    });
  }

  function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await verifyOtp(email, code);
      if (!res.ok) return setError(res.error);
      router.replace(res.data!.redirectTo);
      router.refresh();
    });
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} noValidate className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">We will email you a one-time code. No password needed.</p>
        </div>
        <Field label="Work email" htmlFor="email" required>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@nurche.com"
            className={controlClass}
            aria-invalid={!!error}
          />
        </Field>
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || !email.trim()}>
          {pending ? <Loader2 className="animate-spin" /> : <Mail />}
          Email me a code
        </Button>
        <p className="text-center text-xs text-muted-foreground">Accounts are created by a Nurche admin.</p>
      </form>
    );
  }

  return (
    <form onSubmit={submitCode} noValidate className="space-y-5">
      <button
        type="button"
        onClick={() => {
          setStep("email");
          setError(null);
        }}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Use a different email
      </button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-1 text-sm text-muted-foreground">{info}</p>
        <p className="mt-1 text-sm">
          Sent to <span className="font-medium">{email}</span>
        </p>
      </div>
      <Field label="Sign-in code" htmlFor="code" required>
        <input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={10}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className={`${controlClass} h-12 text-center text-xl tracking-[0.4em] tabular-nums`}
          aria-invalid={!!error}
        />
      </Field>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || code.length < 6}>
        {pending && <Loader2 className="animate-spin" />}
        Sign in
      </Button>
      <button type="button" onClick={() => sendCode()} disabled={pending} className="w-full text-center text-sm text-primary hover:underline disabled:opacity-50">
        Send a new code
      </button>
    </form>
  );
}
