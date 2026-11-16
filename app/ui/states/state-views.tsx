'use client';
import type { ReactNode } from 'react';
import { friendlyError, type ErrorCause } from '@/lib/friendly-error';

/**
 * Shared screen states (all screens): empty, loading skeleton, error, success, inline field error.
 * Plain semantic markup + `ui-*` classes from app/globals.css, so parent (large, calm) and
 * caregiver/admin screens look consistent. Text is passed in; built-in labels are English/Burmese.
 */
type Lang = 'en' | 'my';
type Action = { label: string; onClick: () => void };
const L = { en: { retry: 'Try again', loading: 'Loading…' }, my: { retry: 'ပြန်ကြိုးစားမယ်', loading: 'ဖွင့်နေပါသည်…' } };

/** 1. Empty: say why it's empty, then one next step. */
export function EmptyState({ title, reason, action, icon }: { title: string; reason: string; action?: Action; icon?: ReactNode }) {
  return <div className="ui-state ui-empty">
    {icon && <div className="ui-state-icon" aria-hidden="true">{icon}</div>}
    <p className="ui-state-title">{title}</p>
    <p className="ui-state-body">{reason}</p>
    {action && <button type="button" className="ui-button ui-button-primary" onClick={action.onClick}>{action.label}</button>}
  </div>;
}

/** 2. Loading: the shape of what's coming, not a spinner. */
export function Skeleton({ variant = 'list', rows = 3, label, language = 'en', decorative = false }: { variant?: 'list' | 'card' | 'bubbles' | 'step' | 'form'; rows?: number; label?: string; language?: Lang; /** Visual only, when the screen already announces loading in words. */ decorative?: boolean }) {
  const items = Array.from({ length: rows });
  return <div className="ui-skeleton" data-variant={variant} {...(decorative ? { 'aria-hidden': true } : { role: 'status', 'aria-busy': true })}>
    {!decorative && <span className="ui-sr-only">{label ?? L[language].loading}</span>}
    {variant === 'step' ? <><div className="ui-bone ui-bone-title" /><div className="ui-bone ui-bone-media" /><div className="ui-bone ui-bone-line" /><div className="ui-bone ui-bone-actions" /></>
      : variant === 'bubbles' ? items.map((_, i) => <div key={i} className={`ui-bone ui-bone-bubble${i % 2 ? ' ui-bone-bubble-own' : ''}`} />)
        : variant === 'card' ? items.map((_, i) => <div key={i} className="ui-bone ui-bone-card" />)
          : variant === 'form' ? items.map((_, i) => <div key={i} className="ui-bone-field"><div className="ui-bone ui-bone-label" /><div className="ui-bone ui-bone-input" /></div>)
            : items.map((_, i) => <div key={i} className="ui-bone-row"><div className="ui-bone ui-bone-avatar" /><div className="ui-bone ui-bone-line" /></div>)}
  </div>;
}

/** 3. Error: what went wrong, whose fault, how to fix — and a retry. */
export function ErrorState({ cause, language = 'en', title, fix, onRetry, retryLabel, extra }: { cause: ErrorCause; language?: Lang; title?: string; fix?: string; onRetry?: () => void; retryLabel?: string; extra?: ReactNode }) {
  const text = friendlyError(cause, language);
  return <div className="ui-state ui-error" role="alert" data-cause={cause}>
    <p className="ui-state-title">{title ?? text.title}</p>
    <p className="ui-state-body">{text.whose} {fix ?? text.fix}</p>
    <div className="ui-state-actions">
      {onRetry && <button type="button" className="ui-button ui-button-primary" onClick={onRetry}>{retryLabel ?? L[language].retry}</button>}
      {extra}
    </div>
  </div>;
}

/** 10. Success: confirm, reassure, then what happens next. */
export function SuccessPanel({ title, reassurance, next, actions = [] }: { title: string; reassurance: string; next?: string; actions?: Action[] }) {
  return <div className="ui-state ui-success" role="status">
    <p className="ui-state-title"><span aria-hidden="true">✓ </span>{title}</p>
    <p className="ui-state-body">{reassurance}</p>
    {next && <p className="ui-state-next">{next}</p>}
    {actions.length > 0 && <div className="ui-state-actions">{actions.map(action => <button key={action.label} type="button" className="ui-button" onClick={action.onClick}>{action.label}</button>)}</div>}
  </div>;
}

/** 9. Inline validation: the exact field, next to it, with how to fix it. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return <p id={id} className="ui-field-error" role="alert"><span aria-hidden="true">! </span>{message}</p>;
}
/** Props for an input that may be invalid: `<input {...fieldProps('name', errors.name)} />`. */
export function fieldProps(id: string, error?: string | null) {
  return { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined };
}
