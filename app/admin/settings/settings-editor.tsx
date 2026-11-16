"use client";

import { useEffect, useState, type ReactNode } from "react";
import { UnsavedChangesGuard } from "@/app/ui/states/unsaved-guard";
import { Skeleton } from "@/app/ui/states/state-views";
import {
  AI_RANGES,
  ANSWER_LENGTHS,
  KNOWLEDGE_PRIORITIES,
  LANGUAGE_RULES,
  READING_LEVELS,
  TONES,
  type BehaviorStyle,
  type BehaviorTopics,
  changedSettingPaths,
  LIMIT_RANGES,
  MODEL_OPTIONS,
  NOTICE_AUDIENCES,
  TEXT_LIMITS,
  validateAppSettings,
  type AppSettings,
} from "@/lib/app-settings-schema";
import { DEFAULT_HELP_PERSONA, DEFAULT_HELP_RULES, LOCKED_RULES } from "@/lib/companion-instructions";
import TryIt from "./try-it";

type HistoryItem = { version: number; note: string; createdBy: string | null; createdAt: string; restoredFrom: number | null };
type SettingsResponse = {
  installed: boolean;
  limitsConfigurable: boolean;
  version: number;
  settings: AppSettings;
  defaults: AppSettings;
  history: HistoryItem[];
  compare?: { version: number; settings: AppSettings };
};
type Tab = "features" | "ai" | "limits" | "instructions" | "history";
const TABS: { id: Tab; label: string; prefix: string[] }[] = [
  { id: "features", label: "Features & notice", prefix: ["features", "notice"] },
  { id: "ai", label: "AI models", prefix: ["ai"] },
  { id: "limits", label: "Usage limits", prefix: ["limits"] },
  { id: "instructions", label: "AI behaviour", prefix: ["instructions", "behavior"] },
  { id: "history", label: "History", prefix: [] },
];

const FEATURES: { key: keyof AppSettings["features"]; title: string; hint: string }[] = [
  { key: "webSearch", title: "Web search in chat", hint: "Lets the Companion look up news, weather and current events." },
  { key: "explore", title: "Explore lessons", hint: "Step-by-step lessons and their AI Help." },
  { key: "cardGames", title: "Card learning games", hint: "The cards and games tile on the parent home screen." },
  { key: "medications", title: "Medications for parents", hint: "Parents' medication list and taken/not-taken reports. Caregiver tools are unaffected." },
  { key: "voiceInput", title: "Voice input", hint: "Speak-to-type for parents. Uses the daily transcription limit." },
  { key: "caregiverHelp", title: "Ask my caregiver", hint: "Parents can send their caregiver a help request from a lesson step; caregivers reply from the dashboard." },
  { key: "pushNotifications", title: "Push notifications", hint: "Phone/browser notifications for new help requests and replies (devices must opt in)." },
  { key: "lessonPhotos", title: "Explore lessons: caregiver photos", hint: "Show the caregiver's matching reference photos (ticked \"Use in lessons\") inside lesson steps, above the lesson's own image." },
];
const AI_ROUTES: { key: keyof AppSettings["ai"]; title: string; hint: string }[] = [
  { key: "chat", title: "Companion chat", hint: "Everyday conversation with parents and caregivers." },
  { key: "explore", title: "Explore lesson generation", hint: "Used only when no published or built-in lesson fits." },
  { key: "help", title: "Explore AI Help", hint: "Short help at a lesson checkpoint." },
];
const LIMITS: { key: keyof AppSettings["limits"]; title: string; hint: string; database: boolean }[] = [
  { key: "dailyAiMessagesPerProfile", title: "AI messages per parent per day", hint: "Chat, Explore and Help share this allowance. 0 pauses AI.", database: true },
  { key: "dailyTranscriptionsPerProfile", title: "Voice transcriptions per parent per day", hint: "0 turns voice input off in practice.", database: true },
  { key: "dailyAiMessagesGlobal", title: "AI messages per day, whole app", hint: "Safety cap across everyone. 0 means no overall cap.", database: true },
  { key: "maxMessageChars", title: "Longest chat message (characters)", hint: "Applies to the typing box and the server.", database: false },
];
const AUDIENCE_LABELS: Record<AppSettings["notice"]["audience"], string> = { all: "Everyone", parents: "Parents only", caregivers: "Caregivers only" };

function valueAt(settings: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), settings);
}
function preview(value: unknown): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 100 ? `${text.slice(0, 100)}…` : text || "(empty)";
}

function Switch({ checked, label, disabled, onChange }: { checked: boolean; label: string; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="admin-switch" disabled={disabled} onClick={() => onChange(!checked)} />;
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="admin-card">
      <h2>{title}</h2>
      {hint && <p className="cms-hint">{hint}</p>}
      {children}
    </section>
  );
}

export default function SettingsEditor() {
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [tab, setTab] = useState<Tab>("features");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const [compare, setCompare] = useState<SettingsResponse["compare"] | null>(null);
  const [reload, setReload] = useState(0);
  const [assistant, setAssistant] = useState<"chat" | "help">("chat");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const response = await fetch("/api/admin/settings", { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to load settings.");
        if (active) {
          setData(body);
          setDraft(structuredClone(body.settings));
          setCompare(null);
        }
      } catch (caught) {
        if (active && !controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Unable to load settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reload]);

  if (loading && !draft) return <div><p role="status">Loading settings…</p><Skeleton variant="form" rows={5} decorative /></div>;
  if (!data || !draft) return <div className="admin-alert" data-tone="danger" role="alert"><p>{error || "Unable to load settings."} Nothing was changed.</p><p><button type="button" className="admin-primary" onClick={() => window.location.reload()}>Try again</button></p></div>;

  const update = (change: (next: AppSettings) => void) => {
    const next = structuredClone(draft);
    change(next);
    setDraft(next);
    setMessage("");
  };
  const unsaved = changedSettingPaths(data.settings, draft);
  const unsavedIn = (prefixes: string[]) => unsaved.filter(path => prefixes.some(prefix => path.startsWith(`${prefix}.`))).length;
  const localCheck = validateAppSettings(draft);
  const status = !data.installed
    ? { tone: "danger", text: "Storage not installed" }
    : data.version ? { tone: "ok", text: `Active version ${data.version}` } : { tone: "warn", text: "Built-in defaults" };

  async function save(settings: AppSettings, saveNote: string, restoredFrom?: number) {
    if (!data) return;
    setBusy(true);
    setError("");
    setMessage("");
    setFieldErrors([]);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings, note: saveNote, expectedVersion: data.version, restoredFrom }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "Could not save settings.");
        if (Array.isArray(body.errors)) setFieldErrors(body.errors);
        return;
      }
      setNote("");
      setMessage(body.message ?? "Saved.");
      setReload(value => value + 1);
    } catch {
      setError("Could not save settings. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function loadCompare(version: number) {
    setError("");
    try {
      const response = await fetch(`/api/admin/settings?version=${version}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok || !body.compare) throw new Error(body.error ?? "Unable to load that version.");
      setCompare(body.compare);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load that version.");
    }
  }

  const numberField = (label: string, value: number, range: { min: number; max: number }, set: (value: number) => void, disabled = false) => (
    <label>
      {label}
      <input type="number" inputMode="numeric" min={range.min} max={range.max} step={1} value={Number.isNaN(value) ? "" : value} disabled={disabled || busy}
        aria-invalid={!Number.isInteger(value) || value < range.min || value > range.max}
        onChange={event => set(event.target.value === "" ? Number.NaN : Number(event.target.value))} />
      <span className="cms-hint">{range.min.toLocaleString()}–{range.max.toLocaleString()}</span>
    </label>
  );

  return (
    <>
      <header className="admin-page-header">
        <div>
          <h1>Settings</h1>
          <p>Control features, AI behaviour and limits. Saved changes apply across the app within about a minute.</p>
        </div>
        <span className="admin-pill" data-tone={status.tone}>{status.text}</span>
      </header>
      {!data.installed && (
        <div className="admin-alert" data-tone="danger">
          The settings database migration is not installed yet, so the app is running on its built-in defaults and saving is unavailable.
        </div>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map(item => {
          const count = unsavedIn(item.prefix);
          return (
            <button key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-controls={`panel-${item.id}`} aria-selected={tab === item.id} onClick={() => setTab(item.id)}>
              {item.label}
              {count > 0 && <span className="admin-tab-badge" aria-label={`${count} unsaved`}>{count}</span>}
            </button>
          );
        })}
      </div>

      <div className="admin-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "features" && (
          <>
            <Card title="Features" hint="Switched-off features disappear from the app and their server endpoints refuse requests.">
              {FEATURES.map(feature => (
                <div key={feature.key} className="admin-switch-row">
                  <div><strong>{feature.title}</strong><span className="admin-hint">{feature.hint}</span></div>
                  <Switch checked={draft.features[feature.key]} label={feature.title} disabled={busy}
                    onChange={value => update(next => { next.features[feature.key] = value; })} />
                </div>
              ))}
            </Card>
            <Card title="Notice banner" hint="A short message at the top of the parent screen and/or caregiver dashboard.">
              <div className="admin-switch-row">
                <div><strong>Show notice</strong><span className="admin-hint">For maintenance windows or important announcements.</span></div>
                <Switch checked={draft.notice.enabled} label="Show notice" disabled={busy} onChange={value => update(next => { next.notice.enabled = value; })} />
              </div>
              <label>
                Message <span className="admin-counter">{draft.notice.message.length}/{TEXT_LIMITS.noticeMessage}</span>
                <textarea rows={2} maxLength={TEXT_LIMITS.noticeMessage} value={draft.notice.message} disabled={busy}
                  onChange={event => update(next => { next.notice.message = event.target.value; })} />
              </label>
              <label>
                Who sees it
                <select value={draft.notice.audience} disabled={busy}
                  onChange={event => update(next => { next.notice.audience = event.target.value as AppSettings["notice"]["audience"]; })}>
                  {NOTICE_AUDIENCES.map(audience => <option key={audience} value={audience}>{AUDIENCE_LABELS[audience]}</option>)}
                </select>
              </label>
            </Card>
          </>
        )}

        {tab === "ai" && (
          <div className="admin-route-cards">
            {AI_ROUTES.map(route => (
              <Card key={route.key} title={route.title} hint={route.hint}>
                <label>
                  Model
                  <select value={draft.ai[route.key].model} disabled={busy}
                    onChange={event => update(next => { next.ai[route.key].model = event.target.value as AppSettings["ai"]["chat"]["model"]; })}>
                    {MODEL_OPTIONS.map(model => <option key={model} value={model}>{model}</option>)}
                  </select>
                </label>
                {numberField("Longest reply (output tokens)", draft.ai[route.key].maxOutputTokens, AI_RANGES[route.key].maxOutputTokens,
                  value => update(next => { next.ai[route.key].maxOutputTokens = value; }))}
                {numberField("Time limit (seconds)", draft.ai[route.key].timeoutSeconds, AI_RANGES[route.key].timeoutSeconds,
                  value => update(next => { next.ai[route.key].timeoutSeconds = value; }))}
              </Card>
            ))}
          </div>
        )}

        {tab === "limits" && (
          <Card title="Usage limits" hint="Daily counters reset at midnight UTC.">
            {!data.limitsConfigurable && (
              <p className="admin-readonly-note">Daily limits are enforced inside the database. They become editable once the usage-limits migration is installed; until then they show the current fixed values.</p>
            )}
            <div className="admin-field-grid">
              {LIMITS.map(limit => (
                <div key={limit.key}>
                  {numberField(limit.title, draft.limits[limit.key], LIMIT_RANGES[limit.key],
                    value => update(next => { next.limits[limit.key] = value; }), limit.database && !data.limitsConfigurable)}
                  <span className="cms-hint">{limit.hint}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {tab === "instructions" && (() => {
          const isChat = assistant === "chat";
          const b = draft.behavior[assistant];
          const setStyle = (key: keyof BehaviorStyle, value: string | boolean) => update(next => { (next.behavior[assistant].style as Record<string, unknown>)[key] = value; });
          const setTopic = (key: keyof BehaviorTopics, value: string) => update(next => { next.behavior[assistant].topics[key] = value; });
          const select = (label: string, key: keyof BehaviorStyle, options: readonly string[], names: Record<string, string>) => (
            <label>
              {label}
              <select value={String(b.style[key])} disabled={busy} onChange={event => setStyle(key, event.target.value)}>
                {options.map(option => <option key={option} value={option}>{names[option] ?? option}</option>)}
              </select>
            </label>
          );
          const persona = isChat ? draft.instructions.persona : draft.behavior.help.persona;
          const extra = isChat ? draft.instructions.extraGuidance : draft.behavior.help.extraGuidance;
          const originalRules = isChat ? LOCKED_RULES : DEFAULT_HELP_RULES;
          return (
            <>
              <div className="admin-tabs" role="tablist" aria-label="Which AI">
                {(["chat", "help"] as const).map(id => (
                  <button key={id} type="button" role="tab" aria-selected={assistant === id} onClick={() => setAssistant(id)}>
                    {id === "chat" ? "Companion chat" : "Explore AI Help"}
                  </button>
                ))}
              </div>
              <Card title="Persona & tone" hint={isChat ? "Who the Companion is and how it speaks." : "Who the lesson helper is (shown when a parent taps Still need help)."}>
                <label>
                  Persona <span className="admin-counter">{persona.length}/{TEXT_LIMITS.persona}</span>
                  <textarea rows={isChat ? 12 : 4} maxLength={TEXT_LIMITS.persona} value={persona} disabled={busy}
                    onChange={event => update(next => { if (isChat) next.instructions.persona = event.target.value; else next.behavior.help.persona = event.target.value; })} />
                </label>
                {!isChat && <button type="button" disabled={busy} onClick={() => update(next => { next.behavior.help.persona = DEFAULT_HELP_PERSONA; })}>Reset persona to original</button>}
                <label>
                  Extra guidance <span className="admin-counter">{extra.length}/{TEXT_LIMITS.extraGuidance}</span>
                  <textarea rows={4} maxLength={TEXT_LIMITS.extraGuidance} value={extra} disabled={busy} placeholder="Optional additional instructions."
                    onChange={event => update(next => { if (isChat) next.instructions.extraGuidance = event.target.value; else next.behavior.help.extraGuidance = event.target.value; })} />
                </label>
              </Card>
              <Card title="Style" hint="Simple settings that are turned into clear instructions for the AI.">
                <div className="admin-field-grid">
                  {select("Reading level", "readingLevel", READING_LEVELS, { "very-simple": "Very simple", simple: "Simple", standard: "Standard" })}
                  {select("Answer length", "answerLength", ANSWER_LENGTHS, { "very-short": "Very short", short: "Short", medium: "Medium" })}
                  {select("Tone", "tone", TONES, { warm: "Warm", encouraging: "Encouraging", neutral: "Neutral" })}
                  {isChat && select("Reply language", "languageRule", LANGUAGE_RULES, { profile: "Profile language", "match-user": "Same language as the person writes" })}
                </div>
                <div className="admin-switch-row">
                  <div><strong>Emoji</strong><span className="admin-hint">Allow an occasional friendly emoji.</span></div>
                  <Switch checked={b.style.emoji} label="Emoji" disabled={busy} onChange={value => setStyle("emoji", value)} />
                </div>
              </Card>
              <Card title="Topics" hint="One topic per line (or separated by commas). Leave empty for no restriction.">
                <label>Focus on <span className="admin-counter">{b.topics.focus.length}/{TEXT_LIMITS.topicList}</span>
                  <textarea rows={3} maxLength={TEXT_LIMITS.topicList} value={b.topics.focus} disabled={busy} placeholder={"Smartphones\nMessaging apps\nOnline safety"} onChange={event => setTopic("focus", event.target.value)} /></label>
                <label>Do not help with <span className="admin-counter">{b.topics.blocked.length}/{TEXT_LIMITS.topicList}</span>
                  <textarea rows={3} maxLength={TEXT_LIMITS.topicList} value={b.topics.blocked} disabled={busy} placeholder={"Medication doses\nInvestment advice"} onChange={event => setTopic("blocked", event.target.value)} /></label>
                <label>Reply for blocked topics <span className="admin-counter">{b.topics.blockedReply.length}/{TEXT_LIMITS.blockedReply}</span>
                  <input type="text" maxLength={TEXT_LIMITS.blockedReply} value={b.topics.blockedReply} disabled={busy} placeholder="I can't help with that here. Please ask your caregiver." onChange={event => setTopic("blockedReply", event.target.value)} /></label>
              </Card>
              <Card title="Knowledge sources" hint={isChat ? "Choose what the Companion may use. Switched-off information is not sent to the AI at all." : "The helper always sees the lesson step. Choose what else it may use."}>
                {isChat ? (
                  <>
                    {([
                      ["profile", "Personal profile", "Birthday, gender and notes (name and language are always used)."],
                      ["health", "Health information", "Conditions, medications, allergies and medical notes."],
                      ["contacts", "Doctor & emergency contacts", "Family doctor, specialists, pharmacy, emergency contacts."],
                      ["home", "Home, internet & utilities", "Address, Wi-Fi network name, providers and service phones."],
                      ["memories", "Memories", "Personal context saved for the Companion."],
                      ["referencePhotos", "Reference photos", "The caregiver's saved photos and their descriptions."],
                      ["learningCards", "Learning cards (system)", "The printed card library."],
                    ] as const).map(([key, title, hint]) => (
                      <div key={key} className="admin-switch-row">
                        <div><strong>{title}</strong><span className="admin-hint">{hint}</span></div>
                        <Switch checked={draft.behavior.chat.knowledge[key]} label={title} disabled={busy} onChange={value => update(next => { next.behavior.chat.knowledge[key] = value; })} />
                      </div>
                    ))}
                    <div className="admin-switch-row">
                      <div><strong>Web search</strong><span className="admin-hint">Live search for news, weather and current events (same as the feature switch).</span></div>
                      <Switch checked={draft.features.webSearch} label="Web search" disabled={busy} onChange={value => update(next => { next.features.webSearch = value; })} />
                    </div>
                    <label>
                      When sources disagree, trust
                      <select value={draft.behavior.chat.knowledge.priority} disabled={busy}
                        onChange={event => update(next => { next.behavior.chat.knowledge.priority = event.target.value as typeof KNOWLEDGE_PRIORITIES[number]; })}>
                        <option value="caregiver-system-ai">Caregiver first, then system lessons/cards, then AI knowledge</option>
                        <option value="system-caregiver-ai">System lessons/cards first, then caregiver, then AI knowledge</option>
                      </select>
                    </label>
                  </>
                ) : (
                  ([
                    ["preferredName", "Preferred name", "Address the person by their preferred name."],
                    ["homeInternet", "Home internet details", "Internet provider and Wi-Fi network name entered by the caregiver (never passwords)."],
                  ] as const).map(([key, title, hint]) => (
                    <div key={key} className="admin-switch-row">
                      <div><strong>{title}</strong><span className="admin-hint">{hint}</span></div>
                      <Switch checked={draft.behavior.help.knowledge[key]} label={title} disabled={busy} onChange={value => update(next => { next.behavior.help.knowledge[key] = value; })} />
                    </div>
                  ))
                )}
              </Card>
              <Card title="Core safety rules" hint="Always placed last and take precedence over everything above.">
                <p className="admin-alert" data-tone="danger">These rules protect older adults (health, privacy, passwords, honesty, money). Changes apply to every parent within about a minute. Every save is kept in History and can be restored.</p>
                <label>
                  Core rules <span className="admin-counter">{b.coreRules.length}/{TEXT_LIMITS.coreRules}</span>
                  <textarea rows={16} maxLength={TEXT_LIMITS.coreRules} value={b.coreRules} disabled={busy}
                    onChange={event => update(next => { next.behavior[assistant].coreRules = event.target.value; })} />
                </label>
                <button type="button" disabled={busy || b.coreRules === originalRules} onClick={() => update(next => { next.behavior[assistant].coreRules = originalRules; })}>Reset core rules to original</button>
              </Card>
              <TryIt settings={draft} assistant={assistant} />
            </>
          );
        })()}

        {tab === "history" && (
          <Card title="Version history" hint="Every save is kept. Compare an older version with the active one, then restore it as a new version.">
            {data.history.length === 0 ? <p className="cms-hint">No saved versions yet. The app is using its built-in defaults.</p> : (
              <ol className="admin-history">
                {data.history.map(item => (
                  <li key={item.version}>
                    <div>
                      <strong>Version {item.version}</strong>{" "}
                      {item.version === data.version && <span className="admin-pill" data-tone="ok">Active</span>}
                      <div>{item.note}</div>
                      <div className="admin-history-meta">
                        {new Date(item.createdAt).toLocaleString()} · {item.createdBy ?? "unknown"}{item.restoredFrom ? ` · restored from version ${item.restoredFrom}` : ""}
                      </div>
                    </div>
                    {item.version !== data.version && (
                      <button type="button" disabled={busy} onClick={() => void loadCompare(item.version)}>Compare</button>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {compare && (() => {
              const differences = changedSettingPaths(compare.settings, data.settings);
              return (
                <div className="admin-card" style={{ marginTop: "1rem" }}>
                  <h2>Version {compare.version} → active version {data.version}</h2>
                  {differences.length === 0 ? <p>No differences.</p> : (
                    <ul className="admin-diff">
                      {differences.map(path => (
                        <li key={path}><code>{path}</code>: <del>{preview(valueAt(compare.settings, path))}</del> → <ins>{preview(valueAt(data.settings, path))}</ins></li>
                      ))}
                    </ul>
                  )}
                  <div className="cms-row-actions">
                    <button type="button" className="admin-primary" disabled={busy || differences.length === 0 || !data.installed}
                      onClick={() => {
                        if (window.confirm(`Restore version ${compare.version}? It will be saved as a new version.`)) {
                          void save(compare.settings, `Restore version ${compare.version}`, compare.version);
                        }
                      }}>
                      Restore version {compare.version}
                    </button>
                    <button type="button" onClick={() => setCompare(null)}>Close</button>
                  </div>
                </div>
              );
            })()}
          </Card>
        )}
      </div>

      <UnsavedChangesGuard active={unsaved.length > 0} />
      {error && (
        <div className="admin-alert" data-tone="danger" role="alert">
          {error}
          {fieldErrors.length > 0 && <ul>{fieldErrors.map(item => <li key={item}>{item}</li>)}</ul>}
          {error.includes("changed by someone else") && <p><button type="button" className="admin-primary" onClick={() => window.location.reload()}>Reload the latest settings</button> Your unsaved edits will be lost; note them first if needed.</p>}
        </div>
      )}
      {message && <div className="admin-alert" data-tone="ok" role="status">{message}</div>}
      {!localCheck.ok && unsaved.length > 0 && (
        <div className="admin-alert" data-tone="danger"><strong>Fix before saving:</strong><ul>{localCheck.errors.map(item => <li key={item}>{item}</li>)}</ul></div>
      )}

      <div className="admin-savebar" data-dirty={unsaved.length > 0}>
        <span className="admin-savebar-status" aria-live="polite">
          {unsaved.length ? `${unsaved.length} unsaved change${unsaved.length === 1 ? "" : "s"}` : "All changes saved"}
        </span>
        <label>
          <span className="cms-sr-only">What changed and why</span>
          <input type="text" placeholder="What changed and why (required)" maxLength={TEXT_LIMITS.note} value={note} disabled={busy || !unsaved.length}
            onChange={event => setNote(event.target.value)} />
        </label>
        <button type="button" disabled={busy || !unsaved.length} onClick={() => { setDraft(structuredClone(data.settings)); setMessage(""); }}>
          Discard
        </button>
        <button type="button" disabled={busy} title="Fill the form with the built-in defaults (not saved until you save)"
          onClick={() => { setDraft(structuredClone(data.defaults)); setMessage(""); }}>
          Load defaults
        </button>
        <button type="button" className="admin-primary" disabled={busy || !data.installed || !unsaved.length || !note.trim() || !localCheck.ok}
          onClick={() => void save(draft, note)}>
          {busy ? "Saving…" : "Save new version"}
        </button>
      </div>
    </>
  );
}
