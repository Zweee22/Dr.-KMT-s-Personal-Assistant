"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/session-draft";
import EntryPage from "@/app/ui/entry-page";
import PasswordField from "@/app/ui/password-field";

/** Where to go after sign-in: a same-site `?next=` path (e.g. after a session expired), else the Course Library. */
function returnPath() {
  const match = /[?&]next=([^&]*)/.exec(typeof window !== "undefined" ? window.location.search ?? "" : "");
  try { return safeNextPath(match ? decodeURIComponent(match[1]) : null, "/"); } catch { return "/"; }
}
const PASSWORD_HINT = "Use a password of at least 8 characters.";
const MISSING = "Enter your email address and password.";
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

export default function AccountForm({ initialMode = "login" }: { initialMode?: "login" | "signup" }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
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
      if (data.session && data.session.user?.is_anonymous !== true) restoreSession();
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted && event === "SIGNED_IN" && session && session.user?.is_anonymous !== true) {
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
      if (!email.trim() || !password) throw new Error(MISSING);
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
      const own = authError instanceof Error && (authError.message === PASSWORD_HINT || authError.message === MISSING);
      setError(own ? (authError as Error).message : signInProblem(authError, mode));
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
    <EntryPage>
      <form onSubmit={submit} noValidate>
        <VStack gap={5}>
          <VStack gap={1} hAlign="center">
            <Heading level={1}>{mode === "signup" ? "Create your account" : "Welcome back"}</Heading>
            <Text color="secondary" justify="center">
              {mode === "signup" ? "Set up Care Companion for someone you look after." : "Log in to look after your people in Care Companion."}
            </Text>
          </VStack>

          <SegmentedControl label="Caregiver account" value={mode} onChange={value => changeMode(value === "signup" ? "signup" : "login")} layout="fill" size="lg">
            <SegmentedControlItem value="login" label="Log in" />
            <SegmentedControlItem value="signup" label="Sign up" />
          </SegmentedControl>

          <TextInput label="Email" type="email" autoComplete="email" size="lg" value={email} onChange={setEmail} />

          <VStack gap={2}>
            <PasswordField
              label="Password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              description={mode === "signup" ? "At least 8 characters." : undefined}
              error={error === PASSWORD_HINT ? PASSWORD_HINT : undefined}
              value={password}
              onChange={setPassword}
            />
            {mode === "login" && <HStack><Button href="/auth/forgot-password" variant="ghost" label="Forgot password?" /></HStack>}
          </VStack>

          {error && error !== PASSWORD_HINT && <Banner role="alert" status="error" title={error} collapsible={false} />}
          {message && <Banner role="status" status="success" title={message} collapsible={false} />}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isLoading}
            label={mode === "signup" ? "Create caregiver account" : "Log in"}
          />
        </VStack>
      </form>
    </EntryPage>
  );
}
