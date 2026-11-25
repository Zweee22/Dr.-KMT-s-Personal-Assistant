"use client";
import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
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
  return <VStack gap={5} as="section" aria-labelledby="reference-title" data-reference-kind={kind}>
    <VStack gap={2}>
      <Heading level={2} id="reference-title" tabIndex={-1}>{kind === "health" ? labels.healthInformation : labels.homeInformation}</Heading>
      <Text color="secondary">{labels.savedReference}</Text>
    </VStack>
    {failed ? <Banner role="alert" status="error" title={labels.referenceError} endContent={<Button label={labels.referenceRetry} onClick={() => { setGroups(null); setFailed(false); setReload(value => value + 1); }} />} collapsible={false} />
      : groups === null ? <VStack gap={2}><Text role="status" color="secondary">{labels.referenceLoading}</Text><Skeleton height={120} /></VStack>
      : groups.length === 0 ? <Text color="secondary">{labels.notRecorded}</Text> : groups.map((group, index) => <Card key={`${group.key}-${index}`} padding={5}>
        <VStack gap={3}>
          <Heading level={3} id={`reference-group-${index}`}>{referenceLabel(group.key, lang)}</Heading>
          {group.entries.length === 0 ? <Text color="secondary">{labels.notRecorded}</Text> : group.entries.map((entry, entryIndex) => <MetadataList key={entryIndex}>
            {entry.fields.map(field => <MetadataListItem key={field.key} label={referenceLabel(field.key, lang)}>{typeof field.value === "boolean" ? field.value ? labels.yes : labels.no : field.value}</MetadataListItem>)}
          </MetadataList>)}
        </VStack>
      </Card>)}
    {kind === "health" && showMedications && <Button href="/companion/medications" size="lg" width="100%" label={labels.medications} />}
    <Text type="supporting" color="secondary">{kind === "health" ? labels.healthReferenceNote : labels.homeReferenceNote}</Text>
  </VStack>;
}
