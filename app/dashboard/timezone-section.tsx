"use client";
import { useState, type FormEvent } from "react";

const friendly: Record<string, string> = { "Asia/Yangon": "Yangon (Myanmar)", "Europe/Berlin": "Berlin (Germany)", "Europe/London": "London (United Kingdom)", "Asia/Bangkok": "Bangkok (Thailand)", "Asia/Singapore": "Singapore", "UTC": "UTC (Universal time)" };
export function timezoneLabel(zone: string) {
  return friendly[zone] ?? `${zone.split("/").at(-1)?.replaceAll("_", " ")} (${zone.split("/")[0]})`;
}
export function timezoneOptions() {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  return [...new Set([...Object.keys(friendly), ...(intl.supportedValuesOf?.("timeZone") ?? [])])].sort();
}
export default function TimezoneSection({ profileId, timezone, onSaved }: { profileId: string; timezone: string; onSaved: (value: string) => void }) {
  const [value, setValue] = useState(timezone);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setFeedback(""); setError("");
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/timezone`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone: value.trim() }), cache: "no-store" });
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error();
      const data = await response.json();
      if (!response.ok || typeof data.timezone !== "string") { setError(typeof data.error === "string" ? data.error : "Could not save timezone. Please try again."); return; }
      onSaved(data.timezone); setValue(data.timezone); setFeedback("Timezone saved.");
    } catch { setError("Could not save timezone. Please try again."); }
    finally { setSaving(false); }
  }
  const options = timezoneOptions();
  const listId = `timezones-${profileId}`;
  return <form onSubmit={save} className="mt-5 rounded-xl border p-5">
    <h3 className="text-base font-semibold">Local timezone</h3>
    <p className="mt-2 text-sm">Currently: {timezoneLabel(timezone)} — {timezone}</p>
    <label className="mt-4 flex flex-col gap-1 text-sm font-medium">Parent’s timezone
      <input list={listId} value={value} onChange={event => setValue(event.target.value)} disabled={saving} className="rounded-lg border p-3 text-base font-normal" autoComplete="off" />
    </label>
    <datalist id={listId}>{options.map(zone => <option key={zone} value={zone} label={timezoneLabel(zone)} />)}</datalist>
    <p className="mt-2 text-sm text-gray-600">Type a city or timezone to find a suggestion. The chat clock changes immediately. Medication schedules retain their historical timezones; future versions change no earlier than the next midnight in the previous timezone. Daylight-saving gaps will require review before reminders are enabled.</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {feedback && <p role="status" className="mt-3 text-sm text-green-800">{feedback}</p>}
    <button type="submit" disabled={saving} className="mt-4 rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">{saving ? "Saving…" : "Save timezone"}</button>
  </form>;
}
