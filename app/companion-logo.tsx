/** Original hand-drawn mark. Decorative beside the visible Care Companion name. */
export default function CompanionLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="49" fill="#f7f1e6" />
      <g fill="none" stroke="#254b3d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* The upper hand reaches down, gently resting around the other palm. */}
        <path d="M73 24 61 35c-3 3-6 4-10 5l-10 3c-4 1-5 5-2 7 2 2 5 1 8 0l8-2" />
        <path d="m83 38-12 12c-2 2-3 6-5 9l-6 8c-2 3-6 2-6-1" />
        {/* The lower hand cups the first, with relaxed fingers following the clasp. */}
        <path d="m17 62 12-11c3-3 6-4 9-3l8 4c3 2 5 5 8 6l8 2" />
        <path d="m27 77 11-10c4 1 8 3 12 3 3 0 6-1 8-3" />
        <path d="m38 56 11 7c4 2 7 3 11 3" />
        <path d="m35 62 9 5" />
      </g>
    </svg>
  );
}
