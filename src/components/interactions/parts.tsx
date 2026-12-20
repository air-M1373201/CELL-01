import { useCallback, useState, type ReactNode } from 'react';
import { Icon } from '../ui/Icon';
import { HoloButton } from '../ui/Holo';
import type { QuestionDef } from '../../game/types';

export function InteractionFrame({
  question,
  children,
  footer,
  extraHeader,
  compact = false,
}: {
  question: QuestionDef;
  children: ReactNode;
  footer: ReactNode;
  extraHeader?: ReactNode;
  compact?: boolean;
}): JSX.Element {
  return (
    <div className="flex min-h-0 flex-col">
      <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${compact ? 'mb-1.5' : 'mb-2'}`}>
        <span className="hud-kicker">
          Q{String(question.number).padStart(2, '0')} / 17 · {question.title}
        </span>
        {extraHeader}
      </div>
      <p className="text-[13px] font-medium leading-relaxed text-frost sm:text-sm">{question.prompt}</p>
      <div className={compact ? 'mt-2' : 'mt-2.5'}>{children}</div>
      <div className="mt-3">{footer}</div>
    </div>
  );
}

export function ConfirmBar({
  hint,
  label = '确认选择',
  onClick,
  disabled = false,
  loading = false,
  icon = 'check',
  variant = 'primary',
  secondary,
}: {
  hint?: ReactNode;
  label?: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  secondary?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-h-[16px] flex-1 text-[11px] leading-snug text-frost/50">{hint}</div>
      <div className="flex w-full shrink-0 gap-2 sm:w-auto">
        {secondary}
        <HoloButton
          variant={variant}
          icon={icon}
          loading={loading}
          disabled={disabled}
          onClick={onClick}
          className="w-full sm:w-auto"
        >
          {label}
        </HoloButton>
      </div>
    </div>
  );
}

export function SelectableCard({
  selected,
  onClick,
  title,
  description,
  icon,
  tag,
  badge,
  disabled = false,
  className = '',
}: {
  selected: boolean;
  onClick: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: string;
  tag?: string;
  badge?: ReactNode;
  disabled?: boolean;
  className?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      data-selected={selected}
      className={`option-card ${className}`}
    >
      <span className="flex items-start gap-2.5">
        {icon && (
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border ${
              selected ? 'border-cyanx/70 bg-cyanx/15 text-cyanx' : 'border-frost/15 bg-frost/[0.03] text-frost/65'
            }`}
          >
            <Icon name={icon} className="h-3.5 w-3.5" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            {tag && (
              <span
                className={`hud-number inline-flex h-4 min-w-[18px] items-center justify-center border px-1 text-[10px] ${
                  selected ? 'border-cyanx/70 text-cyanx' : 'border-frost/20 text-frost/50'
                }`}
              >
                {tag}
              </span>
            )}
            <span className="text-[13px] font-medium leading-snug text-frost">{title}</span>
            {badge}
          </span>
          {description && <span className="mt-0.5 block text-[11.5px] leading-snug text-frost/60">{description}</span>}
        </span>
        <span
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
            selected ? 'border-cyanx bg-cyanx text-ink' : 'border-frost/25'
          }`}
          aria-hidden="true"
        >
          {selected && <Icon name="check" className="h-2.5 w-2.5" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}

export function useSubmitGuard(): {
  guard: (fn: () => Promise<unknown>) => Promise<void>;
  submitting: boolean;
  error: string | null;
} {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useCallback(
    async (fn: () => Promise<unknown>) => {
      if (submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        await fn();
      } catch (err) {
        setError(err instanceof Error ? err.message : '操作未完成，请重试。');
        setSubmitting(false);
      }
    },
    [submitting],
  );
  return { guard, submitting, error };
}
