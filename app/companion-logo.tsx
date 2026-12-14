/** The Slow Tech snail (public/brand/snail.png, 256×184) in a square box, so every existing icon slot keeps its size. */
export default function CompanionLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <image href="/brand/snail.png" x="0" y="36" width="256" height="184" />
    </svg>
  );
}
