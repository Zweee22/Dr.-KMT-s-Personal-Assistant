import type { LearnerLabels } from "@/lib/learner-copy";

export default function LearnerHome({ labels, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesTile = null, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesTile?: React.ReactNode; messagesBanner?: React.ReactNode;
  onExplore: () => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return <section data-learning-home className="learning-home" aria-labelledby="learning-home-title">
    {messagesBanner}
    <h2 id="learning-home-title" tabIndex={-1}>{labels.introduction}</h2>
    <div className="learning-actions">
      {showExplore && <button type="button" onClick={onExplore}><span aria-hidden="true" className="learning-action-icon">?</span><span><strong>{labels.explore}</strong></span><span aria-hidden="true">→</span></button>}
      {showGames && <button type="button" onClick={onGames}><span aria-hidden="true" className="learning-action-icon">♠</span><span><strong>{labels.games}</strong></span><span aria-hidden="true">→</span></button>}
      <button type="button" onClick={onHealth}><span aria-hidden="true" className="learning-action-icon">♡</span><span><strong>{labels.healthInformation}</strong></span><span aria-hidden="true">→</span></button>
      <button type="button" onClick={onHousehold}><span aria-hidden="true" className="learning-action-icon">⌂</span><span><strong>{labels.homeInformation}</strong></span><span aria-hidden="true">→</span></button>
      {messagesTile}
    </div>
  </section>;
}
