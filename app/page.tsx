"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/session-draft";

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
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <section className="w-full max-w-sm rounded-2xl border bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold">Care Companion</h1>
        <p className="mt-2 text-gray-600">Caregiver account</p>

        <div className="mt-6 grid grid-cols-2 rounded-lg bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => changeMode("login")}
            aria-pressed={mode === "login"}
            className={`rounded-md p-2 ${mode === "login" ? "bg-white shadow-sm" : "text-gray-600"}`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => changeMode("signup")}
            aria-pressed={mode === "signup"}
            className={`rounded-md p-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-gray-600"}`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded-lg border p-3 text-base font-normal"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Password
            <input
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={mode === "signup" ? 8 : undefined}
              aria-invalid={error === PASSWORD_HINT ? true : undefined}
              aria-describedby={error === PASSWORD_HINT ? "password-error" : mode === "signup" ? "password-hint" : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-lg border p-3 text-base font-normal"
            />
          </label>

          {mode === "signup" && error !== PASSWORD_HINT && <p id="password-hint" className="-mt-2 text-sm text-gray-600">At least 8 characters.</p>}
          {error === PASSWORD_HINT && <p id="password-error" role="alert" className="ui-field-error -mt-2">{PASSWORD_HINT}</p>}
          {mode === "login" && (
            <Link href="/auth/forgot-password" className="-mt-2 self-start p-1 text-sm underline">
              Forgot password?
            </Link>
          )}

          {error && error !== PASSWORD_HINT && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm text-green-800">{message}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-black p-3 text-white disabled:opacity-60"
          >
            {isLoading
              ? "Please wait…"
              : mode === "signup"
                ? "Create caregiver account"
                : "Log in"}
          </button>
        </form>
      </section>
    </main>
  );
}
