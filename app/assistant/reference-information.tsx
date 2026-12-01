"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, HeartGlyph, HouseGlyph, PillGlyph } from "@/app/ui/portal/line-art";
import { getLearnerCopy } from "@/lib/learner-copy";
import { referenceLabel, type ReferenceKind, type ReferenceGroup } from "@/lib/learner-reference";

export default function ReferenceInformation({ kind, language, showMedications = true }: { kind: ReferenceKind; language?: string | null; showMedications?: boolean }) {
  const { labels, lang } = getLearnerCopy(language);
  const [groups, setGroups] = useState<ReferenceGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 20_000);
    void (async () => {
      try {
        const response = await fetch(`/api/companion/reference-information?section=${kind}`, { signal: controller.signal, credentials: "same-origin", cache: "no-store" });
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Unavailable");
        const data = await response.json();
        if (!Array.isArray(data.groups)) throw new Error("Unavailable");
        if (active) setGroups(data.groups);
      } catch { if (active) setFailed(true); }
      finally { clearTimeout(timeout); }
    })();
    return () => { active = false; controller.abort(); clearTimeout(timeout); };
  }, [kind, reload]);
  const Glyph = kind === "health" ? HeartGlyph : HouseGlyph;
  const isPhone = (key: string) => /phone/i.test(key);
  // Read-only info cards: one per group, fields as label/value rows; phone numbers are large tap-to-call links.
  return <section className="pt-stack is-loose pt-reference" aria-labelledby="reference-title" data-reference-kind={kind}>
    <div className="pt-stack is-tight">
      <h2 className="pt-h1" id="reference-title" tabIndex={-1}>{kind === "health" ? labels.healthInformation : labels.homeInformation}</h2>
      <p className="pt-lede">{labels.savedReference}</p>
    </div>
    {failed ? <div className="pt-stack">
        <p className="pt-notice is-error" role="alert">{labels.referenceError}</p>
        <div className="pt-row"><button type="button" className="pt-btn is-primary" onClick={() => { setGroups(null); setFailed(false); setReload(value => value + 1); }}>{labels.referenceRetry}</button></div>
      </div>
      : groups === null ? <div className="pt-stack" aria-busy="true"><p className="pt-meta" role="status">{labels.referenceLoading}</p><div className="pt-skel is-row" /></div>
      : groups.length === 0 ? <p className="pt-empty-line">{labels.notRecorded}</p>
      : <div className="pt-info-grid">{groups.map((group, index) => <section key={`${group.key}-${index}`} className="pt-info" aria-labelledby={`reference-group-${index}`}>
          <div className="pt-person-head"><span className="pt-avatar"><Glyph /></span><h3 className="pt-h2" id={`reference-group-${index}`}>{referenceLabel(group.key, lang)}</h3></div>
          {group.entries.length === 0 ? <p className="pt-meta">{labels.notRecorded}</p> : group.entries.map((entry, entryIndex) => <dl key={entryIndex} className="pt-facts">
            {entry.fields.map(field => {
              const value = typeof field.value === "boolean" ? field.value ? labels.yes : labels.no : field.value;
              return <div key={field.key} className="pt-fact">
                <dt className="pt-label">{referenceLabel(field.key, lang)}</dt>
                <dd>{isPhone(field.key) && typeof value === "string" && value.trim() ? <a className="pt-tel" href={`tel:${value.replace(/[^+\d]/g, "")}`}>{value}</a> : value}</dd>
              </div>;
            })}
          </dl>)}
        </section>)}</div>}
    {kind === "health" && showMedications && <Link href="/companion/medications" className="pt-tile">
      <span className="pt-tile-icon" aria-hidden="true"><PillGlyph /></span>
      <span className="pt-tile-title">{labels.medications}</span>
      <ChevronRight className="pt-tile-chevron" />
    </Link>}
    <p className="pt-meta">{kind === "health" ? labels.healthReferenceNote : labels.homeReferenceNote}</p>
  </section>;
}
