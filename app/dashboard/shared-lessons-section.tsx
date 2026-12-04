"use client";

import CourseLibrarySection from "./course-library-section";
import type { PrivateSharedLesson } from "./private-shares";

/** Plain elements and portal classes only (the navigation test reads this tree directly). */
export default function SharedLessonsSection({ profileId, privateShares, voiceEnabled = false }: {
  profileId?: string; voiceEnabled?: boolean;
  privateShares: PrivateSharedLesson[] | null;
}) {
  const matches = privateShares?.filter(item => !profileId || item.profileId === profileId);
  return <div className="pt-stack is-loose">
    <CourseLibrarySection sharedOnly profileId={profileId} voiceEnabled={voiceEnabled} />
    <section className="pt-panel pt-stack" aria-labelledby="private-shared-title">
      <h2 className="pt-h2" id="private-shared-title">Privately published lessons</h2>
      {!matches ? <p className="pt-notice is-error" role="alert">Could not load privately shared lessons.</p>
        : matches.length === 0 ? <p className="pt-meta">No privately published lessons shared.</p>
        : <ul className="pt-list">{matches.map(item => <li key={item.grant}>
          <a className="pt-list-item is-compact" href={`/courses/published/${item.courseId}`}>
            <span className="pt-avatar is-large" aria-hidden="true">{item.version}</span>
            <span className="pt-stack is-tight"><span className="pt-h3">{item.title}</span>
              <span className="pt-meta">{profileId ? `Edition ${item.version}` : `${item.person} · Edition ${item.version}`}</span></span>
            <span className="pt-meta" aria-hidden="true">Manage</span>
          </a></li>)}</ul>}
    </section>
  </div>;
}
