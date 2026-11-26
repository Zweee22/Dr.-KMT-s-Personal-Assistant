import { useSyncExternalStore } from "react";
import { Camera, Compass, Heart, Keyboard, Layers, Mic, Sofa, Sun, type LucideIcon } from "lucide-react";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearnerLabels } from "@/lib/learner-copy";

/** The icon in its own soft square, as on the Stitch design. */
export function IconTile({ icon }: { icon: LucideIcon }) {
  return <Card variant="muted" padding={3}><Icon icon={icon} size="lg" color="accent" /></Card>;
}

/** One large tile of the parent home screen: icon square, bold label, one-line description, chevron at the end. */
function Tile({ icon, label, description, onClick }: { icon: LucideIcon; label: string; description: string; onClick: () => void }) {
  return (
    <ClickableCard label={label} onClick={onClick} padding={5} height="100%">
      <HStack gap={4} vAlign="center" hAlign="between" height="100%">
        <HStack gap={4} vAlign="center">
          <IconTile icon={icon} />
          <VStack gap={1}>
            <Text type="large" weight="bold">{label}</Text>
            <Text color="secondary">{description}</Text>
          </VStack>
        </HStack>
        <Icon icon="chevronRight" color="secondary" />
      </HStack>
    </ClickableCard>
  );
}

/** "Good morning" and today's date. Set after the page loads, because the server's clock and time zone are not the parent's. */
const noSubscription = () => () => {};
const hourNow = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`; }; // stable within the hour
function HomeGreeting({ name, labels }: { name: string; labels: LearnerLabels }) {
  const stamp = useSyncExternalStore(noSubscription, hourNow, () => null);
  const [y, m, d, h] = stamp ? stamp.split("-").map(Number) : [0, 0, 0, 12];
  const now = stamp ? new Date(y, m, d, h) : null;
  const hour = h;
  const partOfDay = hour < 12 ? labels.goodMorning : hour < 18 ? labels.goodAfternoon : labels.goodEvening;
  return (
    <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
      <VStack gap={1}>
        {now && <Text type="supporting" weight="bold" color="secondary" className="uppercase tracking-wide">{partOfDay}</Text>}
        <Heading level={2} accessibilityLevel={1} id="learning-home-title" tabIndex={-1}>{labels.hello}, {name}!</Heading>
        <Text color="secondary">{labels.introduction}</Text>
      </VStack>
      {now && <Token size="lg" icon={<Icon icon={Sun} color="inherit" />} label={now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} data-home-date />}
    </HStack>
  );
}

/** The big Ask a Question card: the whole card opens the chat; the chips tell what the chat can do. */
function AskCard({ labels, onAsk }: { labels: LearnerLabels; onAsk: () => void }) {
  return (
    <ClickableCard label={labels.ask} onClick={onAsk} padding={6} variant="teal" elevation="low" data-home-ask>
      <HStack gap={5} vAlign="center" hAlign="between" wrap="wrap">
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>{labels.ask}</Heading>
          <Text color="secondary">{labels.askHow}</Text>
        </VStack>
        <HStack gap={3} wrap="wrap" aria-hidden="true">
          <Token size="lg" icon={<Icon icon={Keyboard} color="inherit" />} label={labels.askType} />
          <Token size="lg" icon={<Icon icon={Mic} color="inherit" />} label={labels.speak} />
          <Token size="lg" icon={<Icon icon={Camera} color="inherit" />} label={labels.photo} />
        </HStack>
      </HStack>
    </ClickableCard>
  );
}

export default function LearnerHome({ name, labels, onAsk, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  onAsk: () => void; onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return (
    <VStack gap={5} data-learning-home aria-labelledby="learning-home-title" as="section">
      <HomeGreeting name={name} labels={labels} />
      {messagesBanner}
      <AskCard labels={labels} onAsk={onAsk} />
      <Grid columns={{ minWidth: 300, max: 3 }} gap={4}>
        {showExplore && <Tile icon={Compass} label={labels.explore} description={labels.exploreDetail} onClick={onExplore} />}
        {showGames && <Tile icon={Layers} label={labels.games} description={labels.exploreGamesDetail} onClick={onGames} />}
        <Tile icon={Heart} label={labels.healthInformation} description={labels.healthInformationDetail} onClick={onHealth} />
        <Tile icon={Sofa} label={labels.homeInformation} description={labels.homeInformationDetail} onClick={onHousehold} />
        {messagesTile}
      </Grid>
      <Text type="supporting" color="secondary" className="hidden lg:block" data-home-footer>{labels.footer}</Text>
    </VStack>
  );
}
