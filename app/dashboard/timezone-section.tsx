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
  return <form onSubmit={save} className="mt-5 cc-card">
    <h3 className="cc-subtitle">Local timezone</h3>
    <p className="mt-2 text-sm">Currently: {timezoneLabel(timezone)} — {timezone}</p>
    <label className="mt-4 cc-label">Parent’s timezone
      <input list={listId} value={value} onChange={event => setValue(event.target.value)} disabled={saving} className="cc-field" autoComplete="off" />
    </label>
    <datalist id={listId}>{options.map(zone => <option key={zone} value={zone} label={timezoneLabel(zone)} />)}</datalist>
    <p className="mt-2 cc-help">Type a city or timezone to find a suggestion. The chat clock changes immediately. Medication schedules retain their historical timezones; future versions change no earlier than the next midnight in the previous timezone. Daylight-saving gaps will require review before reminders are enabled.</p>
    {error && <p role="alert" className="mt-3 cc-alert cc-alert-danger">{error}</p>}
    {feedback && <p role="status" className="mt-3 cc-alert cc-alert-ok">{feedback}</p>}
    <button type="submit" disabled={saving} className="mt-4 cc-btn cc-btn-primary">{saving ? "Saving…" : "Save timezone"}</button>
  </form>;
}
