"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

/**
 * Shown instead of the PIN form when this browser is signed in as a caregiver: a parent PIN
 * can never connect over a caregiver login, so explain where to open the link instead.
 */
export default function CaregiverSignedIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logOut() {
    setBusy(true);
    setError("");
    try {
      const result = await createBrowserSupabaseClient().auth.signOut({ scope: "local" });
      if (result.error) throw new Error();
      // Reload the same pairing link: without the caregiver login it shows the PIN form.
      window.location.reload();
    } catch {
      setError("Could not log out. Please try again.");
      setBusy(false);
    }
  }

  return (
    <VStack gap={5}>
      <VStack gap={2} hAlign="center">
        <Heading level={1}>You’re signed in as a caregiver</Heading>
        <Text color="secondary" justify="center">
          This link is for your family member’s phone or tablet. A PIN cannot connect while a caregiver account is signed in on this browser.
        </Text>
      </VStack>
      <List listStyle="disc">
        <ListItem label={<Text>Open the link on your family member’s device, then enter the PIN there.</Text>} />
        <ListItem label={<Text>To try it on this device, open the link in a private window.</Text>} />
      </List>
      {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
      <VStack gap={2}>
        <Button variant="primary" size="lg" width="100%" isLoading={busy} onClick={() => void logOut()} label="Log out of caregiver account" />
        <Button href="/dashboard" size="lg" width="100%" label="Go to caregiver dashboard" />
      </VStack>
    </VStack>
  );
}
