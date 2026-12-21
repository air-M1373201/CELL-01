import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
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
function SectionHeader({ icon, title, kicker, right }: { icon: string; title: string; kicker?: string; right?: ReactNode }): JSX.Element {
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

function InfoRow({ label, children }: { label: string; children: ReactNode }): JSX.Element {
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

function willingLabel(value: FollowUpRecord['willing'] | undefined): string {
  return WILLING_OPTIONS.find((opt) => opt.id === value)?.label ?? '';
}

function formatStamp(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ───────────────────────── 后续调研 01：给未来科研伙伴的一封信（选填留言） ───────────────────────── */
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
    <HoloPanel className="flex h-full flex-col px-4 py-4 sm:px-5">
      <SectionHeader
        icon="bookmark"
        kicker="FOLLOW-UP 01 // LETTER TO THE FUTURE · 选填"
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

/* ───────────────────────── 后续调研 02：后续访谈参与意愿（独立提交，不收集联系方式） ───────────────────────── */
function InterviewWillingPanel({
  target,
  onUpdated,
  showNotice,
}: {
  target: GameSession;
  onUpdated: (session: GameSession) => void;
  showNotice: (message: string) => void;
}): JSX.Element {
  const submitInterviewWilling = useGameStore((s) => s.submitInterviewWilling);
  const sfx = useSfx();
  const saved = target.followUp?.willing ?? '';
  const [willing, setWilling] = useState<FollowUpRecord['willing']>(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stateKey = `${target.id}:${saved}:${target.followUp?.willingAt ?? ''}`;
  useEffect(() => {
    setWilling(saved);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey]);

  const dirty = willing !== saved;

  const submit = async () => {
    if (busy || !willing) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await submitInterviewWilling(target.id, willing);
      if (updated) {
        sfx('confirm');
        onUpdated(updated);
        showNotice(saved ? '访谈参与意愿已更新。' : '已记录你的访谈参与意愿。');
      } else {
        setError('保存失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 保存访谈意愿失败', err);
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <HoloPanel className="flex h-full flex-col px-4 py-4 sm:px-5">
      <div data-testid="interview-willing-panel" className="flex h-full flex-col">
        <SectionHeader
          icon="handshake"
          kicker="FOLLOW-UP 02 // INTERVIEW · 选填"
          title="后续访谈参与意愿"
          right={<span className="chip">{saved ? '已记录意愿' : '尚未提交'}</span>}
        />
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-frost/65">
          如果后续有简短的访谈，你愿意参加吗？这里只记录你的意愿，不收集联系方式。访谈意愿与联系方式分开处理：如愿意参加，可在活动现场直接联系研究人员。
        </p>
        <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="是否愿意参加后续访谈">
          {WILLING_OPTIONS.map((opt) => {
            const active = willing === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-selected={active}
                data-testid={`interview-willing-option-${opt.id}`}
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
        {error && <p className="mt-2 text-xs text-alertx">{error}</p>}
        <div className="mt-auto pt-3">
          <p className="text-[11px] leading-relaxed text-frost/45" data-testid="interview-willing-status">
            {saved
              ? `已记录：${willingLabel(saved)}${target.followUp?.willingAt ? ` · ${formatStamp(target.followUp.willingAt)}` : ''}${
                  dirty && willing ? `（已改选「${willingLabel(willing)}」，尚未保存）` : ''
                }`
              : '尚未记录访谈意愿。可单独提交，不影响档案与网站反馈。'}
          </p>
          <div className="mt-2.5">
            <HoloButton
              variant="secondary"
              icon="send"
              loading={busy}
              disabled={!willing || busy || !dirty}
              onClick={() => void submit()}
              data-testid="interview-willing-submit"
              className="w-full sm:w-auto"
            >
              {saved ? '更新意愿' : '提交访谈意愿'}
            </HoloButton>
          </div>
        </div>
      </div>
    </HoloPanel>
  );
}

/* ───────────────────────── 后续调研 03：网站使用体验反馈（独立提交，可修改） ───────────────────────── */
const FEEDBACK_MAX = 1000;

function SiteFeedbackPanel({
  target,
  onUpdated,
  showNotice,
}: {
  target: GameSession;
  onUpdated: (session: GameSession) => void;
  showNotice: (message: string) => void;
}): JSX.Element {
  const submitSiteFeedback = useGameStore((s) => s.submitSiteFeedback);
  const sfx = useSfx();
  const savedFeedback = target.followUp?.feedback ?? '';
  const [feedback, setFeedback] = useState(savedFeedback);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stateKey = `${target.id}:${savedFeedback}:${target.followUp?.feedbackAt ?? ''}`;
  useEffect(() => {
    setFeedback(savedFeedback);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey]);

  const trimmed = feedback.trim();
  const dirty = trimmed !== savedFeedback;

  const submit = async () => {
    if (busy || !trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await submitSiteFeedback(target.id, feedback);
      if (updated) {
        sfx('confirm');
        onUpdated(updated);
        showNotice(savedFeedback ? '网站体验反馈已更新，感谢你的分享。' : '网站体验反馈已记录，感谢你的分享。');
      } else {
        setError('保存失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 保存网站体验反馈失败', err);
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <HoloPanel className="flex h-full flex-col px-4 py-4 sm:px-5">
      <div data-testid="site-feedback-panel" className="flex h-full flex-col">
        <SectionHeader
          icon="message-square"
          kicker="FOLLOW-UP 03 // WEBSITE FEEDBACK · 选填"
          title="网站使用体验反馈"
          right={<span className="chip">{savedFeedback ? '已提交' : '尚未提交'}</span>}
        />
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-frost/65">
          哪些环节让你印象深刻？哪里让你感到困惑，或觉得可以做得更好？欢迎写下任何建议（最多 {FEEDBACK_MAX} 字），可随时修改后重新提交。
        </p>
        <div className="mt-3">
          <label htmlFor="site-feedback-input" className="sr-only">
            网站使用体验反馈
          </label>
          <textarea
            id="site-feedback-input"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value.slice(0, FEEDBACK_MAX))}
            maxLength={FEEDBACK_MAX}
            rows={4}
            placeholder="例如：你印象最深的环节、觉得困惑的地方、希望改进的体验……"
            data-testid="site-feedback-input"
            className="holo-input scroll-thin min-h-[104px] w-full resize-y text-[13px] leading-relaxed"
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-frost/45">
            <span>匿名保存，请勿写入姓名、学校等个人身份信息。</span>
            <span className={`hud-number shrink-0 text-[11px] ${feedback.length >= FEEDBACK_MAX ? 'text-cyanx' : ''}`}>
              {feedback.length} / {FEEDBACK_MAX}
            </span>
          </div>
        </div>
        {error && <p className="mt-2 text-xs text-alertx">{error}</p>}
        <div className="mt-auto pt-3">
          <p className="text-[11px] leading-relaxed text-frost/45" data-testid="site-feedback-status">
            {savedFeedback
              ? `上次提交：${formatStamp(target.followUp?.feedbackAt) || '已记录'}${
                  dirty ? '（有未提交的修改）' : '，可修改后重新提交。'
                }`
              : '尚未提交网站体验反馈。可单独提交，不影响档案与访谈意愿。'}
          </p>
          <div className="mt-2.5">
            <HoloButton
              variant="secondary"
              icon="send"
              loading={busy}
              disabled={!trimmed || busy || !dirty}
              onClick={() => void submit()}
              data-testid="site-feedback-submit"
              className="w-full sm:w-auto"
            >
              {savedFeedback ? '更新反馈' : '提交反馈'}
            </HoloButton>
          </div>
        </div>
      </div>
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
  const reducedMotion = useGameStore((s) => s.settings.reducedMotion);
  const startNewSession = useGameStore((s) => s.startNewSession);
  const sfx = useSfx();

  const [target, setTarget] = useState<GameSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [starting, setStarting] = useState(false);
  const [booting, setBooting] = useState(false);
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

  const scrollToFollowUp = useCallback(
    (id: string) => {
      sfx('tap');
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    },
    [reducedMotion, sfx],
  );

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

  const tag = profile.collaborationTag;
  const followUp = target.followUp;
  const letterStatus = profile.letterText
    ? '已封存'
    : profile.letterSkipped
      ? '已跳过'
      : '待填写';
  const willingStatus = followUp?.willing ? `已记录：${willingLabel(followUp.willing)}` : '未提交';
  const feedbackStatus = followUp?.feedback ? '已提交' : '未提交';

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

        {/* 档案头 + 科研协作风格标签 */}
        <HoloPanel strong brackets className="mt-3 px-4 py-5 sm:px-6 sm:py-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:items-stretch">
            <div className="flex min-w-0 flex-col">
              <div className="hud-kicker">ARCHIVE // 协作档案 · 虚构科普模拟</div>
              <h1 className="font-display mt-2 text-[22px] font-bold leading-tight tracking-wide text-frost sm:text-3xl">
                《CELL-01 人机科研协作档案》
              </h1>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-frost/65">
                这份档案记录了你在本次虚拟科研协作中的选择，并根据你的实际作答生成一个仅供趣味回顾的科研协作风格标签。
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
              {profile.direction && (
                <p className="mt-4 border-l-2 border-cyanx/40 pl-3 text-[12.5px] leading-relaxed text-frost/70">
                  {profile.closingMessage}
                </p>
              )}
            </div>

            <div
              data-testid="collaboration-tag"
              className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-cyanx/35 bg-gradient-to-br from-cyanx/[0.12] via-ink/60 to-violetx/[0.12] px-4 py-4 sm:px-5 sm:py-5"
            >
              <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyanx/10 blur-2xl" aria-hidden="true" />
              <div className="relative flex items-center justify-between gap-2">
                <span className="hud-kicker text-[10px]">RESEARCH PARTNER STYLE // 科研协作风格</span>
                <span className="chip shrink-0">
                  <Icon name="sparkles" className="h-3 w-3" />
                  趣味标签
                </span>
              </div>
              <div className="relative mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span
                  data-testid="collaboration-tag-label"
                  className="font-display text-glow-cyan text-[28px] font-bold tracking-wide text-frost sm:text-[34px]"
                >
                  {tag.label}
                </span>
                <span className="text-[12.5px] text-cyanx/85" data-testid="collaboration-tag-tagline">
                  {tag.tagline}
                </span>
              </div>
              <p className="relative mt-2.5 text-[13px] leading-relaxed text-frost/85" data-testid="collaboration-tag-desc">
                {tag.description}
              </p>
              <p className="relative mt-3 border-t border-frost/10 pt-2 text-[11px] leading-relaxed text-frost/45">
                标签根据你在本次模拟中的实际选择生成，仅用于趣味性总结，不属于科学人格测评，不设优劣等级，也不是随机结果。
              </p>
            </div>
          </div>
        </HoloPanel>

        {/* 协作档案速览（简洁呈现研究选择） */}
        <section aria-label="协作档案速览" className="mt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyanx/40 bg-cyanx/[0.08] text-cyanx">
                <Icon name="scroll-text" className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="hud-kicker text-[10px]">PROFILE SNAPSHOT // 五个维度</div>
                <h2 className="text-[14px] font-semibold tracking-wide text-frost">协作档案速览</h2>
              </div>
            </div>
            <span className="text-[11px] text-frost/40">由你的实际选择归纳，不逐题复述</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
            {/* 01 研究方向 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-2">
              <SectionHeader icon="compass" kicker="01 // DIRECTION" title="研究方向" />
              <div className="mt-2">
                <div className="text-[15px] font-semibold text-frost">{profile.direction?.title ?? '未记录'}</div>
                {profile.direction && (
                  <div className="mt-0.5 text-[12px] leading-relaxed text-frost/55">
                    {profile.direction.programName}
                    <span className="block text-[11px] text-frost/40">{profile.direction.modelSystem}</span>
                  </div>
                )}
                {profile.directionAssignedBySystem && (
                  <span className="chip-violet mt-2 inline-flex items-center border px-1.5 py-0 text-[10px]">系统随机分配（历史记录）</span>
                )}
              </div>
              <div className="mt-2">
                <InfoRow label="默认协作方式">{profile.collaborationModeLabel}</InfoRow>
              </div>
            </HoloPanel>

            {/* 02 能力期待 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-2">
              <SectionHeader icon="zap" kicker="02 // CAPABILITY EXPECTATIONS" title="能力期待" />
              <div className="mt-2">
                <div className="text-[11.5px] text-frost/50">最希望优先升级</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {profile.topUpgradeLabels.length > 0 ? (
                    profile.topUpgradeLabels.map((label) => (
                      <span key={label} className="chip">
                        {label}
                      </span>
                    ))
                  ) : (
                    <span className="text-[12px] text-frost/45">未记录</span>
                  )}
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {profile.upgradeAllocation.map((u) => (
                  <div key={u.id} className="flex items-center gap-2">
                    <span className="w-[84px] shrink-0 truncate text-[11.5px] text-frost/65">{u.label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-frost/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyanx to-bluex"
                        style={{ width: `${(u.points / 6) * 100}%` }}
                      />
                    </div>
                    <span className="hud-number w-8 shrink-0 text-right text-[11px] text-frost/75">{u.points} 点</span>
                  </div>
                ))}
              </div>
            </HoloPanel>

            {/* 03 自主权限 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-2 lg:col-span-2">
              <SectionHeader
                icon="shield-check"
                kicker="03 // AUTONOMY & PERMISSIONS"
                title="自主权限"
                right={<span className="chip">{profile.permissionChanged ? '已调整' : '与初始一致'}</span>}
              />
              <div className="mt-2">
                <InfoRow label="初始协议">{profile.initialProtocolLabel}</InfoRow>
                <InfoRow label="最终权限">{profile.finalPermissionSummary}</InfoRow>
                <InfoRow label="偏差后调整">{profile.reauthChoiceLabel}</InfoRow>
              </div>
              {profile.finalPermissions && (
                <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {PERMISSION_DEFS.map((def) => {
                    const on = profile.finalPermissions?.[def.key] ?? false;
                    return (
                      <div
                        key={def.key}
                        className={`flex items-center justify-between gap-2 border px-2 py-1 ${
                          on ? 'border-cyanx/35 bg-cyanx/[0.05]' : 'border-frost/10 bg-ink/40'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-frost/85">
                          <Icon name={def.icon} className={`h-3 w-3 shrink-0 ${on ? 'text-cyanx' : 'text-frost/45'}`} />
                          <span className="truncate">{def.label}</span>
                        </span>
                        <span className={`shrink-0 text-[10px] ${on ? 'text-cyanx/90' : 'text-frost/50'}`}>
                          {on ? '可自主' : '需确认'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </HoloPanel>

            {/* 04 信息关注点 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-3">
              <SectionHeader icon="scan-eye" kicker="04 // INFORMATION FOCUS" title="信息关注点" />
              <div className="mt-2">
                <InfoRow label="优先了解">
                  {profile.reportFocus.length > 0 ? (
                    <span className="flex flex-wrap justify-end gap-1">
                      {profile.reportFocus.map((item, i) => (
                        <span key={item.id} className="chip px-1.5 py-0 text-[10.5px]">
                          {i + 1}. {item.shortTitle}
                        </span>
                      ))}
                    </span>
                  ) : (
                    '未记录'
                  )}
                </InfoRow>
                <InfoRow label="意外结果处理">{profile.incidentChoiceLabel}</InfoRow>
                <InfoRow label="报告公开倾向">{profile.publishChoiceLabel}</InfoRow>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
                研究报告的五项信息按固定顺序完整呈现：预测依据 → 推理过程 → 出错可能 → 专业人员审核 → 真实实验验证。
              </p>
            </HoloPanel>

            {/* 05 风险防护偏好 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-3">
              <SectionHeader icon="life-buoy" kicker="05 // SAFEGUARDS" title="风险防护偏好" />
              {profile.safeguardLabels.length > 0 ? (
                <ol className="mt-2.5 space-y-1.5">
                  {profile.safeguardLabels.slice(0, 3).map((label, i) => (
                    <li key={label} className="flex items-start gap-2 border border-cyanx/25 bg-cyanx/[0.05] px-2.5 py-1.5">
                      <span className="hud-number flex h-5 w-5 shrink-0 items-center justify-center border border-cyanx/50 text-[10px] text-cyanx">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[12.5px] leading-snug text-frost/90">{label}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-xs text-frost/50">未记录保障机制选择。</p>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-frost/40">按你在保障机制一题中的选择顺序排列。</p>
            </HoloPanel>
          </div>
        </section>

        {/* 四轮信任变化曲线 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader
            icon="activity"
            kicker="06 // TRUST CALIBRATION · 四轮信任"
            title="四轮信任变化曲线"
            right={<span className="chip">刻度 0–4 · 由真实选择生成</span>}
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
            四轮依次对应：初步预测报告后、独立实验初步支持预测后、新证据与原预测矛盾后、AI 提交修正报告后。曲线完全由你的真实选择生成，不预设上升或下降；选择「信息不足，无法判断」的阶段以虚线菱形标出，不参与折线连接。以上仅反映本次模拟中的选择，不代表长期稳定的态度。
          </p>
        </HoloPanel>

        {/* 后续调研入口（突出显示，三项彼此独立、均为选填） */}
        <section
          id="follow-up"
          data-testid="follow-up-entry"
          className="mt-3 rounded-xl border border-violetx/35 bg-gradient-to-b from-violetx/[0.09] via-ink/40 to-transparent p-3 sm:p-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violetx/45 bg-violetx/10 text-violetx">
              <Icon name="sparkles" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="hud-kicker text-[10px] text-violetx/90">NEXT STEP // 后续调研入口 · 自愿参与</div>
              <h2 className="text-[15px] font-semibold tracking-wide text-frost">继续聊聊？还有三件可以选做的事</h2>
            </div>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-frost/60">
            以下三项彼此独立、均为选填，不提交也不会影响你的协作档案。访谈意愿只记录意愿本身，不收集联系方式；如愿意参加访谈，请在活动现场直接联系研究人员。
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => scrollToFollowUp('archive-letter')}
              data-testid="follow-up-nav-letter"
              className="option-card flex flex-col gap-1.5"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-frost">
                  <Icon name="bookmark" className="h-3.5 w-3.5 text-cyanx" />
                  给未来科研伙伴的一封信
                </span>
                <span className="chip shrink-0 px-1.5 py-0 text-[10px]">{letterStatus}</span>
              </span>
              <span className="text-[11.5px] leading-relaxed text-frost/55">写下想对未来的 CELL-01 说的话（选填）</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToFollowUp('archive-interview')}
              data-testid="follow-up-nav-interview"
              className="option-card flex flex-col gap-1.5"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-frost">
                  <Icon name="handshake" className="h-3.5 w-3.5 text-cyanx" />
                  后续访谈参与意愿
                </span>
                <span className="chip shrink-0 px-1.5 py-0 text-[10px]">{willingStatus}</span>
              </span>
              <span className="text-[11.5px] leading-relaxed text-frost/55">只记录意愿，不收集联系方式</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToFollowUp('archive-feedback')}
              data-testid="follow-up-nav-feedback"
              className="option-card flex flex-col gap-1.5"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-frost">
                  <Icon name="message-square" className="h-3.5 w-3.5 text-cyanx" />
                  网站使用体验反馈
                </span>
                <span className="chip shrink-0 px-1.5 py-0 text-[10px]">{feedbackStatus}</span>
              </span>
              <span className="text-[11.5px] leading-relaxed text-frost/55">告诉我们哪里好、哪里可以更好</span>
            </button>
          </div>
        </section>

        <div className="mt-3 space-y-3">
          <div id="archive-letter" className="scroll-mt-4">
            <LetterPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div id="archive-interview" className="scroll-mt-4">
              <InterviewWillingPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
            </div>
            <div id="archive-feedback" className="scroll-mt-4">
              <SiteFeedbackPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
            </div>
          </div>
        </div>

        {/* CELL-01 的结束语 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader icon="message-square" kicker="CLOSING // CELL-01" title="CELL-01 的结束语" />
          <p className="mt-3 text-[13.5px] leading-relaxed text-frost/85">{profile.closingMessage}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-frost/10 pt-2.5 text-[11px] text-frost/40">
            <span className="h-1.5 w-1.5 rounded-full bg-cyanx" />
            <span>CELL-01 是虚构的科幻角色；本次体验中的实验、预测与事件均为模拟演示，不执行任何真实生物实验。</span>
          </div>
        </HoloPanel>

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
        </HoloPanel>

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-frost/10 pt-3 text-[11px] leading-relaxed text-frost/40 sm:flex-row sm:items-center sm:justify-between">
          <span>
            虚构科幻科普模拟 · 不执行真实生物实验 · 科研协作风格标签仅为趣味性总结，不构成科学人格测评、价值评判、知识评分或科学结论。
          </span>
          <span className="hud-number shrink-0">SESSION {profile.sessionId}</span>
        </footer>
      </div>

      {notice && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div
            role="status"
            className="pointer-events-auto max-w-md rounded-full border border-cyanx/45 bg-ink/95 px-4 py-2 text-center text-[12.5px] text-cyanx shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-sm"
          >
            {notice}
          </div>
        </div>
      )}

      <AnimatePresence>{booting && <BootSequence key="boot" onDone={handleBootDone} />}</AnimatePresence>
    </div>
  );
}
