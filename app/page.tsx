"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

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
      router.replace("/dashboard");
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
          router.replace("/dashboard");
          router.refresh();
        } else {
          setMessage("Account created. Confirm your email, then log in. Caregiver access requires administrator approval.");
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
        window.location.replace("/dashboard");
      }
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : "Authentication failed. Please try again.",
      );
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
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-lg border p-3 text-base font-normal"
            />
          </label>

          {mode === "login" && (
            <Link href="/auth/forgot-password" className="-mt-2 self-start p-1 text-sm underline">
              Forgot password?
            </Link>
          )}

          {error &&<p role="alert" className="text-sm text-red-700">{error}</p>}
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
