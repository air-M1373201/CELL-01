import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGameStore } from '../game/store';
import { buildArchiveProfile, buildArchiveSummaryText } from '../game/resultGenerator';
import {
  INTERVIEW_CONTACT_MAX_LENGTH, TRUST_OPTIONS, getQuestion,
} from '../data/questions';
import { getScientist, type ScientistProfile } from '../data/scientists';
import { KNOWLEDGE_CARDS } from '../data/knowledge';
import { ScienceBoxModal } from '../components/story/StoryOverlays';
import { STORAGE_KEYS } from '../services/storageKeys';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { BootSequence } from '../components/cover/BootSequence';
import { SyncStatus } from '../components/ui/SyncStatus';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel, Modal } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import {
  copyText,
  downloadJson,
  exportStamp,
  formatDuration,
} from '../services/exportCsv';
import { downloadArchiveImage } from '../services/archiveImage';
import type { ArchiveProfile, FollowUpRecord, GameSession, ScientistMatchResult } from '../game/types';

/* ───────────────────────── 六维蛛网图（用户实际作答得分，不显示数值） ───────────────────────── */
function DimensionRadar({ dimensions }: { dimensions: ScientistMatchResult['dimensions'] }): JSX.Element {
  const W = 340;
  const H = 300;
  const cx = 170;
  const cy = 154;
  const R = 92;
  const angleOf = (i: number) => -Math.PI / 2 + (Math.PI * 2 * i) / 6;
  const ringPoints = (ratio: number) => dimensions.map((_, i) => {
    const angle = angleOf(i);
    return `${cx + Math.cos(angle) * R * ratio},${cy + Math.sin(angle) * R * ratio}`;
  }).join(' ');
  const dataPoints = dimensions.map((dim, i) => {
    const angle = angleOf(i);
    const value = Math.max(0, Math.min(1, dim.score));
    return {
      id: dim.id,
      label: dim.label,
      x: cx + Math.cos(angle) * R * value,
      y: cy + Math.sin(angle) * R * value,
    };
  });
  const labels = dimensions.map((dim, i) => {
    const angle = angleOf(i);
    return {
      id: dim.id,
      label: dim.label,
      x: cx + Math.cos(angle) * (R + 25),
      y: cy + Math.sin(angle) * (R + 25) + (i === 0 ? -2 : i === 3 ? 8 : 4),
      anchor: i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end',
    } as const;
  });
  const aria = `六维作答蛛网图：${dimensions.map((dim) => dim.label).join('、')}。按本次作答得分归一化绘制，不显示具体分数。`;

  return (
    <svg
      data-testid="dimension-radar"
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full max-w-[320px]"
      role="img"
      aria-label={aria}
    >
      <defs>
        <linearGradient id="radar-user-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#9D7BFF" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <polygon
          key={ratio}
          points={ringPoints(ratio)}
          fill="none"
          stroke={ratio === 1 ? 'rgba(0,217,255,0.28)' : 'rgba(0,217,255,0.13)'}
          strokeWidth={1}
        />
      ))}
      {dimensions.map((dim, i) => {
        const angle = angleOf(i);
        return (
          <line
            key={dim.id}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(angle) * R}
            y2={cy + Math.sin(angle) * R}
            stroke="rgba(0,217,255,0.16)"
            strokeWidth={1}
          />
        );
      })}
      <polygon
        points={dataPoints.map((point) => `${point.x},${point.y}`).join(' ')}
        fill="url(#radar-user-fill)"
        stroke="#00D9FF"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      {dataPoints.map((point) => (
        <g key={point.id}>
          <circle cx={point.x} cy={point.y} r={5.5} fill="rgba(0,217,255,0.18)" />
          <circle cx={point.x} cy={point.y} r={1.7} fill="#C8F7FF" />
        </g>
      ))}
      {labels.map((item) => (
        <text
          key={item.id}
          x={item.x}
          y={item.y}
          textAnchor={item.anchor}
          fontSize="12"
          fontWeight={500}
          fill="rgba(230,241,255,0.82)"
        >
          {item.label}
        </text>
      ))}
    </svg>
  );
}

/* ───────────────────────── 精简四节点信任轨迹：三次信心判断 + 一次重新授权 ───────────────────────── */
function TrustCurve({
  points,
  authorization,
}: {
  points: ArchiveProfile['trustPoints'];
  authorization: { initial: string; final: string; change: string };
}): JSX.Element {
  const W = 680;
  const H = 292;
  const left = 84;
  const innerW = 550;
  const top = 22;
  const bottom = 88;
  const innerH = H - top - bottom;
  const xOf = (i: number) => left + (innerW / 3) * i;
  const yOf = (score: number) => top + ((5 - score) / 4) * innerH;
  const plotBottom = top + innerH;
  const dividerX = (xOf(2) + xOf(3)) / 2;
  const authX = xOf(3);
  const gridEnd = xOf(2) + 28;
  const authRectX = dividerX + 4;
  const authRectW = W - 16 - authRectX;

  const levels = TRUST_OPTIONS.filter((opt) => opt.score !== null);
  const geometry = points.map((point, i) => ({
    ...point,
    x: xOf(i),
    y: point.score === null ? yOf(1) + 18 : yOf(point.score),
  }));
  const pointLabel = (point: ArchiveProfile['trustPoints'][number]) => (
    point.optionId ? (point.optionId === 'T6' ? '无法判断' : point.trustLabel) : '未记录'
  );
  const aria = `信任变化轨迹：${points
    .map((point) => `${point.label}${pointLabel(point)}`)
    .join('，')}；再次授权：${authorization.final}（${authorization.change}）`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={aria}>
      <rect
        x={authRectX}
        y={top - 10}
        width={authRectW}
        height={innerH + 20}
        fill="rgba(255,180,84,0.035)"
        stroke="rgba(255,180,84,0.16)"
        strokeDasharray="3 4"
      />
      {levels.map((level) => (
        <g key={level.id}>
          <line
            x1={left - 14}
            y1={yOf(level.score as number)}
            x2={gridEnd}
            y2={yOf(level.score as number)}
            stroke={level.score === 3 ? 'rgba(230,241,255,0.18)' : 'rgba(230,241,255,0.08)'}
            strokeDasharray={level.score === 3 ? '3 4' : undefined}
          />
          <text
            x={left - 22}
            y={yOf(level.score as number) + 3.4}
            textAnchor="end"
            fontSize="9.5"
            fill="rgba(230,241,255,0.45)"
          >
            {level.label}
          </text>
        </g>
      ))}
      {geometry.map((point) => (
        <line
          key={`guide-${point.stageKey}`}
          x1={point.x}
          y1={top}
          x2={point.x}
          y2={plotBottom + 4}
          stroke="rgba(0,217,255,0.08)"
        />
      ))}
      <line
        x1={dividerX}
        y1={top - 4}
        x2={dividerX}
        y2={plotBottom + 6}
        stroke="rgba(255,180,84,0.28)"
        strokeDasharray="3 4"
      />
      <line
        x1={authX}
        y1={top}
        x2={authX}
        y2={plotBottom + 4}
        stroke="rgba(255,180,84,0.15)"
        strokeDasharray="2 4"
      />

      {/* 三次信心判断：遇到「信息不足」时断开连线 */}
      {geometry.slice(1).map((curr, idx) => {
        const prev = geometry[idx];
        if (prev.score === null || curr.score === null) return null;
        return (
          <g key={`seg-${curr.stageKey}`} data-confidence-segment="true">
            <line x1={prev.x} y1={prev.y} x2={curr.x} y2={curr.y} stroke="rgba(0,217,255,0.2)" strokeWidth="7" strokeLinecap="round" />
            <line x1={prev.x} y1={prev.y} x2={curr.x} y2={curr.y} stroke="#00D9FF" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      })}
      {geometry.map((point) => (
        <g key={point.stageKey}>
          {point.score === null ? (
            <circle
              data-missing-trust="true"
              cx={point.x}
              cy={point.y}
              r="6"
              fill="none"
              stroke="rgba(230,241,255,0.75)"
              strokeWidth="1.8"
            />
          ) : (
            <>
              <circle cx={point.x} cy={point.y} r="9" fill="rgba(0,217,255,0.16)" />
              <circle cx={point.x} cy={point.y} r="5" fill="#050B16" stroke="#00D9FF" strokeWidth="2.4" />
              <circle cx={point.x} cy={point.y} r="1.8" fill="#C8F7FF" />
            </>
          )}
          <text x={point.x} y={H - 44} textAnchor="middle" fontSize="11" fill="rgba(230,241,255,0.8)">
            {point.label}
          </text>
          <text x={point.x} y={H - 22} textAnchor="middle" fontSize="9.8" fill="rgba(0,217,255,0.82)">
            {pointLabel(point)}
          </text>
        </g>
      ))}

      {/* 第四个节点：重新授权（单独的授权轨道，不放在 1–5 信心刻度上） */}
      <polygon
        points={`${authX},${top + innerH / 2 - 7} ${authX + 7},${top + innerH / 2} ${authX},${top + innerH / 2 + 7} ${authX - 7},${top + innerH / 2}`}
        fill="rgba(255,180,84,0.18)"
        stroke="#FFB454"
        strokeWidth="2"
      />
      <circle cx={authX} cy={top + innerH / 2} r="2" fill="#FFB454" />
      <text x={authX} y={H - 44} textAnchor="middle" fontSize="10.5" fill="rgba(255,180,84,0.92)">
        再次授权
      </text>
      <text x={authX} y={H - 22} textAnchor="middle" fontSize="9.8" fill="rgba(230,241,255,0.86)">
        {authorization.final}
      </text>
      <text x={authX} y={top + 6} textAnchor="middle" fontSize="8" letterSpacing="1.2" fill="rgba(255,180,84,0.55)">
        AUTH
      </text>
    </svg>
  );
}

/* ───────────────────────── 科学家肖像 ───────────────────────── */
function portraitUrl(file: string): string {
  return `${import.meta.env.BASE_URL}assets/scientists/${file}`;
}

function ScientistPortrait({ scientist }: { scientist: ScientistProfile }): JSX.Element {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-cyanx/35 bg-ink shadow-[0_18px_44px_rgba(0,0,0,0.45)]">
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-cyanx/[0.12] via-ink to-violetx/[0.12]">
          <span className="font-display text-5xl font-bold text-cyanx/85">{Array.from(scientist.name)[0]}</span>
          <span className="text-[10px] tracking-[0.2em] text-frost/40">PORTRAIT</span>
        </div>
      ) : (
        <img
          src={portraitUrl(scientist.portrait.file)}
          alt={`${scientist.name}肖像`}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
          style={{ objectPosition: scientist.portrait.position }}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/65 via-transparent to-transparent" aria-hidden="true" />
      <span className="pointer-events-none absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-cyanx/90" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-cyanx/90" aria-hidden="true" />
    </div>
  );
}

function PortraitCredit({ scientist }: { scientist: ScientistProfile }): JSX.Element {
  const credit = scientist.portrait;
  const linkClass = 'underline decoration-frost/20 underline-offset-2 transition-colors hover:text-cyanx';
  return (
    <figcaption data-testid="portrait-credit" className="mt-2 text-center text-[10.5px] leading-relaxed text-frost/40">
      肖像：
      <a href={credit.sourceUrl} target="_blank" rel="noreferrer noopener" className={linkClass}>{credit.author}</a>
      {' · '}
      <a href={credit.licenseUrl} target="_blank" rel="noreferrer noopener" className={linkClass}>{credit.license}</a>
      {' · '}
      <a href={credit.sourceUrl} target="_blank" rel="noreferrer noopener" className={linkClass}>{credit.sourceLabel}</a>
      <span className="whitespace-nowrap">{`（${credit.note}）`}</span>
    </figcaption>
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

/* ───────────────────────── 选填 01：给未来科研伙伴的一封信 ───────────────────────── */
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
    <div data-testid="archive-letter-panel">
      {formOpen ? (
        <div>
          <p className="text-[12.5px] leading-relaxed text-frost/70">{prompt}</p>
          <div className="relative mt-2">
            <textarea
              disabled={busy !== null}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, LETTER_MAX))}
              maxLength={LETTER_MAX}
              rows={5}
              aria-label="给未来科研伙伴的一封信"
              data-testid="archive-letter-input"
              placeholder="写下你的想法"
              className="holo-input scroll-thin min-h-[128px] w-full resize-y text-[13.5px] leading-relaxed"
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
        <div>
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
            <span className="text-[11px] text-frost/40">修改会覆盖此前封存的内容，仍按任务编号保存。</span>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-[12.5px] leading-relaxed text-frost/55">你选择了暂不留言。</p>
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
    </div>
  );
}

/* ───────────────────────── 选填 02：后续访谈意愿 + 自愿联系方式 ───────────────────────── */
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
  const saveInterviewContact = useGameStore((s) => s.saveInterviewContact);
  const clearInterviewContact = useGameStore((s) => s.clearInterviewContact);
  const sfx = useSfx();
  const saved = target.followUp?.willing ?? '';
  const savedContact = target.followUp?.contact ?? '';
  const contactSavedAt = target.followUp?.contactAt;

  const [willing, setWilling] = useState<FollowUpRecord['willing']>(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [contact, setContact] = useState(savedContact);
  const [consented, setConsented] = useState(false);
  const [contactBusy, setContactBusy] = useState<'save' | 'clear' | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactNotice, setContactNotice] = useState<string | null>(null);

  useEffect(() => {
    setWilling(saved);
    setError(null);
  }, [target.id, saved, target.followUp?.willingAt]);

  useEffect(() => {
    setContact(savedContact);
    setConsented(false);
    setContactError(null);
  }, [target.id, savedContact, contactSavedAt]);

  const dirty = willing !== saved;
  const trimmedContact = contact.replace(/\s+/g, ' ').trim();

  const submit = async () => {
    if (busy || !willing) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await submitInterviewWilling(target.id, willing);
      if (updated) {
        sfx('confirm');
        onUpdated(updated);
        if (saved === 'yes' && willing !== 'yes' && savedContact) {
          setContactNotice('访谈意愿已更新，原联系方式已一并清除。');
          showNotice('访谈意愿已更新，原联系方式已一并清除。');
        } else {
          setContactNotice(null);
          showNotice(saved ? '访谈参与意愿已更新。' : '已记录你的访谈参与意愿。');
        }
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

  const saveContact = async () => {
    if (contactBusy) return;
    if (!trimmedContact) {
      setContactError('请填写一种联系方式，或选择不留下联系方式。');
      return;
    }
    if (!consented) {
      setContactError('请先勾选知情同意，再保存联系方式。');
      return;
    }
    setContactBusy('save');
    setContactError(null);
    try {
      const updated = await saveInterviewContact(target.id, contact, consented);
      if (updated) {
        sfx('confirm');
        onUpdated(updated);
        setContactNotice(savedContact ? '联系方式已更新。' : '联系方式已保存。');
        showNotice(savedContact ? '联系方式已更新。' : '联系方式已保存。');
      } else {
        setContactError('保存失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 保存访谈联系方式失败', err);
      setContactError(err instanceof Error ? err.message : '保存失败，请稍后重试。');
    } finally {
      setContactBusy(null);
    }
  };

  const clearContact = async () => {
    if (contactBusy) return;
    setContactBusy('clear');
    setContactError(null);
    try {
      const updated = await clearInterviewContact(target.id);
      if (updated) {
        sfx('tap');
        onUpdated(updated);
        setContactNotice('联系方式已清除，访谈意愿仍保留为「愿意」。');
        showNotice('联系方式已清除。');
      } else {
        setContactError('清除失败，请稍后重试。');
      }
    } catch (err) {
      console.error('[CELL-01] 清除访谈联系方式失败', err);
      setContactError(err instanceof Error ? err.message : '清除失败，请稍后重试。');
    } finally {
      setContactBusy(null);
    }
  };

  return (
    <div data-testid="interview-willing-panel" className="flex h-full flex-col">
      <p className="text-[12.5px] leading-relaxed text-frost/65">
        如果后续有简短的访谈，你愿意参加吗？可以先只表达意愿；愿意参加时，再自行决定是否留下联系方式。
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
      {dirty && saved === 'yes' && willing !== 'yes' && savedContact && (
        <p className="mt-2 text-[11px] leading-relaxed text-amberx/85">
          保存后将撤回「愿意参加访谈」的意愿，并一并清除已留下的联系方式。
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-alertx">{error}</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-relaxed text-frost/45" data-testid="interview-willing-status">
          {saved
            ? `已记录：${willingLabel(saved)}${target.followUp?.willingAt ? ` · ${formatStamp(target.followUp.willingAt)}` : ''}${
                dirty && willing ? `（已改选「${willingLabel(willing)}」，尚未保存）` : ''
              }`
            : '尚未记录访谈意愿。可单独提交，不影响其他选填内容。'}
        </p>
        <HoloButton
          variant="secondary"
          icon="send"
          loading={busy}
          disabled={!willing || busy || !dirty}
          onClick={() => void submit()}
          data-testid="interview-willing-submit"
          className="w-full shrink-0 sm:w-auto"
        >
          {saved ? '更新意愿' : '提交访谈意愿'}
        </HoloButton>
      </div>

      {saved === 'yes' && (
        <div
          data-testid="interview-contact-block"
          className="mt-3 border-l-2 border-cyanx/45 bg-cyanx/[0.045] px-3 py-3 sm:px-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold text-frost">愿意聊聊的话，可以自愿留下联系方式（选填）</h3>
            <span className="chip px-1.5 py-0 text-[10px]">自愿 · 可清除</span>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-frost/65">
            用途：仅用于 CELL-01 项目后续简短访谈的邀请与时间协调，不会用于其他用途，也不会在页面公开展示。
            你可以不留下联系方式，或随时回来修改、清除。
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-frost/45">
            只填写一种你愿意被联系的方式即可（如邮箱或微信号），请勿填写姓名、学校等其他个人信息。联系方式会保存在本次会话记录中；若站点配置了调研后端，也会随会话同步到该后端。
          </p>

          {savedContact && (
            <div data-testid="interview-contact-saved" className="mt-2.5 border border-cyanx/25 bg-ink/45 px-3 py-2">
              <p className="text-[12px] leading-relaxed text-frost/80">
                已保存联系方式：
                <span data-testid="interview-contact-value" className="select-all break-all font-medium text-cyanx">{savedContact}</span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-frost/45">
                <span>同意并保存于 {formatStamp(contactSavedAt) || '已记录'}</span>
                <button
                  type="button"
                  disabled={contactBusy !== null}
                  onClick={() => void clearContact()}
                  data-testid="interview-contact-clear"
                  className="inline-flex items-center gap-1 text-[11px] text-alertx/85 underline decoration-alertx/30 underline-offset-2 transition-colors hover:text-alertx disabled:opacity-50"
                >
                  {contactBusy === 'clear' ? '正在清除…' : '清除联系方式'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-3">
            <label htmlFor="interview-contact-input" className="block text-[11.5px] font-medium text-frost/75">
              联系方式（只填一种，选填）
            </label>
            <input
              id="interview-contact-input"
              name="interview-contact"
              type="text"
              autoComplete="off"
              spellCheck={false}
              disabled={contactBusy !== null}
              value={contact}
              onChange={(e) => {
                setContact(e.target.value.slice(0, INTERVIEW_CONTACT_MAX_LENGTH));
                if (contactError) setContactError(null);
              }}
              maxLength={INTERVIEW_CONTACT_MAX_LENGTH}
              placeholder="例如：name@example.com 或微信号"
              data-testid="interview-contact-input"
              className="holo-input mt-1 w-full text-[13px]"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-frost/40">
              <span>不会在分享摘要或结果图片中出现。</span>
              <span className={`hud-number shrink-0 ${contact.length >= INTERVIEW_CONTACT_MAX_LENGTH ? 'text-cyanx' : ''}`}>
                {contact.length} / {INTERVIEW_CONTACT_MAX_LENGTH}
              </span>
            </div>
          </div>

          <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-[11.5px] leading-relaxed text-frost/75">
            <input
              type="checkbox"
              checked={consented}
              disabled={contactBusy !== null}
              onChange={(e) => {
                setConsented(e.target.checked);
                if (contactError) setContactError(null);
              }}
              data-testid="interview-contact-consent"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-cyanx"
            />
            <span>
              我自愿留下上述联系方式，仅用于 CELL-01 项目后续访谈联络；我了解不填写不影响任何结果，也了解可以随时回来修改或清除。
            </span>
          </label>

          {contactError && <p role="alert" className="mt-2 text-xs text-alertx">{contactError}</p>}
          {contactNotice && <p role="status" className="mt-2 text-[11.5px] text-cyanx/85">{contactNotice}</p>}

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <HoloButton
              variant="secondary"
              icon="shield-check"
              loading={contactBusy === 'save'}
              disabled={contactBusy !== null || !trimmedContact || !consented}
              onClick={() => void saveContact()}
              data-testid="interview-contact-save"
            >
              {savedContact ? '更新联系方式' : '保存联系方式'}
            </HoloButton>
            <span className="text-[10.5px] text-frost/40">勾选知情同意后才能保存</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── 选填 03：网站使用体验反馈 ───────────────────────── */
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
    <div data-testid="site-feedback-panel" className="flex h-full flex-col">
      <p className="text-[12.5px] leading-relaxed text-frost/65">
        哪些环节让你印象深刻？哪里让你感到困惑，或觉得可以做得更好？欢迎写下任何建议（最多 {FEEDBACK_MAX} 字），可随时修改后重新提交。
      </p>
      <div className="mt-2.5">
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
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-relaxed text-frost/45" data-testid="site-feedback-status">
          {savedFeedback
            ? `上次提交：${formatStamp(target.followUp?.feedbackAt) || '已记录'}${
                dirty ? '（有未提交的修改）' : '，可修改后重新提交。'
              }`
            : '尚未提交网站体验反馈。可单独提交，不影响档案与访谈意愿。'}
        </p>
        <HoloButton
          variant="secondary"
          icon="send"
          loading={busy}
          disabled={!trimmed || busy || !dirty}
          onClick={() => void submit()}
          data-testid="site-feedback-submit"
          className="w-full shrink-0 sm:w-auto"
        >
          {savedFeedback ? '更新反馈' : '提交反馈'}
        </HoloButton>
      </div>
    </div>
  );
}

/* ───────────────────────── 只读选填记录（管理端 / 演示） ───────────────────────── */
function ReadOnlyFollowUp({ target }: { target: GameSession }): JSX.Element {
  const letter = target.schemaVersion === 2 ? target.answers.Q09 : null;
  const contact = target.followUp?.contact;
  return (
    <HoloPanel className="mt-3 px-4 py-4 sm:px-5">
      <SectionHeader icon="bookmark" title="选填记录 · 只读" />
      <div className="whitespace-pre-wrap break-words">
        {target.schemaVersion === 2 && (
          <InfoRow label="给未来的信">{letter?.skipped ? '已跳过' : letter?.answerText || '未填写'}</InfoRow>
        )}
        <InfoRow label="访谈意愿">{willingLabel(target.followUp?.willing) || '未填写'}</InfoRow>
        <InfoRow label="访谈联系方式">
          {contact ? (
            <>
              <span className="select-all break-all">{contact}</span>
              {target.followUp?.contactAt && (
                <span className="mt-0.5 block text-[11px] text-frost/45">同意并保存于 {formatStamp(target.followUp.contactAt)}</span>
              )}
            </>
          ) : '未填写'}
        </InfoRow>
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
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [tab, setTab] = useState<'letter' | 'interview' | 'feedback'>('letter');
  const hydrated = useGameStore((s) => s.hydrated);
  const liveSession = useGameStore((s) => s.session);
  const loadSession = useGameStore((s) => s.loadSession);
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
        console.warn('[CELL-01] 读取科研风格结果失败', error);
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
      showNotice(ok ? '结果图片已开始下载。' : '未能生成图片，请重试或复制文字摘要。');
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
        await navigator.share({ title: 'CELL-01 科研风格结果', text: buildArchiveSummaryText(profile) });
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
      downloadJson(`CELL-01-research-style-${profile.participantId}-${exportStamp()}.json`, {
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

  /* ── 加载 / 空状态 / 未完成状态 ── */
  if (!hydrated || loading) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center">
        <LabEnvironment />
        <div className="relative z-10 text-center">
          <div className="hud-kicker">LOADING // 正在读取科研风格结果</div>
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
          <div className="hud-kicker">RESULT NOT FOUND // 暂无科研风格结果</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">暂时无法查看这份结果</h1>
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
          <div className="hud-kicker">RESULT PENDING // 结果尚未生成</div>
          <h1 className="mt-2 text-lg font-semibold text-frost">这份任务尚未完成</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-frost/65">
            完成 8 项主线科研协作互动后，这里将生成你的科研风格结果。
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

  const match = profile.scientistMatch;
  const scientist = getScientist(match.scientistId);
  const letterAnswer = target.answers.Q09;
  const hasLetter = Boolean(letterAnswer && !letterAnswer.skipped && letterAnswer.answerText?.trim());
  const letterSkipped = Boolean(letterAnswer?.skipped) && !hasLetter;
  const letterStatus = hasLetter ? '已封存' : letterSkipped ? '已跳过' : '待填写';
  const savedWilling = target.followUp?.willing ?? '';
  const hasContact = Boolean(target.followUp?.contact);
  const interviewStatus = savedWilling === 'yes'
    ? (hasContact ? '已留联系方式' : '愿意访谈')
    : savedWilling === 'unsure' ? '暂不确定' : savedWilling === 'no' ? '暂不愿意' : '待填写';
  const feedbackStatus = target.followUp?.feedback?.trim() ? '已提交' : '待填写';

  const completedDate = (() => {
    const d = new Date(profile.completedAt);
    if (Number.isNaN(d.getTime())) return '未记录';
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const elapsedMs =
    target.startedAt && target.completedAt ? Date.parse(target.completedAt) - Date.parse(target.startedAt) : 0;
  const elapsedLabel = target.startedAt && Number.isFinite(elapsedMs) && elapsedMs >= 0 ? formatDuration(elapsedMs) : '';

  const tabs: { id: typeof tab; icon: string; label: string; hint: string; status: string; testId: string }[] = [
    { id: 'letter', icon: 'bookmark', label: '给未来科研伙伴的一封信', hint: '选填 · 最多 500 字', status: letterStatus, testId: 'follow-up-tab-letter' },
    { id: 'interview', icon: 'handshake', label: '后续访谈参与意愿', hint: '愿意参加后可自愿留下联系方式', status: interviewStatus, testId: 'follow-up-tab-interview' },
    { id: 'feedback', icon: 'message-square', label: '网站使用体验反馈', hint: '选填 · 最多 1000 字', status: feedbackStatus, testId: 'follow-up-tab-feedback' },
  ];

  return (
    <div className="relative min-h-[100dvh]">
      <LabEnvironment />

      <div className="relative z-10 mx-auto w-full max-w-[1120px] px-3 pb-10 pt-4 sm:px-5 lg:px-6">
        {/* 顶部栏 */}
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.9)]" />
            <span className="font-display text-glow-cyan text-sm font-bold tracking-[0.2em] text-frost">CELL-01</span>
            <span className="text-[11px] text-frost/40">// 科研风格结果</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <HoloButton size="sm" variant="ghost" icon="info" onClick={() => setLicenseOpen(true)} data-testid="portrait-license-open">
              肖像许可
            </HoloButton>
            <HoloButton size="sm" variant="ghost" icon="bookmark" onClick={() => setBoxOpen(true)}>
              科普箱<span className="hidden sm:inline">　已解锁 {KNOWLEDGE_CARDS.length}/{KNOWLEDGE_CARDS.length}</span>
            </HoloButton>
            {exit}
          </div>
        </header>
        {!readOnly && <SyncStatus sessionId={target.id} />}

        {/* 核心：科学家科研风格结果 */}
        <section
          data-testid="scientist-result"
          className="holo-panel-strong corner-brackets relative mt-3 overflow-hidden px-4 py-6 sm:px-7 sm:py-7 lg:px-9"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -left-16 top-6 h-56 w-56 rounded-full bg-cyanx/[0.08] blur-3xl" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-12 bottom-0 h-56 w-56 rounded-full bg-violetx/[0.07] blur-3xl" />

          <div className="relative grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)] lg:items-center lg:gap-9">
            <figure className="mx-auto w-full max-w-[250px] sm:max-w-[280px] lg:max-w-none">
              <ScientistPortrait scientist={scientist} />
              <PortraitCredit scientist={scientist} />
            </figure>

            <div className="min-w-0">
              <div className="hud-kicker text-[10px] sm:text-[11px]">
                RESEARCH STYLE // 你的科研风格结果{readOnly && ' · 只读'}
              </div>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h1
                  data-testid="scientist-name"
                  className="font-display text-glow-cyan text-[34px] font-bold leading-none tracking-wide text-frost sm:text-[44px]"
                >
                  {match.name}
                </h1>
                <span data-testid="scientist-title" className="text-[13px] font-medium tracking-wide text-frost/60 sm:text-[15px]">
                  {match.title}
                </span>
              </div>
              <p className="mt-3.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="font-hud text-[11px] uppercase tracking-[0.22em] text-frost/40">科研风格</span>
                <span data-testid="scientist-style" className="text-[19px] font-semibold tracking-wide text-cyanx sm:text-[22px]">
                  {match.styleTag}
                </span>
              </p>
              <p data-testid="scientist-description" className="mt-4 max-w-[46rem] text-[14px] leading-[1.9] text-frost/85 sm:text-[15px] sm:leading-8">
                {match.description}
              </p>
              <p data-testid="fun-disclaimer" className="mt-3.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-frost/45">
                <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>匹配结果仅为趣味性反馈，不属于科学人格测评。</span>
              </p>
            </div>
          </div>

          {/* 用户实际作答：六维蛛网图 + 四节点信任轨迹 */}
          <div className="relative mt-7 grid gap-6 border-t border-cyanx/15 pt-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-8">
            <div className="flex min-w-0 flex-col items-center">
              <div className="flex w-full items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold tracking-wide text-frost">六维作答蛛网图</h2>
                <span className="text-[10px] text-frost/40">按本次作答绘制</span>
              </div>
              <DimensionRadar dimensions={match.dimensions} />
              <p className="-mt-1 max-w-[290px] text-center text-[10.5px] leading-relaxed text-frost/40">
                展示你本次的作答得分分布，仅保留维度名称，不显示具体分数。
              </p>
            </div>

            <div className="flex min-w-0 flex-col justify-center">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <h2 className="text-[13px] font-semibold tracking-wide text-frost">信任变化轨迹</h2>
                <span className="text-[10px] text-frost/40">三次信心判断 · 一次重新授权</span>
              </div>
              <div className="scroll-thin mt-1 overflow-x-auto pb-1">
                <div className="min-w-[540px] sm:min-w-0">
                  <TrustCurve
                    points={profile.trustPoints}
                    authorization={{
                      initial: profile.initialProtocolLabel,
                      final: profile.finalProtocolLabel,
                      change: profile.permissionChange,
                    }}
                  />
                </div>
              </div>
              <p className="mb-1 text-[10px] text-frost/40 sm:hidden">左右滑动查看第三、四个节点 →</p>
              <p className="text-[12.5px] leading-relaxed text-frost/85">{profile.trustTrend}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-frost/45">
                前三个节点是三次信心判断（按 1–5 级刻度连线）；最右侧为随后重新签署的授权范围，单独标记，不按信心刻度绘制
                （{profile.initialProtocolLabel} → {profile.finalProtocolLabel}，{profile.permissionChange}）。
              </p>
            </div>
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-frost/10 pt-3 text-[10.5px] text-frost/40">
            <span>任务编号 <span className="hud-number text-frost/60">{profile.participantId}</span></span>
            <span aria-hidden="true">·</span>
            <span>主线 {profile.answeredCount}/{profile.totalQuestions}</span>
            {profile.direction && (
              <>
                <span aria-hidden="true">·</span>
                <span>研究方向 {profile.direction.title}</span>
              </>
            )}
            {elapsedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>本次用时 {elapsedLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>完成于 {completedDate}</span>
          </div>
        </section>

        {/* 三个选填问题：独立提交，整合在同一区域，显眼但不抢主结果 */}
        {readOnly ? (
          <ReadOnlyFollowUp target={target} />
        ) : (
          <section
            id="follow-up"
            data-testid="follow-up-entry"
            className="relative mt-4 overflow-hidden rounded-xl border border-violetx/30 bg-gradient-to-b from-violetx/[0.10] via-ink/55 to-ink/25 px-3 py-4 sm:px-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="hud-kicker text-violetx/80">OPTIONAL FOLLOW-UP // 三项独立选填</div>
                <h2 className="mt-0.5 text-[16px] font-semibold tracking-wide text-frost">还有三件选填的小事</h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-frost/50">
                  可只填其中任意一项，互不影响；都不会出现在分享摘要和结果图片中，后台记录会完整保存。
                </p>
              </div>
              <span className="chip-violet chip">选填</span>
            </div>

            <div role="tablist" aria-label="选填问题" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`follow-up-tab-${item.id}`}
                    aria-selected={active}
                    aria-controls={`follow-up-panel-${item.id}`}
                    data-selected={active}
                    data-testid={item.testId}
                    onClick={() => {
                      setTab(item.id);
                      sfx('tap');
                    }}
                    className="option-card flex min-h-0 items-start gap-2.5 px-3 py-2.5 text-left"
                  >
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${active ? 'border-cyanx/50 bg-cyanx/10 text-cyanx' : 'border-frost/15 bg-ink/40 text-frost/55'}`}>
                      <Icon name={item.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`text-[12.5px] font-semibold leading-snug ${active ? 'text-cyanx' : 'text-frost/90'}`}>
                          {item.label}
                        </span>
                        <span className="chip px-1.5 py-0 text-[10px]">{item.status}</span>
                      </span>
                      <span className="mt-0.5 block text-[10.5px] leading-relaxed text-frost/45">{item.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id="follow-up-panel-letter"
              aria-labelledby="follow-up-tab-letter"
              hidden={tab !== 'letter'}
              className="mt-4 border-t border-frost/10 pt-4"
            >
              <LetterPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
            </div>
            <div
              role="tabpanel"
              id="follow-up-panel-interview"
              aria-labelledby="follow-up-tab-interview"
              hidden={tab !== 'interview'}
              className="mt-4 border-t border-frost/10 pt-4"
            >
              <InterviewWillingPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
            </div>
            <div
              role="tabpanel"
              id="follow-up-panel-feedback"
              aria-labelledby="follow-up-tab-feedback"
              hidden={tab !== 'feedback'}
              className="mt-4 border-t border-frost/10 pt-4"
            >
              <SiteFeedbackPanel target={target} onUpdated={setTarget} showNotice={showNotice} />
            </div>
          </section>
        )}

        {/* 保存与分享 */}
        {!readOnly && (
          <section data-testid="archive-share" className="mt-5 border-t border-cyanx/15 pt-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="hud-kicker">SAVE & SHARE // 本机生成</div>
                <h2 className="mt-0.5 text-[15px] font-semibold tracking-wide text-frost">保存与分享这份结果</h2>
              </div>
              <span className="text-[10.5px] text-frost/40">不含选填文字与联系方式</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-frost/50">
              结果图片与分享摘要只包含科研风格结果、研究方向与信任轨迹，不含信件、访谈意愿、联系方式及反馈文字。
              个人档案 JSON 包含完整会话与全部选填内容，请妥善保管。
            </p>
            {manualCopy && (
              <textarea
                className="holo-input mt-3 w-full text-[12.5px]"
                aria-label="档案摘要，可手动选择复制"
                value={buildArchiveSummaryText(profile)}
                onFocus={(event) => event.target.select()}
                rows={7}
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
            <p className="mt-2 text-[10.5px] leading-relaxed text-frost/40">
              「再体验一次」会创建新任务并重新征求同意；返回封面会保留已完成的记录。
            </p>
          </section>
        )}

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-frost/10 pt-3 text-[11px] leading-relaxed text-frost/40 sm:flex-row sm:items-start sm:justify-between">
          <span>本次体验中的实验、预测与事件均为虚构科研模拟；匹配结果仅为趣味性反馈，不属于科学人格测评。</span>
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

      <Modal
        open={licenseOpen}
        onClose={() => setLicenseOpen(false)}
        kicker="PORTRAIT CREDITS // 当前匹配科学家"
        title="肖像来源与许可"
        size="lg"
      >
        <div data-testid="portrait-license-modal" className="space-y-3 text-[12.5px] leading-relaxed text-frost/75">
          <p>
            本页展示的肖像是「{match.name}」（{match.title}）的公开历史照片，已下载到本站本地托管，便于稳定加载与合规署名。
          </p>
          <dl className="space-y-2 border-l-2 border-cyanx/40 bg-ink/35 px-3 py-2.5 text-[12px]">
            <div>
              <dt className="inline text-frost/45">作者：</dt>
              <dd className="inline text-frost/90">{scientist.portrait.author}</dd>
            </div>
            <div>
              <dt className="inline text-frost/45">许可：</dt>
              <dd className="inline">
                <a
                  href={scientist.portrait.licenseUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-cyanx underline decoration-cyanx/30 underline-offset-2"
                >
                  {scientist.portrait.license}
                </a>
              </dd>
            </div>
            <div>
              <dt className="inline text-frost/45">来源：</dt>
              <dd className="inline">
                <a
                  href={scientist.portrait.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="break-all text-cyanx underline decoration-cyanx/30 underline-offset-2"
                >
                  {scientist.portrait.sourceLabel}
                </a>
              </dd>
            </div>
            <div>
              <dt className="inline text-frost/45">改动说明：</dt>
              <dd className="inline">{scientist.portrait.note}</dd>
            </div>
            <div>
              <dt className="inline text-frost/45">本地文件：</dt>
              <dd className="inline break-all font-mono text-[11px] text-frost/55">assets/scientists/{scientist.portrait.file}</dd>
            </div>
          </dl>
          <p className="text-[11px] leading-relaxed text-frost/45">
            结果页仅展示本次匹配的一位科学家。其余候选肖像同样来自 Wikimedia Commons，完整署名、许可与改动说明记录在项目 README 中。
          </p>
        </div>
      </Modal>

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
