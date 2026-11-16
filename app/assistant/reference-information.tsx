"use client";
import { Skeleton } from "@/app/ui/states/state-views";
import { useEffect, useState } from "react";
import Link from "next/link";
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
  return <section className="learning-reference" aria-labelledby="reference-title" data-reference-kind={kind}>
    <h2 id="reference-title" tabIndex={-1}>{kind === "health" ? labels.healthInformation : labels.homeInformation}</h2>
    <p className="learning-hint">{labels.savedReference}</p>
    {failed ? <div role="alert"><p>{labels.referenceError}</p><button type="button" className="learning-back" onClick={() => { setGroups(null); setFailed(false); setReload(value => value + 1); }}>{labels.referenceRetry}</button></div>
      : groups === null ? <><p role="status">{labels.referenceLoading}</p><Skeleton variant="list" rows={4} decorative /></>
      : groups.length === 0 ? <p className="learning-hint">{labels.notRecorded}</p> : groups.map((group, index) => <section className="learning-reference-group" key={`${group.key}-${index}`} aria-labelledby={`reference-group-${index}`}>
        <h3 id={`reference-group-${index}`}>{referenceLabel(group.key, lang)}</h3>
        {group.entries.length === 0 ? <p className="learning-hint">{labels.notRecorded}</p> : group.entries.map((entry, entryIndex) => <dl key={entryIndex}>{entry.fields.map(field => <div key={field.key}>
          <dt>{referenceLabel(field.key, lang)}</dt><dd>{typeof field.value === "boolean" ? field.value ? labels.yes : labels.no : field.value}</dd>
        </div>)}</dl>)}
      </section>)}
    {kind === "health" && showMedications && <Link className="learning-back" href="/companion/medications">{labels.medications}</Link>}
    <p className="learning-hint">{kind === "health" ? labels.healthReferenceNote : labels.homeReferenceNote}</p>
  </section>;
}
