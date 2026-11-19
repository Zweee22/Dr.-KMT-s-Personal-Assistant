// Shared test helper: fakes for the design-system modules components import.
// Icons are decorative SVG; tests check behaviour and words, so the fake renders nothing.
export const iconsFake = { Icon: () => null };
export const uiDeps = { '@/app/ui/icons': iconsFake };
