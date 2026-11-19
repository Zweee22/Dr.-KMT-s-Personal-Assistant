// Shared test helper: fakes for the design-system modules components import.
// Icons and frames are presentational; tests check behaviour and words. Element types are
// plain strings so tree-walking tests still reach the children (and the real form controls).
const Icon = () => null;
export const iconsFake = { __esModule: true, default: Icon, Icon };
export const uiDeps = {
  '@/app/ui/icons': iconsFake,
  '@/app/ui/auth-shell': { default: 'auth-shell' },
  '@/app/ui/password-input': { default: 'password-input' },
  '@/app/companion-logo': { default: 'companion-logo' },
};
