/** Original open oval, inspired by the supplied sketch. Transparent and scalable. */
export default function CompanionLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      {/* An intentionally irregular loop: the ends overlap without closing.
          It takes the surrounding text colour, so it works on teal and cream alike. */}
      <path
        d="M85 42 C71 36 53 28 34 28 C22 28 12 33 9 41 C6 48 8 57 15 63 C23 70 35 75 48 76 C63 78 79 76 87 70 C95 64 95 56 90 48 C84 37 73 28 59 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
