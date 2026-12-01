import Link from "next/link";
import CaregiverHeader from "./ui/caregiver-header";
import DraftStart from "./courses/draft-start";
import { PortalPage } from "./ui/portal/kit";
import { CarArt, MapsArt, TogetherArt, TranslateArt } from "./ui/portal/line-art";

const sampleCourses = [
  { title: "Using Google Translate", topic: "google-translate", Art: TranslateArt, steps: 5 },
  { title: "Using Google Maps", topic: "google-maps", Art: MapsArt, steps: 6 },
  { title: "Booking a Grab ride", topic: "grab", Art: CarArt, steps: 7 },
];

export default function LearningHome({ signedIn, approved, administrator, children }: {
  signedIn: boolean;
  approved: boolean;
  administrator: boolean;
  children: React.ReactNode;
}) {
  return <PortalPage header={<CaregiverHeader active="explore" signedIn={signedIn} approved={approved} administrator={administrator} />}>
    <section className="pt-stack" aria-labelledby="home-title">
      <h1 className="pt-h1" id="home-title">Learn something new together</h1>
      <p className="pt-lede">Short lessons for everyday phone skills. Each one is a few Yes/No checkpoints: Yes moves you on, No brings help.</p>
    </section>

    {approved && <section className="pt-panel is-tint" aria-labelledby="make-title">
      <div className="pt-between">
        <div className="pt-make">
          <TogetherArt />
          <div className="pt-stack is-tight">
            <h2 className="pt-h2" id="make-title">Make a lesson for someone you care for</h2>
            <p className="pt-text">Describe what they need to learn. AI drafts the checkpoints, you review every one, and it stays private until you share it.</p>
          </div>
        </div>
        <div className="pt-row">
          <DraftStart />
          <Link href="/dashboard?library=1" className="pt-btn is-ghost">Browse caregiver lesson catalogue</Link>
        </div>
      </div>
    </section>}


    <section className="pt-stack" aria-labelledby="featured-lessons">
      <div className="pt-stack is-tight">
        <h2 className="pt-h2" id="featured-lessons">Lesson ideas</h2>
        <p className="pt-meta">Examples of the kind of lessons you can make. They aren’t available to open.</p>
      </div>
      <div className="pt-grid">
        {sampleCourses.map(({ title, topic, Art, steps }) => <article key={title} className="pt-card is-snapshot" aria-label={`${title}, example`}>
          <div className="pt-pic" data-topic={topic}><Art /></div>
          <h3 className="pt-h3">{title}</h3>
          <p className="pt-meta">Example · {steps} checkpoints</p>
          <span className="pt-tag is-muted">Example</span>
        </article>)}
      </div>
    </section>

    {children}

  </PortalPage>;
}
