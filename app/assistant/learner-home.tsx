import { Compass, Heart, Layers, Sofa, type LucideIcon } from "lucide-react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearnerLabels } from "@/lib/learner-copy";

/** One large, thumb-sized tile of the parent home screen: icon, bold label, one-line description, chevron at the end. */
function Tile({ icon, label, description, onClick }: { icon: LucideIcon; label: string; description: string; onClick: () => void }) {
  return (
    <ClickableCard label={label} onClick={onClick} padding={5} height="100%">
      <HStack gap={4} vAlign="center" hAlign="between" height="100%">
        <HStack gap={4} vAlign="center">
          <Icon icon={icon} size="lg" color="accent" className="lg:size-14" />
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

export default function LearnerHome({ labels, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return (
    <VStack gap={5} data-learning-home aria-labelledby="learning-home-title" as="section">
      {messagesBanner}
      <Heading level={2} id="learning-home-title" tabIndex={-1}>{labels.introduction}</Heading>
      <Grid columns={{ minWidth: 300, max: 3 }} gap={4}>
        {showExplore && <Tile icon={Compass} label={labels.explore} description={labels.exploreDetail} onClick={onExplore} />}
        {showGames && <Tile icon={Layers} label={labels.games} description={labels.exploreGamesDetail} onClick={onGames} />}
        <Tile icon={Heart} label={labels.healthInformation} description={labels.healthInformationDetail} onClick={onHealth} />
        <Tile icon={Sofa} label={labels.homeInformation} description={labels.homeInformationDetail} onClick={onHousehold} />
        {messagesTile}
      </Grid>
    </VStack>
  );
}
