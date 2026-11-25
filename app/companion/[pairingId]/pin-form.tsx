"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import PasswordField from "@/app/ui/password-field";

// One message for every failure on purpose (a guesser must not learn whether the profile is
// already paired), so it names both likely causes in plain words.
const ACCESS_ERROR = "We couldn't connect Care Companion. Please check the PIN. If the PIN is right, Care Companion may already be connected on another phone or tablet: ask your caregiver to set a new PIN.";
// A failed request says nothing about the PIN, so it can be named honestly (and the PIN is kept).
const CONNECTION_ERROR = "We couldn't reach Care Companion. This is a connection problem, not your PIN. Check Wi-Fi or mobile data, then tap Connect again.";

export default function CompanionPinForm({ pairingId }: { pairingId: string }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (error && !isSubmitting) input.current?.focus();
  }, [error, isSubmitting]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/companion/${encodeURIComponent(pairingId)}/redeem`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }), cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(20_000),
      });
      if (response.status === 429) {
        setError("Too many tries. Please wait about 15 minutes, or ask your caregiver for help.");
      } else if (response.ok && response.headers.get("content-type")?.includes("application/json")
          && (await response.json()).ok === true) {
        setPin("");
        // Full navigation reads the newly persisted SSR cookie and rechecks the
        // mapping; no client Auth object/profile identifier drives this state.
        window.location.replace(`/companion/${encodeURIComponent(pairingId)}`);
        return;
      } else {
        setError(ACCESS_ERROR);
      }
    } catch {
      setError(CONNECTION_ERROR);
      pending.current = false; setIsSubmitting(false);
      return;
    }
    setPin("");
    setIsSubmitting(false);
    pending.current = false;
  }

  return (
    <form onSubmit={submit} noValidate>
      <VStack gap={5}>
        <VStack gap={2} hAlign="center">
          <Heading level={1}>Enter your PIN</Heading>
          <Text color="secondary" justify="center">Use the PIN your caregiver or family member gave you.</Text>
        </VStack>
        <PasswordField
          ref={input} label="Your PIN" description="Enter your 4–6 digit PIN." inputMode="numeric" autoComplete="off"
          hasAutoFocus value={pin} onChange={value => setPin(value.replace(/\D/g, "").slice(0, 6))} isDisabled={isSubmitting}
          showLabel="Show PIN"
        />
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        <Button type="submit" variant="primary" size="lg" width="100%" isLoading={isSubmitting} label="Continue" />
        {isSubmitting && <Text role="status" color="secondary">Connecting Care Companion…</Text>}
      </VStack>
    </form>
  );
}
