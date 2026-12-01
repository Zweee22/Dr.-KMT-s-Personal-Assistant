/** Skeleton while a caregiver page loads: header line, title, three list rows. */
export default function Loading() {
  return <div className="pt-page">
    <div className="pt-wrap">
      <main className="pt-main" aria-busy="true" aria-label="Loading">
        <div className="pt-skel is-bar" />
        <div className="pt-skel is-title" />
        <div className="pt-list">{[0, 1, 2].map(row => <div key={row} className="pt-skel is-row" />)}</div>
      </main>
    </div>
  </div>;
}
