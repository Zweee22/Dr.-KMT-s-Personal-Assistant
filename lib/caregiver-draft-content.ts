import type { CmsLesson } from "./explore-cms";
import type { GuideStep } from "./explore";
import { categoryLabels, newCmsLesson } from "./explore-cms-editor";
import { visualActions, visualApplications, visualIntents } from "./explore-visuals";

export const draftIdPattern = /^draft-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const draftMediaPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.webp$/;

function plain(value: unknown, limit: number): string {
  if (typeof value !== "string" || value.length > limit || /https?:\/\/|www\.|<\/?[a-z]/i.test(value)) {
    throw new Error("Use plain text within the field limits.");
  }
  return value;
}

/** Accept incomplete text while keeping the saved format and trusted media metadata bounded. */
export function draftContent(input: CmsLesson, current: CmsLesson): CmsLesson {
  const guide = input?.guide;
  if (!guide || (input.language !== "en" && input.language !== "my")
    || typeof input.topic !== "string" || !Object.hasOwn(categoryLabels, input.topic)
    || !Array.isArray(guide.steps) || guide.steps.length < 1 || guide.steps.length > 10) {
    throw new Error("Choose a topic and language and keep between one and ten steps.");
  }
  const trustedMedia = new Map(current.guide.steps.flatMap(step => step.media ? [[step.media.key, step.media] as const] : []));
  const trustedSources = new Set(current.guide.steps.flatMap(step => step.sourceIds));
  const steps: GuideStep[] = guide.steps.map((step, index) => {
    const media = step.media && trustedMedia.get(step.media.key);
    if (step.media && !media) throw new Error("Choose an illustration from this draft.");
    return {
      heading: plain(step.heading, 180),
      instruction: plain(step.instruction, 700),
      safetyNote: plain(step.safetyNote ?? "", 500),
      checkpoint: { version: 1, noInstruction: plain(step.checkpoint?.noInstruction ?? "", 700), completion: index === guide.steps.length - 1 },
      sourceIds: Array.isArray(step.sourceIds) ? [...new Set(step.sourceIds.filter(id => trustedSources.has(id)))].slice(0, 4) : [],
      action: visualActions.includes(step.action!) ? step.action : "none",
      application: visualApplications.includes(step.application!) ? step.application : "other",
      visualIntent: visualIntents.includes(step.visualIntent!) ? step.visualIntent : "none",
      visualId: step.visualId === null ? null : step.visualId === undefined ? undefined : plain(step.visualId, 100),
      ...(media ? { media: { ...media, alt: plain(step.media!.alt, 500), attribution: plain(step.media!.attribution, 500) } } : {}),
    };
  });
  const title = plain(guide.title, 180);
  return {
    id: current.id, topic: input.topic, language: input.language,
    aliases: title.trim() ? [title.trim()] : [],
    reviewDue: current.reviewDue || newCmsLesson(current.id).reviewDue,
    guide: { kind: "guide", title, notice: plain(guide.notice, 900), question: "", steps },
  };
}
