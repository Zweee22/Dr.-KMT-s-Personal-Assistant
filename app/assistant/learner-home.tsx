import type { LearnerLabels } from "@/lib/learner-copy";

export default function LearnerHome({ name, labels, onExplore, onHealth, onHousehold }: {
  name: string; labels: LearnerLabels;
  onExplore: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return <section data-learning-home className="learning-home" aria-labelledby="learning-home-title">
    <p className="learning-eyebrow">{labels.hello}, {name}!</p>
    <h2 id="learning-home-title" tabIndex={-1}>{labels.introduction}</h2>
    <div className="learning-actions">
      <button type="button" onClick={onExplore}><span aria-hidden="true" className="learning-action-icon">♠</span><span><strong>{labels.exploreGames}</strong></span><span aria-hidden="true">→</span></button>
      <button type="button" onClick={onHealth}><span aria-hidden="true" className="learning-action-icon">♡</span><span><strong>{labels.healthInformation}</strong></span><span aria-hidden="true">→</span></button>
      <button type="button" onClick={onHousehold}><span aria-hidden="true" className="learning-action-icon">⌂</span><span><strong>{labels.homeInformation}</strong></span><span aria-hidden="true">→</span></button>
    </div>
  </section>;
}
