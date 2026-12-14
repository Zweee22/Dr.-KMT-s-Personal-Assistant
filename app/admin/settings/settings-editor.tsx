"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Switch } from "@astryxdesign/core/Switch";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { UnsavedChangesGuard } from "@/app/ui/states/unsaved-guard";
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
import VoiceCard from "./voice-card";
import LessonAuthoringCard from "./lesson-authoring-card";
import AdminPage from "../admin-page";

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
type Tab = "features" | "ai" | "limits" | "instructions" | "authoring" | "history";
const TABS: { id: Tab; label: string; prefix: string[] }[] = [
  { id: "features", label: "Features & notice", prefix: ["features", "notice", "voice"] },
  { id: "ai", label: "AI models", prefix: ["ai"] },
  { id: "limits", label: "Usage limits", prefix: ["limits"] },
  { id: "instructions", label: "AI behaviour", prefix: ["instructions", "behavior"] },
  { id: "authoring", label: "AI lesson creation", prefix: ["lessonAuthoring"] },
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

function SettingCard({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card padding={6}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>{title}</Heading>
          {hint && <Text color="secondary">{hint}</Text>}
        </VStack>
        {children}
      </VStack>
    </Card>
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
  const [restoring, setRestoring] = useState<number | null>(null);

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

  if (loading && !draft) return <AdminPage><VStack gap={2}><Text role="status" color="secondary">Loading settings…</Text><Skeleton height={200} /></VStack></AdminPage>;
  if (!data || !draft) return <AdminPage><Banner role="alert" status="error" title={`${error || "Unable to load settings."} Nothing was changed.`} endContent={<Button variant="primary" label="Try again" onClick={() => window.location.reload()} />} collapsible={false} /></AdminPage>;

  const update = (change: (next: AppSettings) => void) => {
    const next = structuredClone(draft);
    change(next);
    setDraft(next);
    setMessage("");
  };
  const unsaved = changedSettingPaths(data.settings, draft);
  const unsavedIn = (prefixes: string[]) => unsaved.filter(path => prefixes.some(prefix => path.startsWith(`${prefix}.`))).length;
  const localCheck = validateAppSettings(draft);
  const status: { color: "red" | "green" | "orange"; text: string } = !data.installed
    ? { color: "red", text: "Storage not installed" }
    : data.version ? { color: "green", text: `Active version ${data.version}` } : { color: "orange", text: "Built-in defaults" };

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

  const numberField = (label: string, value: number, range: { min: number; max: number }, set: (value: number) => void, disabled = false, hint?: string) => {
    const invalid = !Number.isInteger(value) || value < range.min || value > range.max;
    return (
      <NumberInput label={label} description={`${hint ? `${hint} ` : ""}${range.min.toLocaleString()}–${range.max.toLocaleString()}`}
        value={Number.isNaN(value) ? null : value} min={range.min} max={range.max} step={1} isDisabled={disabled || busy}
        status={invalid ? { type: "error", message: `Enter a whole number from ${range.min.toLocaleString()} to ${range.max.toLocaleString()}.` } : undefined}
        onChange={next => set(next)} />
    );
  };

  const switchRow = (title: string, hint: string, checked: boolean, set: (value: boolean) => void) => (
    <Switch key={title} label={title} description={hint} value={checked} isDisabled={busy} onChange={set} />
  );

  const tabContent = (
    <VStack gap={5}>
      {tab === "features" && (
        <>
          <SettingCard title="Features" hint="Switched-off features disappear from the app and their server endpoints refuse requests.">
            <VStack gap={3}>
              {FEATURES.map(feature => switchRow(feature.title, feature.hint, draft.features[feature.key], value => update(next => { next.features[feature.key] = value; })))}
            </VStack>
          </SettingCard>
          <SettingCard title="Notice banner" hint="A short message at the top of the parent screen and/or caregiver dashboard.">
            <VStack gap={4} maxWidth={640}>
              {switchRow("Show notice", "For maintenance windows or important announcements.", draft.notice.enabled, value => update(next => { next.notice.enabled = value; }))}
              <TextArea label="Message" description={`${draft.notice.message.length}/${TEXT_LIMITS.noticeMessage}`} rows={2} maxLength={TEXT_LIMITS.noticeMessage} value={draft.notice.message} isDisabled={busy}
                onChange={value => update(next => { next.notice.message = value; })} />
              <Selector label="Who sees it" value={draft.notice.audience} isDisabled={busy} options={NOTICE_AUDIENCES.map(audience => ({ value: audience, label: AUDIENCE_LABELS[audience] }))}
                onChange={value => update(next => { next.notice.audience = (value ?? "all") as AppSettings["notice"]["audience"]; })} />
            </VStack>
          </SettingCard>
          <VoiceCard value={draft.voice} disabled={busy} onChange={voice => update(next => { next.voice = voice; })} />
        </>
      )}

      {tab === "authoring" && (
        <LessonAuthoringCard value={draft.lessonAuthoring} disabled={busy} onChange={lessonAuthoring => update(next => { next.lessonAuthoring = lessonAuthoring; })} />
      )}

      {tab === "ai" && AI_ROUTES.map(route => (
        <SettingCard key={route.key} title={route.title} hint={route.hint}>
          <VStack gap={4} maxWidth={640}>
            <Selector label="Model" value={draft.ai[route.key].model} isDisabled={busy} options={MODEL_OPTIONS.map(model => ({ value: model, label: model }))}
              onChange={value => update(next => { next.ai[route.key].model = (value ?? next.ai[route.key].model) as AppSettings["ai"]["chat"]["model"]; })} />
            {numberField("Longest reply (output tokens)", draft.ai[route.key].maxOutputTokens, AI_RANGES[route.key].maxOutputTokens,
              value => update(next => { next.ai[route.key].maxOutputTokens = value; }))}
            {numberField("Time limit (seconds)", draft.ai[route.key].timeoutSeconds, AI_RANGES[route.key].timeoutSeconds,
              value => update(next => { next.ai[route.key].timeoutSeconds = value; }))}
          </VStack>
        </SettingCard>
      ))}

      {tab === "limits" && (
        <SettingCard title="Usage limits" hint="Daily counters reset at midnight UTC.">
          <VStack gap={4} maxWidth={640}>
            {!data.limitsConfigurable && (
              <Banner status="info" title="Daily limits are enforced inside the database. They become editable once the usage-limits migration is installed; until then they show the current fixed values." collapsible={false} />
            )}
            {LIMITS.map(limit => (
              <VStack key={limit.key}>
                {numberField(limit.title, draft.limits[limit.key], LIMIT_RANGES[limit.key],
                  value => update(next => { next.limits[limit.key] = value; }), limit.database && !data.limitsConfigurable, limit.hint)}
              </VStack>
            ))}
          </VStack>
        </SettingCard>
      )}

      {tab === "instructions" && (() => {
        const isChat = assistant === "chat";
        const b = draft.behavior[assistant];
        const setStyle = (key: keyof BehaviorStyle, value: string | boolean) => update(next => { (next.behavior[assistant].style as Record<string, unknown>)[key] = value; });
        const setTopic = (key: keyof BehaviorTopics, value: string) => update(next => { next.behavior[assistant].topics[key] = value; });
        const select = (label: string, key: keyof BehaviorStyle, options: readonly string[], names: Record<string, string>) => (
          <Selector key={key} label={label} value={String(b.style[key])} isDisabled={busy} options={options.map(option => ({ value: option, label: names[option] ?? option }))}
            onChange={value => setStyle(key, value ?? "")} />
        );
        const persona = isChat ? draft.instructions.persona : draft.behavior.help.persona;
        const extra = isChat ? draft.instructions.extraGuidance : draft.behavior.help.extraGuidance;
        const originalRules = isChat ? LOCKED_RULES : DEFAULT_HELP_RULES;
        return (
          <>
            <SegmentedControl label="Which AI" size="lg" value={assistant} onChange={value => setAssistant(value === "help" ? "help" : "chat")}>
              <SegmentedControlItem value="chat" label="Companion chat" />
              <SegmentedControlItem value="help" label="Explore AI Help" />
            </SegmentedControl>
            <SettingCard title="Persona & tone" hint={isChat ? "Who the Companion is and how it speaks." : "Who the lesson helper is (shown when a parent taps Still need help)."}>
              <VStack gap={4} maxWidth={720}>
                <TextArea label="Persona" description={`${persona.length}/${TEXT_LIMITS.persona}`} rows={isChat ? 12 : 4} maxLength={TEXT_LIMITS.persona} value={persona} isDisabled={busy}
                  onChange={value => update(next => { if (isChat) next.instructions.persona = value; else next.behavior.help.persona = value; })} />
                {!isChat && <HStack><Button isDisabled={busy} onClick={() => update(next => { next.behavior.help.persona = DEFAULT_HELP_PERSONA; })} label="Reset persona to original" /></HStack>}
                <TextArea label="Extra guidance" description={`${extra.length}/${TEXT_LIMITS.extraGuidance}`} rows={4} maxLength={TEXT_LIMITS.extraGuidance} value={extra} isDisabled={busy} placeholder="Optional additional instructions."
                  onChange={value => update(next => { if (isChat) next.instructions.extraGuidance = value; else next.behavior.help.extraGuidance = value; })} />
              </VStack>
            </SettingCard>
            <SettingCard title="Style" hint="Simple settings that are turned into clear instructions for the AI.">
              <VStack gap={4} maxWidth={640}>
                {select("Reading level", "readingLevel", READING_LEVELS, { "very-simple": "Very simple", simple: "Simple", standard: "Standard" })}
                {select("Answer length", "answerLength", ANSWER_LENGTHS, { "very-short": "Very short", short: "Short", medium: "Medium" })}
                {select("Tone", "tone", TONES, { warm: "Warm", encouraging: "Encouraging", neutral: "Neutral" })}
                {isChat && select("Reply language", "languageRule", LANGUAGE_RULES, { profile: "Profile language", "match-user": "Same language as the person writes" })}
                {switchRow("Emoji", "Allow an occasional friendly emoji.", b.style.emoji, value => setStyle("emoji", value))}
              </VStack>
            </SettingCard>
            <SettingCard title="Topics" hint="One topic per line (or separated by commas). Leave empty for no restriction.">
              <VStack gap={4} maxWidth={640}>
                <TextArea label="Focus on" description={`${b.topics.focus.length}/${TEXT_LIMITS.topicList}`} rows={3} maxLength={TEXT_LIMITS.topicList} value={b.topics.focus} isDisabled={busy} placeholder={"Smartphones\nMessaging apps\nOnline safety"} onChange={value => setTopic("focus", value)} />
                <TextArea label="Do not help with" description={`${b.topics.blocked.length}/${TEXT_LIMITS.topicList}`} rows={3} maxLength={TEXT_LIMITS.topicList} value={b.topics.blocked} isDisabled={busy} placeholder={"Medication doses\nInvestment advice"} onChange={value => setTopic("blocked", value)} />
                <TextInput label="Reply for blocked topics" description={`${b.topics.blockedReply.length}/${TEXT_LIMITS.blockedReply}`} value={b.topics.blockedReply} isDisabled={busy} placeholder="I can't help with that here. Please ask your caregiver." onChange={value => setTopic("blockedReply", value.slice(0, TEXT_LIMITS.blockedReply))} />
              </VStack>
            </SettingCard>
            <SettingCard title="Knowledge sources" hint={isChat ? "Choose what the Companion may use. Switched-off information is not sent to the AI at all." : "The helper always sees the lesson step. Choose what else it may use."}>
              <VStack gap={3} maxWidth={720}>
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
                    ] as const).map(([key, title, hint]) => switchRow(title, hint, draft.behavior.chat.knowledge[key], value => update(next => { next.behavior.chat.knowledge[key] = value; })))}
                    {switchRow("Web search", "Live search for news, weather and current events (same as the feature switch).", draft.features.webSearch, value => update(next => { next.features.webSearch = value; }))}
                    <Selector label="When sources disagree, trust" value={draft.behavior.chat.knowledge.priority} isDisabled={busy}
                      options={[{ value: "caregiver-system-ai", label: "Caregiver first, then system lessons/cards, then AI knowledge" }, { value: "system-caregiver-ai", label: "System lessons/cards first, then caregiver, then AI knowledge" }]}
                      onChange={value => update(next => { next.behavior.chat.knowledge.priority = (value ?? "caregiver-system-ai") as typeof KNOWLEDGE_PRIORITIES[number]; })} />
                  </>
                ) : (
                  ([
                    ["preferredName", "Preferred name", "Address the person by their preferred name."],
                    ["homeInternet", "Home internet details", "Internet provider and Wi-Fi network name entered by the caregiver (never passwords)."],
                  ] as const).map(([key, title, hint]) => switchRow(title, hint, draft.behavior.help.knowledge[key], value => update(next => { next.behavior.help.knowledge[key] = value; })))
                )}
              </VStack>
            </SettingCard>
            <SettingCard title="Core safety rules" hint="Always placed last and take precedence over everything above.">
              <VStack gap={4} maxWidth={720}>
                <Banner status="warning" title="These rules protect older adults (health, privacy, passwords, honesty, money). Changes apply to every parent within about a minute. Every save is kept in History and can be restored." collapsible={false} />
                <TextArea label="Core rules" description={`${b.coreRules.length}/${TEXT_LIMITS.coreRules}`} rows={16} maxLength={TEXT_LIMITS.coreRules} value={b.coreRules} isDisabled={busy}
                  onChange={value => update(next => { next.behavior[assistant].coreRules = value; })} />
                <HStack><Button isDisabled={busy || b.coreRules === originalRules} onClick={() => update(next => { next.behavior[assistant].coreRules = originalRules; })} label="Reset core rules to original" /></HStack>
              </VStack>
            </SettingCard>
            <TryIt settings={draft} assistant={assistant} />
          </>
        );
      })()}

      {tab === "history" && (
        <SettingCard title="Version history" hint="Every save is kept. Compare an older version with the active one, then restore it as a new version.">
          {data.history.length === 0 ? <Text color="secondary">No saved versions yet. The app is using its built-in defaults.</Text> : (
            <List hasDividers edge="flush">
              {data.history.map(item => (
                <ListItem
                  key={item.version}
                  label={<HStack gap={2} vAlign="center"><Text weight="semibold">Version {item.version}</Text>{item.version === data.version && <Token label="Active" color="green" />}</HStack>}
                  description={<VStack gap={1}><Text>{item.note}</Text><Text type="supporting" color="secondary">{new Date(item.createdAt).toLocaleString()} · {item.createdBy ?? "unknown"}{item.restoredFrom ? ` · restored from version ${item.restoredFrom}` : ""}</Text></VStack>}
                  endContent={item.version !== data.version ? <Button isDisabled={busy} onClick={() => void loadCompare(item.version)} label="Compare" /> : undefined}
                />
              ))}
            </List>
          )}
          {compare && (() => {
            const differences = changedSettingPaths(compare.settings, data.settings);
            return (
              <Card padding={5} variant="muted">
                <VStack gap={3}>
                  <Heading level={4} accessibilityLevel={3}>Version {compare.version} → active version {data.version}</Heading>
                  {differences.length === 0 ? <Text>No differences.</Text> : (
                    <List listStyle="disc" density="compact">
                      {differences.map(path => (
                        <ListItem key={path} label={<Text><Text weight="semibold">{path}</Text>: <del>{preview(valueAt(compare.settings, path))}</del> → <ins>{preview(valueAt(data.settings, path))}</ins></Text>} />
                      ))}
                    </List>
                  )}
                  <HStack gap={2} wrap="wrap">
                    <Button variant="primary" isDisabled={busy || differences.length === 0 || !data.installed} onClick={() => setRestoring(compare.version)} label={`Restore version ${compare.version}`} />
                    <Button onClick={() => setCompare(null)} label="Close" />
                  </HStack>
                </VStack>
              </Card>
            );
          })()}
        </SettingCard>
      )}
      <AlertDialog
        isOpen={restoring !== null}
        onOpenChange={open => { if (!open) setRestoring(null); }}
        title={`Restore version ${restoring ?? ""}?`}
        description="It will be saved as a new version."
        actionLabel="Restore"
        actionVariant="primary"
        onAction={() => { const version = restoring; setRestoring(null); if (version !== null && compare) void save(compare.settings, `Restore version ${version}`, version); }}
      />
    </VStack>
  );

  return (
    <Layout
      contentWidth={1100}
      padding={0}
      content={
        <LayoutContent padding={6}>
          <VStack gap={5}>
            <HStack gap={3} vAlign="start" wrap="wrap" justify="between">
              <VStack gap={1}>
                <Heading level={1}>Settings</Heading>
                <Text color="secondary">Control features, AI behaviour and limits. Saved changes apply across the app within about a minute.</Text>
              </VStack>
              <Token label={status.text} color={status.color} />
            </HStack>
            {!data.installed && (
              <Banner status="error" title="The settings database migration is not installed yet, so the app is running on its built-in defaults and saving is unavailable." collapsible={false} />
            )}

            <TabList value={tab} onChange={id => setTab(id as Tab)} hasDivider>
              {TABS.map(item => {
                const count = unsavedIn(item.prefix);
                return <Tab key={item.id} value={item.id} label={item.label} endContent={count > 0 ? <Badge label={count} variant="info" /> : undefined} />;
              })}
            </TabList>

            {tabContent}

            <UnsavedChangesGuard active={unsaved.length > 0} />
            {error && (
              <Banner role="alert" status="error" title={error} collapsible={false}
                description={fieldErrors.length > 0 ? fieldErrors.join(" ") : undefined}
                endContent={error.includes("changed by someone else") ? <Button variant="primary" label="Reload the latest settings" onClick={() => window.location.reload()} /> : undefined} />
            )}
            {message && <Banner role="status" status="success" title={message} collapsible={false} />}
            {!localCheck.ok && unsaved.length > 0 && (
              <Banner status="error" title="Fix before saving" description={localCheck.errors.join(" · ")} collapsible={false} />
            )}
          </VStack>
        </LayoutContent>
      }
      footer={
        <LayoutFooter hasDivider padding={4}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <Text role="status" weight="semibold">{unsaved.length ? `${unsaved.length} unsaved change${unsaved.length === 1 ? "" : "s"}` : "All changes saved"}</Text>
            <TextInput label="What changed and why" isLabelHidden placeholder="What changed and why (required)" value={note} isDisabled={busy || !unsaved.length}
              onChange={value => setNote(value.slice(0, TEXT_LIMITS.note))} />
            <Button isDisabled={busy || !unsaved.length} onClick={() => { setDraft(structuredClone(data.settings)); setMessage(""); }} label="Discard" />
            <Button isDisabled={busy} tooltip="Fill the form with the built-in defaults (not saved until you save)" onClick={() => { setDraft(structuredClone(data.defaults)); setMessage(""); }} label="Load defaults" />
            <Button variant="primary" isLoading={busy} isDisabled={!data.installed || !unsaved.length || !note.trim() || !localCheck.ok} onClick={() => void save(draft, note)} label="Save new version" />
          </HStack>
        </LayoutFooter>
      }
    />
  );
}
