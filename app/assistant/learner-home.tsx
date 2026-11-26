import { useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen, Camera, Compass, Heart, Headphones, Keyboard, Layers, MessageCircle, Mic, Sofa, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearnerLabels } from "@/lib/learner-copy";

// The parent Home screen, copied from the owner's Google Stitch design (2026-11-26), teal instead of blue.
// Phones and tablets (<1024px) and laptops (>=1024px) differ in layout and text size; the switch is CSS (`lg:`).

/** The icon in its own rounded square (grey, or teal-tinted for the caregiver update). */
export function IconTile({ icon, tone = "grey" }: { icon: LucideIcon; tone?: "grey" | "teal" }) {
  return (
    <HStack hAlign="center" vAlign="center" className={`size-10 shrink-0 rounded-xl lg:size-14 lg:rounded-2xl border border-(--color-accent) ${tone === "teal" ? "bg-(--color-accent-muted)" : "bg-(--color-background-surface)"}`}>
      <Icon icon={icon} size="md" color="accent" className="lg:size-6" />
    </HStack>
  );
}

/**
 * One tile of the Home grid. Phones: a row (icon, label and one-line description, chevron).
 * Laptops: a tall card (icon top left, chevron top right, label and description at the bottom).
 */
export function Tile({ icon, label, description, onClick, badge, isWide = false, accessibleLabel, ...rest }: {
  icon: LucideIcon; label: string; description: string; onClick: () => void;
  /** e.g. "1 new" (Messages). */ badge?: string;
  /** Laptops: spans two grid columns (Messages). */ isWide?: boolean;
  accessibleLabel?: string;
  [data: `data-${string}`]: unknown;
}) {
  const badgeNode = badge ? <Text size="sm" weight="semibold" className="rounded-full bg-(--color-accent) px-2.5 py-0.5 text-xs whitespace-nowrap text-(--color-on-accent)">{badge}</Text> : null;
  return (
    <ClickableCard label={accessibleLabel ?? label} onClick={onClick} padding={4} height="100%" className={`rounded-2xl shadow-xs lg:rounded-3xl lg:p-6 ${isWide ? "lg:col-span-2" : ""}`} {...rest}>
      <HStack gap={4} vAlign="center" height="100%" className="lg:flex-wrap lg:content-between lg:items-start lg:min-h-44">
        <HStack gap={3} vAlign="center"><IconTile icon={icon} /><VStack className="hidden lg:flex">{badgeNode}</VStack></HStack>
        <VStack gap={0.5} className="min-w-0 flex-1 lg:order-3 lg:basis-full lg:gap-1">
          <HStack gap={2} vAlign="center"><Text weight="semibold" className="text-base lg:text-xl">{label}</Text><VStack className="lg:hidden">{badgeNode}</VStack></HStack>
          <Text color="secondary" className="truncate text-sm lg:whitespace-normal lg:text-base">{description}</Text>
        </VStack>
        <Icon icon="chevronRight" color="secondary" className="lg:ms-auto" />
      </HStack>
    </ClickableCard>
  );
}

const noSubscription = () => () => {};
const hourNow = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`; }; // stable within the hour

/** Greeting. Laptops add "GOOD MORNING" and a date chip; phones a sun badge. Set after load from the device clock. */
function HomeGreeting({ name, labels }: { name: string; labels: LearnerLabels }) {
  const stamp = useSyncExternalStore(noSubscription, hourNow, () => null);
  const [y, m, d, h] = stamp ? stamp.split("-").map(Number) : [0, 0, 0, 12];
  const partOfDay = h < 12 ? labels.goodMorning : h < 18 ? labels.goodAfternoon : labels.goodEvening;
  const date = stamp ? new Date(y, m, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "";
  return (
    <HStack hAlign="between" vAlign="start" gap={4} className="lg:items-end">
      <VStack gap={1}>
        {stamp && <Text weight="semibold" color="secondary" className="hidden text-xs tracking-widest uppercase lg:block">{partOfDay}</Text>}
        <Heading level={1} id="learning-home-title" tabIndex={-1} className="text-3xl tracking-tight lg:mt-1 lg:text-4xl">{labels.hello}, {name}!</Heading>
        <Text color="secondary" className="text-base lg:text-lg">{labels.introduction}</Text>
      </VStack>
      <HStack hAlign="center" vAlign="center" className="size-11 shrink-0 rounded-full border border-(--color-border) bg-(--color-background-surface) shadow-sm lg:hidden" aria-hidden="true">
        <Icon icon={Sun} size="md" className="text-amber-500" color="inherit" />
      </HStack>
      {stamp && <HStack gap={2} vAlign="center" className="hidden shrink-0 rounded-full border border-(--color-border) bg-(--color-background-surface) px-4 py-2 shadow-sm lg:flex" data-home-date>
        <Icon icon={Sun} size="sm" className="text-amber-500" color="inherit" />
        <Text weight="medium" className="text-sm">{date}</Text>
      </HStack>}
    </HStack>
  );
}

type FeaturedLesson = { id: string; title: string; task: string; steps?: number };
/** Explore's own suggested tasks (Maps, Grab, Wi-Fi): shown when there are no featured lessons to load, so the area is never empty. */
export type SuggestedTask = { id: string; title: string; task: string };

/**
 * Laptops: the newest published Explore lessons, so a parent can start one without first opening Explore
 * (owner, 2026-11-26). Loaded after the page appears; shows nothing if there are none or the request fails.
 * Tapping a lesson starts it straight away (see lib/explore-start.ts).
 */
function FeaturedLessons({ labels, suggestions, suggestionsTitle, onStart, onSeeAll }: { labels: LearnerLabels; suggestions: SuggestedTask[]; suggestionsTitle: string; onStart: (task: string) => void; onSeeAll: () => void }) {
  const [lessons, setLessons] = useState<FeaturedLesson[] | null>(null);
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return; // phones do not show this area
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/companion/explore/featured", { cache: "no-store", credentials: "same-origin", signal: controller.signal });
        const body = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setLessons(Array.isArray(body?.lessons) ? body.lessons.slice(0, 3) : []);
      } catch { if (!controller.signal.aborted) setLessons([]); }
    })();
    return () => controller.abort();
  }, []);
  if (lessons === null) return null; // still loading
  const isFeatured = lessons.length > 0;
  const shown: FeaturedLesson[] = isFeatured ? lessons : suggestions;
  if (!shown.length) return null;
  return (
    <VStack gap={4} className="border-t border-(--color-border) pt-6" as="section" aria-labelledby="featured-lessons-title" data-featured-lessons>
      <HStack hAlign="between" vAlign="center" gap={3}>
        <Heading level={3} accessibilityLevel={3} id="featured-lessons-title" className="text-lg tracking-tight">{isFeatured ? labels.featured : suggestionsTitle}</Heading>
        <Button variant="ghost" size="sm" label={labels.seeAll} endContent={<Icon icon="chevronRight" />} onClick={onSeeAll} data-featured-see-all />
      </HStack>
      <Grid columns={3} gap={4}>
        {shown.map(lesson => (
          <ClickableCard key={lesson.id} label={`${labels.startLesson}: ${lesson.title}`} onClick={() => onStart(lesson.task)} padding={4} className="rounded-2xl bg-(--color-background-muted)" data-featured-lesson={lesson.id}>
            <VStack gap={3} height="100%">
              <IconTile icon={BookOpen} />
              <VStack gap={0.5} className="min-w-0">
                <Text weight="semibold" className="text-base leading-snug">{lesson.title}</Text>
                {lesson.steps !== undefined && <Text color="secondary" className="text-sm">{lesson.steps} {labels.stepsWord}</Text>}
              </VStack>
            </VStack>
          </ClickableCard>
        ))}
      </Grid>
    </VStack>
  );
}

/**
 * The Ask a Question area. Phones and tablets: a dark card with three ways to ask; the whole card opens the chat.
 * Laptops: a white card with an "Ask AI for help" button and, below it, the featured Explore lessons.
 */
function AskCard({ labels, suggestions, suggestionsTitle, onAsk, onStartLesson, onSeeAll, showFeatured }: { labels: LearnerLabels; suggestions: SuggestedTask[]; suggestionsTitle: string; onAsk: () => void; onStartLesson: (task: string) => void; onSeeAll: () => void; showFeatured: boolean }) {
  const ways: [LucideIcon, string][] = [[Keyboard, labels.askType], [Mic, labels.speak], [Camera, labels.photo]];
  return (
    <>
      <ClickableCard label={labels.ask} onClick={onAsk} padding={5} className="rounded-3xl border-0 bg-(--color-text-primary) text-white shadow-lg lg:hidden" data-home-ask>
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="start" gap={3}>
            <VStack gap={1}>
              <Heading level={2} className="text-xl tracking-tight text-inherit">{labels.ask}</Heading>
              <Text color="inherit" className="text-sm opacity-60">{labels.askHow}</Text>
            </VStack>
            <HStack hAlign="center" vAlign="center" className="size-10 shrink-0 rounded-full bg-white/10"><Icon icon={Headphones} size="sm" color="inherit" /></HStack>
          </HStack>
          <Grid columns={3} gap={2}>
            {ways.map(([icon, label]) => <VStack key={label} gap={1.5} hAlign="center" className="rounded-2xl bg-white/10 py-3">
              <Icon icon={icon} size="sm" color="inherit" /><Text color="inherit" weight="medium" className="text-xs">{label}</Text>
            </VStack>)}
          </Grid>
        </VStack>
      </ClickableCard>
      <Card padding={8} className="hidden rounded-3xl shadow-xs lg:block" data-home-ask-area>
        <VStack gap={6}>
          <HStack gap={6} vAlign="center" hAlign="between">
            <VStack gap={3} className="max-w-xl">
              <HStack gap={1.5} vAlign="center" className="self-start rounded-full border border-(--color-border) bg-(--color-background-muted) px-3 py-1">
                <Icon icon={Sparkles} size="sm" color="accent" /><Text weight="semibold" className="text-xs">{labels.aiHelper}</Text>
              </HStack>
              <Heading level={2} className="text-3xl tracking-tight">{labels.ask}</Heading>
              <Text color="secondary" className="text-base leading-relaxed">{labels.askLong}</Text>
            </VStack>
            <VStack gap={3} hAlign="end">
              <HStack gap={2} aria-hidden="true">
                {ways.map(([icon, label]) => <HStack key={label} gap={2} vAlign="center" className="rounded-full border border-(--color-border) bg-(--color-background-muted) px-3 py-1.5">
                  <Icon icon={icon} size="sm" color="accent" /><Text weight="medium" className="text-sm">{label}</Text>
                </HStack>)}
              </HStack>
              <Button variant="primary" size="lg" icon={<Icon icon={MessageCircle} color="inherit" />} label={labels.askButton} onClick={onAsk} data-home-ask />
            </VStack>
          </HStack>
          {showFeatured && <FeaturedLessons labels={labels} suggestions={suggestions} suggestionsTitle={suggestionsTitle} onStart={onStartLesson} onSeeAll={onSeeAll} />}
        </VStack>
      </Card>
    </>
  );
}

export default function LearnerHome({ name, labels, suggestions = [], suggestionsTitle = "", onAsk, onStartLesson, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  /** Explore's suggested tasks, shown when there are no featured lessons. */ suggestions?: SuggestedTask[]; suggestionsTitle?: string;
  onAsk: () => void; onStartLesson: (task: string) => void; onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return (
    <VStack gap={5} className="lg:gap-8 lg:pt-6" data-learning-home aria-labelledby="learning-home-title" as="section">
      <HomeGreeting name={name} labels={labels} />
      {messagesBanner}
      <AskCard labels={labels} suggestions={suggestions} suggestionsTitle={suggestionsTitle} onAsk={onAsk} onStartLesson={onStartLesson} onSeeAll={onExplore} showFeatured={showExplore} />
      <Grid columns={1} gap={3} className="lg:grid-cols-3 lg:gap-6">
        {showExplore && <Tile icon={Compass} label={labels.explore} description={labels.exploreDetail} onClick={onExplore} />}
        {showGames && <Tile icon={Layers} label={labels.games} description={labels.exploreGamesDetail} onClick={onGames} />}
        <Tile icon={Heart} label={labels.healthInformation} description={labels.healthInformationDetail} onClick={onHealth} />
        <Tile icon={Sofa} label={labels.homeInformation} description={labels.homeInformationDetail} onClick={onHousehold} />
        {messagesTile}
      </Grid>
      <HStack className="mt-4 hidden border-t border-(--color-border) pt-8 pb-4 lg:flex" data-home-footer>
        <Text color="secondary" className="text-xs">{labels.footer}</Text>
      </HStack>
    </VStack>
  );
}
