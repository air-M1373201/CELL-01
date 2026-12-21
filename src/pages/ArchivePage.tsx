import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { buildArchiveProfile, buildArchiveSummaryText } from '../game/resultGenerator';
import { TRUST_OPTIONS, UPGRADE_TOTAL_POINTS, getQuestion } from '../data/questions';
import { KNOWLEDGE_CARDS } from '../data/knowledge';
import { ScienceBoxModal } from '../components/story/StoryOverlays';
import { STORAGE_KEYS } from '../services/storageKeys';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { BootSequence } from '../components/cover/BootSequence';
import { SyncStatus } from '../components/ui/SyncStatus';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import {
  copyText,
  downloadJson,
  exportStamp,
  formatDuration,
} from '../services/exportCsv';
import { downloadArchiveImage } from '../services/archiveImage';
import type { ArchiveProfile, FollowUpRecord, GameSession } from '../game/types';

/* ───────────────────────── 三次信心判断 ───────────────────────── */
function TrustCurve({ points }: { points: ArchiveProfile['trustPoints'] }): JSX.Element {
  const W = 680;
  const H = 258;
  const left = 82;
  const right = 64;
  const top = 20;
  const bottom = 84;
  const innerW = W - left - right;
  const innerH = H - top - bottom;
  const count = Math.max(1, points.length - 1);
  const xOf = (i: number) => left + (innerW / count) * i;
  const yOf = (score: number) => top + ((5 - score) / 4) * innerH;

  const levels = TRUST_OPTIONS.filter((opt) => opt.score !== null);
  const geometry = points.map((p, i) => ({
    ...p,
    x: xOf(i),
    y: p.score === null ? yOf(1) + 24 : yOf(p.score),
  }));

  const aria = `三次信心判断　${points
    .map((p) => `${p.label}${p.optionId ? p.trustLabel : '未记录'}`)
    .join('，')}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={aria}>
      {/* 水平刻度 */}
      {[1, 2, 3, 4, 5].map((score) => (
        <g key={score}>
          <line
            x1={left}
            y1={yOf(score)}
            x2={W - right}
            y2={yOf(score)}
            stroke={score === 3 ? 'rgba(230,241,255,0.16)' : 'rgba(230,241,255,0.08)'}
            strokeDasharray={score === 3 ? '3 4' : undefined}
          />
          <text x={left - 10} y={yOf(score) + 3.5} textAnchor="end" fontSize="10" fill="rgba(230,241,255,0.45)">
            {levels.find((level) => level.score === score)?.label}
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
            <circle cx={p.x} cy={p.y} r="6" fill="none" stroke="rgba(230,241,255,0.75)" strokeWidth="1.8" />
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
  const prompt = getQuestion('Q09').prompt;

  const answer = target.answers.Q09;
  const sealedText = answer && !answer.skipped ? answer.answerText : '';
  const hasLetter = sealedText.length > 0;
  const skipped = Boolean(answer?.skipped) && !hasLetter;

  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [text, setText] = useState(sealedText);
  const [busy, setBusy] = useState<'seal' | 'skip' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode('view');
    setText(sealedText);
    setError(null);
  }, [target.id, answer?.answeredAt, skipped, sealedText]);

  const formOpen = mode === 'edit' || (!hasLetter && !skipped);
  const trimmed = text.trim();
  const chipLabel = hasLetter ? '信件已封存' : skipped ? '已跳过' : '待填写';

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
        showNotice(hasLetter ? '留言修改已保存。' : '信件已封存。');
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
        showNotice('你选择了暂不留言。');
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
        title="Q09　给未来科研伙伴的一封信"
        right={<span className="chip" data-testid="archive-letter-status">{chipLabel}</span>}
      />

      {formOpen ? (
        <div className="mt-2.5">
          <p className="text-[12.5px] leading-relaxed text-frost/70">{prompt}</p>
          <div className="relative mt-1.5">
            <textarea
              disabled={busy !== null}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, LETTER_MAX))}
              maxLength={LETTER_MAX}
              rows={5}
              aria-label="给未来科研伙伴的一封信"
              data-testid="archive-letter-input"
              placeholder="写下你的想法"
              className="holo-input scroll-thin min-h-[130px] w-full resize-y text-[13.5px] leading-relaxed"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-frost/45">
              <span>请勿填写姓名、学校、联系方式等个人信息。</span>
              <span className={`hud-number shrink-0 text-[11px] ${text.length >= LETTER_MAX ? 'text-cyanx' : ''}`}>
                {text.length} / {LETTER_MAX}
              </span>
            </div>
          </div>
          {error && <p role="alert" className="mt-2 text-xs text-alertx">{error}</p>}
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
            你选择了暂不留言。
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

  useEffect(() => {
    setWilling(saved);
    setError(null);
  }, [target.id, saved, target.followUp?.willingAt]);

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
          如果后续有简短的访谈，你愿意参加吗？只记意愿。愿意参加的同学可在活动现场联系研究人员，网页不收集联系方式。
        </p>
        <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="是否愿意参加后续访谈">
          {WILLING_OPTIONS.map((opt) => {
            const active = willing === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={busy}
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
        {error && <p role="alert" className="mt-2 text-xs text-alertx">{error}</p>}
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

  useEffect(() => {
    setFeedback(savedFeedback);
    setError(null);
  }, [target.id, savedFeedback, target.followUp?.feedbackAt]);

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
        showNotice(savedFeedback ? '反馈已更新。' : '反馈已记录。');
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
            disabled={busy}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value.slice(0, FEEDBACK_MAX))}
            maxLength={FEEDBACK_MAX}
            rows={4}
            placeholder="例如：你印象最深的环节、觉得困惑的地方、希望改进的体验……"
            data-testid="site-feedback-input"
            className="holo-input scroll-thin min-h-[104px] w-full resize-y text-[13px] leading-relaxed"
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-frost/45">
            <span>请勿填写姓名、学校、联系方式等个人信息。</span>
            <span className={`hud-number shrink-0 text-[11px] ${feedback.length >= FEEDBACK_MAX ? 'text-cyanx' : ''}`}>
              {feedback.length} / {FEEDBACK_MAX}
            </span>
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-alertx">{error}</p>}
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

function ReadOnlyFollowUp({ target }: { target: GameSession }): JSX.Element {
  const letter = target.schemaVersion === 2 ? target.answers.Q09 : null;
  return (
    <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
      <SectionHeader icon="bookmark" title="选填记录 · 只读" />
      <div className="whitespace-pre-wrap break-words">
        {target.schemaVersion === 2 && (
          <InfoRow label="给未来的信">{letter?.skipped ? '已跳过' : letter?.answerText || '未填写'}</InfoRow>
        )}
        <InfoRow label="访谈意愿">{willingLabel(target.followUp?.willing) || '未填写'}</InfoRow>
        <InfoRow label="体验反馈">{target.followUp?.feedback || '未填写'}</InfoRow>
      </div>
    </HoloPanel>
  );
}

function LegacyArchive({ target, exit }: { target: GameSession; exit: ReactNode }): JSX.Element {
  return (
    <div className="relative min-h-[100dvh]">
      <LabEnvironment />
      <div className="relative z-10 mx-auto w-full max-w-3xl px-4 py-6">
        <HoloPanel strong brackets className="px-5 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-semibold text-frost">旧版协作档案 · 只读</h1>
            {exit}
          </div>
          <p className="my-3 text-[13px] text-frost/65">任务编号 {target.participantId} · 保留原始作答，不换算为新版结果。</p>
          {Object.entries(target.answers).map(([id, answer]) => {
            if (!answer) return null;
            const selected = answer.optionLabels?.length ? answer.optionLabels : answer.optionIds;
            const recorded = selected?.join('、') || '';
            const allocation = answer.answerData?.allocation;
            return (
              <InfoRow key={id} label={id}>
                {answer.skipped ? '已跳过' : recorded}
                {answer.answerText && answer.answerText !== recorded && (
                  <span className="block whitespace-pre-wrap break-words">{answer.answerText}</span>
                )}
                {allocation && typeof allocation === 'object' ? (
                  <span className="block">{Object.entries(allocation).map(([key, value]) => `${key}　${value} 点`).join('、')}</span>
                ) : null}
              </InfoRow>
            );
          })}
        </HoloPanel>
        <ReadOnlyFollowUp target={target} />
      </div>
    </div>
  );
}

function adminUnlocked(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.adminUnlocked) === '1';
  } catch {
    return false;
  }
}

export default function ArchivePage(): JSX.Element {
  const { search } = useLocation();
  return <ArchiveView key={search} />;
}

function ArchiveView(): JSX.Element {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionIdParam = searchParams.get('sessionId');
  const { state } = useLocation();
  const adminView = searchParams.get('readonly') === '1';
  const allowAdmin = adminView && adminUnlocked();
  const leaveArchive = () => {
    if (adminView && state?.fromAdmin) navigate(-1);
    else navigate(adminView ? '/research-admin' : '/');
  };
  const exit = (
    <HoloButton size="sm" variant="ghost" icon="home" onClick={leaveArchive}>
      {adminView ? '返回管理页' : '返回封面'}
    </HoloButton>
  );
  const [boxOpen, setBoxOpen] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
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
        if (adminView) {
          if (allowAdmin && sessionIdParam) found = await loadSession(sessionIdParam);
        } else {
          const { session, lastCompletedSession } = useGameStore.getState();
          found = sessionIdParam
            ? [session, lastCompletedSession].find((entry) => entry?.id === sessionIdParam) ?? null
            : session?.status === 'completed' ? session : lastCompletedSession ?? session;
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
  }, [hydrated, sessionIdParam, loadSession, adminView, allowAdmin]);

  const profile = useMemo(
    () => (target?.schemaVersion === 2 && target.status === 'completed' ? buildArchiveProfile(target) : null),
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
      showNotice(ok ? '协作档案图片已开始下载。' : '未能生成图片，请重试或复制文字摘要。');
    } catch {
      showNotice('未能生成图片，请重试或复制文字摘要。');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!profile) return;
    sfx('tap');
    const ok = await copyText(buildArchiveSummaryText(profile)).catch(() => false);
    setManualCopy(!ok);
    showNotice(ok ? '摘要已复制。' : '复制失败，请手动选择下方的摘要复制。');
  };

  const handleShare = async () => {
    if (!profile) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'CELL-01 人机科研协作档案', text: buildArchiveSummaryText(profile) });
        sfx('confirm');
        return;
      } catch (error) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return;
      }
    }
    await handleCopy();
  };

  const handleDownloadJson = () => {
    if (!target || !profile) return;
    sfx('tap');
    try {
      downloadJson(`CELL-01-archive-${profile.participantId}-${exportStamp()}.json`, {
        exportedAt: new Date().toISOString(),
        archive: profile,
        session: target,
      });
      showNotice('个人档案 JSON 已开始下载。');
    } catch {
      showNotice('下载失败，请重试。');
    }
  };

  const handleRetry = async () => {
    if (starting || booting) return;
    setStarting(true);
    sfx('confirm');
    try {
      const next = await startNewSession();
      if (!next) {
        showNotice('新任务创建失败，请重试。');
        return;
      }
      setBooting(true);
    } catch {
      showNotice('新任务创建失败，请重试。');
    } finally {
      setStarting(false);
    }
  };

  const scrollToFollowUp = useCallback(
    (id: string) => {
      sfx('tap');
      const el = document.getElementById(id);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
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

  if (!target || (adminView && !allowAdmin)) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4">
        <LabEnvironment />
        <HoloPanel brackets className="relative z-10 w-full max-w-md px-5 py-6 text-center">
          <div className="hud-kicker">ARCHIVE NOT FOUND // 暂无协作档案</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">暂时无法查看这份档案</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-frost/65">
            {adminView ? '请返回管理页检查登录状态和记录。' : '请在本次任务所在的页面完成主线后查看。'}
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            {exit}
          </div>
        </HoloPanel>
      </div>
    );
  }

  if (target.schemaVersion === 1) return <LegacyArchive target={target} exit={exit} />;
  const readOnly = adminView || target.isDemo;
  if (!profile) {
    const canResume = !readOnly && liveSession?.id === target.id && liveSession.status === 'in_progress';
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4">
        <LabEnvironment />
        <HoloPanel brackets className="relative z-10 w-full max-w-md px-5 py-6 text-center">
          <div className="hud-kicker">ARCHIVE PENDING // 档案尚未生成</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">这份任务尚未完成</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-frost/65">
            完成 8 项主线科研协作互动后，这里将生成《CELL-01 人机科研协作档案》。
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            {canResume && (
              <HoloButton variant="primary" icon="play" onClick={() => navigate('/story')}>
                继续任务
              </HoloButton>
            )}
            {exit}
          </div>
        </HoloPanel>
      </div>
    );
  }

  const letterStatus = target.answers.Q09?.skipped ? '已跳过' : target.answers.Q09?.answerText ? '已提交' : '待填写';
  const willingStatus = target.followUp?.willing ? '已提交' : '待填写';
  const feedbackStatus = target.followUp?.feedback ? '已提交' : '待填写';

  const completedDate = (() => {
    const d = new Date(profile.completedAt);
    if (Number.isNaN(d.getTime())) return '未记录';
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const elapsedMs =
    target.startedAt && target.completedAt ? Date.parse(target.completedAt) - Date.parse(target.startedAt) : 0;
  const elapsedLabel = target.startedAt && Number.isFinite(elapsedMs) && elapsedMs >= 0 ? formatDuration(elapsedMs) : '未记录';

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
            <HoloButton size="sm" variant="ghost" icon="bookmark" onClick={() => setBoxOpen(true)}>
              科普箱<span className="hidden sm:inline">　已解锁 {KNOWLEDGE_CARDS.length}/{KNOWLEDGE_CARDS.length}</span>
            </HoloButton>
            {exit}
          </div>
        </header>
        {!readOnly && <SyncStatus sessionId={target.id} />}

        <HoloPanel strong brackets className="mt-3 px-4 py-5 sm:px-6 sm:py-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:items-stretch">
            <div className="flex min-w-0 flex-col">
              <div className="hud-kicker">ARCHIVE // 协作档案 · 虚构科研模拟{readOnly && ' · 只读'}</div>
              <h1 className="font-display mt-2 text-[22px] font-bold leading-tight tracking-wide text-frost sm:text-3xl">
                《CELL-01 人机科研协作档案》
              </h1>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-frost/65">
                这份档案记录了你在本次虚构科研模拟中的选择。
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="chip">
                  <Icon name="fingerprint" className="h-3 w-3" />
                  任务编号 {profile.participantId}
                </span>
                <span className="chip">
                  <Icon name="check-circle" className="h-3 w-3" />
                  主线 {profile.answeredCount}/{profile.totalQuestions}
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
                  研究方向　{profile.direction.title}
                </p>
              )}
            </div>

            <div
              data-testid="collaboration-review"
              className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-cyanx/35 bg-gradient-to-br from-cyanx/[0.12] via-ink/60 to-violetx/[0.12] px-4 py-4 sm:px-5 sm:py-5"
            >
              <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyanx/10 blur-2xl" aria-hidden="true" />
              <div className="relative flex items-center justify-between gap-2">
                <span className="hud-kicker text-[10px]">REVIEW // 这次你怎样与我合作</span>
                <span className="chip shrink-0">
                  <Icon name="sparkles" className="h-3 w-3" />
                  选择回放
                </span>
              </div>
              <div className="relative mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span
                  data-testid="collaboration-review-label"
                  className="font-display text-glow-cyan text-[28px] font-bold tracking-wide text-frost sm:text-[34px]"
                >
                  我的协作选择
                </span>
                <span className="text-[12.5px] text-cyanx/85" data-testid="collaboration-review-tagline">
                  {profile.permissionChange}
                </span>
              </div>
              <p className="relative mt-2.5 text-[13px] leading-relaxed text-frost/85" data-testid="collaboration-review-desc">
                {profile.review}
              </p>
              <p className="relative mt-3 border-t border-frost/10 pt-2 text-[11px] leading-relaxed text-frost/45">
                只回顾本次模拟中的选择，不作人格测评，没有优劣之分。
              </p>
            </div>
          </div>
        </HoloPanel>

        {/* 我们的研究记录（简洁呈现研究选择） */}
        <section aria-label="我们的研究记录" className="mt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyanx/40 bg-cyanx/[0.08] text-cyanx">
                <Icon name="scroll-text" className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="hud-kicker text-[10px]">PROFILE SNAPSHOT // 研究记录</div>
                <h2 className="text-[14px] font-semibold tracking-wide text-frost">我们的研究记录</h2>
              </div>
            </div>
            <span className="text-[11px] text-frost/40">按本次实际选择回放</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
            {/* 01 研究方向 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-2">
              <SectionHeader icon="compass" kicker="01 // DIRECTION" title="研究方向" />
              <div className="mt-2">
                <div className="text-[15px] font-semibold text-frost">{profile.direction?.title ?? '未记录'}</div>
                {profile.direction && (
                  <div className="mt-0.5 text-[12px] leading-relaxed text-frost/55">{profile.direction.invitation}</div>
                )}
              </div>
              <div className="mt-2">
                <InfoRow label="共同课题">{profile.researchTopic}</InfoRow>
                <InfoRow label="方向展望">{profile.direction?.outlook ?? '未记录'}</InfoRow>
              </div>
            </HoloPanel>

            {/* 02 能力期待 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-2">
              <SectionHeader icon="zap" kicker="02 // CAPABILITY EXPECTATIONS" title="能力期待" />
              <div className="mt-2">
                <div className="text-[11.5px] text-frost/50">最高项 · 每项 0–{UPGRADE_TOTAL_POINTS} 点</div>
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
                        style={{ width: `${(u.points / UPGRADE_TOTAL_POINTS) * 100}%` }}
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
                title="两份协议"
                right={<span className="chip">{profile.permissionChange}</span>}
              />
              <div className="mt-2">
                <InfoRow label="理想能力">{profile.idealCapabilityLabel}</InfoRow>
                <InfoRow label="初次授权">{profile.initialProtocolLabel}</InfoRow>
                <InfoRow label="再次授权">{profile.finalProtocolLabel}</InfoRow>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-frost/50">{profile.permissionComparison}</p>
            </HoloPanel>

            {/* 04 信息关注点 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-3">
              <SectionHeader icon="scan-eye" kicker="04 // INFORMATION FOCUS" title="信息关注点" />
              <div className="mt-2">
                <InfoRow label="研究顾虑">{profile.concernLabels.join('、') || '未记录'}</InfoRow>
                <InfoRow label="先问的问题">{profile.reportQuestion}</InfoRow>
              </div>
            </HoloPanel>

            {/* 05 两条建议 */}
            <HoloPanel className="px-4 py-4 sm:px-5 md:col-span-1 lg:col-span-3">
              <SectionHeader icon="life-buoy" kicker="05 // SAFEGUARDS" title="两条建议" />
              {profile.safeguardLabels.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5">
                  {profile.safeguardLabels.map((label) => (
                    <li key={label} className="flex items-start gap-2 border border-cyanx/25 bg-cyanx/[0.05] px-2.5 py-1.5">
                      <Icon name="check-circle" className="h-4 w-4 shrink-0 text-cyanx" />
                      <span className="text-[12.5px] leading-snug text-frost/90">{label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-frost/50">未记录建议。</p>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-frost/40">两条建议不分先后。</p>
            </HoloPanel>
          </div>
        </section>

        {/* 三次信心判断 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader
            icon="activity"
            kicker="06 // TRUST CALIBRATION · 三次判断"
            title="三次信心判断"
            right={<span className="chip">五级信心 · 1–5</span>}
          />
          <div className="scroll-thin mt-3 overflow-x-auto pb-1">
            <div className="min-w-[540px]">
              <TrustCurve points={profile.trustPoints} />
            </div>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {profile.trustPoints.map((p) => (
              <div key={p.stageKey} className="border border-frost/10 bg-ink/40 px-2.5 py-2">
                <div className="text-[11px] text-frost/50">{p.label}</div>
                <div className="mt-0.5 text-[12.5px] font-medium text-frost/90">
                  {p.optionId ? p.trustLabel : '未记录'}
                </div>
                <div className="hud-number mt-0.5 text-[10px] text-frost/40">
                  {p.optionId === 'T6' ? '无法判断' : p.score === null ? '—' : `${p.score} / 5`}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-frost/85">{profile.trustTrend}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-frost/45">
            空心标记表示该次没有明确评分，与前后两次均不连线。
          </p>
        </HoloPanel>

        {readOnly ? <ReadOnlyFollowUp target={target} /> : (
          <>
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
                CELL-01　还有什么想留给未来的我吗？你也可以直接带走这份档案。三项独立选填，不影响主线进度。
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
              <div id="archive-letter" tabIndex={-1} className="scroll-mt-4">
                <LetterPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div id="archive-interview" tabIndex={-1} className="scroll-mt-4">
                  <InterviewWillingPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
                </div>
                <div id="archive-feedback" tabIndex={-1} className="scroll-mt-4">
                  <SiteFeedbackPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
                </div>
              </div>
            </div>
          </>
        )}

        {/* CELL-01 的结束语 */}
        <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
          <SectionHeader icon="message-square" kicker="CLOSING // CELL-01" title="CELL-01 的结束语" />
          <p className="mt-3 text-[13.5px] leading-relaxed text-frost/85">{profile.closingMessage}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-frost/10 pt-2.5 text-[11px] text-frost/40">
            <span className="h-1.5 w-1.5 rounded-full bg-cyanx" />
            <span>本次体验中的实验、预测与事件均为虚构科研模拟。</span>
          </div>
        </HoloPanel>

        {!readOnly && (
          <HoloPanel strong brackets className="mt-3 px-4 py-4 sm:px-5">
            <SectionHeader
              icon="download"
              kicker="SAVE & SHARE"
              title="保存与分享我的协作档案"
              right={<span className="chip">本机生成</span>}
            />
            <p className="mt-2 text-[12px] leading-relaxed text-frost/55">
              图片与分享摘要不含留言、访谈意愿和反馈。个人档案 JSON 包含你的会话与选填内容，请妥善保管。
            </p>
            {manualCopy && (
              <textarea
                className="holo-input mt-3 w-full"
                aria-label="档案摘要，可手动选择复制"
                value={buildArchiveSummaryText(profile)}
                onFocus={(event) => event.target.select()}
                rows={6}
                readOnly
              />
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <HoloButton variant="primary" icon="download" loading={generating} onClick={() => void handleSaveImage()}>
                保存档案图片
              </HoloButton>
              <HoloButton variant="secondary" icon="copy" onClick={() => void handleCopy()}>
                复制档案摘要
              </HoloButton>
              <HoloButton variant="secondary" icon="share" onClick={() => void handleShare()}>
                分享摘要
              </HoloButton>
              <HoloButton variant="secondary" icon="file-json" onClick={handleDownloadJson}>
                下载个人档案 JSON
              </HoloButton>
              <HoloButton variant="ghost" icon="refresh-cw" loading={starting || booting} onClick={() => void handleRetry()}>
                再体验一次
              </HoloButton>
              <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
                返回封面
              </HoloButton>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-frost/40">
              「再体验一次」会创建新任务，重新征求同意。返回封面会保留已完成的档案。
            </p>
          </HoloPanel>
        )}

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-frost/10 pt-3 text-[11px] leading-relaxed text-frost/40 sm:flex-row sm:items-center sm:justify-between">
          <span>
            本档案仅回顾本次虚构科研模拟中的选择。
          </span>
          <span className="hud-number shrink-0">SESSION {profile.sessionId}</span>
        </footer>
      </div>

      <ScienceBoxModal
        open={boxOpen}
        onClose={() => setBoxOpen(false)}
        focusId={null}
        unlockedIds={KNOWLEDGE_CARDS.map((card) => card.id)}
        direction={profile.direction}
      />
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
