import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { getStoryContext } from '../game/branching';
import { CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { SyncStatus } from '../components/ui/SyncStatus';
import { KNOWLEDGE_CARDS, KNOWLEDGE_MAP, getUnlockedCardIds } from '../data/knowledge';
import { COMPLETE_NODE_ID, PREDICTION_CONFLICT_NODE_ID, completedQuestions, getStoryNode } from '../data/story';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { SceneStage } from '../components/scene/SceneStage';
import { SceneDialogue } from '../components/story/SceneDialogue';
import { TrustDialogueScene } from '../components/story/TrustDialogueScene';
import { PredictionConflictFx } from '../components/story/PredictionConflictFx';
import { getSceneCast, getStageLines } from '../components/story/stageScript';
import { CharacterStage } from '../components/characters/CharacterStage';
import type { StageCharacter } from '../components/characters/placements';
import {
  ChapterIntro,
  ExitConfirm,
  KnowledgeCardModal,
  ScienceBoxModal,
  StoryMenu,
} from '../components/story/StoryOverlays';
import { InteractionSwitch } from '../components/interactions/InteractionSwitch';
import { ConsentPanel } from '../components/interactions/InteractionsCh1';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import { playSfx } from '../services/sound';
import type { ChapterDef, ChapterId, GameSettings, KnowledgeId } from '../game/types';

export default function StoryPage(): JSX.Element {
  const navigate = useNavigate();
  const hydrated = useGameStore((s) => s.hydrated);
  const session = useGameStore((s) => s.session);
  const preview = useGameStore((s) => s.preview);
  const settings = useGameStore((s) => s.settings);
  const advance = useGameStore((s) => s.advance);
  const revealDecision = useGameStore((s) => s.revealDecision);
  const saveError = useGameStore((s) => s.error);
  const markCardOpened = useGameStore((s) => s.markCardOpened);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const sfx = useSfx();

  const [scienceBoxOpen, setScienceBoxOpen] = useState(false);
  const [cardModal, setCardModal] = useState<{
    id: KnowledgeId;
    mode: 'auto' | 'optional';
    action?: 'advance' | 'reveal';
  } | null>(null);
  const closingCardRef = useRef(false);
  const [boxPulse, setBoxPulse] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [intro, setIntro] = useState<ChapterDef | null>(null);
  const [chapterIntroChecked, setChapterIntroChecked] = useState<ChapterId | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [trustReadyFor, setTrustReadyFor] = useState<string | null>(null);
  const lastChapterRef = useRef<ChapterId | null>(null);
  const [conflictFx, setConflictFx] = useState(false);
  const conflictFxPlayedRef = useRef<string | null>(null);

  const finished = session?.status === 'completed';
  const node = useMemo(
    () => (session && !finished ? getStoryNode(session.currentNodeId) : null),
    [session, finished],
  );
  const ctx = useMemo(() => (session && node ? getStoryContext(session) : null), [session, node]);
  const stageLines = useMemo(() => (node && ctx ? getStageLines(node, ctx) : null), [node?.id]);
  const cast = useMemo<StageCharacter[]>(() => (stageLines ? getSceneCast(stageLines) : ['player']), [stageLines]);

  const chapterId = node?.chapterId ?? null;
  const chapterIntroReady = chapterId !== null && chapterIntroChecked === chapterId && intro === null;
  const isTrustQuestion = Boolean(node?.questionId?.startsWith('Q06-'));
  const trustDialogueActive = Boolean(node && isTrustQuestion && trustReadyFor !== node.id);
  const isPredictionConflictNode = Boolean(node && node.id === PREDICTION_CONFLICT_NODE_ID && trustDialogueActive);

  const unlockedIds = useMemo(() => getUnlockedCardIds(session?.answers), [session?.answers]);
  const lastCount = useRef(unlockedIds.length);
  useEffect(() => {
    if (unlockedIds.length > lastCount.current && !settings.reducedMotion) setBoxPulse(true);
    lastCount.current = unlockedIds.length;
  }, [unlockedIds, settings.reducedMotion]);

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
    setChapterIntroChecked(chapterId);
  }, [chapterId, sfx]);

  const onIntroDone = useCallback(() => setIntro(null), []);

  // 预测被推翻的演出：等章节过场完全退场后再开始，期间锁住剧情推进
  useEffect(() => {
    if (!isPredictionConflictNode || !chapterIntroReady || !node) return;
    if (conflictFxPlayedRef.current === node.id) return;
    const delay = settings.reducedMotion ? 0 : 360;
    const start = window.setTimeout(() => {
      if (conflictFxPlayedRef.current === node.id) return;
      conflictFxPlayedRef.current = node.id;
      setConflictFx(true);
      sfx('alert');
    }, delay);
    return () => window.clearTimeout(start);
  }, [isPredictionConflictNode, chapterIntroReady, node, settings.reducedMotion, sfx]);

  useEffect(() => {
    if (!conflictFx) return;
    const timer = window.setTimeout(() => setConflictFx(false), settings.reducedMotion ? 1600 : 1700);
    return () => window.clearTimeout(timer);
  }, [conflictFx, settings.reducedMotion]);

  useEffect(() => {
    if (!isPredictionConflictNode) setConflictFx(false);
  }, [isPredictionConflictNode]);

  const openScienceBox = useCallback(() => setScienceBoxOpen(true), []);

  const handleAdvance = useCallback(async () => {
    if (advancing) return;
    setAdvancing(true);
    const isFinal = node?.next === COMPLETE_NODE_ID;
    sfx(isFinal ? 'seal' : 'advance');
    try {
      await advance();
    } finally {
      setAdvancing(false);
    }
  }, [advancing, node, advance, sfx]);

  const openAutoCard = useCallback(
    (id: KnowledgeId, action: 'advance' | 'reveal') => {
      setCardModal((prev) => prev ?? { id, mode: 'auto', action });
      void markCardOpened(id);
      sfx('open');
    },
    [markCardOpened, sfx],
  );

  const openOptionalCard = useCallback(
    (id: KnowledgeId) => {
      if (!KNOWLEDGE_MAP[id] || !unlockedIds.includes(id)) return;
      setCardModal((prev) => prev ?? { id, mode: 'optional' });
      sfx('open');
      void markCardOpened(id);
    },
    [markCardOpened, sfx, unlockedIds],
  );

  useEffect(() => {
    if (cardModal) closingCardRef.current = false;
  }, [cardModal]);

  const handleDialogueAdvance = useCallback(() => {
    if (advancing) return;
    const cardId = node?.knowledgeCards[0];
    if (cardId && KNOWLEDGE_MAP[cardId] && !session?.cardsOpened?.includes(cardId)) {
      openAutoCard(cardId, 'advance');
      return;
    }
    void handleAdvance();
  }, [advancing, node, session?.cardsOpened, openAutoCard, handleAdvance]);

  const handleDialogueReveal = useCallback(() => {
    const cardId = node?.knowledgeCards[0];
    if (cardId && KNOWLEDGE_MAP[cardId] && !session?.cardsOpened?.includes(cardId)) {
      openAutoCard(cardId, 'reveal');
      return;
    }
    sfx('tap');
    void revealDecision();
  }, [node, session?.cardsOpened, openAutoCard, sfx, revealDecision]);

  const closeCardModal = useCallback(() => {
    if (!cardModal || closingCardRef.current) return;
    closingCardRef.current = true;
    const { action, mode } = cardModal;
    sfx('close');
    setCardModal(null);
    if (mode !== 'auto') return;
    if (action === 'reveal') {
      sfx('tap');
      void revealDecision();
    } else {
      void handleAdvance();
    }
  }, [cardModal, sfx, handleAdvance, revealDecision]);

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
  const answered = completedQuestions(session.answers);
  const isAlert = node.cellState === 'alert';
  const screenAlert = isAlert || conflictFx;
  const canDecide = node.kind === 'prologue' || node.kind === 'interaction' || node.kind === 'explore';
  const showDecision = canDecide && !trustDialogueActive && (session.decisionNodeId === node.id ||
    (node.questionId === 'Q05' && !!session.answers.Q05) || isTrustQuestion);
  const isExploreDecision = showDecision && node.kind === 'explore';

  return (
    <div
      className={`relative flex h-[100dvh] flex-col overflow-hidden ${
        conflictFx && !settings.reducedMotion ? 'prediction-shake' : ''
      }`}
      data-prediction-fx={conflictFx || undefined}
    >
      <LabEnvironment alert={screenAlert} />

      {/* 顶部：章节名 + 进度 + 科普箱入口 + 二级菜单入口 */}
      <header className="relative z-30 shrink-0">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink/90 via-ink/45 to-transparent"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex h-14 w-full max-w-[1440px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${screenAlert ? 'animate-pulse bg-alertx' : 'bg-cyanx'}`} />
            <span className="min-w-0 truncate text-[13px] font-medium tracking-wide text-frost/90 sm:text-sm">
              {chapterLabel}
            </span>
            <span className="hidden min-w-0 truncate font-hud text-[12px] tracking-[0.1em] text-frost/40 md:inline">
              {node.sceneLabel}{ctx.direction ? ' · ' + ctx.direction.title : ''}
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
              title="科普箱 · 已解锁的科普卡片"
              onClick={() => {
                sfx('open');
                openScienceBox();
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

      {saveError && <p role="alert" className="relative z-10 px-3 text-center text-sm text-alertx">
        {saveError} 请再次点击刚才的操作以重试保存。
      </p>}
      <SyncStatus sessionId={session.id} />

      {isExploreDecision ? (
        /* 虚拟细胞探索：保留可交互的虚拟细胞模型 + 探索面板 */
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-3 overflow-y-auto scroll-thin px-3 pb-5 pt-1 sm:px-6 sm:pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] lg:gap-6 lg:overflow-hidden lg:px-8 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_minmax(430px,480px)]">
          <section className="relative h-[34dvh] min-h-[230px] max-h-[340px] w-full shrink-0 lg:h-full lg:min-h-0 lg:max-h-none">
            <SceneStage preview={preview} />
          </section>
          <section className="scroll-thin flex min-h-0 flex-col lg:overflow-y-auto lg:pb-2 lg:pr-1">
            <div className="vn-surface px-4 py-4 sm:px-5 sm:py-5">
              <InteractionSwitch key={node.id} node={node} openCard={openOptionalCard} />
            </div>
          </section>
        </main>
      ) : trustDialogueActive ? (
        /* 第六题：人物头顶气泡逐句推进，最后一句结束后进入作答界面 */
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col">
          <TrustDialogueScene
            key={node.id}
            node={node}
            ctx={ctx}
            typewriterEnabled={settings.typewriter}
            reducedMotion={settings.reducedMotion}
            locked={conflictFx}
            reaction={conflictFx ? 'prediction-conflict' : null}
            onFinish={() => setTrustReadyFor(node.id)}
          />
        </main>
      ) : showDecision ? (
        /* 答题阶段：角色立绘缩小退到场景一侧/上方，为题目与选项留出空间 */
        <main key={node.questionId === 'Q05' && session.answers.Q05 ? 'report' : node.id} className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col overflow-y-auto scroll-thin lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] lg:gap-6 lg:overflow-hidden lg:px-8 lg:pb-5 xl:grid-cols-[minmax(0,1fr)_minmax(430px,480px)]">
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

                <InteractionSwitch key={node.id} node={node} openCard={openOptionalCard} />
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
            onAdvance={handleDialogueAdvance}
            onRevealDecision={handleDialogueReveal}
            advancing={advancing}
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
          openScienceBox();
        }}
        onExit={() => setExitOpen(true)}
      />
      <ScienceBoxModal
        open={scienceBoxOpen}
        onClose={() => {
          sfx('close');
          setScienceBoxOpen(false);
        }}
        unlockedIds={unlockedIds}
        onRead={markCardOpened}
        direction={ctx.direction}
        branch={ctx.branch}
      />
      <KnowledgeCardModal
        open={Boolean(cardModal)}
        card={cardModal ? KNOWLEDGE_MAP[cardModal.id] : null}
        direction={ctx.direction}
        branch={ctx.branch}
        onClose={closeCardModal}
        primaryLabel={cardModal ? KNOWLEDGE_MAP[cardModal.id].continueLabel : undefined}
        hint={
          cardModal?.mode === 'optional'
            ? '选读内容；关闭后回到研究报告，不影响作答与后续剧情。'
            : '关闭卡片后也会继续当前剧情。'
        }
      />
      <ExitConfirm
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          if (saveError) return;
          sfx('close');
          navigate('/');
        }}
      />



      <AnimatePresence>
        {conflictFx && (
          <PredictionConflictFx key={`conflict-fx-${node.id}`} reducedMotion={settings.reducedMotion} />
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
