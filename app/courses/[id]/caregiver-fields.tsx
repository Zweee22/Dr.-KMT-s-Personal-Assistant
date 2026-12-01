"use client";

import { categoryLabels, insertCmsCheckpoint } from "@/lib/explore-cms-editor";
import { moveCmsCheckpoint } from "@/lib/explore-cms-format";
import type { CmsLesson } from "@/lib/explore-cms";
import type { GuideStep, LessonMedia } from "@/lib/explore";
import type { EditorVisual } from "@/app/ui/lesson-editor/fields";
import { SelectField, TextAreaField, TextField } from "@/app/ui/portal/kit";
import { ArrowDown, ArrowUp, PlusGlyph, TrashGlyph } from "@/app/ui/portal/line-art";

/**
 * Caregiver lesson editor in the portal look. Same editing rules as the caregiver mode of the shared
 * app/ui/lesson-editor/fields.tsx (which the admin CMS keeps using): no aliases, review date, review tick or photo keywords.
 */
export default function CaregiverFields({ lesson, change, steps, uploadImage, visuals, errors = {}, mediaBase, missingImages = [], onImageError, busy = false }: {
  lesson: CmsLesson;
  change: (lesson: CmsLesson) => void;
  steps: (steps: GuideStep[]) => void;
  uploadImage: (index: number, file: File) => Promise<void>;
  visuals: EditorVisual[];
  errors?: Record<string, string>;
  mediaBase: string;
  missingImages?: string[];
  onImageError?: (key: string) => void;
  busy?: boolean;
}) {
  const stepCount = lesson.guide.steps.length;
  const err = (key: string) => errors[key];
  function editStep(index: number, key: "heading" | "instruction" | "safetyNote" | "noInstruction", value: string) {
    steps(lesson.guide.steps.map((step, i) => i !== index ? step : key === "noInstruction"
      ? { ...step, checkpoint: { ...step.checkpoint!, noInstruction: value } } : { ...step, [key]: value }));
  }
  function editMedia(index: number, patch: Partial<LessonMedia>) {
    steps(lesson.guide.steps.map((step, i) => i === index && step.media ? { ...step, media: { ...step.media, ...patch } } : step));
  }
  function chooseVisual(index: number, value: string) {
    const visual = visuals.find(item => item.id === value);
    steps(lesson.guide.steps.map((step, i) => i !== index ? step : visual
      ? { ...step, visualId: visual.id, action: visual.action, application: visual.application === "any" ? step.application : visual.application, visualIntent: visual.intent }
      : { ...step, visualId: value === "text" ? null : undefined }));
  }

  return <fieldset disabled={busy} className="pt-stack pt-fieldset">
    <legend className="pt-sr">Lesson content</legend>
    <section className="pt-panel pt-form" aria-labelledby="about-title">
      <h2 className="pt-h2" id="about-title">About this lesson</h2>
      <TextField id="lesson-title" label="Lesson title" value={lesson.guide.title} error={err("title")}
        onChange={text => change({ ...lesson, guide: { ...lesson.guide, title: text.slice(0, 180) } })} />
      <div className="pt-form-row">
        <SelectField id="lesson-topic" label="Category" value={lesson.topic} error={err("topic")}
          options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))}
          onChange={value => change({ ...lesson, topic: (value || lesson.topic) as CmsLesson["topic"] })} />
        <SelectField id="lesson-language" label="Language" value={lesson.language} error={err("language")}
          options={[{ value: "en", label: "English" }, { value: "my", label: "Burmese" }]}
          onChange={value => change({ ...lesson, language: (value || "en") as "en" | "my" })} />
      </div>
      <TextAreaField id="lesson-notice" label="Introductory guidance" optional maxLength={900} value={lesson.guide.notice} error={err("notice")}
        onChange={value => change({ ...lesson, guide: { ...lesson.guide, notice: value } })} />
    </section>

    {lesson.guide.steps.map((step, i) => {
      const id = (name: string) => `step-${i}-${name}`;
      const visualValue = step.visualId === null ? "text" : step.visualId ?? "auto";
      return <section key={i} className="pt-panel pt-step" aria-labelledby={id("title")}>
        <div className="pt-step-head">
          <span className="pt-step-num" aria-hidden="true">{i + 1}</span>
          <h2 className="pt-h3 pt-grow" id={id("title")}>Checkpoint {i + 1}</h2>
          <button type="button" className="pt-icon-btn" aria-label={`Move checkpoint ${i + 1} up`} disabled={i === 0}
            onClick={() => steps(moveCmsCheckpoint(lesson.guide.steps, i, i - 1))}><ArrowUp /></button>
          <button type="button" className="pt-icon-btn" aria-label={`Move checkpoint ${i + 1} down`} disabled={i === stepCount - 1}
            onClick={() => steps(moveCmsCheckpoint(lesson.guide.steps, i, i + 1))}><ArrowDown /></button>
        </div>
        <TextField id={id("question")} label="Question" value={step.heading} error={err(`${i}.heading`)}
          hint="Ask something the learner can answer with Yes or No, like “Do you see the blue Directions button?”"
          onChange={value => editStep(i, "heading", value.slice(0, 180))} />
        <div className="pt-yesno">
          <TextAreaField id={id("yes")} label="If Yes" rows={6} maxLength={700} value={step.instruction} error={err(`${i}.yes`)}
            onChange={value => editStep(i, "instruction", value)} />
          <TextAreaField id={id("no")} label="If No" rows={6} maxLength={700} value={step.checkpoint?.noInstruction ?? ""} error={err(`${i}.no`)}
            onChange={value => editStep(i, "noInstruction", value)} />
        </div>

        <div className={`pt-field${err(`${i}.upload`) ? " has-error" : ""}`}>
          <p className="pt-label" id={id("upload-label")}>Instructional image <span className="pt-optional">(optional)</span></p>
          {/* The browser's own picker says "No file chosen" after every upload, so a button shows the saved state instead. */}
          <input id={id("upload")} className="pt-sr" type="file" accept="image/png,image/jpeg,image/webp" aria-labelledby={id("upload-label")}
            onChange={event => { const file = event.target.files?.[0]; if (file) void uploadImage(i, file); event.target.value = ""; }} />
          <div className="pt-row">
            <label className="pt-btn is-soft pt-file-btn" htmlFor={id("upload")}>{step.media ? "Replace image" : "Choose image"}</label>
            <span className="pt-meta">{step.media ? "Image added" : "No image yet"}</span>
          </div>
          <p className="pt-hint">PNG, JPEG or WebP, up to 5 MiB.</p>
          {err(`${i}.upload`) && <p className="pt-error-text">{err(`${i}.upload`)}</p>}
        </div>
        {step.media && <div className="pt-stack">
          {!missingImages.includes(step.media.key)
            ? <div className="pt-image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${mediaBase}/${step.media.key}`} alt={step.media.alt} width={step.media.width} height={step.media.height}
                onError={onImageError ? () => onImageError(step.media!.key) : undefined} />
            </div>
            : <p className="pt-error-text" role="status">This illustration is unavailable. Choose a replacement.</p>}
          <TextAreaField id={id("alt")} label="Describe the image" maxLength={500} value={step.media.alt} error={err(`${i}.alt`)}
            hint="Help someone understand the image without seeing it. Use the lesson’s language."
            onChange={value => editMedia(i, { alt: value, reviewed: false })} />
          <TextAreaField id={id("source")} label="Image source and permission" maxLength={500} value={step.media.attribution} error={err(`${i}.attribution`)}
            onChange={value => editMedia(i, { attribution: value, reviewed: false })} />
          <div className="pt-row"><button type="button" className="pt-btn is-ghost"
            onClick={() => steps(lesson.guide.steps.map((x, j) => { if (j !== i) return x; const next = { ...x }; delete next.media; return next; }))}>
            Remove image from checkpoint</button></div>
        </div>}

        <details className="pt-more" open={!!err(`${i}.safetyNote`)}>
          <summary>More checkpoint options</summary>
          <div className="pt-form">
            <TextAreaField id={id("safety")} label="Safety advice" optional maxLength={500} value={step.safetyNote ?? ""} error={err(`${i}.safetyNote`)}
              onChange={value => editStep(i, "safetyNote", value)} />
            <SelectField id={id("visual")} label="Existing illustration" hint="Uploaded images take priority." value={visualValue}
              options={[{ value: "auto", label: "Choose automatically when relevant" }, { value: "text", label: "No illustration" },
                ...(step.visualId && !visuals.some(v => v.id === step.visualId) ? [{ value: step.visualId, label: "Previously selected illustration — currently unavailable" }] : []),
                ...visuals.map(v => ({ value: v.id, label: v.label }))]}
              onChange={value => chooseVisual(i, value)} />
          </div>
        </details>

        <div className="pt-row">
          <button type="button" className="pt-btn is-soft" disabled={stepCount >= 10}
            onClick={() => steps(insertCmsCheckpoint(lesson.guide.steps, i))}><PlusGlyph />Add checkpoint after this</button>
          <button type="button" className="pt-btn is-danger" disabled={stepCount === 1}
            onClick={() => steps(lesson.guide.steps.filter((_, j) => j !== i))}><TrashGlyph />Remove checkpoint</button>
        </div>
      </section>;
    })}
  </fieldset>;
}
