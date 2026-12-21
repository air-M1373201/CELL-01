import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../game/store';
import { getStoryContext } from '../game/branching';
import { CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { MAIN_QUESTIONS } from '../data/questions';
import { KNOWLEDGE_CARDS, KNOWLEDGE_MAP, getUnlockedCardIds } from '../data/knowledge';
import { COMPLETE_NODE_ID, getStoryNode } from '../data/story';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { SceneStage } from '../components/scene/SceneStage';
import { SceneDialogue } from '../components/story/SceneDialogue';
import { getSceneCast, getStageLines } from '../components/story/stageScript';
import { CharacterStage } from '../components/characters/CharacterStage';
import type { StageCharacter } from '../components/characters/placements';
import {
  ChapterIntro,
  ExitConfirm,
  KnowledgeAutoCard,
  ScienceBoxModal,
  StoryMenu,
} from '../components/story/StoryOverlays';
import { InteractionSwitch } from '../components/interactions/InteractionSwitch';
import { PublishPreviewStrip } from '../components/interactions/PublishPreviewStrip';
import { ConsentPanel } from '../components/interactions/InteractionsCh1';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import { playSfx } from '../services/sound';
import type { ChapterDef, ChapterId, GameSettings, KnowledgeId } from '../game/types';

interface CardFlyerState {
  id: number;
  code: string;
  title: string;
  isResearch: boolean;
  from: { left: number; top: number; width: number };
  to: { x: number; y: number };
}

const FLYER_HEIGHT = 52;

export default function StoryPage(): JSX.Element {
  const navigate = useNavigate();
  const hydrated = useGameStore((s) => s.hydrated);
  const session = useGameStore((s) => s.session);
  const preview = useGameStore((s) => s.preview);
  const settings = useGameStore((s) => s.settings);
  const advance = useGameStore((s) => s.advance);
  const markCardShown = useGameStore((s) => s.markCardShown);
  const markCardOpened = useGameStore((s) => s.markCardOpened);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const sfx = useSfx();

  const [scienceBoxOpen, setScienceBoxOpen] = useState(false);
  const [scienceBoxFocus, setScienceBoxFocus] = useState<KnowledgeId | null>(null);
  const [autoCardId, setAutoCardId] = useState<KnowledgeId | null>(null);
  const [autoCardBusy, setAutoCardBusy] = useState(false);
  const [flyer, setFlyer] = useState<CardFlyerState | null>(null);
  const [boxPulse, setBoxPulse] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [intro, setIntro] = useState<ChapterDef | null>(null);
  const [advancing, setAdvancing] = useState(false);
  // 剧情阶段：先一次性呈现完整对话（story），再由主按钮进入决策面板（decision）。
  // 以节点 id 记录，节点切换后自动回到剧情阶段。
  const [decisionNodeId, setDecisionNodeId] = useState<string | null>(null);
  const lastChapterRef = useRef<ChapterId | null>(null);

  const finished = session?.status === 'completed';
  const node = useMemo(
    () => (session && !finished ? getStoryNode(session.currentNodeId) : null),
    [session, finished],
  );
  const ctx = useMemo(() => (session && node ? getStoryContext(session) : null), [session, node]);
  const stageLines = useMemo(() => (node && ctx ? getStageLines(node, ctx) : null), [node?.id]);
  const cast = useMemo<StageCharacter[]>(() => (stageLines ? getSceneCast(stageLines) : ['player']), [stageLines]);

  // 科普箱解锁状态：来自已保存的会话（刷新/断点续玩后保留），自由查阅卡（K04）始终可用
  const unlockedIds = useMemo(
    () =>
      getUnlockedCardIds(
        new Set<KnowledgeId>([
          ...(session?.cardsSeen ?? []),
          ...(session?.cardsOpened ?? []),
          ...(session?.cardsSkipped ?? []),
        ]),
      ),
    [session?.cardsSeen, session?.cardsOpened, session?.cardsSkipped],
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!session) {
      navigate('/', { replace: true });
      return;
    }
    if (session.status === 'completed') {
      navigate('/archive', { replace: true });
    }
  }, [hydrated, session, navigate]);

  useEffect(() => {
    if (!boxPulse) return;
    const timer = window.setTimeout(() => setBoxPulse(false), 640);
    return () => window.clearTimeout(timer);
  }, [boxPulse]);

  const chapterId = node?.chapterId ?? null;
  useEffect(() => {
    if (!chapterId) return;
    if (chapterId === lastChapterRef.current) return;
    const prev = lastChapterRef.current;
    lastChapterRef.current = chapterId;
    if (prev !== null && chapterId !== 'prologue') {
      const ch = CHAPTER_MAP[chapterId];
      if (ch) {
        setIntro(ch);
        sfx('open');
      }
    }
  }, [chapterId, sfx]);

  const onIntroDone = useCallback(() => setIntro(null), []);

  const openScienceBox = useCallback(
    (focus: KnowledgeId | null = null) => {
      setScienceBoxFocus(focus);
      setScienceBoxOpen(true);
    },
    [],
  );

  const handleOpenAutoCard = useCallback(
    (id: KnowledgeId) => {
      sfx('open');
      setAutoCardId(id);
      void markCardShown(id).catch((error) => {
        console.error('[CELL-01] 记录科普卡片展示状态失败', error);
      });
    },
    [markCardShown, sfx],
  );

  const handleAutoCardContinue = useCallback(async () => {
    if (!autoCardId || autoCardBusy) return;
    setAutoCardBusy(true);
    const id = autoCardId;
    const card = KNOWLEDGE_MAP[id];
    const sourceEl = typeof document !== 'undefined' ? document.querySelector('[data-knowledge-auto]') : null;
    const sourceRect = sourceEl?.getBoundingClientRect() ?? null;
    const anchorEl = typeof document !== 'undefined' ? document.querySelector('[data-science-box-anchor]') : null;
    const anchorRect = anchorEl?.getBoundingClientRect() ?? null;
    try {
      await markCardOpened(id);
    } catch (error) {
      console.error('[CELL-01] 记录科普卡片阅读状态失败', error);
    } finally {
      setAutoCardBusy(false);
      setAutoCardId(null);
      sfx('tap');
      // 卡片缩小、移动并收回科普箱的简短动画（约 0.46s，不阻塞操作，不额外增加等待）
      if (card && sourceRect && anchorRect && !settings.reducedMotion && sourceRect.width > 0) {
        setFlyer({
          id: Date.now(),
          code: card.code,
          title: card.title,
          isResearch: card.category === 'research',
          from: { left: sourceRect.left, top: sourceRect.top, width: sourceRect.width },
          to: { x: anchorRect.left + anchorRect.width / 2, y: anchorRect.top + anchorRect.height / 2 },
        });
      } else {
        setBoxPulse(true);
      }
    }
  }, [autoCardId, autoCardBusy, markCardOpened, sfx, settings.reducedMotion]);

  const finishFlyer = useCallback((flyerId: number) => {
    setFlyer((cur) => (cur && cur.id === flyerId ? null : cur));
    setBoxPulse(true);
  }, []);

  const handleAdvance = useCallback(async () => {
    if (advancing || autoCardId) return;
    setAdvancing(true);
    const isFinal = node?.next === COMPLETE_NODE_ID;
    sfx(isFinal ? 'seal' : 'advance');
    try {
      await advance();
    } finally {
      setAdvancing(false);
    }
  }, [advancing, autoCardId, node, advance, sfx]);

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    updateSettings(patch);
    if (patch.sound === true) playSfx('tap', true);
  };

  if (!hydrated || !session) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center">
        <LabEnvironment />
        <div className="relative z-10 text-center">
          <div className="hud-kicker">LOADING // 正在读取科研档案</div>
          <div className="font-display mt-3 text-lg tracking-[0.25em] text-frost/80">CELL-01</div>
        </div>
      </div>
    );
  }

  if (!node || !ctx) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4">
        <LabEnvironment />
        <HoloPanel brackets className="relative z-10 max-w-md px-5 py-5 text-center">
          <div className="hud-kicker">SIGNAL LOST // 未找到剧情节点</div>
          <p className="mt-2 text-sm leading-relaxed text-frost/80">
            未能定位当前剧情节点。你已保存的进度不会丢失，可以返回封面后重新进入。
          </p>
          <div className="mt-4 flex justify-center">
            <HoloButton variant="primary" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
          </div>
        </HoloPanel>
      </div>
    );
  }

  const chapter = CHAPTER_MAP[node.chapterId] ?? CHAPTER_MAP.prologue;
  const chapterLabel =
    chapter.id === 'prologue'
      ? `序章 · ${chapter.title}`
      : chapter.number != null
        ? `第 ${chapter.number} 章 · ${chapter.title}`
        : chapter.title;
  const answered = MAIN_QUESTIONS.filter((q) => Boolean(session.answers[q.id])).length;
  const isAlert = node.cellState === 'alert';
  const canDecide = node.kind === 'prologue' || node.kind === 'interaction' || node.kind === 'explore';
  const showDecision = canDecide && decisionNodeId === node.id;
  const isExploreDecision = showDecision && node.kind === 'explore';

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden">
      <LabEnvironment alert={isAlert} />

      {/* 顶部：章节名 + 进度 + 科普箱入口 + 二级菜单入口 */}
      <header className="relative z-30 shrink-0">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink/90 via-ink/45 to-transparent"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex h-14 w-full max-w-[1440px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isAlert ? 'animate-pulse bg-alertx' : 'bg-cyanx'}`} />
            <span className="min-w-0 truncate text-[13px] font-medium tracking-wide text-frost/90 sm:text-sm">
              {chapterLabel}
            </span>
            <span className="hidden min-w-0 truncate font-hud text-[12px] tracking-[0.1em] text-frost/40 md:inline">
              {node.sceneLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div
              className="flex items-center gap-2"
              role="progressbar"
              aria-label="体验进度"
              aria-valuemin={0}
              aria-valuemax={TOTAL_QUESTIONS}
              aria-valuenow={answered}
            >
              <div className="h-[3px] w-12 overflow-hidden rounded-full bg-frost/10 sm:w-24">
                <div
                  className="h-full rounded-full bg-cyanx/75 transition-[width] duration-500"
                  style={{ width: `${(answered / TOTAL_QUESTIONS) * 100}%` }}
                />
              </div>
              <span className="hud-number text-[11px] text-frost/55">
                {answered}/{TOTAL_QUESTIONS}
              </span>
            </div>

            {/* 常驻但不抢占主要视觉空间的科普箱入口：显示已解锁数量，点击随时查阅 */}
            <button
              type="button"
              data-science-box-anchor="true"
              data-science-box-count={unlockedIds.length}
              aria-label={`打开科普箱（已解锁 ${unlockedIds.length}/${KNOWLEDGE_CARDS.length} 张）`}
              title="科普箱 · 已解锁的科普卡片与科研档案"
              onClick={() => {
                sfx('open');
                openScienceBox(null);
              }}
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[12px] transition-all duration-300 sm:px-2.5 ${
                boxPulse
                  ? 'border-cyanx/80 bg-cyanx/20 text-cyanx shadow-[0_0_20px_rgba(0,217,255,0.45)]'
                  : 'border-cyanx/25 bg-cyanx/[0.06] text-cyanx/85 hover:border-cyanx/55 hover:bg-cyanx/10'
              }`}
            >
              <Icon name="book-open" className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden font-medium min-[440px]:inline">科普箱</span>
              <span className="hud-number text-[10px] leading-none text-cyanx/80">
                {unlockedIds.length}/{KNOWLEDGE_CARDS.length}
              </span>
            </button>

            <button
              type="button"
              aria-label="打开菜单"
              title="菜单"
              onClick={() => {
                sfx('tap');
                setMenuOpen(true);
              }}
              className="-mr-1.5 flex h-10 w-10 items-center justify-center rounded-full text-frost/70 transition-colors hover:bg-frost/[0.07] hover:text-cyanx"
            >
              <Icon name="menu" className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {isExploreDecision ? (
        /* 虚拟细胞探索：保留可交互的虚拟细胞模型 + 探索面板 */
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-3 overflow-y-auto scroll-thin px-3 pb-5 pt-1 sm:px-6 sm:pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] lg:gap-6 lg:overflow-hidden lg:px-8 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_minmax(430px,480px)]">
          <section className="relative h-[34dvh] min-h-[230px] max-h-[340px] w-full shrink-0 lg:h-full lg:min-h-0 lg:max-h-none">
            <SceneStage session={session} node={node} preview={preview} />
          </section>
          <section className="scroll-thin flex min-h-0 flex-col lg:overflow-y-auto lg:pb-2 lg:pr-1">
            <div className="vn-surface px-4 py-4 sm:px-5 sm:py-5">
              <InteractionSwitch node={node} />
            </div>
          </section>
        </main>
      ) : showDecision ? (
        /* 答题阶段：角色立绘缩小退到场景一侧/上方，为题目与选项留出空间 */
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col overflow-y-auto scroll-thin lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] lg:gap-6 lg:overflow-hidden lg:px-8 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_minmax(430px,480px)]">
          <section
            aria-hidden="true"
            className="relative h-[19dvh] min-h-[150px] max-h-[210px] w-full shrink-0 overflow-hidden lg:h-full lg:min-h-0 lg:max-h-none"
          >
            <CharacterStage cast={cast} speaking={null} mode="decision" reducedMotion={settings.reducedMotion} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-ink/85 lg:h-16 lg:to-ink/25" />
          </section>
          <section className="flex min-h-0 flex-col px-3 pb-6 pt-3 sm:px-6 lg:overflow-y-auto lg:px-0 lg:pb-2 lg:pr-1 lg:pt-0">
            {node.kind === 'prologue' ? (
              <ConsentPanel />
            ) : (
              <div className="vn-surface px-4 py-4 sm:px-5 sm:py-5">
                {node.questionId === 'Q07' && <PublishPreviewStrip choice={preview.publishState ?? null} />}
                <InteractionSwitch node={node} />
              </div>
            )}
          </section>
        </main>
      ) : (
        /* 剧情阶段：场景背景 + 角色立绘 + 一次性呈现的整段对话 */
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col">
          <SceneDialogue
            node={node}
            ctx={ctx}
            typewriterEnabled={settings.typewriter}
            reducedMotion={settings.reducedMotion}
            onOpenAutoCard={handleOpenAutoCard}
            onAdvance={() => void handleAdvance()}
            onRevealDecision={() => {
              if (autoCardId) return;
              sfx('tap');
              setDecisionNodeId(node.id);
            }}
            advancing={advancing}
            autoCardOpen={Boolean(autoCardId)}
          />
        </main>
      )}

      <StoryMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        settings={settings}
        onChange={handleSettingsChange}
        onOpenScienceBox={() => {
          sfx('open');
          openScienceBox(null);
        }}
        onExit={() => setExitOpen(true)}
      />
      <ScienceBoxModal
        open={scienceBoxOpen}
        onClose={() => {
          sfx('close');
          setScienceBoxOpen(false);
        }}
        focusId={scienceBoxFocus}
        unlockedIds={unlockedIds}
        direction={ctx.direction}
      />
      <KnowledgeAutoCard
        cardId={autoCardId}
        direction={ctx.direction}
        onContinue={() => void handleAutoCardContinue()}
        continuing={autoCardBusy}
      />
      <ExitConfirm
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          sfx('close');
          navigate('/');
        }}
      />

      {/* 科普卡片收回科普箱动画：卡片缩小、移动到科普箱入口并淡出 */}
      <AnimatePresence>
        {flyer && (
          <motion.div
            key={flyer.id}
            data-card-flyer={flyer.code}
            aria-hidden="true"
            className="pointer-events-none fixed z-[95] overflow-hidden rounded-lg border border-cyanx/50 bg-ink/95 px-2.5 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-sm"
            style={{ left: flyer.from.left, top: flyer.from.top, width: flyer.from.width, height: FLYER_HEIGHT }}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{
              x: flyer.to.x - (flyer.from.left + flyer.from.width / 2),
              y: flyer.to.y - (flyer.from.top + FLYER_HEIGHT / 2),
              scale: 0.08,
              opacity: 0,
            }}
            transition={{ duration: 0.46, ease: [0.22, 0.8, 0.3, 1] }}
            onAnimationComplete={() => finishFlyer(flyer.id)}
          >
            <div className="flex items-center gap-1.5">
              <span className={`hud-number text-[10px] ${flyer.isResearch ? 'text-violetx' : 'text-cyanx'}`}>
                {flyer.code}
              </span>
              <span className="truncate text-[11px] font-medium text-frost/90">{flyer.title}</span>
            </div>
            <div
              className={`mt-1.5 h-[3px] w-full rounded-full ${flyer.isResearch ? 'bg-violetx/70' : 'bg-cyanx/70'}`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {intro && (
          <ChapterIntro
            key={intro.id}
            chapter={intro}
            reducedMotion={settings.reducedMotion}
            onDone={onIntroDone}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
