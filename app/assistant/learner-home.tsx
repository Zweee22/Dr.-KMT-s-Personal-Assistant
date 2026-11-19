import type { LearnerLabels } from "@/lib/learner-copy";
import Icon, { type IconName } from "@/app/ui/icons";

function Tile({ tone, icon, label, onClick }: { tone: "teal" | "amber" | "rose" | "sky"; icon: IconName; label: string; onClick: () => void }) {
  return <button type="button" data-tone={tone} onClick={onClick}>
    <span aria-hidden="true" className="learning-action-icon"><Icon name={icon} size={28} /></span>
    <span><strong>{label}</strong></span>
    <span aria-hidden="true" className="learning-action-arrow"><Icon name="chevronRight" size={24} /></span>
  </button>;
}

export default function LearnerHome({ labels, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return <section data-learning-home className="learning-home" aria-labelledby="learning-home-title">
    {messagesBanner}
    <h2 id="learning-home-title" tabIndex={-1}>{labels.introduction}</h2>
    <div className="learning-actions">
      {showExplore && <Tile tone="teal" icon="compass" label={labels.explore} onClick={onExplore} />}
      {showGames && <Tile tone="amber" icon="cards" label={labels.games} onClick={onGames} />}
      <Tile tone="rose" icon="heart" label={labels.healthInformation} onClick={onHealth} />
      <Tile tone="sky" icon="home" label={labels.homeInformation} onClick={onHousehold} />
      {messagesTile}
    </div>
  </section>;
}
