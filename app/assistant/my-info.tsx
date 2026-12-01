"use client";

import Link from "next/link";
import type { LearnerLabels } from "@/lib/learner-copy";
import { ChevronRight, HeartGlyph, HouseGlyph, PillGlyph } from "@/app/ui/portal/line-art";
import { Tile } from "./learner-home";

/** "My info": the reference places (health, home, medicines) grouped behind one tab, as large rows. */
export default function MyInfo({ labels, onHealth, onHousehold, showMedications }: {
  labels: LearnerLabels; onHealth: () => void; onHousehold: () => void; showMedications: boolean;
}) {
  return (
    <section className="pt-stack is-loose pt-reference" aria-labelledby="my-info-title" data-my-info>
      <div className="pt-stack is-tight">
        <h2 className="pt-h1" id="my-info-title" tabIndex={-1}>{labels.myInfo}</h2>
        <p className="pt-lede">{labels.myInfoDetail}</p>
      </div>
      <div className="pt-tiles is-single">
        <Tile icon={HeartGlyph} label={labels.healthInformation} description={labels.healthInformationDetail} onClick={onHealth} />
        <Tile icon={HouseGlyph} label={labels.homeInformation} description={labels.homeInformationDetail} onClick={onHousehold} />
        {showMedications && <Link href="/companion/medications" className="pt-tile">
          <span className="pt-tile-icon" aria-hidden="true"><PillGlyph /></span>
          <span className="pt-tile-title">{labels.medications}</span>
          <ChevronRight className="pt-tile-chevron" />
        </Link>}
      </div>
    </section>
  );
}
