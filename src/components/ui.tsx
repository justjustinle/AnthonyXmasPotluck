import { ArrowRight, X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Sprig } from './Ornaments';

/** Bottom sheet on phones, centred panel on larger screens. Paper, hairline, no chrome. */
export function Sheet({
  open,
  onClose,
  title,
  kicker,
  children,
  printable,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  children: ReactNode;
  printable?: boolean;
  wide?: boolean;
  /** @deprecated icons are no longer shown in sheet headers */
  icon?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key === 'Tab' && panel.current) {
        const els = panel.current.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])',
        );
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => panel.current?.focus());
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-8 ${printable ? 'print-sheet' : ''}`}>
      <div className="fade-in absolute inset-0 bg-ink/35" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`sheet-in relative flex max-h-[94dvh] w-full flex-col overflow-hidden border-t border-rule bg-paper shadow-[0_-20px_60px_-30px_rgba(35,31,32,0.45)] outline-none sm:rounded-sm sm:border ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'
        }`}
      >
        <div className="sheet-head flex items-start gap-4 px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
          <div className="min-w-0 flex-1">
            {kicker && <p className="smallcaps mb-1.5 text-brass">{kicker}</p>}
            <h2 id={titleId} className="font-display text-[1.9rem] leading-[1.05] font-medium text-ink">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mt-1 -mr-3 grid size-11 shrink-0 place-items-center text-ink-soft transition-colors hover:text-wine"
            aria-label="Close"
          >
            <X className="size-5" strokeWidth={1.5} />
          </button>
        </div>
        <div className="sheet-scroll overflow-y-auto overscroll-contain px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:px-8">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  count,
  max,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  count?: number;
  max?: number;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="mb-7">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="smallcaps text-ink-soft">
          {label}
          {hint && <span className="ml-2 font-medium tracking-normal text-ink-faint normal-case">{hint}</span>}
        </label>
        {max != null && count != null && count > max * 0.7 && (
          <span className={`text-xs tabular-nums ${count > max ? 'text-wine' : 'text-ink-faint'}`}>
            {count}/{max}
          </span>
        )}
      </div>
      {children}
      {error && (
        <p role="alert" className="mt-2 text-sm text-wine">
          {error}
        </p>
      )}
    </div>
  );
}

/** Underline-only input: razor-thin rule that warms to brass on focus. */
export const inputClass =
  'block w-full min-h-11 rounded-none border-0 border-b border-rule bg-transparent px-0 py-2 text-base text-ink placeholder:text-ink-faint transition-colors duration-300 focus:border-brass focus:outline-none focus:ring-0';

export function Button({
  variant = 'primary',
  arrow,
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'link' | 'danger';
  arrow?: boolean;
}) {
  const styles = {
    primary:
      'min-h-12 rounded-sm bg-wine-btn px-6 text-on-wine hover:bg-wine-btn-hover tracking-[0.06em] text-[0.8125rem] uppercase font-semibold',
    secondary:
      'min-h-12 rounded-sm border border-rule px-6 text-ink hover:border-ink tracking-[0.06em] text-[0.8125rem] uppercase font-semibold',
    link: 'min-h-11 px-0 text-ink underline decoration-rule decoration-1 underline-offset-[6px] hover:decoration-wine hover:text-wine text-[0.9375rem]',
    danger: 'min-h-11 px-0 text-wine underline decoration-wine/30 underline-offset-[6px] hover:decoration-wine text-[0.9375rem]',
  }[variant];
  return (
    <button
      type="button"
      {...props}
      className={`group inline-flex items-center justify-center gap-3 transition-colors duration-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
      {arrow && (
        <ArrowRight
          className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
          strokeWidth={1.75}
          aria-hidden
        />
      )}
    </button>
  );
}

/** A page section: no box, just breathing room and a hairline above. */
export function Section({
  id,
  numeral,
  title,
  aside,
  children,
  className = '',
}: {
  id?: string;
  numeral?: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-6 ${className}`}>
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <h2 className="font-display text-[2.1rem] leading-none font-medium text-balance text-ink sm:text-[2.6rem]">
          {numeral && <span className="mr-3 align-[0.35em] text-base font-normal text-brass not-italic">{numeral}</span>}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Ornamental divider: hairline, sprig, hairline. */
export function Divider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-5 text-rule ${className}`} aria-hidden>
      <span className="h-px flex-1 bg-rule" />
      <Sprig className="h-5 w-16 text-pine" />
      <span className="h-px flex-1 bg-rule" />
    </div>
  );
}

/** Square hairline checkbox-style toggle used for dietary tags and filters. */
export function Toggle({
  checked,
  onClick,
  children,
  tone = 'ink',
  role = 'checkbox',
}: {
  checked: boolean;
  onClick: () => void;
  children: ReactNode;
  tone?: 'ink' | 'wine';
  role?: 'checkbox' | 'radio';
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={checked}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2.5 text-[0.9375rem] transition-colors ${
        checked ? (tone === 'wine' ? 'text-wine' : 'text-ink') : 'text-ink-soft hover:text-ink'
      }`}
    >
      <span
        aria-hidden
        className={`grid size-4 place-items-center border transition-colors ${
          checked ? (tone === 'wine' ? 'border-wine bg-wine' : 'border-ink bg-ink') : 'border-rule'
        }`}
      >
        {checked && (
          <svg viewBox="0 0 12 12" className="size-2.5 text-paper" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M2.5 6.2 5 8.5l4.5-5" />
          </svg>
        )}
      </span>
      {children}
    </button>
  );
}
