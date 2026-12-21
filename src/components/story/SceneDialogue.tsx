import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HoloButton } from '../ui/Holo';
import { Icon } from '../ui/Icon';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useSfx } from '../../hooks/useSfx';
import { KNOWLEDGE_MAP, getAutoLineIndex, getPendingAutoCard } from '../../data/knowledge';
import { CharacterStage } from '../characters/CharacterStage';
import { SpeechBubble, type BubbleSpeaker } from '../characters/SpeechBubble';
import { SystemNotice } from '../characters/SystemNotice';
import type { StageCharacter } from '../characters/placements';
import {
  NOTICE_POSITION,
  REVEAL_LABEL,
  getBubblePosition,
  getBubbleTails,
  getSceneCast,
  getStageLines,
  type StageSpeaker,
} from './stageScript';
import type { KnowledgeId, StoryContext, StoryNode } from '../../game/types';

export interface SceneDialogueProps {
  node: StoryNode;
  ctx: StoryContext;
  typewriterEnabled: boolean;
  reducedMotion: boolean;
  onOpenKnowledge: (id: KnowledgeId) => void;
  onOpenAutoCard: (id: KnowledgeId) => void;
  onAdvance: () => void;
  onRevealDecision: () => void;
  advancing: boolean;
  /** 自动科普卡片弹窗当前是否处于打开状态 */
  autoCardOpen?: boolean;
}

/**
 * 剧情对话阶段：以场景背景、角色立绘与锚定在发言角色旁的气泡为视觉主体。
 * 系统消息以独立的科研终端通知呈现；同一场景内人物保持原位，仅切换气泡。
 */
export function SceneDialogue({
  node,
  ctx,
  typewriterEnabled,
  reducedMotion,
  onOpenKnowledge,
  onOpenAutoCard,
  onAdvance,
  onRevealDecision,
  advancing,
  autoCardOpen = false,
}: SceneDialogueProps): JSX.Element {
  const sfx = useSfx();
  const lines = useMemo(() => getStageLines(node, ctx), [node.id]);
  const cast = useMemo(() => getSceneCast(lines), [lines]);
  // 跨节点保持组件实例（立绘角色才能做进场/离场淡入淡出），切节点时在渲染期重置到第一句
  const [lineState, setLineState] = useState<{ nodeId: string; index: number }>({ nodeId: node.id, index: 0 });
  if (lineState.nodeId !== node.id) {
    setLineState({ nodeId: node.id, index: 0 });
  }
  const lineIndex = lineState.nodeId === node.id ? lineState.index : 0;
  const safeIndex = Math.min(lineIndex, Math.max(0, lines.length - 1));
  const current = lines[safeIndex] ?? { speaker: 'cell' as StageSpeaker, text: '' };
  const tw = useTypewriter(current.text, { enabled: typewriterEnabled, speedMs: 26, startDelayMs: 90 });

  const isSystem = current.speaker === 'system';
  const isAlert = current.tone === 'alert';
  const hasMore = safeIndex < lines.length - 1;
  const isLast = !hasMore;
  const isFeedback = node.kind === 'feedback';
  const isNarrative = node.kind === 'narrative';
  const isDecisionKind = node.kind === 'prologue' || node.kind === 'interaction' || node.kind === 'explore';
  const revealLabel = REVEAL_LABEL[node.kind];

  // 自动科普卡片：当前节点绑定了尚未处理的卡片（未读/未跳过），推进到触发台词并完整显示后弹出一次
  const pendingAutoCard = useMemo(() => {
    const done = [
      ...(ctx.session.cardsSeen ?? []),
      ...(ctx.session.cardsOpened ?? []),
      ...(ctx.session.cardsSkipped ?? []),
    ];
    return getPendingAutoCard(node.id, done);
  }, [node.id, ctx.session.cardsSeen, ctx.session.cardsOpened, ctx.session.cardsSkipped]);
  const triggerLineIndex = pendingAutoCard ? getAutoLineIndex(pendingAutoCard, lines.length) : -1;
  // 已推进到触发台词、但卡片尚未处理或被跳过：在卡片完成前不允许继续对话或进入作答
  const atCardGate = Boolean(pendingAutoCard) && triggerLineIndex >= 0 && safeIndex >= triggerLineIndex;
  const autoCardFiredRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingAutoCard || autoCardOpen) return;
    if (!tw.done || safeIndex < triggerLineIndex) return;
    const key = `${node.id}:${pendingAutoCard.id}`;
    if (autoCardFiredRef.current === key) return;
    autoCardFiredRef.current = key;
    onOpenAutoCard(pendingAutoCard.id);
  }, [pendingAutoCard, autoCardOpen, tw.done, safeIndex, triggerLineIndex, node.id, onOpenAutoCard]);

  const goNext = () => {
    if (!hasMore) return;
    setLineState({ nodeId: node.id, index: safeIndex + 1 });
    sfx('advance');
  };

  const handleBodyClick = () => {
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    if (!tw.done) {
      tw.skip();
      return;
    }
    if (atCardGate) return;
    if (hasMore) goNext();
  };

  const actionsLocked = atCardGate || autoCardOpen;
  const bodyTitle = !tw.done ? '点击立即显示全文' : atCardGate ? undefined : hasMore ? '点击继续' : undefined;
  const bodyClickable = !tw.done || (!atCardGate && hasMore);
  const fadeTransition = { duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' as const };
  const speaking: StageCharacter | null = isSystem ? null : (current.speaker as StageCharacter);
  const bubbleSpeaker = current.speaker as BubbleSpeaker;
  const tails = getBubbleTails(bubbleSpeaker, cast);

  const footer = (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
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
        {tw.done && hasMore && !actionsLocked && (
          <HoloButton size="sm" variant="primary" iconRight="chevron-right" onClick={goNext}>
            继续
          </HoloButton>
        )}
        {tw.done && isLast && (isFeedback || isNarrative) && !actionsLocked && (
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
        {tw.done && isLast && !isFeedback && !isNarrative && isDecisionKind && revealLabel && !actionsLocked && (
          <HoloButton size="sm" variant="primary" iconRight="arrow-right" onClick={onRevealDecision}>
            {revealLabel}
          </HoloButton>
        )}
      </div>
    </>
  );

  return (
    <div
      data-scene-dialogue="true"
      data-speaker={current.speaker}
      data-alert={isAlert || undefined}
      className="relative min-h-0 w-full flex-1 overflow-hidden"
    >
      <CharacterStage cast={cast} speaking={speaking} mode="dialogue" reducedMotion={reducedMotion} />

      {/* 底部轻微压暗，让立绘底部与舞台自然融合 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-16 bg-gradient-to-t from-ink/70 to-transparent"
      />

      <AnimatePresence mode="wait" initial={false}>
        {isSystem ? (
          <motion.div
            key={`notice-${node.id}-${safeIndex}`}
            initial={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -4 }}
            transition={fadeTransition}
            className="pointer-events-none absolute inset-0 z-20"
          >
            <SystemNotice
              text={current.text}
              displayed={tw.displayed}
              typing={!tw.done}
              alert={isAlert}
              positionClass={NOTICE_POSITION}
              bodyClickable={bodyClickable}
              bodyTitle={bodyTitle}
              onBodyClick={handleBodyClick}
            >
              {footer}
            </SystemNotice>
          </motion.div>
        ) : (
          <motion.div
            key={`bubble-${node.id}-${safeIndex}`}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
            transition={fadeTransition}
            className="pointer-events-none absolute inset-0 z-20"
          >
            <SpeechBubble
              speaker={bubbleSpeaker}
              text={current.text}
              displayed={tw.displayed}
              typing={!tw.done}
              alert={isAlert}
              positionClass={getBubblePosition(bubbleSpeaker, cast)}
              tailMobile={tails.mobile}
              tailDesktop={tails.desktop}
              bodyClickable={bodyClickable}
              bodyTitle={bodyTitle}
              onBodyClick={handleBodyClick}
            >
              {footer}
            </SpeechBubble>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
