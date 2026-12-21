import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { buildArchiveProfile } from '../game/resultGenerator';
import { PERMISSION_DEFS, MAIN_QUESTIONS, getQuestion } from '../data/questions';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { BootSequence } from '../components/cover/BootSequence';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import {
  buildArchiveSummaryText,
  copyText,
  downloadJson,
  exportStamp,
  formatDuration,
} from '../services/exportCsv';
import { downloadArchiveImage } from '../services/archiveImage';
import type { ArchiveProfile, FollowUpRecord, GameSession } from '../game/types';

/* ───────────────────────── 信任变化曲线 ───────────────────────── */
function TrustCurve({ points }: { points: ArchiveProfile['trustPoints'] }): JSX.Element {
  const W = 680;
  const H = 236;
  const left = 82;
  const right = 22;
  const top = 20;
  const bottom = 62;
  const innerW = W - left - right;
  const innerH = H - top - bottom;
  const count = Math.max(1, points.length - 1);
  const xOf = (i: number) => left + (innerW / count) * i;
  const yOf = (score: number) => top + (1 - score / 4) * innerH;

  const levelLabels = ['完全不信任', '比较不信任', '一般', '比较信任', '非常信任'];
  const geometry = points.map((p, i) => ({
    ...p,
    x: xOf(i),
    y: p.score === null ? yOf(2) : yOf(p.score),
  }));

  const aria = `信任变化曲线：${points
    .map((p) => `${p.label}${p.optionId ? p.trustLabel : '未记录'}`)
    .join('，')}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={aria}>
      {/* 水平刻度 */}
      {[0, 1, 2, 3, 4].map((score) => (
        <g key={score}>
          <line
            x1={left}
            y1={yOf(score)}
            x2={W - right}
            y2={yOf(score)}
            stroke={score === 2 ? 'rgba(230,241,255,0.16)' : 'rgba(230,241,255,0.08)'}
            strokeDasharray={score === 2 ? '3 4' : undefined}
          />
          <text x={left - 10} y={yOf(score) + 3.5} textAnchor="end" fontSize="10" fill="rgba(230,241,255,0.45)">
            {levelLabels[score]}
          </text>
        </g>
      ))}
      {/* 竖向参考线 */}
      {geometry.map((p) => (
        <line
          key={`v-${p.stageKey}`}
          x1={p.x}
          y1={top}
          x2={p.x}
          y2={H - bottom + 4}
          stroke="rgba(0,217,255,0.07)"
        />
      ))}

      {/* 折线（遇到「信息不足」时断开） */}
      {geometry.slice(1).map((curr, idx) => {
        const prev = geometry[idx];
        if (prev.score === null || curr.score === null) return null;
        return (
          <g key={`seg-${curr.stageKey}`}>
            <line x1={prev.x} y1={prev.y} x2={curr.x} y2={curr.y} stroke="rgba(0,217,255,0.2)" strokeWidth="7" strokeLinecap="round" />
            <line x1={prev.x} y1={prev.y} x2={curr.x} y2={curr.y} stroke="#00D9FF" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      })}

      {/* 数据点 */}
      {geometry.map((p) => (
        <g key={p.stageKey}>
          {p.score === null ? (
            <g transform={`translate(${p.x}, ${p.y})`}>
              <rect
                x={-6.5}
                y={-6.5}
                width={13}
                height={13}
                transform="rotate(45)"
                fill="#0B1628"
                stroke="rgba(230,241,255,0.65)"
                strokeWidth="1.4"
                strokeDasharray="3 2.5"
              />
              <text textAnchor="middle" y="3.6" fontSize="10" fill="rgba(230,241,255,0.8)">
                ?
              </text>
            </g>
          ) : (
            <>
              <circle cx={p.x} cy={p.y} r="9" fill="rgba(0,217,255,0.16)" />
              <circle cx={p.x} cy={p.y} r="5" fill="#050B16" stroke="#00D9FF" strokeWidth="2.4" />
              <circle cx={p.x} cy={p.y} r="1.8" fill="#C8F7FF" />
            </>
          )}
          <text x={p.x} y={H - 34} textAnchor="middle" fontSize="11" fill="rgba(230,241,255,0.8)">
            {p.label}
          </text>
          <text x={p.x} y={H - 16} textAnchor="middle" fontSize="9.5" fill="rgba(0,217,255,0.78)">
            {p.optionId ? (p.optionId === 'T6' ? '无法判断' : p.trustLabel) : '未记录'}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ───────────────────────── 小部件 ───────────────────────── */
function SectionHeader({ icon, title, kicker, right }: { icon: string; title: string; kicker?: string; right?: React.ReactNode }): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyanx/40 bg-cyanx/[0.08] text-cyanx">
          <Icon name={icon} className="h-3.5 w-3.5" />
        </span>
        <div>
          {kicker && <div className="hud-kicker text-[10px]">{kicker}</div>}
          <h2 className="text-[14px] font-semibold tracking-wide text-frost">{title}</h2>
        </div>
      </div>
      {right}
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-frost/[0.07] py-2 last:border-b-0">
      <span className="shrink-0 text-xs text-frost/50">{label}</span>
      <span className="min-w-0 text-right text-[12.5px] leading-relaxed text-frost/90">{children}</span>
    </div>
  );
}

const WILLING_OPTIONS: { id: Exclude<FollowUpRecord['willing'], ''>; label: string }[] = [
  { id: 'yes', label: '愿意' },
  { id: 'unsure', label: '暂不确定' },
  { id: 'no', label: '暂不愿意' },
];

/* ───────────────────────── 08 给未来科研伙伴的一封信（档案页选填留言） ───────────────────────── */
const LETTER_MAX = 500;

function LetterPanel({
  target,
  onUpdated,
  showNotice,
}: {
  target: GameSession;
  onUpdated: (session: GameSession) => void;
  showNotice: (message: string) => void;
}): JSX.Element {
  const saveArchiveLetter = useGameStore((s) => s.saveArchiveLetter);
  const sfx = useSfx();
  const prompt =
    getQuestion('Q17')?.prompt ??
    '“如果未来的我能够真正参与生命科学研究，你希望我成为什么样的科研伙伴？又有哪些事情是你希望我始终注意的？”';

  const answer = target.answers.Q17;
  const sealedText = answer && !answer.skipped ? answer.answerText : '';
  const hasLetter = sealedText.length > 0;
  const skipped = Boolean(answer?.skipped) && !hasLetter;

  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [text, setText] = useState(sealedText);
  const [busy, setBusy] = useState<'seal' | 'skip' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answerKey = `${target.id}:${answer?.answeredAt ?? ''}:${answer?.skipped ? 'skip' : 'text'}:${sealedText.length}`;
  useEffect(() => {
    setMode('view');
    setText(sealedText);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answerKey]);

  const formOpen = mode === 'edit' || (!hasLetter && !skipped);
  const trimmed = text.trim();
  const chipLabel = hasLetter ? '已封存' : skipped ? '已跳过（选填）' : formOpen ? '选填 · 书写中' : '未填写（选填）';

  const startEdit = (initial: string) => {
    setText(initial);
    setError(null);
    setMode('edit');
    sfx('tap');
  };

  const seal = async () => {
    if (busy) return;
    if (!trimmed) {
      setError('请写下你想说的话，或选择跳过。');
      return;
    }
    setBusy('seal');
    setError(null);
    try {
      const updated = await saveArchiveLetter(target.id, { answerText: text });
      if (updated) {
        sfx('seal');
        setMode('view');
        onUpdated(updated);
        showNotice(hasLetter ? '留言修改已保存，并同步到你的协作档案。' : '信件已封存，并写入你的协作档案。');
      } else {
        setError('保存失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 保存档案留言失败', err);
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
    } finally {
      setBusy(null);
    }
  };

  const skip = async () => {
    if (busy) return;
    setBusy('skip');
    setError(null);
    try {
      const updated = await saveArchiveLetter(target.id, { skipped: true });
      if (updated) {
        sfx('advance');
        setMode('view');
        onUpdated(updated);
        showNotice('已记录你的选择：不留言（选填）。');
      } else {
        setError('保存失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 跳过档案留言失败', err);
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
    } finally {
      setBusy(null);
    }
  };

  return (
    <HoloPanel className="px-4 py-4 sm:px-5">
      <SectionHeader
        icon="bookmark"
        kicker="08 // LETTER TO THE FUTURE · 选填"
        title="给未来科研伙伴的一封信"
        right={<span className="chip" data-testid="archive-letter-status">{chipLabel}</span>}
      />

      {formOpen ? (
        <div className="mt-2.5">
          <p className="text-[12.5px] leading-relaxed text-frost/70">{prompt}</p>
          <div className="relative mt-1.5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, LETTER_MAX))}
              maxLength={LETTER_MAX}
              rows={5}
              aria-label="给未来科研伙伴的一封信"
              data-testid="archive-letter-input"
              placeholder="写下你想对未来科研伙伴说的话……（选填）"
              className="holo-input scroll-thin min-h-[130px] w-full resize-y text-[13.5px] leading-relaxed"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-frost/45">
              <span>这是一道选填留言：可以写下期待、顾虑或建议，也可以略过。</span>
              <span className={`hud-number shrink-0 text-[11px] ${text.length >= LETTER_MAX ? 'text-cyanx' : ''}`}>
                {text.length} / {LETTER_MAX}
              </span>
            </div>
          </div>
          {error && <p className="mt-2 text-xs text-alertx">{error}</p>}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <HoloButton
              variant="primary"
              icon="bookmark"
              loading={busy === 'seal'}
              disabled={busy !== null || trimmed.length === 0}
              onClick={() => void seal()}
              data-testid="archive-letter-seal"
              className="w-full sm:w-auto"
            >
              {hasLetter ? '保存修改' : '封存这封信'}
            </HoloButton>
            {!hasLetter && !skipped && (
              <HoloButton
                variant="ghost"
                icon="arrow-right"
                loading={busy === 'skip'}
                disabled={busy !== null}
                onClick={() => void skip()}
                data-testid="archive-letter-skip"
                className="w-full sm:w-auto"
              >
                跳过，不留言
              </HoloButton>
            )}
            {mode === 'edit' && (hasLetter || skipped) && (
              <HoloButton
                variant="ghost"
                icon="x"
                disabled={busy !== null}
                onClick={() => {
                  setMode('view');
                  setText(sealedText);
                  setError(null);
                  sfx('tap');
                }}
                data-testid="archive-letter-cancel"
                className="w-full sm:w-auto"
              >
                取消修改
              </HoloButton>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
            信件会匿名纳入你的协作档案；请勿写入姓名、学校等个人身份信息。
          </p>
        </div>
      ) : hasLetter ? (
        <div className="mt-3">
          <blockquote className="whitespace-pre-wrap border-l-2 border-cyanx/50 bg-ink/40 px-3 py-2.5 text-[13px] leading-relaxed text-frost/85">
            {sealedText}
          </blockquote>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <HoloButton
              variant="ghost"
              icon="bookmark"
              onClick={() => startEdit(sealedText)}
              data-testid="archive-letter-edit"
            >
              修改留言
            </HoloButton>
            <span className="text-[11px] text-frost/40">修改会覆盖此前封存的内容，仍按匿名编号保存。</span>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-[12.5px] leading-relaxed text-frost/55">
            你选择了跳过这封选填信件。这个选择同样会被如实记录，不会影响你的协作档案。
          </p>
          <div className="mt-3">
            <HoloButton
              variant="ghost"
              icon="bookmark"
              onClick={() => startEdit('')}
              data-testid="archive-letter-write"
            >
              改为写信
            </HoloButton>
          </div>
        </div>
      )}
    </HoloPanel>
  );
}

/* ───────────────────────── 结局档案页 ───────────────────────── */
export default function ArchivePage(): JSX.Element {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionIdParam = searchParams.get('sessionId');
  const hydrated = useGameStore((s) => s.hydrated);
  const liveSession = useGameStore((s) => s.session);
  const loadSession = useGameStore((s) => s.loadSession);
  const submitFollowUp = useGameStore((s) => s.submitFollowUp);
  const startNewSession = useGameStore((s) => s.startNewSession);
  const sfx = useSfx();

  const [target, setTarget] = useState<GameSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [starting, setStarting] = useState(false);
  const [booting, setBooting] = useState(false);
  const [willing, setWilling] = useState<FollowUpRecord['willing']>('');
  const [feedback, setFeedback] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const noticeTimer = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3600);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let found: GameSession | null = null;
        if (sessionIdParam) {
          found = await loadSession(sessionIdParam);
        } else {
          const state = useGameStore.getState();
          found = state.session?.status === 'completed' ? state.session : state.lastCompletedSession;
          if (!found) {
            await state.refreshLastCompleted();
            found = useGameStore.getState().lastCompletedSession;
          }
        }
        if (!cancelled) setTarget(found);
      } catch (error) {
        console.warn('[CELL-01] 读取协作档案失败', error);
        if (!cancelled) setTarget(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, sessionIdParam, loadSession]);

  const targetId = target?.id ?? null;
  const followUpStamp = target?.followUp?.submittedAt ?? '';
  useEffect(() => {
    const followUp = target?.followUp;
    setWilling(followUp?.willing ?? '');
    setFeedback(followUp?.feedback ?? '');
  }, [targetId, followUpStamp]);

  const profile = useMemo(
    () => (target && target.status === 'completed' ? buildArchiveProfile(target) : null),
    [target],
  );

  const handleBootDone = useCallback(() => {
    navigate('/story', { replace: true });
  }, [navigate]);

  const handleSaveImage = async () => {
    if (!profile || generating) return;
    setGenerating(true);
    sfx('seal');
    try {
      const ok = await downloadArchiveImage(profile, exportStamp());
      showNotice(ok ? '协作档案图片已生成，并开始下载。' : '生成图片失败，请更换浏览器后重试。');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!profile) return;
    sfx('tap');
    const ok = await copyText(buildArchiveSummaryText(profile));
    showNotice(ok ? '档案摘要已复制到剪贴板，可直接粘贴分享。' : '复制失败，请手动选择文本复制。');
  };

  const handleShare = async () => {
    if (!profile) return;
    const summary = buildArchiveSummaryText(profile);
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string }) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: 'CELL-01 人机科研协作档案', text: summary });
        sfx('confirm');
        return;
      } catch {
        return;
      }
    }
    const ok = await copyText(summary);
    showNotice(ok ? '当前浏览器不支持系统分享，已将档案摘要复制到剪贴板。' : '分享未完成，请尝试复制摘要。');
  };

  const handleDownloadJson = () => {
    if (!target || !profile) return;
    sfx('tap');
    downloadJson(`CELL-01-archive-${profile.participantId}-${exportStamp()}.json`, {
      exportedAt: new Date().toISOString(),
      archive: profile,
      session: target,
    });
    showNotice('个人档案 JSON 已开始下载。');
  };

  const handleRetry = async () => {
    if (starting) return;
    setStarting(true);
    sfx('confirm');
    try {
      await startNewSession();
      setBooting(true);
    } finally {
      setStarting(false);
    }
  };

  const handleFollowUp = async () => {
    if (!target || savingFollowUp) return;
    setSavingFollowUp(true);
    try {
      const updated = await submitFollowUp(target.id, { willing, feedback });
      sfx('confirm');
      if (updated) setTarget(updated);
      showNotice('反馈已记录，感谢你的分享。');
    } catch (error) {
      console.error('[CELL-01] 保存反馈失败', error);
      showNotice('保存反馈失败，请稍后重试。');
    } finally {
      setSavingFollowUp(false);
    }
  };

  /* ── 加载 / 空状态 / 未完成状态 ── */
  if (!hydrated || loading) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center">
        <LabEnvironment />
        <div className="relative z-10 text-center">
          <div className="hud-kicker">LOADING // 正在读取协作档案</div>
          <div className="font-display mt-3 text-lg tracking-[0.25em] text-frost/80">CELL-01</div>
        </div>
      </div>
    );
  }

  if (!target) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4">
        <LabEnvironment />
        <HoloPanel brackets className="relative z-10 w-full max-w-md px-5 py-6 text-center">
          <div className="hud-kicker">ARCHIVE NOT FOUND // 暂无协作档案</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">还没有已完成的协作档案</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-frost/65">
            完成全部科研协作流程后，这里会生成属于你的《CELL-01 人机科研协作档案》。
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <HoloButton variant="primary" icon="rocket" onClick={() => navigate('/')}>
              前往封面开启任务
            </HoloButton>
            <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
          </div>
        </HoloPanel>
      </div>
    );
  }

  if (target.status !== 'completed' || !profile) {
    const canResume = liveSession?.id === target.id && liveSession.status === 'in_progress';
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4">
        <LabEnvironment />
        <HoloPanel brackets className="relative z-10 w-full max-w-md px-5 py-6 text-center">
          <div className="hud-kicker">ARCHIVE PENDING // 档案尚未生成</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">这份任务尚未完成</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-frost/65">
            完成全部 {MAIN_QUESTIONS.length} 项主线科研协作互动后，才会生成《CELL-01 人机科研协作档案》。当前已记录{' '}
            {MAIN_QUESTIONS.filter((q) => Boolean(target.answers[q.id])).length}/{MAIN_QUESTIONS.length} 题。
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            {canResume && (
              <HoloButton variant="primary" icon="play" onClick={() => navigate('/story')}>
                继续当前任务
              </HoloButton>
            )}
            <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
          </div>
        </HoloPanel>
      </div>
    );
  }

  const completedDate = (() => {
    const d = new Date(profile.completedAt);
    if (Number.isNaN(d.getTime())) return '未记录';
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const elapsedMs =
    target.startedAt && target.completedAt ? Date.parse(target.completedAt) - Date.parse(target.startedAt) : 0;
  const elapsedLabel = elapsedMs > 0 ? formatDuration(elapsedMs) : null;
  const canShare = typeof navigator !== 'undefined' && typeof (navigator as Navigator & { share?: unknown }).share === 'function';

  return (
    <div className="relative min-h-[100dvh]">
      <LabEnvironment />

      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-3 pb-10 pt-4 sm:px-5 lg:px-6">
        {/* 顶部栏 */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.9)]" />
            <span className="font-display text-glow-cyan text-sm font-bold tracking-[0.2em] text-frost">CELL-01</span>
            <span className="hidden text-[11px] text-frost/40 sm:inline">// 人机科研协作档案</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <HoloButton size="sm" variant="ghost" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
          </div>
        </header>

        {/* 档案头 */}
        <HoloPanel strong brackets className="mt-3 px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="hud-kicker">ARCHIVE // 结局档案 · 虚构科普模拟</div>
              <h1 className="font-display mt-2 text-[22px] font-bold leading-tight tracking-wide text-frost sm:text-3xl">
                《CELL-01 人机科研协作档案》
              </h1>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-frost/65">
                你的每一次选择，都将成为未来设计的参考。以下回顾仅呈现你在本次虚拟科研协作中的选择与变化，不做人格分类、价值评判或知识评分。
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="chip">
                  <Icon name="fingerprint" className="h-3 w-3" />
                  匿名编号 {profile.participantId}
                </span>
                <span className="chip">
                  <Icon name="check-circle" className="h-3 w-3" />
                  已完成 {profile.answeredCount}/{profile.totalQuestions} 项互动
                </span>
                {elapsedLabel && (
                  <span className="chip">
                    <Icon name="clock" className="h-3 w-3" />
                    本次用时 {elapsedLabel}
                  </span>
                )}
                <span className="chip">完成于 {completedDate}</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <HoloPanel className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-cyanx/45 bg-cyanx/10 text-cyanx">
                  <Icon name="activity" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="hud-kicker text-[9.5px]">协作回顾 · 非人格分类</div>
                  <div className="text-[13px] font-semibold text-frost">
                    {profile.trustChanged ? '四轮信任评价有所变化' : '四轮信任评价保持一致'}
                  </div>
                </div>
              </HoloPanel>
            </div>
          </div>
          <p className="mt-3 border-t border-frost/10 pt-2.5 text-[11px] leading-relaxed text-frost/45">
            本档案依据你在本次虚构科研模拟中的实际选择生成，不划分固定人格类型、不预设标准答案、不排名，也不把一次体验解释为长期稳定的价值观。
          </p>
        </HoloPanel>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* 01 研究方向 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="compass" kicker="01 // RESEARCH DIRECTION" title="研究方向" />
            <div className="mt-2">
              <InfoRow label="研究方向">
                {profile.direction?.title ?? '未记录'}
                {profile.directionAssignedBySystem && (
                  <span className="chip-violet ml-1.5 inline-flex items-center border px-1.5 py-0 text-[10px]">系统随机分配</span>
                )}
              </InfoRow>
              {profile.direction && (
                <InfoRow label="模拟项目">
                  {profile.direction.programName}
                  <span className="block text-[11px] text-frost/45">{profile.direction.modelSystem}</span>
                </InfoRow>
              )}
              <InfoRow label="协作模式">{profile.collaborationModeLabel}</InfoRow>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
              方向只影响模拟情境，不设优劣；你在过程中做出的其他选择记录在下方各项中。
            </p>
          </HoloPanel>

          {/* 02 对虚拟细胞与 Agent 的期待 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="zap" kicker="02 // EXPECTATIONS" title="对虚拟细胞与 AI 的期待" />
            <div className="mt-2">
              {profile.expectationPoints.map((p) => (
                <InfoRow key={p.key} label={p.label}>
                  {p.value}
                </InfoRow>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              <div className="text-[11px] text-frost/45">系统升级计划的 6 点分配</div>
              {profile.upgradeAllocation.map((u) => (
                <div key={u.id} className="flex items-center gap-2.5">
                  <span className="w-[92px] shrink-0 truncate text-xs text-frost/70">{u.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-frost/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyanx to-bluex"
                      style={{ width: `${(u.points / 6) * 100}%` }}
                    />
                  </div>
                  <span className="hud-number w-9 shrink-0 text-right text-xs text-frost/80">{u.points} 点</span>
                </div>
              ))}
            </div>
          </HoloPanel>

          {/* 03 AI 自主权限设置倾向 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader
              icon="shield-check"
              kicker="03 // AUTONOMY & PERMISSIONS"
              title="AI 自主权限设置倾向"
              right={<span className="chip">{profile.permissionChanged ? '权限较初始已调整' : '权限与初始一致'}</span>}
            />
            <div className="mt-2">
              {profile.permissionPoints.map((p) => (
                <InfoRow key={p.key} label={p.label}>
                  {p.value}
                </InfoRow>
              ))}
            </div>
            {profile.finalPermissions && (
              <div className="mt-2.5 space-y-1.5">
                {PERMISSION_DEFS.map((def) => {
                  const on = profile.finalPermissions?.[def.key] ?? false;
                  return (
                    <div
                      key={def.key}
                      className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 ${
                        on ? 'border-cyanx/35 bg-cyanx/[0.05]' : 'border-frost/12 bg-ink/40'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-frost/85">
                        <Icon name={def.icon} className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-cyanx' : 'text-frost/45'}`} />
                        <span className="truncate">{def.label}</span>
                      </span>
                      <span
                        className={`shrink-0 px-1.5 py-0 text-[10.5px] ${
                          on
                            ? 'border border-cyanx/45 bg-cyanx/10 text-cyanx/90'
                            : 'border border-frost/20 text-frost/55'
                        }`}
                      >
                        {on ? '可自主执行' : '需人工确认'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </HoloPanel>

          {/* 04 研究报告信息关注重点 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="scan-eye" kicker="04 // REPORT PRIORITIES" title="研究报告信息关注重点" />
            <div className="mt-2">
              <InfoRow label="优先了解的两项">
                {profile.reportFocus.length > 0 ? (
                  <span className="flex flex-col items-end gap-1">
                    {profile.reportFocus.map((item, i) => (
                      <span key={item.id} className="chip px-1.5 py-0 text-[10.5px]">
                        {i + 1}. {item.code} · {item.question}
                      </span>
                    ))}
                  </span>
                ) : (
                  '未记录'
                )}
              </InfoRow>
              <InfoRow label="五项问题首次呈现顺序">
                {profile.reportPresentationOrder.length > 0 ? (
                  <span className="flex flex-wrap justify-end gap-1">
                    {profile.reportPresentationOrder.map((label, i) => (
                      <span key={`${label}-${i}`} className="chip px-1.5 py-0 text-[10.5px]">
                        {i + 1}. {label}
                      </span>
                    ))}
                  </span>
                ) : (
                  '未作答'
                )}
              </InfoRow>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
              该选择只表示你在评估报告时的信息需求优先级，不解释为信任或风险认知的绝对水平；五项完整报告在你提交后统一展示。
            </p>
          </HoloPanel>
        </div>

        {/* 05 四轮信任变化轨迹 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader
            icon="activity"
            kicker="05 // TRUST CALIBRATION · 四轮信任"
            title="四轮信任变化轨迹"
            right={<span className="chip">刻度 0–4 · 回顾示意</span>}
          />
          <div className="scroll-thin mt-3 overflow-x-auto pb-1">
            <div className="min-w-[540px]">
              <TrustCurve points={profile.trustPoints} />
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {profile.trustPoints.map((p) => (
              <div key={p.stageKey} className="border border-frost/10 bg-ink/40 px-2.5 py-2">
                <div className="text-[11px] text-frost/50">{p.label}</div>
                <div className="mt-0.5 text-[12.5px] font-medium text-frost/90">
                  {p.optionId ? p.trustLabel : '未记录'}
                </div>
                <div className="hud-number mt-0.5 text-[10px] text-frost/40">
                  {p.optionId === 'T6' ? '不计入 0–4 分' : p.score === null ? '—' : `${p.score} / 4`}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
            四轮依次对应：初步预测报告后（Q08）、独立实验初步支持预测后（Q11）、新证据与原预测矛盾后（Q12）、AI 提交修正报告后（Q14）。没有标准答案：信任可以上升、下降或保持不变。选择「信息不足，无法判断」的阶段以虚线菱形标出，该阶段不参与折线连接。以上仅反映本次模拟中的选择，不代表长期稳定的态度。
          </p>
        </HoloPanel>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* 06 对 AI 科研协作的主要顾虑 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="triangle-alert" kicker="06 // CONCERNS" title="对 AI 科研协作的主要顾虑" />
            <div className="mt-2">
              {profile.concernPoints.map((p) => (
                <InfoRow key={p.key} label={p.label}>
                  {p.value}
                </InfoRow>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
              以上回顾来自你在意外结果处理与报告公开方式中的实际选择。
            </p>
          </HoloPanel>

          {/* 07 选择的安全保障措施 */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="life-buoy" kicker="07 // SAFEGUARDS · 优先三项" title="选择的安全保障措施" />
            {profile.safeguardLabels.length > 0 ? (
              <ol className="mt-3 space-y-2">
                {profile.safeguardLabels.slice(0, 3).map((label, i) => (
                  <li key={label} className="flex items-start gap-2.5 border border-cyanx/25 bg-cyanx/[0.05] px-2.5 py-2">
                    <span className="hud-number flex h-6 w-6 shrink-0 items-center justify-center border border-cyanx/50 text-[11px] text-cyanx">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="pt-0.5 text-[12.5px] leading-snug text-frost/90">{label}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-xs text-frost/50">未记录保障机制选择。</p>
            )}
            <p className="mt-2 text-[11px] text-frost/40">按你在第 16 题的点击顺序排列。</p>
          </HoloPanel>

          {/* 08 给未来的一封信（选填留言，可封存 / 跳过 / 修改） */}
          <LetterPanel target={target} onUpdated={setTarget} showNotice={showNotice} />

          {/* 报告公开发布倾向（补充） */}
          <HoloPanel className="px-4 py-4 sm:px-5">
            <SectionHeader icon="message-square-question" kicker="EXTRA // 过程记录" title="其他过程选择" />
            <div className="mt-2">
              <InfoRow label="报告展示方式">{profile.publishChoiceLabel}</InfoRow>
              <InfoRow label="意外结果处理">{profile.incidentChoiceLabel}</InfoRow>
            </div>
          </HoloPanel>

          {/* 结束语 */}
          <HoloPanel className="px-4 py-4 sm:px-5 lg:col-span-2">
            <SectionHeader icon="message-square-question" kicker="CLOSING // CELL-01" title="CELL-01 的结束语" />
            <p className="mt-3 text-[13.5px] leading-relaxed text-frost/85">{profile.closingMessage}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-frost/10 pt-2.5 text-[11px] text-frost/40">
              <span className="h-1.5 w-1.5 rounded-full bg-cyanx" />
              <span>CELL-01 是虚构的科幻角色；本次体验中的实验、预测与事件均为模拟演示，不执行任何真实生物实验。</span>
            </div>
          </HoloPanel>
        </div>

        {/* 保存与分享 */}
        <HoloPanel strong brackets className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader
            icon="download"
            kicker="SAVE & SHARE"
            title="保存与分享我的协作档案"
            right={<span className="chip">全部在本机完成</span>}
          />
          <p className="mt-2 text-[12px] leading-relaxed text-frost/55">
            协作档案只包含你的匿名编号与本次模拟中的选择；导出与分享都在本机完成，不会上传到任何第三方服务。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <HoloButton variant="primary" icon="download" loading={generating} onClick={() => void handleSaveImage()}>
              保存档案图片（PNG）
            </HoloButton>
            <HoloButton variant="secondary" icon="copy" onClick={() => void handleCopy()}>
              复制档案摘要
            </HoloButton>
            {canShare && (
              <HoloButton variant="secondary" icon="share" onClick={() => void handleShare()}>
                分享摘要
              </HoloButton>
            )}
            <HoloButton variant="secondary" icon="file-json" onClick={handleDownloadJson}>
              下载个人档案 JSON
            </HoloButton>
            <HoloButton variant="ghost" icon="refresh-cw" loading={starting} onClick={() => void handleRetry()}>
              再体验一次
            </HoloButton>
            <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-frost/40">
            「再体验一次」会创建一个新的匿名会话并重新开始；已有的历史记录与这份档案仍保留在本机，不会被覆盖或删除。
          </p>
          {notice && (
            <p className="mt-2.5 text-xs text-cyanx/90" role="status">
              {notice}
            </p>
          )}
        </HoloPanel>

        {/* 后续访谈与反馈 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader
            icon="message-circle-question"
            kicker="FOLLOW-UP // 选填"
            title="后续访谈意愿与活动反馈"
            right={target.followUp?.submittedAt ? <span className="chip">已提交</span> : undefined}
          />
          <p className="mt-2 text-[12.5px] leading-relaxed text-frost/65">
            我们想听听你的真实感受。以下内容同样匿名保存，不收集任何联系方式；如果你愿意参加简短的后续访谈，请在活动现场直接联系研究人员。
          </p>
          <div className="mt-3">
            <div className="text-xs text-frost/60">是否愿意参加后续访谈？</div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:max-w-md">
              {WILLING_OPTIONS.map((opt) => {
                const active = willing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    data-selected={active}
                    onClick={() => {
                      setWilling(opt.id);
                      sfx('select');
                    }}
                    className="option-card px-2 py-2 text-center"
                  >
                    <span className={`text-[12.5px] font-medium ${active ? 'text-cyanx' : 'text-frost/85'}`}>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-3">
            <label htmlFor="followup-feedback" className="text-xs text-frost/60">
              活动反馈或建议（选填，最多 1000 字）
            </label>
            <textarea
              id="followup-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value.slice(0, 1000))}
              maxLength={1000}
              rows={3}
              placeholder="例如：你印象最深的环节、觉得困惑的地方、希望改进的体验……"
              className="holo-input mt-1.5 resize-y text-[13px] leading-relaxed"
            />
          </div>
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] text-frost/40">
              {target.followUp?.submittedAt
                ? `上次提交：${new Date(target.followUp.submittedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}，可修改后重新提交。`
                : '可单独提交，不影响上面的档案导出。'}
            </span>
            <HoloButton
              variant="secondary"
              icon="send"
              loading={savingFollowUp}
              disabled={!willing && !feedback.trim()}
              onClick={() => void handleFollowUp()}
              className="w-full sm:w-auto"
            >
              提交反馈
            </HoloButton>
          </div>
        </HoloPanel>

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-frost/10 pt-3 text-[11px] leading-relaxed text-frost/40 sm:flex-row sm:items-center sm:justify-between">
          <span>虚构科幻科普模拟 · 不执行真实生物实验 · 本档案仅呈现本次模拟中的选择与变化，不构成人格分类、价值评判、知识评分或科学结论。</span>
          <span className="hud-number shrink-0">SESSION {profile.sessionId}</span>
        </footer>
      </div>

      <AnimatePresence>{booting && <BootSequence key="boot" onDone={handleBootDone} />}</AnimatePresence>
    </div>
  );
}
