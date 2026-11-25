"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Switch } from "@astryxdesign/core/Switch";
import { VStack } from "@astryxdesign/core/VStack";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

/** Per-person switch (Migration H): show the caregiver's reference photos in this person's Explore lessons. */
export default function LessonPhotosSwitch({ caregiverId, profileId, name }: { caregiverId: string; profileId: string; name: string }) {
  const [value, setValue] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const failed = message.startsWith("The setting could not be saved");

  useEffect(() => {
    let live = true;
    void createBrowserSupabaseClient().from("profiles").select("lesson_photos").eq("id", profileId).eq("caregiver_id", caregiverId).maybeSingle()
      .then(({ data, error }) => { if (live) setValue(error || !data ? null : data.lesson_photos !== false); });
    return () => { live = false; };
  }, [caregiverId, profileId]);

  async function toggle(next: boolean) {
    setBusy(true); setMessage("");
    const { data, error } = await createBrowserSupabaseClient().from("profiles").update({ lesson_photos: next })
      .eq("id", profileId).eq("caregiver_id", caregiverId).select("lesson_photos").maybeSingle();
    if (error || !data) setMessage("The setting could not be saved. Please try again.");
    else { setValue(data.lesson_photos !== false); setMessage(next ? `Photos can now appear in ${name}'s lessons.` : `Photos will no longer appear in ${name}'s lessons.`); }
    setBusy(false);
  }

  if (value === null) return null;
  return (
    <VStack gap={2}>
      <Switch
        label={`Show these photos in ${name}'s lessons`}
        description={`When on, a lesson step about an item in a photo (for example the router) shows ${name}'s own photo. Turn off if extra pictures are confusing.`}
        value={value}
        isDisabled={busy}
        onChange={(checked) => void toggle(checked)}
      />
      {message && <Banner role={failed ? "alert" : "status"} status={failed ? "error" : "success"} title={message} collapsible={false} />}
    </VStack>
  );
}
