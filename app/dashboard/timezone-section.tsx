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
  // Type-to-search: a text box with suggestions. Only a real zone is saved (the server re-checks).
  return <form onSubmit={save} noValidate className="pt-panel pt-form" aria-labelledby="tz-title">
    <div className="pt-stack is-tight">
      <h2 className="pt-h2" id="tz-title">Local timezone</h2>
      <p className="pt-meta">Currently: {timezoneLabel(timezone)} — {timezone}</p>
    </div>
    <div className="pt-field">
      <label className="pt-label" htmlFor="tz-input">Parent’s timezone</label>
      <input id="tz-input" className="pt-input" list="tz-options" value={value} disabled={saving} autoComplete="off"
        placeholder="Type a city or timezone" aria-describedby="tz-hint" onChange={event => setValue(event.target.value)} />
      <datalist id="tz-options">{options.map(zone => <option key={zone} value={zone}>{timezoneLabel(zone)}</option>)}</datalist>
      <p className="pt-hint" id="tz-hint">Type a city or timezone to find a suggestion. The chat clock changes immediately.</p>
      <details className="pt-about"><summary>How this affects medications</summary>
        <p className="pt-hint">Medication schedules retain their historical timezones; future versions change no earlier than the next midnight in the previous timezone. Daylight-saving gaps will require review before reminders are enabled.</p>
      </details>
    </div>
    {error && <p className="pt-notice is-error" role="alert">{error}</p>}
    {feedback && <p className="pt-notice is-ok" role="status">{feedback}</p>}
    <div className="pt-row"><button type="submit" className="pt-btn is-primary" disabled={saving}>{saving ? "Saving…" : "Save timezone"}</button></div>
  </form>;
}
