"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";
import { Confirm, Notice, SelectField } from "@/app/ui/portal/kit";
import { EyeGlyph, HeartGlyph, TogetherArt, TrashGlyph, UserGlyph } from "@/app/ui/portal/line-art";
import "@/app/assistant/parent-chat.css";

type Edition = { id: string; version: number; language: "en" | "my"; archived: boolean; eligible: boolean; preview: ExploreResult | null };
type Recipient = { id: string; name: string; language: string; grant: string | null; editionId: string | null };
const languageName = { en: "English", my: "Burmese" };
type Action = "share" | "withdraw" | "archive" | "revise";

/** Public catalogue status for the latest edition; own component so its state stays separate. */
export function PublicAccess({ courseId, editions, publicEdition }: { courseId: string; editions: Edition[]; publicEdition: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = editions[0];
  if (latest.archived) return null;
  const shown = editions.find(item => item.id === publicEdition);
  async function change(action: "public" | "unpublic") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/explore/private/${courseId}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, edition: latest.id }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not change public status.");
    } finally { setBusy(false); }
  }
  return <section className="pt-panel pt-stack" aria-labelledby="public-title">
    <h2 className="pt-h3" id="public-title">Public lesson</h2>
    <p className="pt-text">{shown ? shown.id === latest.id ? "The latest edition is in the public catalogue." : `Edition ${shown.version} is in the public catalogue.`
      : "If you make it public, anyone with the link can see this lesson and its pictures, with your name."}</p>
    {error && <Notice tone="error" title={error} />}
    <div className="pt-row">
      {latest.eligible && shown?.id !== latest.id && <button type="button" className="pt-btn is-soft" disabled={busy} onClick={() => void change("public")}>Make public</button>}
      {shown && <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => void change("unpublic")}>Withdraw from public</button>}
      {shown && <Link href={`/learn/${shown.language}/${courseId}`} className="pt-btn is-ghost">Open public lesson</Link>}
    </div>
  </section>;
}

export default function PublishedCourse({ courseId, editions, recipients, hasDraft, publicEdition = null }: { courseId: string; editions: Edition[]; recipients: Recipient[]; hasDraft: boolean; publicEdition?: string | null }) {
  const router = useRouter();
  const latest = editions[0];
  const [selected, setSelected] = useState(latest.id);
  const edition = editions.find(item => item.id === selected) ?? latest;
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<{ action: Action; recipient?: Recipient; title: string; description: string } | null>(null);

  async function perform(action: Action, recipient?: Recipient) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/explore/private/${courseId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, edition: action === "withdraw" ? recipient?.editionId : edition.id,
          profile: recipient?.id, grant: recipient?.grant }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error);
      }
      if (action === "revise") router.push(`/courses/${courseId}`);
      else if (action === "archive") { router.replace("/courses"); router.refresh(); }
      else {
        setNotice(action === "withdraw" ? "Access withdrawn." : "Household access updated.");
        router.refresh();
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not complete the action.");
    } finally { setBusy(false); }
  }

  return <>
    <div className="pt-stack">
      <div className="pt-row is-tight">
        <span className={`pt-tag${latest.archived ? " is-muted" : ""}`}>{latest.archived ? "Archived" : "Published privately"}</span>
        {!latest.archived && <span className="pt-meta">Share it below to give a household member access.</span>}
      </div>
      {error && <Notice tone="error" title={error} />}
      {notice && <Notice tone="ok" title={notice} />}
      {editions.length > 1 && <SelectField id="edition" label="Published edition" value={edition.id} disabled={busy}
        options={editions.map(item => ({ value: item.id, label: item.id === latest.id ? "Latest edition" : `Edition ${item.version}` }))}
        onChange={value => { if (value) setSelected(value); setPreview(false); }} />}
      <div className="pt-row">
        <button type="button" className="pt-btn is-soft" disabled={!edition.preview || busy} onClick={() => setPreview(!preview)}>
          <EyeGlyph />{preview ? "Close preview" : "Preview published lesson"}</button>
        {!latest.archived && <button type="button" className="pt-btn is-ghost" disabled={busy}
          onClick={() => { if (hasDraft) router.push(`/courses/${courseId}`); else void perform("revise"); }}>{hasDraft ? "Continue draft" : "Revise lesson"}</button>}
      </div>
      {!edition.eligible && !edition.archived && <Notice title="This edition needs review before it can be shared." />}
    </div>

    {preview && edition.preview && <section className="pt-panel pt-lesson" data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
      <AdaptiveExplore key={edition.id} active preview scope="private-edition-preview" lesson={edition.preview} language={edition.language}
        publicMediaBase={`/api/explore/private/media/${edition.id}`} onExit={() => setPreview(false)} />
    </section>}

    <section className="pt-stack" aria-labelledby="access-title">
      <div className="pt-make">
        <TogetherArt />
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="access-title">Household access</h2>
          <p className="pt-text">Choose who can open this lesson in their Slow Tech.</p>
        </div>
      </div>
      {!recipients.length && <Notice title="No household members are available." />}
      <ul className="pt-list">{recipients.map(person => {
        const pinned = editions.find(item => item.id === person.editionId);
        const canShare = !latest.archived && edition.eligible && person.language === edition.language && person.editionId !== edition.id;
        const access = !pinned || latest.archived || !pinned.eligible || person.language !== pinned.language
          ? "No current access" : pinned.id === latest.id ? "Using the latest edition" : `Using earlier edition ${pinned.version}`;
        return <li key={person.id} className="pt-list-item is-person">
          <span className="pt-avatar is-large"><UserGlyph /></span>
          <div className="pt-stack is-tight"><h3 className="pt-h3">{person.name}</h3><p className="pt-meta">{access}</p>
            {/* Their Slow Tech only opens lessons in its own language, so say why Share is missing. */}
            {!latest.archived && edition.eligible && person.language !== edition.language && <p className="pt-hint">
              This edition is in {languageName[edition.language]}; {person.name}’s Slow Tech is in {languageName[person.language as "en" | "my"] ?? "English"}.
              To share it, set their primary language to {languageName[edition.language]} in <Link href="/dashboard">My people</Link>.</p>}</div>
          <div className="pt-row is-tight">
            {canShare && <button type="button" className="pt-btn is-primary" disabled={busy} onClick={() => {
              if (!pinned) { void perform("share", person); return; }
              setConfirm({ action: "share", recipient: person, title: "Update this person’s access?",
                description: "They will receive the selected edition. Their saved copy of the earlier edition will no longer open." });
            }}><HeartGlyph />{pinned ? "Update access" : "Share lesson"}</button>}
            {pinned && !latest.archived && <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => setConfirm({
              action: "withdraw", recipient: person, title: "Withdraw this person’s access?",
              description: "They will lose access to the lesson, including any saved copy and their place in it.",
            })}>Withdraw access</button>}
          </div>
        </li>;
      })}</ul>
    </section>

    <PublicAccess courseId={courseId} editions={editions} publicEdition={publicEdition} />

    {!latest.archived && <section className="pt-panel pt-stack" aria-labelledby="archive-title">
      <h2 className="pt-h3" id="archive-title">Delete this course</h2>
      <p className="pt-text">Everyone loses access and it leaves My lessons. A record is kept for the study.</p>
      <div className="pt-row"><button type="button" className="pt-btn is-danger" disabled={busy} onClick={() => setConfirm({
        action: "archive", title: "Delete this course?", description: "Everyone will lose access to all editions, including saved copies, and it will leave My lessons. This cannot be undone.",
      })}><TrashGlyph />Delete course</button></div>
    </section>}

    <Confirm open={!!confirm} danger={confirm?.action !== "share"} title={confirm?.title ?? ""} description={confirm?.description ?? ""}
      actionLabel={confirm?.action === "archive" ? "Delete course" : confirm?.action === "share" ? "Update access" : "Withdraw access"}
      onCancel={() => setConfirm(null)}
      onConfirm={() => { if (confirm) void perform(confirm.action, confirm.recipient); setConfirm(null); }} />
  </>;
}
