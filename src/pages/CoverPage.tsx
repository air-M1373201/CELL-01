import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { storageNotice } from '../services/surveyService';
import { completedQuestions, getStoryNode } from '../data/story';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { CELL01Core } from '../components/cell/CELL01Core';
import { BootSequence } from '../components/cover/BootSequence';
import { SettingsModal } from '../components/story/StoryOverlays';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel, Modal } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import { playSfx } from '../services/sound';
import type { GameSettings } from '../game/types';

function AboutModal({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const sections: { icon: string; title: string; body: string }[] = [
    {
      icon: 'dna',
      title: '项目背景',
      body: `CELL-01 是 iGEM 团队「虚拟细胞与 AI Agent 自迭代」项目的沉浸式科普调研环节。你将以科研探索员身份进入一间未来生命科学实验室，与虚拟细胞 AI Agent「CELL-01」一起完成 ${TOTAL_QUESTIONS} 项科研协作决策，体验并思考 AI 参与生命科学研究的可能方式、边界与责任。`,
    },
    {
      icon: 'list-checks',
      title: '调研内容',
      body: `体验包含序章与 6 个章节、${TOTAL_QUESTIONS} 道主线调研题，以及 7 张科普卡片和 1 张研究档案卡：它们会随剧情解锁，收入「科普箱」，研究间隙可随时打开重看。预计约 5–8 分钟（实际时长因阅读与思考速度而异）。完成后可在协作档案页留下一封选填的信。题目没有标准答案，不评估知识水平，也不对你的选择作对错评判。`,
    },
    {
      icon: 'shield',
      title: '匿名与自愿',
      body: '参与完全自愿，可随时退出；开放反馈与后续访谈均为选填。我们不收集姓名、电话号码、学校、精确位置等可识别个人身份的信息；系统仅生成随机匿名编号，记录你的选择、作答时间与耗时。',
    },
    {
      icon: 'database',
      title: '数据用途与存储',
      body: '匿名作答仅用于 iGEM 团队调研的统计分析。' + storageNotice,
    },
    {
      icon: 'info',
      title: '重要声明',
      body: 'CELL-01 是虚构的科幻角色，体验中的实验、预测、报告与异常事件均为模拟演示，不执行任何真实生物实验；页面中的细胞图像、预测曲线均为示意数据，不构成科学结论或医疗建议。',
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="关于本项目"
      kicker="ABOUT // CELL-01 科普调研"
      footer={
        <div className="flex justify-end">
          <HoloButton variant="primary" icon="check" onClick={onClose}>
            我知道了
          </HoloButton>
        </div>
      }
    >
      <div className="space-y-3.5">
        {sections.map((s) => (
          <div key={s.title} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-cyanx/30 bg-cyanx/[0.07] text-cyanx">
              <Icon name={s.icon} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-frost">{s.title}</h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-frost/70">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function CoverPage(): JSX.Element {
  const navigate = useNavigate();
  const hydrated = useGameStore((s) => s.hydrated);
  const session = useGameStore((s) => s.session);
  const lastCompleted = useGameStore((s) => s.lastCompletedSession);
  const settings = useGameStore((s) => s.settings);
  const startNewSession = useGameStore((s) => s.startNewSession);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const sfx = useSfx();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [booting, setBooting] = useState(false);
  const [starting, setStarting] = useState(false);

  const error = useGameStore((s) => s.error);
  const forget = useGameStore((s) => s.forgetParticipant);
  const inProgress = session?.status === 'in_progress';
  const answeredCount = inProgress && session ? completedQuestions(session.answers) : 0;
  const resumeNode = inProgress && session ? getStoryNode(session.currentNodeId) : null;
  const resumeChapter = CHAPTER_MAP[resumeNode?.chapterId ?? 'prologue'] ?? CHAPTER_MAP.prologue;

  const beginNewSession = async () => {
    if (starting) return;
    setStarting(true);
    sfx('confirm');
    try {
      if (!(await startNewSession())) return;
      setResetConfirmOpen(false);
      setBooting(true);
    } finally {
      setStarting(false);
    }
  };

  const handleStartClick = () => {
    sfx('tap');
    if (inProgress) {
      setResetConfirmOpen(true);
      return;
    }
    void beginNewSession();
  };

  const handleContinue = () => {
    sfx('confirm');
    navigate('/story');
  };

  const handleBootDone = useCallback(() => {
    navigate('/story', { replace: true });
  }, [navigate]);

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    updateSettings(patch);
    if (patch.sound === true) playSfx('tap', true);
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden">
      <LabEnvironment />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[1320px] flex-col px-4 pb-4 pt-4 sm:px-6 lg:px-8">
        {/* 顶部栏 */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.9)]" />
            <span className="hud-kicker truncate text-[10.5px] sm:text-[11px]">FUTURE BIO LAB</span>
            <span className="hidden text-[11px] text-frost/40 sm:inline">// 虚拟细胞与 AI 科研协作体验</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx('tap');
                setAboutOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 border border-frost/15 bg-ink/60 px-2.5 text-[12px] text-frost/75 transition-colors hover:border-cyanx/55 hover:text-cyanx"
            >
              <Icon name="info" className="h-3.5 w-3.5" />
              关于本项目
            </button>
            <button
              type="button"
              aria-label="显示与音效设置"
              title="显示与音效设置"
              onClick={() => {
                sfx('tap');
                setSettingsOpen(true);
              }}
              className="flex h-9 w-9 items-center justify-center border border-frost/15 bg-ink/60 text-frost/75 transition-colors hover:border-cyanx/55 hover:text-cyanx"
            >
              <Icon name="settings" className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* 主视觉 */}
        <main className="grid flex-1 items-center gap-2 py-3 sm:gap-4 lg:grid-cols-[1.08fr_0.92fr] lg:gap-8 lg:py-2">
          {/* 全息核心 */}
          <section className="relative order-1 mx-auto aspect-square w-full max-w-[190px] sm:max-w-[300px] lg:order-2 lg:max-w-[540px]">
            <div className="pointer-events-none absolute inset-[6%] rounded-full border border-cyanx/10" />
            <div className="pointer-events-none absolute inset-[16%] animate-spin-slower rounded-full border border-dashed border-cyanx/20" />
            <div className="pointer-events-none absolute inset-[28%] rounded-full border border-cyanx/15" />
            <div className="pointer-events-none absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-cyanx/50" />
            <div className="pointer-events-none absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-cyanx/50" />

            <CELL01Core state="idle" className="absolute inset-0 h-full w-full" />

            <div className="absolute left-1 top-3 hidden items-center gap-1.5 border border-cyanx/30 bg-ink/70 px-2 py-1 sm:flex lg:left-2 lg:top-6">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyanx" />
              <span className="hud-kicker text-[10px]">SYSTEM ONLINE</span>
            </div>
            <div className="absolute right-1 top-4 hidden text-right md:block lg:right-2 lg:top-8">
              <div className="hud-number text-[10.5px] leading-relaxed text-cyanx/70">MODEL v0.9-sim</div>
              <div className="hud-number text-[10.5px] leading-relaxed text-frost/40">HOLO-LINK STANDBY</div>
            </div>

            <HoloPanel className="absolute -bottom-1 left-0 hidden max-w-[280px] px-3 py-2.5 lg:block">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center border border-cyanx/45 bg-cyanx/10 text-cyanx">
                  <Icon name="cpu" className="h-3.5 w-3.5" />
                </span>
                <span className="font-hud text-[11px] font-semibold tracking-[0.16em] text-cyanx/90">CELL-01</span>
                <span className="text-[10px] text-frost/40">虚拟细胞 AI Agent</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-frost/80">
                你好，我是 CELL-01。实验室准备好了，等你来选第一项任务。
              </p>
            </HoloPanel>
          </section>

          {/* 文字与入口 */}
          <section className="order-2 text-center lg:order-1 lg:text-left">
            <div className="hud-kicker text-[10.5px] sm:text-[11px]">
              iGEM · VIRTUAL CELL × AI AGENT · 沉浸式互动叙事
            </div>

            <h1 className="font-display text-glow-cyan mt-2 text-[46px] font-bold leading-none tracking-[0.08em] text-frost sm:text-6xl lg:text-7xl xl:text-[84px]">
              CELL-01
            </h1>

            <p className="mt-3 text-xl font-semibold tracking-wide text-frost sm:text-2xl lg:text-[32px]">
              你的第一位 <span className="text-cyanx">AI 科研伙伴</span>
            </p>

            <p className="mx-auto mt-3 max-w-xl border-l-0 text-sm leading-relaxed text-frost/75 sm:text-base lg:mx-0 lg:border-l-2 lg:border-cyanx/50 lg:pl-3.5">
              一条出乎意料的细胞信号，值得继续追查吗？
            </p>

            <p className="mx-auto mt-2.5 max-w-xl text-[12.5px] leading-relaxed text-frost/50 lg:mx-0 lg:text-[13px]">
              进入未来生命科学实验室，与虚拟细胞 AI Agent 一起完成 {TOTAL_QUESTIONS} 项科研协作决策。
              你的每一个选择，都将成为未来科研系统设计的参考。
            </p>

            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 lg:justify-start">
              <span className="chip">约 5–8 分钟</span>
              <span className="chip">{TOTAL_QUESTIONS} 项任务</span>
              <span className="chip">匿名参与</span>
              <span className="chip">自愿退出</span>
              <span className="chip">无标准答案</span>
            </div>

            <div className="mt-5 flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start">
              {inProgress && session ? (
                <>
                  <HoloButton
                    variant="primary"
                    icon="play"
                    onClick={handleContinue}
                    className="min-h-[52px] px-7 text-base"
                  >
                    继续上次任务
                  </HoloButton>
                  <HoloButton
                    variant="ghost"
                    icon="refresh-cw"
                    loading={starting}
                    onClick={handleStartClick}
                    className="min-h-[52px]"
                  >
                    开启新任务
                  </HoloButton>
                </>
              ) : (
                <HoloButton
                  variant="primary"
                  icon="rocket"
                  loading={starting}
                  onClick={handleStartClick}
                  className="min-h-[52px] px-7 text-base"
                >
                  开启科研任务
                </HoloButton>
              )}

              {session && (inProgress || lastCompleted) && (
                <HoloButton variant="ghost" icon="users" onClick={forget}>切换参与者</HoloButton>
              )}
              {lastCompleted && (
                <HoloButton
                  variant="ghost"
                  icon="scroll-text"
                  onClick={() => {
                    sfx('open');
                    navigate('/archive');
                  }}
                  className="min-h-[52px]"
                >
                  查看上次协作档案
                </HoloButton>
              )}
            </div>

            {error && <p className="mt-2 text-sm text-alertx" role="alert">{error}</p>}
            {inProgress && session && (
              <p className="mx-auto mt-2.5 flex max-w-xl items-center justify-center gap-1.5 text-[11.5px] text-frost/50 lg:mx-0 lg:justify-start">
                <Icon name="save" className="h-3.5 w-3.5 shrink-0 text-cyanx/70" />
                检测到未完成任务：已完成 {answeredCount}/{TOTAL_QUESTIONS} 题 · 当前「{resumeChapter.title}」· 进度已保存，请保留本标签页
              </p>
            )}
            {!inProgress && hydrated && lastCompleted?.completedAt && (
              <p className="mx-auto mt-2.5 max-w-xl text-[11.5px] text-frost/45 lg:mx-0">
                最近一次完成：
                {new Date(lastCompleted.completedAt).toLocaleString('zh-CN', {
                  month: 'numeric',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                ，可在协作档案中查看或导出。
              </p>
            )}
          </section>
        </main>

        {/* 底部声明 */}
        <footer className="mt-auto flex flex-col gap-2 border-t border-frost/10 pt-3 text-[11px] text-frost/40 sm:flex-row sm:items-center sm:justify-between">
          <span className="leading-relaxed">
            虚构科幻科普模拟 · 不执行真实生物实验 · 匿名参与，不收集个人身份信息
          </span>
          <div className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => {
                sfx('tap');
                setAboutOpen(true);
              }}
              className="inline-flex items-center gap-1 text-frost/55 underline decoration-dotted underline-offset-4 transition-colors hover:text-cyanx"
            >
              <Icon name="info" className="h-3 w-3" />
              关于本项目与数据说明
            </button>
            <button
              type="button"
              onClick={() => navigate('/research-admin')}
              className="inline-flex items-center gap-1 text-frost/55 underline decoration-dotted underline-offset-4 transition-colors hover:text-cyanx"
            >
              <Icon name="lock" className="h-3 w-3" />
              研究人员入口
            </button>
          </div>
        </footer>
      </div>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={handleSettingsChange}
      />

      <Modal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        size="sm"
        title="开启新的科研任务？"
        kicker="NEW SESSION // 覆盖继续入口"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <HoloButton variant="ghost" onClick={() => setResetConfirmOpen(false)}>
              继续当前任务
            </HoloButton>
            <HoloButton variant="primary" icon="rocket" loading={starting} onClick={() => void beginNewSession()}>
              开启新任务
            </HoloButton>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-frost/85">
          你有一份未完成的进度（已完成 <span className="hud-number text-cyanx">{answeredCount}</span>/{TOTAL_QUESTIONS} 题，当前「
          {resumeChapter.title}」）。
        </p>
        <p className="mt-2 text-xs leading-relaxed text-frost/55">
          开始新任务后，封面上的「继续上次任务」将指向新任务。原来的作答记录仍保留，但不能再从封面继续这份进度。
        </p>
      </Modal>

      <AnimatePresence>{booting && <BootSequence key="boot" onDone={handleBootDone} />}</AnimatePresence>
    </div>
  );
}
