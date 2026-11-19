"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/session-draft";
import AuthShell from "@/app/ui/auth-shell";
import PasswordInput from "@/app/ui/password-input";

/** Where to go after sign-in: a same-site `?next=` path (e.g. after a session expired), else the dashboard. */
function returnPath() {
  const match = /[?&]next=([^&]*)/.exec(typeof window !== "undefined" ? window.location.search ?? "" : "");
  try { return safeNextPath(match ? decodeURIComponent(match[1]) : null); } catch { return "/dashboard"; }
}
const PASSWORD_HINT = "Use a password of at least 8 characters.";
/** Plain-language sign-in problems: what happened, and how to fix it (never raw server text). */
function signInProblem(problem: unknown, mode: "login" | "signup") {
  const text = problem instanceof Error ? problem.message.toLowerCase() : "";
  const status = typeof problem === "object" && problem && "status" in problem ? Number((problem as { status?: number }).status) : 0;
  if (problem instanceof TypeError || text.includes("failed to fetch") || text.includes("network")) return "We couldn't reach the server. This is a connection problem — check your internet and try again.";
  if (status === 429 || text.includes("rate limit") || text.includes("too many")) return "Too many attempts in a short time. Please wait a few minutes, then try again.";
  if (text.includes("email not confirmed")) return "Please confirm your email first: open the email we sent you (check the spam folder too), tap the link, then log in.";
  if (text.includes("invalid login credentials")) return "That email and password don't match. Check for typing mistakes, or use “Forgot password?” to set a new one.";
  if (text.includes("already registered") || text.includes("already exists")) return "An account with this email already exists. Log in instead, or use “Forgot password?” on the Log in tab.";
  if (text.includes("password")) return PASSWORD_HINT;
  return mode === "signup" ? "We couldn't create the account right now. This is likely on our side — please try again in a moment." : "We couldn't log you in right now. This is likely on our side — please try again in a moment.";
}

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const submitting = useRef(false);
  const navigating = useRef(false);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    let mounted = true;

    const restoreSession = () => {
      if (!mounted || submitting.current || navigating.current) return;
      navigating.current = true;
      router.replace(returnPath());
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) restoreSession();
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted && event === "SIGNED_IN" && session) {
        restoreSession();
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [router]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || navigating.current) return;
    submitting.current = true;
    setIsLoading(true);
    setError("");
    setMessage("");

    const supabase = createBrowserSupabaseClient();

    try {
      if (mode === "signup" && password.length < 8) throw new Error(PASSWORD_HINT);
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (authError) throw authError;

        if (data.session) {
          navigating.current = true;
          router.replace(returnPath());
          router.refresh();
        } else {
          setMessage("Account created. Next: open the confirmation email we sent (check spam too) and tap the link, then log in. An administrator then approves new caregiver accounts — you'll see the status after you log in.");
        }
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError) throw authError;
        if (!data.session?.access_token || !data.session.user) {
          throw new Error("Authentication failed. Please try again.");
        }
        navigating.current = true;
        window.location.replace(returnPath());
      }
    } catch (authError) {
      setError(authError instanceof Error && authError.message === PASSWORD_HINT ? PASSWORD_HINT : signInProblem(authError, mode));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  const changeMode = (nextMode: "login" | "signup") => {
    setMode(nextMode);
    setError("");
    setMessage("");
  };

  return (
    <AuthShell>
      <p className="cc-eyebrow">Caregiver account</p>
      <h1 className="mt-1">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-muted">
        {mode === "signup" ? "Set up Care Companion for someone you look after." : "Log in to look after your people in Care Companion."}
      </p>

      <div className="cc-segmented mt-6" data-active={mode === "signup" ? "1" : "0"}>
        <button type="button" onClick={() => changeMode("login")} aria-pressed={mode === "login"}>
          Log in
        </button>
        <button type="button" onClick={() => changeMode("signup")} aria-pressed={mode === "signup"}>
          Create account
        </button>
      </div>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
        <label className="cc-label">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="cc-field cc-field-lg"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="caregiver-password" className="cc-label">Password</label>
          <PasswordInput
            id="caregiver-password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            aria-invalid={error === PASSWORD_HINT ? true : undefined}
            aria-describedby={error === PASSWORD_HINT ? "password-error" : mode === "signup" ? "password-hint" : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="cc-field cc-field-lg"
          />
          {mode === "signup" && error !== PASSWORD_HINT && <p id="password-hint" className="cc-help">At least 8 characters.</p>}
          {error === PASSWORD_HINT && <p id="password-error" role="alert" className="ui-field-error">{PASSWORD_HINT}</p>}
          {mode === "login" && (
            <Link href="/auth/forgot-password" className="cc-link cc-link-target self-start">
              Forgot password?
            </Link>
          )}
        </div>

        {error && error !== PASSWORD_HINT && <p role="alert" className="cc-alert" data-tone="danger">{error}</p>}
        {message && <p role="status" className="cc-alert" data-tone="ok">{message}</p>}

        <button type="submit" disabled={isLoading} className="cc-btn cc-btn-primary cc-btn-block cc-field-lg">
          {isLoading
            ? "Please wait…"
            : mode === "signup"
              ? "Create caregiver account"
              : "Log in"}
        </button>
      </form>
    </AuthShell>
  );
}
