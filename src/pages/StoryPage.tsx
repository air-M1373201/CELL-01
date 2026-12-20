import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { getStoryContext } from '../game/branching';
import { CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { COMPLETE_NODE_ID, getStoryNode } from '../data/story';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { SceneStage } from '../components/scene/SceneStage';
import { DialogueBox } from '../components/story/DialogueBox';
import {
  ChapterIntro,
  ExitConfirm,
  KnowledgeModal,
  SettingsModal,
} from '../components/story/StoryOverlays';
import { InteractionSwitch } from '../components/interactions/InteractionSwitch';
import { ConsentPanel } from '../components/interactions/InteractionsCh1';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import { playSfx } from '../services/sound';
import type { ChapterDef, ChapterId, GameSettings, KnowledgeId } from '../game/types';

function HudIconButton({
  icon,
  label,
  onClick,
  active = false,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center border transition-colors sm:h-10 sm:w-10 ${
        active
          ? 'border-cyanx/45 bg-cyanx/10 text-cyanx'
          : 'border-frost/15 bg-ink/60 text-frost/75 hover:border-cyanx/60 hover:text-cyanx'
      }`}
    >
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}

export default function StoryPage(): JSX.Element {
  const navigate = useNavigate();
  const hydrated = useGameStore((s) => s.hydrated);
  const session = useGameStore((s) => s.session);
  const preview = useGameStore((s) => s.preview);
  const settings = useGameStore((s) => s.settings);
  const advance = useGameStore((s) => s.advance);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const sfx = useSfx();

  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [knowledgeFocus, setKnowledgeFocus] = useState<KnowledgeId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [intro, setIntro] = useState<ChapterDef | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const lastChapterRef = useRef<ChapterId | null>(null);

  const finished = session?.status === 'completed';
  const node = useMemo(
    () => (session && !finished ? getStoryNode(session.currentNodeId) : null),
    [session, finished],
  );
  const ctx = useMemo(() => (session && node ? getStoryContext(session) : null), [session, node]);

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

  const openKnowledge = useCallback((id: KnowledgeId | null) => {
    setKnowledgeFocus(id);
    setKnowledgeOpen(true);
  }, []);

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

  const toggleSound = () => {
    const next = !settings.sound;
    updateSettings({ sound: next });
    if (next) playSfx('tap', true);
  };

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
  const answered = Math.min(TOTAL_QUESTIONS, Object.keys(session.answers).length);
  const isAlert = node.cellState === 'alert';

  return (
    <div className="relative flex min-h-[100dvh] flex-col lg:h-[100dvh] lg:overflow-hidden">
      <LabEnvironment alert={isAlert} />

      {/* 顶部 HUD */}
      <header className="relative z-30 shrink-0 border-b border-cyanx/15 bg-ink/70 backdrop-blur-md">
        <div className="mx-auto flex h-[54px] w-full max-w-[1560px] items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
          <button
            type="button"
            onClick={() => {
              sfx('tap');
              setExitOpen(true);
            }}
            className="flex shrink-0 items-center gap-2"
            aria-label="CELL-01 任务进行中，点击保存并退出"
          >
            <span className={`h-2 w-2 rounded-full ${isAlert ? 'bg-alertx' : 'bg-cyanx'} ${isAlert ? 'animate-pulse' : ''}`} />
            <span className="font-display text-glow-cyan text-[12px] font-bold tracking-[0.14em] text-frost sm:text-sm sm:tracking-[0.2em]">
              CELL-01
            </span>
          </button>

          <div className="hidden h-6 w-px bg-frost/10 sm:block" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="hud-kicker hidden md:inline">{chapter.code}</span>
              <span className="truncate text-[12px] font-medium text-frost/85 sm:text-[13px]">
                {chapter.number != null ? `第 ${chapter.number} 章 · ` : ''}
                {chapter.title}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1 min-w-[36px] max-w-[220px] flex-1 overflow-hidden rounded-full bg-frost/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyanx to-bluex transition-[width] duration-500"
                  style={{ width: `${(answered / TOTAL_QUESTIONS) * 100}%` }}
                />
              </div>
              <span className="hud-number shrink-0 text-[10.5px] text-frost/55">
                科研进度 {answered}/{TOTAL_QUESTIONS}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <HudIconButton icon="book-open" label="打开科普知识库" onClick={() => openKnowledge(null)} />
            <HudIconButton
              icon={settings.sound ? 'volume-2' : 'volume-x'}
              label={settings.sound ? '关闭音效' : '开启音效'}
              onClick={toggleSound}
              active={settings.sound}
            />
            <HudIconButton
              icon="settings"
              label="显示与音效设置"
              onClick={() => {
                sfx('tap');
                setSettingsOpen(true);
              }}
            />
            <HudIconButton
              icon="log-out"
              label="保存并退出"
              onClick={() => {
                sfx('tap');
                setExitOpen(true);
              }}
            />
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1560px] flex-1 flex-col gap-3 px-3 pb-6 pt-3 sm:px-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(390px,470px)] lg:gap-4 lg:overflow-hidden lg:px-6 lg:pb-4 xl:grid-cols-[minmax(0,1fr)_minmax(420px,500px)]">
        <section className="relative h-[39dvh] min-h-[250px] max-h-[410px] w-full lg:h-full lg:min-h-0 lg:max-h-none">
          <SceneStage session={session} node={node} preview={preview} />
        </section>

        <section className="scroll-thin flex min-h-0 flex-col gap-2.5 lg:overflow-y-auto lg:pb-1 lg:pr-1.5">
          <DialogueBox
            key={node.id}
            node={node}
            ctx={ctx}
            typewriterEnabled={settings.typewriter}
            onOpenKnowledge={openKnowledge}
            onAdvance={() => void handleAdvance()}
            advancing={advancing}
          />

          {node.kind === 'prologue' && <ConsentPanel />}

          {(node.kind === 'interaction' || node.kind === 'explore') && (
            <HoloPanel strong brackets className="px-3.5 py-3.5 sm:px-5 sm:py-4">
              <InteractionSwitch node={node} />
            </HoloPanel>
          )}

          {node.kind === 'feedback' && (
            <div className="flex items-center gap-2 px-1 text-[11px] leading-snug text-frost/40">
              <Icon name="check-circle" className="h-3.5 w-3.5 shrink-0 text-cyanx/60" />
              进度已自动保存在本机；可随时点击右上角退出，下次从这里附近的进度继续。
            </div>
          )}
        </section>
      </main>

      <KnowledgeModal open={knowledgeOpen} onClose={() => setKnowledgeOpen(false)} focusId={knowledgeFocus} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={handleSettingsChange}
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
