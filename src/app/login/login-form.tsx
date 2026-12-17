"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, LogIn, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/app/fields";
import { requestOtp, signInWithPassword, verifyOtp } from "@/actions/auth";

type Step = "password" | "email" | "code";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function go(next: Step) {
    setStep(next);
    setError(null);
  }

  function enter(redirectTo: string) {
    router.replace(redirectTo);
    router.refresh();
  }

  function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await signInWithPassword(email, password);
      if (!res.ok) return setError(res.error);
      enter(res.data!.redirectTo);
    });
  }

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
      enter(res.data!.redirectTo);
    });
  }

  const errorBox = error && (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {error}
    </p>
  );
  const emailField = (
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
  );

  if (step === "password") {
    return (
      <form onSubmit={submitPassword} noValidate className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use your email and password.</p>
        </div>
        {emailField}
        <Field label="Password" htmlFor="password" required>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={controlClass}
            aria-invalid={!!error}
          />
        </Field>
        {errorBox}
        <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || !email.trim() || !password}>
          {pending ? <Loader2 className="animate-spin" /> : <LogIn />}
          Sign in
        </Button>
        <button type="button" onClick={() => go("email")} className="w-full text-center text-sm text-primary hover:underline">
          Email me a one-time code instead
        </button>
        <p className="text-center text-xs text-muted-foreground">Accounts are created by a Nurche admin.</p>
      </form>
    );
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} noValidate className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in with a code</h1>
          <p className="mt-1 text-sm text-muted-foreground">We will email you a one-time code. No password needed.</p>
        </div>
        {emailField}
        {errorBox}
        <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || !email.trim()}>
          {pending ? <Loader2 className="animate-spin" /> : <Mail />}
          Email me a code
        </Button>
        <button type="button" onClick={() => go("password")} className="w-full text-center text-sm text-primary hover:underline">
          Use my password instead
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submitCode} noValidate className="space-y-5">
      <button
        type="button"
        onClick={() => go("email")}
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
      {errorBox}
      <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || code.length < 6}>
        {pending && <Loader2 className="animate-spin" />}
        Sign in
      </Button>
      <button type="button" onClick={() => sendCode()} disabled={pending} className="w-full text-center text-sm text-primary hover:underline disabled:opacity-50">
        Send a new code
      </button>
      <button type="button" onClick={() => go("password")} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">
        Use my password instead
      </button>
    </form>
  );
}
