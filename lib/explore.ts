import { cleanPhotoKeywords } from "./lesson-photo-match";
import { visualActions, visualApplications, visualIntents, getExploreVisual, isExploreVisualCompatible, mentionsVisualConcept, type VisualIntent, type VisualAction, type VisualApplication } from "./explore-visuals";
export type ExploreDevice = "unknown" | "iphone" | "android";
export type ExploreRequest = { task: string; device: ExploreDevice; country: string; clarification: string };
export type AdaptiveStep = { version: 1; noInstruction: string; completion: boolean };
export type LessonMedia = { key: string; width: number; height: number; alt: string; attribution: string; reviewed: boolean };
export function validLessonMedia(value: unknown): value is LessonMedia {
  if (!value || typeof value !== "object") return false;
  const m = value as LessonMedia;
  return Object.keys(m).every(k => ["key","width","height","alt","attribution","reviewed"].includes(k)) && /^[a-f0-9-]{36}\.webp$/.test(m.key) && Number.isInteger(m.width) && m.width > 0 && m.width <= 2048 && Number.isInteger(m.height) && m.height > 0 && m.height <= 2048 && plain(m.alt,500) && plain(m.attribution,500) && typeof m.reviewed === "boolean";
}
export type PopupVisual = { action: VisualAction; application: VisualApplication; visualIntent: VisualIntent; visualId?: string | null };
export type PopupVisuals = { yes: PopupVisual; no: PopupVisual };
export type GuideStep = { popupVisuals?: PopupVisuals; media?: LessonMedia; checkpoint?: AdaptiveStep; heading: string; instruction: string; sourceIds: string[]; safetyNote?: string; action?: VisualAction; visualIntent?: VisualIntent; application?: VisualApplication; visualId?: string | null;
  /** Optional words that help match the parent's own reference photo to this step (Stage 3). Never sent to the AI schema. */
  photoKeywords?: string[] };
export type GuideContent = { kind: "guide" | "clarification" | "unavailable"; title: string; notice: string; legacyNotice?: boolean; question: string; steps: GuideStep[] };
export type ExploreSource = { id: string; label: string; url: string; checkedAt: string };
export type ExploreResult = GuideContent & { sources: ExploreSource[] };

const visualTagSchema = { type: "object", additionalProperties: false,
  properties: { action: { type: "string", enum: visualActions }, application: { type: "string", enum: visualApplications }, visualIntent: { type: "string", enum: visualIntents } },
  required: ["action", "application", "visualIntent"] } as const;
const popupVisualSchema = { anyOf: [{ type: "null" }, { type: "object", additionalProperties: false,
  properties: { yes: visualTagSchema, no: visualTagSchema }, required: ["yes", "no"] }] } as const;
/** Unavailable/malformed visual metadata degrades to text, never invalidates old lesson text. */
export function parsePopupVisuals(value: unknown, yes: string, no: string): PopupVisuals | undefined {
  if (!value || typeof value !== "object") return undefined;
  const parsed = {} as PopupVisuals;
  for (const branch of ["yes", "no"] as const) {
    const tag = (value as Record<string, PopupVisual>)[branch];
    if (!tag || !visualActions.includes(tag.action) || !visualApplications.includes(tag.application) || !visualIntents.includes(tag.visualIntent)) return undefined;
    const asset = getExploreVisual(tag.visualId);
    const text = branch === "yes" ? yes : no;
    parsed[branch] = { action: tag.action, application: tag.application, visualIntent: tag.visualIntent,
      visualId: asset && isExploreVisualCompatible(asset, tag.action, tag.application, tag.visualIntent)
        && (!asset.conceptTerms || mentionsVisualConcept(text, asset.conceptTerms)) ? asset.id : null };
  }
  return parsed;
}

export const guideSchema = {
  type: "object", additionalProperties: false,
  properties: {
    kind: { type: "string", enum: ["guide", "clarification", "unavailable"] },
    title: { type: "string" }, notice: { type: "string" }, question: { type: "string" },
    steps: { type: "array", items: { type: "object", additionalProperties: false,
      properties: { popupVisuals: popupVisualSchema, checkpoint: { type: "object", additionalProperties: false, properties: { version: { type: "integer", enum: [1] }, noInstruction: { type: "string" }, completion: { type: "boolean" } }, required: ["version", "noInstruction", "completion"] }, safetyNote: { type: "string" }, heading: { type: "string" }, instruction: { type: "string" }, sourceIds: { type: "array", items: { type: "string" } }, action: { type: "string", enum: visualActions }, application: { type: "string", enum: visualApplications }, visualIntent: { type: "string", enum: visualIntents } },
      required: ["popupVisuals", "checkpoint", "heading", "instruction", "sourceIds", "action", "application", "safetyNote", "visualIntent"] } },
  }, required: ["kind", "title", "notice", "question", "steps"],
} as const;

// Same lesson format; constrain only documentation citations for this call.
export function guideSchemaForSources(ids: readonly string[]) {
 const sourceIds = { ...guideSchema.properties.steps.items.properties.sourceIds,
   ...(ids.length ? { items: { type: 'string', enum: [...new Set(ids)] } } : { maxItems: 0 }) };
 return { ...guideSchema, properties: { ...guideSchema.properties, steps: { ...guideSchema.properties.steps,
   items: { ...guideSchema.properties.steps.items, properties: { ...guideSchema.properties.steps.items.properties, sourceIds } } } } };
}

function plain(value: unknown, max: number, empty = false): value is string {
  return typeof value === "string" && (empty || value.trim().length > 0) && value.length <= max
    && !/(?:https?:\/\/|www\.|<\/?[a-z])/i.test(value);
}
export function parseExploreRequest(value: unknown): ExploreRequest | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.task !== "string" || !v.task.trim() || v.task.length > 1000
    || !["unknown", "iphone", "android"].includes(String(v.device))
    || typeof v.country !== "string" || v.country.length > 80
    || typeof v.clarification !== "string" || v.clarification.length > 1000) return null;
  return { task: v.task.trim(), device: v.device as ExploreDevice, country: v.country.trim(), clarification: v.clarification.trim() };
}
export function parseGuide(value: unknown, allowedSourceIds: readonly string[] = []): GuideContent | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!["guide", "clarification", "unavailable"].includes(String(v.kind)) || !plain(v.title, 180)
    || !plain(v.notice, 900, true) || !plain(v.question, 500, true) || !Array.isArray(v.steps) || v.steps.length > 10) return null;
  if (v.kind === "guide" ? v.steps.length < 1 || v.question !== "" : v.steps.length !== 0 || !v.question.trim()) return null;
  const stepCount = v.steps.length;
  const adaptive = v.steps.some(step => step?.checkpoint !== undefined);
  if (adaptive && !v.steps.every((step, i) => step?.checkpoint?.version === 1 && plain(step.checkpoint.noInstruction, 700)
    && typeof step.checkpoint.completion === 'boolean' && step.checkpoint.completion === (i === stepCount - 1))) return null;
  const steps: GuideStep[] = [];
  for (const step of v.steps) {
    if (!step || !plain(step.heading, 180) || !plain(step.instruction, 700) || !Array.isArray(step.sourceIds)
      || step.sourceIds.length > 4 || !step.sourceIds.every((id: unknown) => typeof id === "string" && allowedSourceIds.includes(id))) return null;
    if (step.media !== undefined && !validLessonMedia(step.media)) return null;
    const validAction = visualActions.includes(step.action);
    const validApplication = visualApplications.includes(step.application);
    const action = validAction && validApplication ? step.action : "none";
    const application = validApplication ? step.application : "other";
    if (step.safetyNote !== undefined && !plain(step.safetyNote, 500, true)) return null;
    const photoKeywords = step.photoKeywords === undefined ? undefined : cleanPhotoKeywords(step.photoKeywords);
    if (step.photoKeywords !== undefined && !photoKeywords) return null;
    const popupVisuals = parsePopupVisuals(step.popupVisuals, step.instruction, step.checkpoint?.noInstruction ?? "");
    steps.push({ ...(popupVisuals ? { popupVisuals } : {}), ...(step.media ? { media: { ...step.media } } : {}), ...(adaptive ? { checkpoint: { version: 1 as const, noInstruction: step.checkpoint.noInstruction.trim(), completion: step.checkpoint.completion } } : {}), action, application, visualIntent: validAction && validApplication && visualIntents.includes(step.visualIntent) ? step.visualIntent : "none", safetyNote: step.safetyNote?.trim() || "", heading: step.heading.trim(), instruction: step.instruction.trim(), sourceIds: [...new Set<string>(step.sourceIds)], ...(photoKeywords ? { photoKeywords } : {}) });
  }
  return { legacyNotice: v.legacyNotice === true || v.steps.some(step => typeof step.safetyNote !== "string"), kind: v.kind as GuideContent["kind"], title: v.title.trim(), notice: v.notice.trim(), question: v.question.trim(), steps };
}

// Context is placed in the existing editable chat draft, not a new system instruction.
export function guideHelpQuestion(title: string, steps: GuideStep[], index: number, lang: string) {
  const context = steps.map((step, i) => `${i + 1}. ${step.heading}: ${step.instruction}${step.safetyNote ? ` (${step.safetyNote})` : ""}`).join("\n");
  return lang === "my"
    ? `လမ်းညွှန် “${title}”\n${context}\n\nလက်ရှိအဆင့်: ${index + 1}\nဒီလမ်းညွှန်အကြောင်း ကူညီရှင်းပြပေးပါ။`
    : `I am following the guide “${title}”.\n${context}\n\nCurrent step: ${index + 1}.\nPlease help me with this guide.`;
}

// Development diagnostics contain only field names, step numbers and reasons, never learner text.
export function visualMetadataIssues(value: unknown) {
  const issues: { step: number; field: string; reason: "missing" | "invalid" }[] = [];
  if (!value || typeof value !== "object" || !Array.isArray((value as GuideContent).steps)) return issues;
  (value as GuideContent).steps.forEach((step, index) => {
    for (const field of ["action", "application"] as const) {
      const entry = step?.[field];
      const valid = field === "action" ? visualActions.includes(entry as VisualAction) : visualApplications.includes(entry as VisualApplication);
      if (!valid) issues.push({ step: index + 1, field, reason: entry === undefined || entry === null ? "missing" : "invalid" });
    }
  });
  return issues;
}
