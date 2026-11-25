// Shared test helper: fakes for the design-system modules components import.
// Icons and frames are presentational; tests check behaviour and words. Element types are
// plain strings so tree-walking tests still reach the children (and the real form controls).
const Icon = () => null;
export const iconsFake = { __esModule: true, default: Icon, Icon };
export const uiDeps = {
  '@/app/ui/icons': iconsFake,
  '@/app/ui/entry-page': { default: props => props.children },
  '../admin-page': { default: props => props.children },
  './admin-page': { default: props => props.children },
  '@/app/ui/password-field': { default: 'password-field' },
  '@/app/ui/parent-page': { default: props => props.children },
  '@/app/ui/parent-theme': { default: props => props.children },
  '@/app/companion-logo': { default: 'companion-logo' },
  // The companion shell is a plain element: tests read its props (title, back, onSelect, onAsk) and walk its children.
  './companion-shell': { default: 'companion-shell' },
  // The parent's chat is its own component (tested in tests/learner-chat.test.mjs); the client tests read its props.
  './learner-chat': { default: 'learner-chat' },
};
