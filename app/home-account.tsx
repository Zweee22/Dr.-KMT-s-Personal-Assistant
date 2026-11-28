"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function HomeAccount() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function logOut() {
    setBusy(true);
    setError(false);
    try {
      const result = await createBrowserSupabaseClient().auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
      window.location.replace("/");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return <>
    <Button variant="ghost" label="Log out" isDisabled={busy} onClick={logOut} />
    {error && <Text role="alert">Unable to log out. Please try again.</Text>}
  </>;
}
