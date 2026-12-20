import { useMemo, useState } from 'react';
import { HoloButton } from '../ui/Holo';
import { Icon } from '../ui/Icon';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useSfx } from '../../hooks/useSfx';
import { KNOWLEDGE_MAP } from '../../data/knowledge';
import type { KnowledgeId, Speaker, StoryContext, StoryNode } from '../../game/types';

const SPEAKER_META: Record<Speaker, { name: string; icon: string; iconClass: string; nameClass: string }> = {
  cell: {
    name: 'CELL-01',
    icon: 'cpu',
    iconClass: 'text-cyanx/85',
    nameClass: 'text-cyanx/90',
  },
  researcher: {
    name: '研究员',
    icon: 'user-check',
    iconClass: 'text-violetx',
    nameClass: 'text-[#cfc0ff]',
  },
  system: {
    name: '系统消息',
    icon: 'terminal',
    iconClass: 'text-frost/50',
    nameClass: 'text-frost/60',
  },
};

const REVEAL_LABEL: Partial<Record<StoryNode['kind'], string>> = {
  prologue: '继续',
  interaction: '继续',
  explore: '开始探索',
};

export function DialogueBox({
  node,
  ctx,
  typewriterEnabled,
  onOpenKnowledge,
  onAdvance,
  onRevealDecision,
  advancing,
}: {
  node: StoryNode;
  ctx: StoryContext;
  typewriterEnabled: boolean;
  onOpenKnowledge: (id: KnowledgeId) => void;
  onAdvance: () => void;
  onRevealDecision: () => void;
  advancing: boolean;
}): JSX.Element {
  const sfx = useSfx();
  const lines = useMemo(() => node.dialogue(ctx), [node.id]);
  const [lineIndex, setLineIndex] = useState(0);
  const safeIndex = Math.min(lineIndex, Math.max(0, lines.length - 1));
  const current = lines[safeIndex] ?? { speaker: 'cell' as Speaker, text: '' };
  const tw = useTypewriter(current.text, { enabled: typewriterEnabled, speedMs: 26, startDelayMs: 90 });

  const meta = SPEAKER_META[current.speaker];
  const hasMore = safeIndex < lines.length - 1;
  const isLast = !hasMore;
  const isAlert = current.tone === 'alert';
  const isFeedback = node.kind === 'feedback';
  const isDecisionKind = node.kind === 'prologue' || node.kind === 'interaction' || node.kind === 'explore';
  const revealLabel = REVEAL_LABEL[node.kind];

  const goNext = () => {
    if (!hasMore) return;
    setLineIndex(safeIndex + 1);
    sfx('advance');
  };

  const handleBodyClick = () => {
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    if (!tw.done) {
      tw.skip();
      return;
    }
    if (hasMore) goNext();
  };

  return (
    <div data-alert={isAlert} className="vn-dialogue px-4 py-4 sm:px-6 sm:py-5">
      <div className="flex items-center gap-2">
        <Icon name={meta.icon} className={`h-3.5 w-3.5 shrink-0 ${meta.iconClass}`} />
        <span className={`font-hud text-[12px] font-semibold tracking-[0.2em] ${meta.nameClass}`}>{meta.name}</span>
        {isAlert && <span className="ml-1 text-[10.5px] font-medium tracking-[0.12em] text-alertx/90">系统警报</span>}
      </div>

      <div
        onClick={handleBodyClick}
        className={`mt-3 min-h-[88px] sm:min-h-[128px] ${!tw.done || hasMore ? 'cursor-pointer' : ''}`}
        title={!tw.done ? '点击立即显示全文' : hasMore ? '点击继续' : undefined}
      >
        <p className="sr-only">{current.text}</p>
        <p
          aria-hidden="true"
          className={`whitespace-pre-wrap text-[15px] leading-[1.9] sm:text-[15.5px] sm:leading-[1.95] ${
            isAlert ? 'text-[#ffd3d7]' : 'text-frost/90'
          }`}
        >
          {tw.displayed}
          {!tw.done && (
            <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-blink bg-cyanx" />
          )}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          {node.knowledgeCards.slice(0, 2).map((kid) => {
            const k = KNOWLEDGE_MAP[kid];
            if (!k) return null;
            return (
              <button
                key={kid}
                type="button"
                onClick={() => {
                  sfx('open');
                  onOpenKnowledge(kid);
                }}
                className="inline-flex min-h-[32px] items-center gap-1.5 text-[11.5px] text-cyanx/70 transition-colors hover:text-cyanx"
                title={`查看知识卡：${k.title}`}
              >
                <Icon name="book-open" className="h-3 w-3" />
                {k.title}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {!tw.done && (
            <button
              type="button"
              onClick={tw.skip}
              className="inline-flex min-h-[36px] items-center gap-1.5 px-1.5 text-[12px] text-frost/55 transition-colors hover:text-cyanx"
            >
              <Icon name="eye" className="h-3.5 w-3.5" />
              显示全文
            </button>
          )}
          {tw.done && hasMore && (
            <HoloButton size="sm" variant="primary" iconRight="chevron-right" onClick={goNext}>
              继续
            </HoloButton>
          )}
          {tw.done && isLast && isFeedback && (
            <HoloButton
              size="sm"
              variant={isAlert ? 'danger' : 'primary'}
              iconRight="arrow-right"
              loading={advancing}
              onClick={onAdvance}
            >
              {node.primaryActionLabel ?? '继续'}
            </HoloButton>
          )}
          {tw.done && isLast && !isFeedback && isDecisionKind && revealLabel && (
            <HoloButton size="sm" variant="primary" iconRight="arrow-right" onClick={onRevealDecision}>
              {revealLabel}
            </HoloButton>
          )}
        </div>
      </div>
    </div>
  );
}
