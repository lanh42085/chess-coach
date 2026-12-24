"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { strings } from "@/lib/strings";

const s = strings.auth;

const inputClass =
  "rounded-md border border-line bg-surface px-3 py-2 outline-none focus:border-accent";

/** One form for both pages; "sign-up" just adds the name field. */
export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSignUp = mode === "sign-up";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setWorking(true);
    setError(null);
    try {
      // The password goes straight to Neon Auth through /api/auth; this app
      // never stores it or sees it in the database.
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name: String(form.get("name")).trim() })
        : await authClient.signIn.email({ email, password });
      if (result?.error) throw new Error(result.error.message ?? "");
      router.push("/import");
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message || s.genericError);
      setWorking(false);
    }
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignUp ? s.signUpTitle : s.signInTitle}
        </h1>
        {isSignUp && <p className="mt-1 text-sm text-muted">{s.signUpIntro}</p>}
      </header>

      <form onSubmit={submit} className="flex flex-col gap-4">
        {isSignUp && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{s.name}</span>
            <input name="name" required maxLength={60} autoComplete="name" className={inputClass} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{s.email}</span>
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{s.password}</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            className={inputClass}
          />
          {isSignUp && <span className="text-xs text-muted">{s.passwordHint}</span>}
        </label>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={working}
          className="rounded-md bg-accent px-4 py-2 font-medium text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {working ? s.working : isSignUp ? s.signUp : s.signIn}
        </button>
      </form>

      <p className="text-sm text-muted">
        {isSignUp ? s.haveAccount : s.noAccount}{" "}
        <Link
          href={isSignUp ? "/auth/sign-in" : "/auth/sign-up"}
          className="text-accent underline underline-offset-4"
        >
          {isSignUp ? s.signIn : s.signUp}
        </Link>
      </p>
    </div>
  );
}
