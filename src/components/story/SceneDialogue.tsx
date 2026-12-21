import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { HoloButton } from '../ui/Holo';
import { getPendingAutoCard } from '../../data/knowledge';
import { CharacterStage } from '../characters/CharacterStage';
import { BUBBLE_SPEAKER_META, type BubbleSpeaker } from '../characters/SpeechBubble';
import { CHARACTER_ASSETS } from '../characters/assets';
import {
  REVEAL_LABEL,
  getSceneCast,
  getStageLines,
  type StageLine,
} from './stageScript';
import type { StageCharacter } from '../characters/placements';
import type { KnowledgeId, StoryContext, StoryNode } from '../../game/types';

/** 同角色连续台词合并为一段；系统通知单独成组 */
type DialogueBlock =
  | { kind: 'speech'; speaker: BubbleSpeaker; texts: string[]; alert: boolean }
  | { kind: 'system'; texts: string[]; alert: boolean };

const BLOCK_STAGGER_MS = 140;
const AUTO_CARD_DELAY_MS = 380;

function groupStageLines(lines: StageLine[]): DialogueBlock[] {
  const blocks: DialogueBlock[] = [];
  for (const line of lines) {
    const alert = line.tone === 'alert';
    const prev = blocks[blocks.length - 1];
    if (line.speaker === 'system') {
      if (prev && prev.kind === 'system' && prev.alert === alert) {
        prev.texts.push(line.text);
      } else {
        blocks.push({ kind: 'system', texts: [line.text], alert });
      }
      continue;
    }
    const speaker = line.speaker as BubbleSpeaker;
    if (prev && prev.kind === 'speech' && prev.speaker === speaker && prev.alert === alert) {
      prev.texts.push(line.text);
    } else {
      blocks.push({ kind: 'speech', speaker, texts: [line.text], alert });
    }
  }
  return blocks;
}

export interface SceneDialogueProps {
  node: StoryNode;
  ctx: StoryContext;
  typewriterEnabled: boolean;
  reducedMotion: boolean;
  onOpenAutoCard: (id: KnowledgeId) => void;
  onAdvance: () => void;
  onRevealDecision: () => void;
  advancing: boolean;
  /** 自动科普卡片弹窗当前是否处于打开状态 */
  autoCardOpen?: boolean;
}

/**
 * 剧情对话阶段：整段对话一次性呈现（同角色连续台词合并，系统通知独立成组），
 * 仅在段落出现时做轻量错峰淡入，不需要逐句点击；读完即可直接进入下一环节。
 */
export function SceneDialogue({
  node,
  ctx,
  typewriterEnabled,
  reducedMotion,
  onOpenAutoCard,
  onAdvance,
  onRevealDecision,
  advancing,
  autoCardOpen = false,
}: SceneDialogueProps): JSX.Element {
  const lines = useMemo(() => getStageLines(node, ctx), [node.id]);
  const blocks = useMemo(() => groupStageLines(lines), [lines]);
  const cast = useMemo(() => getSceneCast(lines), [lines]);

  // 错峰呈现：仅在开启“对话逐段呈现”且未要求减少动态效果、且存在多段时生效；全部自动出现，无需点击
  const stagger = typewriterEnabled && !reducedMotion && blocks.length > 1;
  const [reveal, setReveal] = useState<{ nodeId: string; count: number }>({ nodeId: '', count: 0 });
  if (reveal.nodeId !== node.id) {
    setReveal({ nodeId: node.id, count: stagger ? 1 : blocks.length });
  }
  const shownCount = stagger ? Math.min(reveal.nodeId === node.id ? reveal.count : 1, blocks.length) : blocks.length;
  const allShown = shownCount >= blocks.length;

  useEffect(() => {
    if (!stagger || allShown) return;
    if (reveal.nodeId !== node.id) return;
    const timer = window.setTimeout(() => {
      setReveal((prev) =>
        prev.nodeId === node.id ? { nodeId: node.id, count: Math.min(blocks.length, prev.count + 1) } : prev,
      );
    }, BLOCK_STAGGER_MS);
    return () => window.clearTimeout(timer);
  }, [stagger, allShown, reveal, node.id, blocks.length]);

  const logRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shownCount, node.id]);

  // 自动科普卡片：整段对话呈现后自动弹出一次（无需点击触发，也不可跳过，仅正常关闭收起）
  const pendingAutoCard = useMemo(() => {
    const done = [
      ...(ctx.session.cardsSeen ?? []),
      ...(ctx.session.cardsOpened ?? []),
      ...(ctx.session.cardsSkipped ?? []),
    ];
    return getPendingAutoCard(node.id, done);
  }, [node.id, ctx.session.cardsSeen, ctx.session.cardsOpened, ctx.session.cardsSkipped]);
  const autoCardFiredRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingAutoCard || autoCardOpen || !allShown) return;
    const key = `${node.id}:${pendingAutoCard.id}`;
    if (autoCardFiredRef.current === key) return;
    const timer = window.setTimeout(() => {
      if (autoCardFiredRef.current === key) return;
      autoCardFiredRef.current = key;
      onOpenAutoCard(pendingAutoCard.id);
    }, reducedMotion ? 0 : AUTO_CARD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pendingAutoCard, autoCardOpen, allShown, node.id, onOpenAutoCard, reducedMotion]);

  const isFeedback = node.kind === 'feedback';
  const isNarrative = node.kind === 'narrative';
  const isDecisionKind = node.kind === 'prologue' || node.kind === 'interaction' || node.kind === 'explore';
  const revealLabel = REVEAL_LABEL[node.kind];
  const showAdvance = isFeedback || isNarrative;
  const showReveal = !showAdvance && isDecisionKind && Boolean(revealLabel);
  const hasAlert = blocks.some((b) => b.alert);
  const actionsLocked = Boolean(pendingAutoCard) || autoCardOpen;

  const shownBlocks = blocks.slice(0, shownCount);
  const lastBlock = shownBlocks[shownBlocks.length - 1];
  const speaking: StageCharacter | null =
    lastBlock && lastBlock.kind === 'speech' ? (lastBlock.speaker as StageCharacter) : null;
  const dataSpeaker = lastBlock ? (lastBlock.kind === 'speech' ? lastBlock.speaker : 'system') : 'system';
  const fade = { duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' as const };

  return (
    <div
      data-scene-dialogue="true"
      data-speaker={dataSpeaker}
      data-alert={hasAlert || undefined}
      className="relative min-h-0 w-full flex-1 overflow-hidden"
    >
      <CharacterStage cast={cast} speaking={speaking} mode="dialogue" reducedMotion={reducedMotion} />

      {/* 底部轻微压暗，让立绘底部与舞台自然融合 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-16 bg-gradient-to-t from-ink/70 to-transparent"
      />

      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center px-3 pb-3 pt-2 sm:px-6 sm:pb-4 sm:pt-3">
        <div className="vn-surface pointer-events-auto flex max-h-full min-h-0 w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border-cyanx/20 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div
            ref={logRef}
            data-dialogue-log="true"
            className="scroll-thin flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4"
          >
            {shownBlocks.map((block, index) => (
              <motion.div
                key={`${node.id}-${index}`}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={fade}
                className="min-w-0"
              >
                {block.kind === 'system' ? (
                  <SystemBlock block={block} />
                ) : (
                  <SpeechBlock block={block} />
                )}
              </motion.div>
            ))}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-cyanx/15 bg-ink/45 px-4 py-2.5 sm:px-5">
            <span className="min-w-0 flex-1 truncate text-[11px] leading-relaxed tracking-[0.04em] text-frost/45">
              {!allShown
                ? '正在呈现对话…'
                : autoCardOpen
                  ? '科普卡片已打开，关闭后回到当前剧情'
                  : pendingAutoCard
                    ? '科普卡片即将弹出…'
                    : isDecisionKind
                      ? '阅读以上内容后，点击右侧按钮开始作答'
                      : ''}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              {showAdvance && (
                <HoloButton
                  size="sm"
                  variant={hasAlert && lastBlock?.alert ? 'danger' : 'primary'}
                  iconRight="arrow-right"
                  loading={advancing}
                  disabled={!allShown || actionsLocked}
                  onClick={onAdvance}
                  data-testid="dialogue-primary"
                >
                  {node.primaryActionLabel ?? '继续'}
                </HoloButton>
              )}
              {showReveal && revealLabel && (
                <HoloButton
                  size="sm"
                  variant="primary"
                  iconRight="arrow-right"
                  disabled={!allShown || actionsLocked}
                  onClick={onRevealDecision}
                  data-testid="dialogue-primary"
                >
                  {revealLabel}
                </HoloButton>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SpeechBlock({ block }: { block: Extract<DialogueBlock, { kind: 'speech' }> }): JSX.Element {
  const meta = BUBBLE_SPEAKER_META[block.speaker];
  return (
    <div
      role="group"
      aria-label={`${meta.name} 的对话`}
      data-speaker={block.speaker}
      data-bubble="true"
      data-alert={block.alert || undefined}
      className="min-w-0"
    >
      <div className="flex items-center gap-2">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${block.alert ? 'bg-alertx' : meta.dotClass}`} />
        <span
          className={`font-hud text-[12px] font-semibold leading-none tracking-[0.16em] ${
            block.alert ? 'text-[#ffb9c0]' : meta.nameClass
          }`}
        >
          {meta.name}
        </span>
        {block.alert && (
          <span className="text-[10.5px] font-medium leading-none tracking-[0.12em] text-alertx/90">系统警报</span>
        )}
        <span className="ml-auto hidden pl-4 text-[10.5px] leading-none tracking-[0.08em] text-frost/35 sm:inline">
          {meta.role}
        </span>
      </div>
      <div className="mt-1.5 space-y-1.5">
        {block.texts.map((text, i) => (
          <p
            key={i}
            className={`whitespace-pre-wrap text-[14.5px] leading-[1.75] sm:text-[15px] sm:leading-[1.8] ${
              block.alert ? 'text-[#ffd3d7]' : 'text-frost/90'
            }`}
          >
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}

function SystemBlock({ block }: { block: Extract<DialogueBlock, { kind: 'system' }> }): JSX.Element {
  const system = CHARACTER_ASSETS.system;
  return (
    <div
      role="group"
      aria-label="科研终端系统通知"
      data-notice="true"
      data-alert={block.alert || undefined}
      className={`min-w-0 border-l-2 py-0.5 pl-3 ${
        block.alert ? 'border-alertx/90' : 'border-cyanx/55'
      }`}
    >
      <div className="flex items-center gap-2">
        <img
          src={system.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`h-5 w-5 shrink-0 select-none object-contain ${
            block.alert
              ? 'drop-shadow-[0_0_10px_rgba(255,82,99,0.45)]'
              : 'drop-shadow-[0_0_10px_rgba(0,217,255,0.4)]'
          }`}
        />
        <span className="font-hud text-[11.5px] font-semibold leading-none tracking-[0.16em] text-frost/75">
          科研终端
        </span>
        <span className="text-frost/25">/</span>
        {block.alert ? (
          <span className="text-[10.5px] font-semibold leading-none tracking-[0.14em] text-alertx">系统警报</span>
        ) : (
          <span className="text-[10.5px] leading-none tracking-[0.14em] text-frost/50">系统通知</span>
        )}
      </div>
      <div className="mt-1.5 space-y-1">
        {block.texts.map((text, i) => (
          <p
            key={i}
            className={`whitespace-pre-wrap text-[13.5px] leading-[1.75] sm:text-[14px] ${
              block.alert ? 'text-[#ffd3d7]' : 'text-frost/85'
            }`}
          >
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
