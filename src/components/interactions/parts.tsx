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
      <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${compact ? 'mb-1' : 'mb-1.5'}`}>
        <span className="text-[11.5px] font-medium tracking-[0.14em] text-cyanx/75">{question.title}</span>
        {extraHeader}
      </div>
      <p className="text-[16px] font-semibold leading-relaxed text-frost sm:text-[17px]">{question.prompt}</p>
      <div className={compact ? 'mt-2.5' : 'mt-3'}>{children}</div>
      <div className="mt-4">{footer}</div>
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
    <div className="flex flex-col gap-3">
      <div className="min-h-[16px] text-[11.5px] leading-relaxed text-frost/45">{hint}</div>
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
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
          <Icon
            name={icon}
            className={`mt-[3px] h-[18px] w-[18px] shrink-0 transition-colors ${
              selected ? 'text-cyanx' : 'text-frost/45'
            }`}
          />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {tag && (
              <span className={`hud-number text-[11px] ${selected ? 'text-cyanx/80' : 'text-frost/40'}`}>{tag}</span>
            )}
            <span className="text-[14px] font-medium leading-snug text-frost">{title}</span>
            {badge}
          </span>
          {description && <span className="mt-1 block text-[12px] leading-relaxed text-frost/55">{description}</span>}
        </span>
        <span
          className={`mt-[3px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
            selected ? 'border-cyanx bg-cyanx text-ink' : 'border-frost/25'
          }`}
          aria-hidden="true"
        >
          {selected && <Icon name="check" className="h-3 w-3" strokeWidth={3} />}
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
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );
  return { guard, submitting, error };
}
