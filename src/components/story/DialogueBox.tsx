import { useMemo, useState } from 'react';
import { HoloButton, HoloPanel } from '../ui/Holo';
import { Icon } from '../ui/Icon';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useSfx } from '../../hooks/useSfx';
import { KNOWLEDGE_MAP } from '../../data/knowledge';
import type { KnowledgeId, Speaker, StoryContext, StoryNode } from '../../game/types';

const SPEAKER_META: Record<Speaker, { name: string; icon: string; chipClass: string; nameClass: string }> = {
  cell: {
    name: 'CELL-01',
    icon: 'cpu',
    chipClass: 'border-cyanx/45 bg-cyanx/10 text-cyanx',
    nameClass: 'text-cyanx/90',
  },
  researcher: {
    name: '研究员',
    icon: 'user-check',
    chipClass: 'border-violetx/45 bg-violetx/10 text-[#cfc0ff]',
    nameClass: 'text-[#cfc0ff]',
  },
  system: {
    name: '系统消息',
    icon: 'terminal',
    chipClass: 'border-frost/20 bg-frost/[0.05] text-frost/70',
    nameClass: 'text-frost/65',
  },
};

function hintForKind(kind: StoryNode['kind']): string {
  switch (kind) {
    case 'prologue':
      return '请阅读说明后，在下方选择是否建立连接。';
    case 'interaction':
      return '请在下方操作面板中作答。';
    case 'explore':
      return '可在下方查看虚拟细胞并启动模拟。';
    default:
      return '';
  }
}

export function DialogueBox({
  node,
  ctx,
  typewriterEnabled,
  onOpenKnowledge,
  onAdvance,
  advancing,
}: {
  node: StoryNode;
  ctx: StoryContext;
  typewriterEnabled: boolean;
  onOpenKnowledge: (id: KnowledgeId) => void;
  onAdvance: () => void;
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
  const showCta = tw.done && isLast && node.kind === 'feedback';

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
    <HoloPanel alert={current.tone === 'alert'} brackets className="px-3.5 py-3 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center border ${meta.chipClass}`}>
            <Icon name={meta.icon} className="h-3.5 w-3.5" />
          </span>
          <span className={`font-hud text-[11px] font-semibold tracking-[0.18em] ${meta.nameClass}`}>{meta.name}</span>
          {current.tone === 'alert' && (
            <span className="chip chip-alert px-1.5 py-0 text-[9.5px]">系统警报</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {lines.length > 1 && (
            <>
              <span className="hud-number text-[10.5px] text-frost/45">
                {String(safeIndex + 1).padStart(2, '0')} / {String(lines.length).padStart(2, '0')}
              </span>
              <span className="flex items-center gap-1" aria-hidden="true">
                {lines.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1 w-1.5 ${
                      i === safeIndex ? 'bg-cyanx' : i < safeIndex ? 'bg-cyanx/40' : 'bg-frost/15'
                    }`}
                  />
                ))}
              </span>
            </>
          )}
        </div>
      </div>

      <div
        onClick={handleBodyClick}
        className={`mt-2 min-h-[66px] sm:min-h-[78px] ${
          !tw.done || hasMore ? 'cursor-pointer' : ''
        }`}
        title={!tw.done ? '点击立即显示全文' : hasMore ? '点击继续' : undefined}
      >
        <p className="sr-only">{current.text}</p>
        <p
          aria-hidden="true"
          className={`whitespace-pre-wrap text-[13.5px] leading-relaxed sm:text-sm ${
            current.tone === 'alert' ? 'text-[#ffd3d7]' : 'text-frost/90'
          }`}
        >
          {tw.displayed}
          {!tw.done && (
            <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-blink bg-cyanx" />
          )}
        </p>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-frost/10 pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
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
                className="chip transition-colors hover:border-cyanx/60 hover:text-frost"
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
            <HoloButton size="sm" variant="ghost" icon="eye" onClick={tw.skip}>
              显示全文
            </HoloButton>
          )}
          {tw.done && hasMore && (
            <HoloButton size="sm" variant="primary" iconRight="chevron-right" onClick={goNext}>
              继续
            </HoloButton>
          )}
          {tw.done && isLast && showCta && (
            <HoloButton
              size="sm"
              variant={node.cellState === 'alert' ? 'danger' : 'primary'}
              iconRight="arrow-right"
              loading={advancing}
              onClick={onAdvance}
            >
              {node.primaryActionLabel ?? '继续'}
            </HoloButton>
          )}
          {tw.done && isLast && !showCta && node.kind !== 'feedback' && (
            <span className="text-[11px] leading-snug text-frost/45">{hintForKind(node.kind)}</span>
          )}
        </div>
      </div>
    </HoloPanel>
  );
}
