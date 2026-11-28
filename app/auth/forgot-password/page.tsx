"use client";

import { FormEvent, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!email.trim()) { setError("Enter your email address."); setMessage(""); return; }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (response.ok && result.message) {
        setMessage(result.message);
        setEmail("");
      } else {
        setError(result.error ?? "Unable to request a reset link. Please try again.");
      }
    } catch {
      setError("Unable to request a reset link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EntryPage>
      <form onSubmit={submit} noValidate>
        <VStack gap={5}>
          <VStack gap={1} hAlign="center">
            <Heading level={1}>Forgot your password?</Heading>
            <Text color="secondary" justify="center">
              Enter your caregiver account email. We will send a link to choose a new password.
            </Text>
          </VStack>
          <TextInput label="Email" type="email" autoComplete="email" size="lg" isDisabled={busy} value={email} onChange={setEmail} />
          {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
          {message && <Banner role="status" status="success" title={message} collapsible={false} />}
          <Button type="submit" variant="primary" size="lg" width="100%" isLoading={busy} label="Send reset link" />
          <Button href="/login" variant="ghost" icon={<Icon icon="chevronLeft" />} label="Back to log in" />
        </VStack>
      </form>
    </EntryPage>
  );
}
