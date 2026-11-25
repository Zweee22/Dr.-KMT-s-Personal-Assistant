import { Compass, Heart, House, Layers, type LucideIcon } from "lucide-react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearnerLabels } from "@/lib/learner-copy";

/** One large, thumb-sized tile of the parent home screen: a clear icon, one label, and a chevron. */
function Tile({ icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <ClickableCard label={label} onClick={onClick} padding={5}>
      <HStack gap={4} vAlign="center">
        <Icon icon={icon} size="lg" color="accent" />
        <Text type="large" weight="bold">{label}</Text>
        <Icon icon="chevronRight" color="secondary" />
      </HStack>
    </ClickableCard>
  );
}

export default function LearnerHome({ labels, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return (
    <VStack gap={5} data-learning-home aria-labelledby="learning-home-title" as="section">
      {messagesBanner}
      <Heading level={2} id="learning-home-title" tabIndex={-1}>{labels.introduction}</Heading>
      <Grid columns={{ minWidth: 280 }} gap={4}>
        {showExplore && <Tile icon={Compass} label={labels.explore} onClick={onExplore} />}
        {showGames && <Tile icon={Layers} label={labels.games} onClick={onGames} />}
        <Tile icon={Heart} label={labels.healthInformation} onClick={onHealth} />
        <Tile icon={House} label={labels.homeInformation} onClick={onHousehold} />
        {messagesTile}
      </Grid>
    </VStack>
  );
}
