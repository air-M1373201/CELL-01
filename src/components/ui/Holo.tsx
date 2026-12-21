import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from './Icon';

export function HoloPanel({
  children,
  className = '',
  strong = false,
  alert = false,
  brackets = false,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  strong?: boolean;
  alert?: boolean;
  brackets?: boolean;
  as?: 'div' | 'section' | 'article' | 'aside';
}): JSX.Element {
  const base = strong ? 'holo-panel-strong' : 'holo-panel';
  return (
    <Tag
      className={`${base} ${alert ? 'holo-panel-alert' : ''} ${brackets ? `corner-brackets ${alert ? 'corner-brackets-alert' : ''}` : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}

interface HoloButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  icon?: string;
  iconRight?: string;
  loading?: boolean;
}

export function HoloButton({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: HoloButtonProps): JSX.Element {
  const variantClass =
    variant === 'primary'
      ? 'btn-holo-primary'
      : variant === 'ghost'
        ? 'btn-holo-ghost'
        : variant === 'danger'
          ? 'btn-holo-danger'
          : '';
  const sizeClass = size === 'sm' ? 'btn-holo-sm' : '';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <button
      type={type}
      className={`btn-holo ${variantClass} ${sizeClass} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <Icon name="loader" className={`${iconSize} animate-spin`} />
      ) : icon ? (
        <Icon name={icon} className={iconSize} />
      ) : null}
      {children != null && <span>{children}</span>}
      {iconRight && <Icon name={iconRight} className={iconSize} />}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}): JSX.Element {
  return (
    <label className={`flex items-start justify-between gap-4 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-frost">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-frost/55">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked ? 'border-cyanx/70 bg-cyanx/30' : 'border-frost/25 bg-frost/10'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${
            checked ? 'left-[22px] bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.7)]' : 'left-0.5 bg-frost/60'
          }`}
          style={{ width: '18px', height: '18px' }}
        />
      </button>
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  kicker,
  children,
  footer,
  size = 'md',
  alert = false,
  hideClose = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  alert?: boolean;
  hideClose?: boolean;
}): JSX.Element | null {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const origin = document.activeElement;
    const focusables = () => Array.from(panel.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
    ) ?? []);
    (focusables()[0] ?? panel.current)?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !hideClose) close.current();
      if (event.key !== 'Tab') return;
      const buttons = focusables();
      const first = buttons[0] ?? panel.current;
      const last = buttons.at(-1) ?? panel.current;
      if (!panel.current?.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, [open, hideClose]);

  if (typeof document === 'undefined') return null;

  const maxW =
    size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : size === 'xl' ? 'max-w-5xl' : 'max-w-xl';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
            onClick={() => {
              if (!hideClose) onClose();
            }}
            aria-hidden="true"
          />
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border sm:max-h-[86dvh] sm:rounded-none sm:corner-brackets ${
              alert
                ? 'holo-panel-strong holo-panel-alert border-alertx/50'
                : 'holo-panel-strong border-cyanx/35'
            } ${maxW}`}
            initial={{ opacity: 0, y: 26, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-cyanx/15 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                {kicker && <div className={`hud-kicker ${alert ? 'text-alertx/80' : ''}`}>{kicker}</div>}
                <h2 className="mt-1 text-lg font-semibold tracking-wide text-frost sm:text-xl">{title}</h2>
              </div>
              {!hideClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-frost/20 text-frost/75 transition-colors hover:border-cyanx/60 hover:text-cyanx"
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">{children}</div>
            {footer && (
              <div className="border-t border-cyanx/15 bg-ink/40 px-5 py-3.5 sm:px-6">{footer}</div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function EmptyHint({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="rounded border border-dashed border-frost/15 bg-frost/[0.02] px-4 py-6 text-center text-sm text-frost/50">
      {children}
    </div>
  );
}
