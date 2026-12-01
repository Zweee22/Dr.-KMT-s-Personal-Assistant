"use client";

import { useEffect, useState } from "react";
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
    <div className="pt-stack is-tight">
      <label className="pt-switch">
        <input type="checkbox" role="switch" checked={value} disabled={busy} onChange={(event) => void toggle(event.target.checked)} aria-describedby="lesson-photos-hint" />
        <span className="pt-switch-track" aria-hidden="true" />
        <span className="pt-label">Show these photos in {name}&apos;s lessons</span>
      </label>
      <p className="pt-hint" id="lesson-photos-hint">When on, a lesson step about an item in a photo (for example the router) shows {name}&apos;s own photo. Turn off if extra pictures are confusing.</p>
      {message && <p className={`pt-notice ${failed ? "is-error" : "is-ok"}`} role={failed ? "alert" : "status"}>{message}</p>}
    </div>
  );
}
