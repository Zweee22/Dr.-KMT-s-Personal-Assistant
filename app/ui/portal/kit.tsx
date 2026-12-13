import Link from "next/link";
import { AlertGlyph, CheckGlyph, InfoGlyph } from "./line-art";

type Variant = "primary" | "soft" | "ghost" | "light" | "on-dark" | "danger";

/** One button for links and actions. 52px tall; disabled links render as inert buttons. */
export function Btn({ label, href, onClick, type = "button", variant = "primary", disabled = false, block = false, icon }: {
  label: string; href?: string; onClick?: () => void; type?: "button" | "submit";
  variant?: Variant; disabled?: boolean; block?: boolean; icon?: React.ReactNode;
}) {
  const className = `pt-btn is-${variant}${block ? " is-block" : ""}`;
  if (href && !disabled) return <Link href={href} className={className}>{icon}{label}</Link>;
  return <button type={type} className={className} disabled={disabled} onClick={onClick}>{icon}{label}</button>;
}

/** Deterministic id (same on server and client). Pass `id` when one label repeats on a page. */
function fieldId(label: string) { return `pt-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`; }

type FieldBase = { label: string; hint?: string; error?: string; optional?: boolean; disabled?: boolean; id?: string };

function FieldFrame({ id, label, hint, error, optional, children }: FieldBase & { id: string; children: React.ReactNode }) {
  return <div className={`pt-field${error ? " has-error" : ""}`}>
    <label className="pt-label" htmlFor={id}>{label}{optional && <span className="pt-optional"> (optional)</span>}</label>
    {children}
    {hint && <p className="pt-hint" id={`${id}-hint`}>{hint}</p>}
    {error && <p className="pt-error-text" id={`${id}-error`}>{error}</p>}
  </div>;
}

function describedBy(id: string, hint?: string, error?: string) {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}

export function TextField({ value, onChange, type = "text", maxLength, placeholder, readOnly, required, max, min, list, autoComplete, ...base }: FieldBase & {
  value: string; onChange?: (value: string) => void; type?: "text" | "search" | "date" | "time" | "email" | "tel" | "number" | "url";
  maxLength?: number; placeholder?: string; readOnly?: boolean; required?: boolean; max?: string; min?: string; list?: string; autoComplete?: string;
}) {
  const id = base.id ?? fieldId(base.label);
  return <FieldFrame {...base} id={id}>
    <input id={id} className="pt-input" type={type} value={value} maxLength={maxLength} placeholder={placeholder}
      readOnly={readOnly} required={required} aria-required={required || undefined} max={max} min={min} list={list} autoComplete={autoComplete} disabled={base.disabled} aria-invalid={!!base.error || undefined} aria-describedby={describedBy(id, base.hint, base.error)}
      onChange={event => onChange?.(event.target.value)} />
  </FieldFrame>;
}

export function TextAreaField({ value, onChange, maxLength, rows = 4, autoFocus, required, ...base }: FieldBase & {
  value: string; onChange: (value: string) => void; maxLength?: number; rows?: number; autoFocus?: boolean; required?: boolean;
}) {
  const id = base.id ?? fieldId(base.label);
  return <FieldFrame {...base} id={id}>
    <textarea id={id} className="pt-textarea" value={value} maxLength={maxLength} rows={rows} disabled={base.disabled} autoFocus={autoFocus} required={required} aria-required={required || undefined}
      aria-invalid={!!base.error || undefined} aria-describedby={describedBy(id, base.hint, base.error)}
      onChange={event => onChange(event.target.value)} />
  </FieldFrame>;
}

export function SelectField({ value, onChange, options, ...base }: FieldBase & {
  value: string; onChange: (value: string) => void; options: { value: string; label: string }[];
}) {
  const id = base.id ?? fieldId(base.label);
  return <FieldFrame {...base} id={id}>
    <select id={id} className="pt-select" value={value} disabled={base.disabled}
      aria-invalid={!!base.error || undefined} aria-describedby={describedBy(id, base.hint, base.error)}
      onChange={event => onChange(event.target.value)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </FieldFrame>;
}

export function Checkbox({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <label className="pt-check">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />
    <span>{label}</span>
  </label>;
}

/** Status line. `tone="error"` is announced assertively, the others politely. */
export function Notice({ tone = "info", title, children }: { tone?: "info" | "error" | "ok"; title: string; children?: React.ReactNode }) {
  const Glyph = tone === "error" ? AlertGlyph : tone === "ok" ? CheckGlyph : InfoGlyph;
  return <div className={`pt-notice is-${tone}`} role={tone === "error" ? "alert" : "status"}>
    <Glyph />
    <div><p>{title}</p>{children && <div className="pt-meta">{children}</div>}</div>
  </div>;
}

export function Empty({ art, title, children, actions, headingLevel = 2 }: {
  art: React.ReactNode; title: string; children?: React.ReactNode; actions?: React.ReactNode; headingLevel?: 2 | 3;
}) {
  const Heading = `h${headingLevel}` as const;
  return <div className="pt-empty">
    {art}
    <Heading className="pt-h2">{title}</Heading>
    {children && <p className="pt-lede">{children}</p>}
    {actions && <div className="pt-row">{actions}</div>}
  </div>;
}

/** The signature: one segment per checkpoint, filled when done. Never shows progress the app doesn't track. */
export function Strip({ total, done = 0, label }: { total: number; done?: number; label?: string }) {
  const count = Math.max(0, Math.min(total, 12));
  return <div className="pt-strip" role="img" aria-label={label ?? `${total} checkpoint${total === 1 ? "" : "s"}${done ? `, ${done} done` : ""}`}>
    {Array.from({ length: count }, (_, index) => <i key={index} className={index < done ? "is-done" : undefined} />)}
  </div>;
}

/** Confirmation dialog: rendered only while open, focus starts on the safe choice. */
export function Confirm({ open, title, description, actionLabel, danger = false, onConfirm, onCancel }: {
  open: boolean; title: string; description: string; actionLabel: string; danger?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  if (!open) return null;
  return <dialog open className="pt-dialog" aria-modal="true" aria-labelledby="pt-confirm-title"
    onKeyDown={event => { if (event.key === "Escape") onCancel(); }}>
    <div className="pt-dialog-card">
      <h2 className="pt-h2" id="pt-confirm-title">{title}</h2>
      <p className="pt-text">{description}</p>
      <div className="pt-row">
        <button type="button" className="pt-btn is-ghost" autoFocus onClick={onCancel}>Cancel</button>
        <button type="button" className={`pt-btn ${danger ? "is-danger" : "is-primary"}`} onClick={onConfirm}>{actionLabel}</button>
      </div>
    </div>
  </dialog>;
}

/** Bottom sheet (centred dialog on laptops), without hooks: a child takes focus with autoFocus, Tab cycles
 *  inside, Escape and the backdrop call onClose. Render it only while open. */
export function Sheet({ label, onClose, children, ...data }: { label: string; onClose: () => void; children: React.ReactNode } & { [key: `data-${string}`]: string | boolean | undefined }) {
  function keys(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); return; } // only the top sheet
    if (event.key !== "Tab") return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])")];
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  return <div className="pt-sheet-wrap">
    <div className="pt-sheet-backdrop" onClick={onClose} aria-hidden="true" />
    <div className="pt-sheet" role="dialog" aria-modal="true" aria-label={label} onKeyDown={keys} {...data}>
      <span className="pt-sheet-grip" aria-hidden="true" />
      {children}
    </div>
  </div>;
}

export function Brand({ href = "/" }: { href?: string }) {
  return <Link href={href} className="pt-brand"><Wordmark /></Link>;
}

/** The "slow tech" wordmark with the snail as the "o" (public/brand/slow-tech.png, 871×144). */
export function Wordmark({ alt = "Slow Tech" }: { alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a tiny static logo; next/image adds nothing here
  return <img className="pt-wordmark" src="/brand/slow-tech.png" alt={alt} width={871} height={144} />;
}

/** Page frame for every portal screen: off-white ground, header slot, main column. */
export function PortalPage({ header, children, narrow = false, learner = false }: { header: React.ReactNode; children: React.ReactNode; narrow?: boolean; /** Parent (learner) scale. */ learner?: boolean }) {
  return <div className={`pt-page${learner ? " is-learner" : ""}`}>
    <div className="pt-wrap">
      {header}
      {/* Narrow pages keep the full-width header; only the reading column narrows. */}
      <main className={`pt-main pt-enter${narrow ? " is-narrow" : ""}`}>{children}</main>
    </div>
  </div>;
}

/** Header for visitors who are not signed-in caregivers (public lesson links). */
export function PublicHeader() {
  return <header className="pt-header">
    <Brand />
    <div className="pt-header-end"><Btn href="/login" label="Caregiver log in" variant="ghost" /></div>
  </header>;
}

/** Sign-in gate for caregiver-only pages: one centred snapshot, one next step. */
export function PortalGate({ title, children, href }: { title: string; children: React.ReactNode; href: string }) {
  return <div className="pt-page">
    <main className="pt-gate">
      <Brand />
      <section className="pt-panel pt-stack" aria-labelledby="gate-title">
        <h1 className="pt-h2" id="gate-title">{title}</h1>
        <p className="pt-text">{children}</p>
        <Btn href={href} label="Sign in" block />
      </section>
    </main>
  </div>;
}

/** Entry screens for learners (pairing, PIN): learner scale, brand above one centred panel. */
export function LearnerEntry({ children }: { children: React.ReactNode }) {
  return <div className="pt-page is-learner">
    <main className="pt-gate">
      <Brand />
      <section className="pt-panel pt-stack">{children}</section>
    </main>
  </div>;
}
