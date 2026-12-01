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
  // Portal kit and line art (DESIGN.md): frames are plain element names so tree walks reach their children.
  '@/app/ui/portal/kit': { LearnerEntry: 'learner-entry', PortalPage: 'portal-page', PortalGate: 'portal-gate', Brand: 'brand', Notice: 'notice', Empty: 'empty', Strip: 'strip', Confirm: 'confirm', Btn: 'btn', TextField: 'text-field', TextAreaField: 'text-area-field', SelectField: 'select-field', Checkbox: 'checkbox' },
  '@/app/ui/portal/line-art': new Proxy({}, { get: (_, key) => key === 'topicSlug' ? (topic => String(topic).toLowerCase().replaceAll(' ', '-')) : key === '__esModule' ? false : String(key) }),
  // The companion shell is a plain element: tests read its props (title, back, onSelect, onAsk) and walk its children.
  './companion-shell': { default: 'companion-shell' },
  // The parent's chat is its own component (tested in tests/learner-chat.test.mjs); the client tests read its props.
  './learner-chat': { default: 'learner-chat' },
};
