"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

/** Navigation only: the destination still requires the existing PIN and mapping checks. */
export default function OpenPairingLink() {
  const [error, setError] = useState("");
  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("link");
    let url: URL;
    try {
      url = new URL(typeof value === "string" ? value.trim() : "", window.location.origin);
    } catch {
      setError("Please paste the complete pairing link your family member gave you.");
      return;
    }
    // Match the caregiver's canonical identifier format. Navigate locally only;
    // a preview/other deployment link must never become an external redirect.
    if (!/^https?:$/.test(url.protocol) || url.username || url.password
        || !/^\/companion\/[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(url.pathname)
        || url.search || url.hash) {
      setError("Please paste the complete pairing link your family member gave you.");
      return;
    }
    if (url.origin !== window.location.origin) {
      setError("This link is for a different Care Companion address. Ask your family member for a link from the same address as this app.");
      return;
    }
    setError("");
    window.location.replace(url.pathname);
  }
  return <form onSubmit={open} noValidate>
    <VStack gap={4}>
      <PairingLinkField error={error} />
      <Button type="submit" variant="primary" size="lg" width="100%" label="Open pairing link" />
    </VStack>
  </form>;
}

/** The link field keeps its own typed value; the form reads it by name on submit. */
function PairingLinkField({ error }: { error: string }) {
  const [value, setValue] = useState("");
  return <TextInput
    label="Your family member’s pairing link" htmlName="link" size="lg" value={value} onChange={setValue}
    autoCapitalize="none" hasAutoCorrect={false} autoComplete="off"
    status={error ? { type: "error", message: error } : undefined}
  />;
}
