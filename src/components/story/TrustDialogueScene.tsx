import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CharacterStage, type CharacterReaction } from '../characters/CharacterStage';
import { SpeechBubble, type BubbleSpeaker } from '../characters/SpeechBubble';
import { SystemNotice } from '../characters/SystemNotice';
import type { StageCharacter } from '../characters/placements';
import { useSfx } from '../../hooks/useSfx';
import { useTypewriter } from '../../hooks/useTypewriter';
import {
  NOTICE_POSITION,
  getBubblePosition,
  getBubbleTails,
  getSceneCast,
  getStageLines,
} from './stageScript';
import type { StoryContext, StoryNode } from '../../game/types';

export interface TrustDialogueSceneProps {
  node: StoryNode;
  ctx: StoryContext;
  typewriterEnabled: boolean;
  reducedMotion: boolean;
  /** 演出期间锁定推进，让画面始终停留在当前一句且不响应点击 */
  locked?: boolean;
  /** 演出期间传递给角色舞台的反应状态 */
  reaction?: CharacterReaction;
  onFinish: () => void;
}

/**
 * 第六题逐句气泡对话：每次只显示当前一句，点击气泡或剧情区域推进；
 * 人物与场景保持不动，最后一句结束后直接进入作答界面。
 */
export function TrustDialogueScene({
  node,
  ctx,
  typewriterEnabled,
  reducedMotion,
  locked = false,
  reaction = null,
  onFinish,
}: TrustDialogueSceneProps): JSX.Element {
  const sfx = useSfx();
  const lines = useMemo(() => getStageLines(node, ctx), [node.id]);
  const cast = useMemo(() => getSceneCast(lines), [lines]);
  const [lineState, setLineState] = useState<{ nodeId: string; index: number }>({ nodeId: node.id, index: 0 });
  if (lineState.nodeId !== node.id) {
    setLineState({ nodeId: node.id, index: 0 });
  }
  const lineIndex = lineState.nodeId === node.id ? lineState.index : 0;
  const safeIndex = Math.min(lineIndex, Math.max(0, lines.length - 1));
  const current = lines[safeIndex] ?? { speaker: 'cell' as const, text: '' };
  const tw = useTypewriter(current.text, { enabled: typewriterEnabled && !locked, speedMs: 26, startDelayMs: 90 });

  const isSystem = current.speaker === 'system';
  const isAlert = current.tone === 'alert';
  const hasMore = safeIndex < lines.length - 1;
  const speaking: StageCharacter | null = isSystem ? null : (current.speaker as StageCharacter);

  const advance = () => {
    if (locked) return;
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    if (!tw.done) {
      tw.skip();
      return;
    }
    if (!hasMore) {
      sfx('tap');
      onFinish();
      return;
    }
    setLineState({ nodeId: node.id, index: safeIndex + 1 });
    sfx('advance');
  };

  const bodyTitle = !tw.done ? '点击显示完整句子' : hasMore ? '点击继续' : '点击进入作答';
  const hint = !tw.done ? '点击任意位置显示完整句子' : hasMore ? '点击任意位置继续' : '点击任意位置进入作答';
  const fadeTransition = { duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' as const };
  const bubbleSpeaker = isSystem ? null : (current.speaker as BubbleSpeaker);
  const tails = bubbleSpeaker ? getBubbleTails(bubbleSpeaker, cast) : null;

  return (
    <div
      role="group"
      aria-label="剧情对话：点击气泡或空白处推进下一句"
      data-trust-dialogue="true"
      data-speaker={isSystem ? 'system' : current.speaker}
      data-line-index={safeIndex}
      data-line-count={lines.length}
      data-alert={isAlert || undefined}
      data-prediction-locked={locked || undefined}
      tabIndex={0}
      onClick={advance}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          advance();
        }
      }}
      className={`relative flex min-h-0 w-full flex-1 flex-col overflow-hidden outline-none ${locked ? 'cursor-default' : 'cursor-pointer'}`}
    >
      <CharacterStage
        cast={cast}
        speaking={locked ? null : speaking}
        mode="dialogue"
        reducedMotion={reducedMotion}
        reaction={reaction}
      />

      {/* 底部轻微压暗，让立绘底部与舞台自然融合 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-16 bg-gradient-to-t from-ink/70 to-transparent"
      />

      {!locked && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <motion.div
            key={`${node.id}-${safeIndex}`}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={fadeTransition}
            className="pointer-events-none absolute inset-0"
          >
            {isSystem ? (
              <SystemNotice
                text={current.text}
                displayed={tw.displayed}
                typing={!tw.done}
                alert={isAlert}
                positionClass={NOTICE_POSITION}
                bodyClickable
                bodyTitle={bodyTitle}
              />
            ) : bubbleSpeaker && tails ? (
              <SpeechBubble
                speaker={bubbleSpeaker}
                text={current.text}
                displayed={tw.displayed}
                typing={!tw.done}
                alert={isAlert}
                positionClass={getBubblePosition(bubbleSpeaker, cast)}
                tailMobile={tails.mobile}
                tailDesktop={tails.desktop}
                bodyClickable
                bodyTitle={bodyTitle}
              />
            ) : null}
          </motion.div>
        </div>
      )}

      {!locked && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-4 sm:bottom-4"
        >
          <span
            data-trust-hint="true"
            className="rounded-full border border-cyanx/15 bg-ink/55 px-3 py-1 text-[11px] leading-none tracking-[0.08em] text-frost/55 backdrop-blur-sm"
          >
            {hint}
          </span>
        </div>
      )}
    </div>
  );
}
