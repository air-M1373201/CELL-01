import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../game/store';
import { DIMENSION_META, QUESTIONS } from '../data/questions';
import { LabEnvironment } from '../components/scene/LabEnvironment';
import { Icon } from '../components/ui/Icon';
import { HoloButton, HoloPanel, Modal } from '../components/ui/Holo';
import { useSfx } from '../hooks/useSfx';
import { surveyService, adminAccessCode } from '../services/surveyService';
import { DATA_CHANGE_EVENT, STORAGE_KEYS } from '../services/storageKeys';
import { clearDemoData, loadDemoData } from '../services/demoData';
import {
  computeAdminStats,
  filterSessions,
  type AdminFilter,
  type OptionStat,
  type QuestionStat,
  type TrustStageSummary,
} from '../services/adminStats';
import {
  downloadCsv,
  downloadJson,
  exportStamp,
  formatDuration,
  participantsToCsv,
  responsesToCsv,
  sessionsToCsv,
} from '../services/exportCsv';
import type { GameSession } from '../game/types';

const FILTERS: { id: AdminFilter; label: string }[] = [
  { id: 'all', label: '全部数据' },
  { id: 'formal', label: '仅正式数据' },
  { id: 'demo', label: '仅演示数据' },
];

function pct(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/* ───────────────────────── 条形分布 ───────────────────────── */
function Bars({
  items,
  neutral = false,
}: {
  items: { id: string; label: string; ratio: number; value: string }[];
  neutral?: boolean;
}): JSX.Element {
  const maxRatio = Math.max(0.0001, ...items.map((i) => i.ratio));
  if (items.length === 0) return <p className="text-xs text-frost/45">暂无数据</p>;
  return (
    <div className="space-y-1.5">
      {items.map((item) => (
        <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <div className="min-w-0 text-[12px] leading-snug text-frost/80">{item.label}</div>
          <div className="hud-number shrink-0 text-[11px] text-frost/65">{item.value}</div>
          <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-frost/10">
            <div
              className={`h-full rounded-full ${
                neutral ? 'bg-gradient-to-r from-frost/45 to-frost/30' : 'bg-gradient-to-r from-cyanx to-bluex'
              }`}
              style={{ width: `${Math.max(2, (item.ratio / maxRatio) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function toBarItems(options: OptionStat[]): { id: string; label: string; ratio: number; value: string }[] {
  return options.map((o) => ({
    id: o.id,
    label: o.label,
    ratio: o.ratio,
    value: `${o.count} 人 · ${pct(o.ratio, 1)}`,
  }));
}

/* ───────────────────────── 概览卡片 ───────────────────────── */
function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: string;
  label: string;
  value: string;
  sub?: string;
}): JSX.Element {
  return (
    <HoloPanel className="px-3 py-3">
      <div className="flex items-center gap-1.5 text-[11px] text-frost/55">
        <Icon name={icon} className="h-3.5 w-3.5 text-cyanx/85" />
        {label}
      </div>
      <div className="hud-number mt-1.5 text-[26px] font-semibold leading-none text-frost">{value}</div>
      {sub && <div className="mt-1.5 text-[11px] leading-snug text-frost/45">{sub}</div>}
    </HoloPanel>
  );
}

/* ───────────────────────── 单题分布卡片 ───────────────────────── */
const KIND_LABEL: Record<QuestionStat['kind'], string> = {
  single: '单选',
  allocation: '6 点分配',
  'priority-pair': '五选二（信息优先级）',
  trust: '信任量表',
  'archive-priority': '优先查阅',
  'permissions-reauth': '方案选择 + 微调',
  multi3: '8 选 3',
  open: '选填开放题',
};

function QuestionCard({ stat }: { stat: QuestionStat }): JSX.Element {
  const wide = stat.kind === 'open' || stat.kind === 'allocation';
  const dimLabel = DIMENSION_META[stat.dimension].label;
  return (
    <HoloPanel className={`px-4 py-3.5 ${wide ? 'xl:col-span-2' : ''}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="hud-number border border-cyanx/40 bg-cyanx/[0.08] px-1.5 py-0.5 text-[11px] text-cyanx">
          {stat.questionId}
        </span>
        <span className="chip px-1.5 py-0 text-[10.5px]">{KIND_LABEL[stat.kind]}</span>
        <span className="chip px-1.5 py-0 text-[10.5px]">{dimLabel}</span>
        {stat.secondaryDimensions.map((d) => (
          <span key={d} className="border border-frost/15 px-1.5 py-0 text-[10px] text-frost/50">
            关联：{DIMENSION_META[d].label}
          </span>
        ))}
        <span className="ml-auto text-[11px] text-frost/50">
          已作答 {stat.answered} / 基数为 {stat.base} 位完成者
        </span>
      </div>
      <h3 className="mt-1.5 text-[14px] font-semibold text-frost">{stat.title}</h3>
      <p className="mt-0.5 text-[11px] leading-relaxed text-frost/45">调研目的：{stat.researchPurpose}</p>

      <div className="mt-3">
        {stat.kind === 'allocation' && stat.averagePerOption ? (
          <>
            <Bars
              items={stat.averagePerOption.map((item) => ({
                id: item.id,
                label: item.label,
                ratio: item.share,
                value: `占比 ${pct(item.share, 1)} · 均分 ${item.average.toFixed(2)} 点 · ${item.count} 人投入`,
              }))}
            />
            <p className="mt-1.5 text-[10.5px] text-frost/40">右列「占比」为该功能获得点数 / 全部点数；条长按占比归一化显示。</p>
          </>
        ) : null}

        {stat.kind === 'open' ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {stat.extras.map((e) => (
                <span key={e.id} className="chip">
                  {e.label}：{e.count} 人（{pct(e.ratio, 1)}）
                </span>
              ))}
            </div>
            {stat.openAnswers && stat.openAnswers.length > 0 ? (
              <div className="scroll-thin max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
                {stat.openAnswers.map((a, i) => (
                  <div key={`${a.participantId}-${i}`} className="border border-frost/10 bg-ink/40 px-2.5 py-2">
                    <div className="text-[10.5px] text-frost/40">
                      {a.participantId} · {a.skipped ? '跳过（选填）' : '已提交'}
                    </div>
                    {a.skipped ? (
                      <p className="mt-0.5 text-[12px] text-frost/45">未填写内容。</p>
                    ) : (
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-frost/85">{a.text}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-frost/45">暂无作答记录。</p>
            )}
          </div>
        ) : null}

        {stat.kind !== 'allocation' && stat.kind !== 'open' ? (
          <>
            {stat.kind === 'trust' && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="chip">
                  有效均分 {stat.average === null ? '—' : stat.average.toFixed(2)} / 4
                </span>
                <span className="chip">有效样本 n={stat.validN}</span>
              </div>
            )}
            {stat.kind === 'priority-pair' && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="chip">
                  人均选择 {stat.averageSelected == null ? '—' : stat.averageSelected.toFixed(2)} 项（五选二）
                </span>
              </div>
            )}
            <Bars items={toBarItems(stat.options)} />
            {stat.extras.length > 0 && (
              <div className="mt-2.5 border-t border-frost/[0.08] pt-2.5">
                <div className="mb-1.5 text-[10.5px] tracking-wide text-frost/40">
                  {stat.kind === 'archive-priority' ? '查阅率（可查阅多份）' : stat.kind === 'trust' ? '单独列出（不计入均值）' : '补充分布'}
                </div>
                <Bars items={toBarItems(stat.extras)} neutral />
              </div>
            )}
          </>
        ) : null}
      </div>
      {stat.note && <p className="mt-2.5 text-[10.5px] leading-relaxed text-frost/40">{stat.note}</p>}
    </HoloPanel>
  );
}

/* ───────────────────────── 信任阶段面板 ───────────────────────── */
function TrustPanel({
  stages,
  transitions,
}: {
  stages: TrustStageSummary[];
  transitions: { fromLabel: string; toLabel: string; comparable: number; up: number; same: number; down: number; meanDelta: number | null }[];
}): JSX.Element {
  return (
    <HoloPanel strong brackets className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="hud-kicker">TRUST TRAJECTORY // 四阶段</div>
          <h2 className="mt-0.5 text-[15px] font-semibold text-frost">公众信任变化（Q08 → Q11 → Q12 → Q14）</h2>
        </div>
        <span className="chip">T1–T5 计分 0–4 · T6 不计入均值</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-4">
        {stages.map((stage) => {
          const width = stage.average === null ? 0 : Math.max(3, (stage.average / 4) * 100);
          return (
            <div key={stage.key} className="border border-frost/10 bg-ink/40 px-2.5 py-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] font-medium text-frost/85">{stage.label}</span>
                <span className="hud-number text-[10px] text-frost/40">{stage.questionId}</span>
              </div>
              <div className="hud-number mt-1 text-[20px] font-semibold leading-none text-cyanx">
                {stage.average === null ? '—' : stage.average.toFixed(2)}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-frost/10">
                <div className="h-full rounded-full bg-gradient-to-r from-cyanx to-bluex" style={{ width: `${width}%` }} />
              </div>
              <div className="mt-1.5 text-[10.5px] leading-snug text-frost/45">
                有效 n={stage.valid} · 无法判断 {stage.unknown} 人
                <br />
                作答 {stage.answered} 人
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 border-t border-frost/10 pt-2.5">
        <div className="text-[10.5px] tracking-wide text-frost/40">相邻阶段配对变化（仅统计两阶段均给出 0–4 评分的参与者）</div>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5 md:grid-cols-3 xl:grid-cols-3">
          {transitions.map((t) => (
            <div key={`${t.fromLabel}-${t.toLabel}`} className="border border-frost/10 px-2.5 py-2">
              <div className="text-[11px] leading-snug text-frost/65">
                {t.fromLabel} → {t.toLabel}
              </div>
              {t.comparable === 0 ? (
                <div className="mt-1 text-[11px] text-frost/40">暂无配对数据</div>
              ) : (
                <>
                  <div className="hud-number mt-1 text-[15px] font-semibold text-frost">
                    {t.meanDelta === null ? '—' : `${t.meanDelta >= 0 ? '+' : ''}${t.meanDelta.toFixed(2)}`}
                    <span className="ml-1 text-[10px] font-normal text-frost/45">平均变化</span>
                  </div>
                  <div className="mt-1 text-[10.5px] leading-snug text-frost/45">
                    配对 n={t.comparable} · 上升 {t.up} / 不变 {t.same} / 下降 {t.down}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </HoloPanel>
  );
}

/* ───────────────────────── 会话明细表 ───────────────────────── */
const STATUS_LABEL: Record<GameSession['status'], string> = {
  in_progress: '进行中',
  completed: '已完成',
  declined: '未参与',
};

function SessionsTable({
  sessions,
  onViewArchive,
}: {
  sessions: GameSession[];
  onViewArchive: (session: GameSession) => void;
}): JSX.Element {
  if (sessions.length === 0) {
    return <p className="text-xs text-frost/45">当前筛选条件下暂无会话记录。</p>;
  }
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-frost/15 text-[11px] text-frost/50">
            <th className="py-2 pr-3 font-medium">匿名编号</th>
            <th className="py-2 pr-3 font-medium">来源</th>
            <th className="py-2 pr-3 font-medium">状态</th>
            <th className="py-2 pr-3 font-medium">作答进度</th>
            <th className="py-2 pr-3 font-medium">开始时间</th>
            <th className="py-2 pr-3 font-medium">完成时间</th>
            <th className="py-2 pr-3 font-medium">用时</th>
            <th className="py-2 pr-3 font-medium">后续访谈</th>
            <th className="py-2 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const answered = QUESTIONS.filter((q) => Boolean(s.answers[q.id])).length;
            const duration =
              s.startedAt && s.completedAt ? Date.parse(s.completedAt) - Date.parse(s.startedAt) : 0;
            const followWilling = s.followUp?.submittedAt ? s.followUp.willing : '';
            return (
              <tr key={s.id} className="border-b border-frost/[0.07] text-frost/80 last:border-b-0">
                <td className="hud-number whitespace-nowrap py-2 pr-3 text-frost">{s.participantId}</td>
                <td className="whitespace-nowrap py-2 pr-3">
                  <span className={s.isDemo ? 'chip-amber border px-1.5 py-0 text-[10.5px]' : 'chip px-1.5 py-0 text-[10.5px]'}>
                    {s.isDemo ? '演示' : '正式'}
                  </span>
                </td>
                <td className="whitespace-nowrap py-2 pr-3">{STATUS_LABEL[s.status]}</td>
                <td className="hud-number whitespace-nowrap py-2 pr-3">{answered}/{QUESTIONS.length}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-frost/60">{fmtDateTime(s.startedAt)}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-frost/60">{fmtDateTime(s.completedAt)}</td>
                <td className="hud-number whitespace-nowrap py-2 pr-3 text-frost/60">
                  {duration > 0 ? formatDuration(duration) : '—'}
                </td>
                <td className="whitespace-nowrap py-2 pr-3 text-frost/60">
                  {followWilling === 'yes'
                    ? '愿意访谈'
                    : followWilling === 'unsure'
                      ? '暂不确定'
                      : followWilling === 'no'
                        ? '暂不愿意'
                        : '未提交'}
                </td>
                <td className="whitespace-nowrap py-2 text-right">
                  {s.status === 'completed' ? (
                    <button
                      type="button"
                      onClick={() => onViewArchive(s)}
                      className="inline-flex items-center gap-1 border border-cyanx/35 px-2 py-1 text-[11px] text-cyanx/90 transition-colors hover:bg-cyanx/10"
                    >
                      <Icon name="eye" className="h-3 w-3" />
                      查看档案
                    </button>
                  ) : (
                    <span className="text-[11px] text-frost/35">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────── 管理页主体 ───────────────────────── */
export default function AdminPage(): JSX.Element {
  const navigate = useNavigate();
  const sfx = useSfx();
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(STORAGE_KEYS.adminUnlocked) === '1';
    } catch {
      return false;
    }
  });
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [busyAction, setBusyAction] = useState<null | 'demo' | 'clearDemo' | 'clearAll'>(null);
  const [confirmAction, setConfirmAction] = useState<null | 'clearDemo' | 'clearAll'>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState<null | 'responses' | 'sessions' | 'participants' | 'json'>(null);
  const noticeTimer = useRef<number | null>(null);
  const loadingRef = useRef(false);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 5000);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  const loadSessions = useCallback(async (soft = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (!soft) setLoading(true);
    try {
      const list = await surveyService.listSessions();
      setSessions(list);
      setLoadError(null);
    } catch (error) {
      console.error('[CELL-01] 读取调研数据失败', error);
      setLoadError('读取调研数据失败，请稍后重试。');
    } finally {
      loadingRef.current = false;
      if (!soft) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    void loadSessions();
    let timer: number | null = null;
    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        void loadSessions(true);
      }, 500);
    };
    const onDataChanged = () => schedule();
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === DATA_CHANGE_EVENT || event.key === STORAGE_KEYS.sessions || event.key === STORAGE_KEYS.responses) {
        schedule();
      }
    };
    window.addEventListener(DATA_CHANGE_EVENT, onDataChanged);
    window.addEventListener('storage', onStorage);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(DATA_CHANGE_EVENT, onDataChanged);
      window.removeEventListener('storage', onStorage);
    };
  }, [unlocked, loadSessions]);

  const stats = useMemo(() => computeAdminStats(sessions, filter), [sessions, filter]);

  const handleUnlock = (event: FormEvent) => {
    event.preventDefault();
    const input = codeInput.trim();
    if (!input) {
      setCodeError('请输入访问口令。');
      return;
    }
    if (input === adminAccessCode) {
      try {
        window.sessionStorage.setItem(STORAGE_KEYS.adminUnlocked, '1');
      } catch {
        // sessionStorage 不可用时仅本次内存放行
      }
      setUnlocked(true);
      setCodeInput('');
      setCodeError(null);
      sfx('confirm');
    } else {
      setCodeError('口令不正确，请确认后重试。');
      sfx('error');
    }
  };

  const handleLock = () => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.adminUnlocked);
    } catch {
      // ignore
    }
    setUnlocked(false);
    setCodeInput('');
    setCodeError(null);
  };

  const handleExport = async (kind: 'responses' | 'sessions' | 'participants' | 'json') => {
    if (exporting) return;
    setExporting(kind);
    sfx('tap');
    try {
      const [allSessions, allResponses] = await Promise.all([
        surveyService.listSessions(),
        surveyService.listResponses(),
      ]);
      const filtered = filterSessions(allSessions, filter);
      const ids = new Set(filtered.map((s) => s.id));
      const matchedResponses = allResponses.filter((r) => ids.has(r.sessionId));
      const stamp = exportStamp();
      if (kind === 'responses') {
        downloadCsv(`CELL-01-responses-${filter}-${stamp}.csv`, responsesToCsv(matchedResponses));
        showNotice(`已导出作答明细 CSV：${matchedResponses.length} 条记录（筛选：${FILTERS.find((f) => f.id === filter)?.label}）。`);
      } else if (kind === 'sessions') {
        downloadCsv(`CELL-01-sessions-${filter}-${stamp}.csv`, sessionsToCsv(filtered));
        showNotice(`已导出会话 CSV：${filtered.length} 条会话。`);
      } else if (kind === 'participants') {
        downloadCsv(`CELL-01-participants-${filter}-${stamp}.csv`, participantsToCsv(filtered));
        showNotice(`已导出参与者汇总宽表 CSV：${filtered.length} 行（每名参与者一行）。`);
      } else {
        downloadJson(`CELL-01-survey-${filter}-${stamp}.json`, {
          exportedAt: new Date().toISOString(),
          filter,
          sessions: filtered,
          responses: matchedResponses,
        });
        showNotice(`已导出 JSON 备份：${filtered.length} 条会话、${matchedResponses.length} 条作答。`);
      }
    } catch (error) {
      console.error('[CELL-01] 导出失败', error);
      showNotice('导出失败，请稍后重试。');
    } finally {
      setExporting(null);
    }
  };

  const runConfirmedAction = async () => {
    const action = confirmAction;
    if (!action) return;
    setBusyAction(action);
    setConfirmAction(null);
    try {
      if (action === 'clearDemo') {
        await clearDemoData();
        showNotice('已清除全部演示数据，正式数据不受影响。');
      } else {
        await surveyService.clearAll();
        await useGameStore.getState().hydrate();
        showNotice('已清空全部调研数据（会话与作答）。');
      }
      await loadSessions(true);
    } catch (error) {
      console.error('[CELL-01] 数据操作失败', error);
      showNotice('操作失败，请稍后重试。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadDemo = async () => {
    if (busyAction) return;
    setBusyAction('demo');
    sfx('confirm');
    try {
      const result = await loadDemoData();
      await loadSessions(true);
      showNotice(`已载入演示数据：${result.sessions} 份会话、${result.responses} 条作答（均标记为「演示」，可单独清除）。`);
    } catch (error) {
      console.error('[CELL-01] 载入演示数据失败', error);
      showNotice('载入演示数据失败，请稍后重试。');
    } finally {
      setBusyAction(null);
    }
  };

  const handleViewArchive = (session: GameSession) => {
    sfx('open');
    navigate(`/archive?sessionId=${encodeURIComponent(session.id)}`);
  };

  /* ── 口令门 ── */
  if (!unlocked) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-4 py-8">
        <LabEnvironment />
        <div className="relative z-10 w-full max-w-md">
          <HoloPanel strong brackets className="px-5 py-6 sm:px-6">
            <div className="hud-kicker">RESEARCH CONSOLE // 研究人员入口</div>
            <h1 className="font-display mt-2 text-xl font-bold tracking-wide text-frost">调研数据管理页</h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-frost/65">
              本页面面向 iGEM 团队成员与研究人员，用于查看匿名调研数据、统计各题分布与导出结果。玩家端与管理端相互分离，请使用访问口令进入。
            </p>
            <form onSubmit={handleUnlock} className="mt-4">
              <label htmlFor="admin-code" className="text-xs text-frost/60">
                访问口令
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="admin-code"
                  type="password"
                  autoComplete="off"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="请输入研究人员口令"
                  className="holo-input min-w-0 flex-1 text-[13px]"
                />
                <HoloButton type="submit" variant="primary" icon="key-round" className="shrink-0">
                  进入
                </HoloButton>
              </div>
              {codeError && (
                <p className="mt-2 text-xs text-alertx" role="alert">
                  {codeError}
                </p>
              )}
            </form>
            <div className="mt-4 flex items-start gap-2 border border-amberx/25 bg-amberx/[0.05] px-2.5 py-2 text-[11px] leading-relaxed text-amberx/85">
              <Icon name="shield-alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                当前口令校验仅用于本地演示与访问分离，不构成生产环境安全控制。正式部署时必须在服务端启用身份认证与访问控制（详见 README）。
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-frost/10 pt-3">
              <span className="text-[11px] text-frost/40">数据仅保存在本机浏览器（LocalStorage）或已配置的调研后端。</span>
              <HoloButton size="sm" variant="ghost" icon="home" className="shrink-0 whitespace-nowrap" onClick={() => navigate('/')}>
                返回封面
              </HoloButton>
            </div>
          </HoloPanel>
        </div>
      </div>
    );
  }

  const formalCount = stats.overview.formalSessions;
  const demoCount = stats.overview.demoSessions;
  // 筛选按钮与清理操作按全部已加载数据计数，不受当前筛选范围影响
  const totalFormalCount = sessions.filter((s) => !s.isDemo).length;
  const totalDemoCount = sessions.filter((s) => s.isDemo).length;
  const trustStages = stats.trustStages;

  return (
    <div className="relative min-h-[100dvh]">
      <LabEnvironment />

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-3 pb-12 pt-4 sm:px-5 lg:px-6">
        {/* 顶栏 */}
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.9)]" />
            <span className="font-display text-glow-cyan text-sm font-bold tracking-[0.2em] text-frost">CELL-01</span>
            <span className="hidden text-[11px] text-frost/40 sm:inline">// 调研数据管理页 · RESEARCH CONSOLE</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span className="chip hidden sm:inline-flex">
              <Icon name="database" className="h-3 w-3" />
              {surveyService.kind === 'local' ? '本地存储' : '本地存储 + 服务器同步'}
            </span>
            <HoloButton size="sm" variant="ghost" icon="refresh-cw" loading={loading} onClick={() => void loadSessions()}>
              刷新
            </HoloButton>
            <HoloButton size="sm" variant="ghost" icon="home" onClick={() => navigate('/')}>
              返回封面
            </HoloButton>
            <HoloButton size="sm" variant="ghost" icon="log-out" onClick={handleLock}>
              锁定
            </HoloButton>
          </div>
        </header>

        {notice && (
          <div className="mt-3 border border-cyanx/35 bg-cyanx/[0.07] px-3 py-2 text-xs leading-relaxed text-cyanx/90" role="status">
            {notice}
          </div>
        )}
        {loadError && (
          <div className="mt-3 border border-alertx/40 bg-alertx/[0.08] px-3 py-2 text-xs text-alertx" role="alert">
            {loadError}
          </div>
        )}

        {/* 概览 */}
        <section className="mt-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="hud-kicker">OVERVIEW // 数据概览</div>
              <h1 className="mt-0.5 text-lg font-semibold text-frost">
                调研总览
                <span className="ml-2 text-xs font-normal text-frost/45">统计口径：当前筛选范围；完成率与题目分布以「已完成」会话为基数</span>
              </h1>
            </div>
            <span className="text-[11px] text-frost/40">上次刷新：{fmtDateTime(stats.generatedAt)}</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            <StatCard
              icon="users"
              label="参与人数（同意知情同意）"
              value={String(stats.overview.participants)}
              sub={`正式 ${formalCount} · 演示 ${demoCount} · 会话共 ${stats.overview.totalSessions} 份`}
            />
            <StatCard
              icon="check-circle"
              label="完成人数"
              value={String(stats.overview.completed)}
              sub={`完成率 ${pct(stats.overview.completionRate, 1)}（完成 / 参与）`}
            />
            <StatCard
              icon="loader"
              label="进行中（未完成）"
              value={String(stats.overview.inProgress)}
              sub="已保存进度，可继续作答"
            />
            <StatCard
              icon="x-circle"
              label="暂未参与 / 退出"
              value={String(stats.overview.declined)}
              sub={`另：未作答的空会话 ${Math.max(0, stats.overview.totalSessions - stats.overview.participants - stats.overview.declined)} 份`}
            />
            <StatCard
              icon="clock"
              label="平均完成用时"
              value={stats.overview.averageDurationMs ? formatDuration(stats.overview.averageDurationMs) : '—'}
              sub={`最近完成：${fmtDateTime(stats.overview.lastCompletedAt)}`}
            />
            <StatCard
              icon="database"
              label="累计作答记录"
              value={String(stats.overview.totalAnswered)}
              sub="当前筛选范围内的题目作答条数"
            />
          </div>
        </section>

        {/* 筛选与数据操作 */}
        <HoloPanel className="mt-3 px-3.5 py-3 sm:px-4">
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 flex items-center gap-1 text-[11px] text-frost/50">
                <Icon name="filter" className="h-3.5 w-3.5" />
                数据范围
              </span>
              {FILTERS.map((f) => {
                const active = filter === f.id;
                const count = f.id === 'all' ? totalFormalCount + totalDemoCount : f.id === 'formal' ? totalFormalCount : totalDemoCount;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    data-selected={active}
                    onClick={() => {
                      setFilter(f.id);
                      sfx('select');
                    }}
                    className="option-card px-2.5 py-1.5"
                  >
                    <span className={`text-[12px] font-medium ${active ? 'text-cyanx' : 'text-frost/80'}`}>
                      {f.label}（{count}）
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <HoloButton
                size="sm"
                variant="primary"
                icon="file-spreadsheet"
                loading={exporting === 'responses'}
                onClick={() => void handleExport('responses')}
              >
                导出作答明细 CSV
              </HoloButton>
              <HoloButton
                size="sm"
                variant="secondary"
                icon="file-spreadsheet"
                loading={exporting === 'sessions'}
                onClick={() => void handleExport('sessions')}
              >
                导出会话 CSV
              </HoloButton>
              <HoloButton
                size="sm"
                variant="secondary"
                icon="file-spreadsheet"
                loading={exporting === 'participants'}
                onClick={() => void handleExport('participants')}
              >
                导出参与者汇总 CSV
              </HoloButton>
              <HoloButton
                size="sm"
                variant="secondary"
                icon="file-json"
                loading={exporting === 'json'}
                onClick={() => void handleExport('json')}
              >
                导出 JSON 备份
              </HoloButton>
              <HoloButton
                size="sm"
                variant="secondary"
                icon="sparkles"
                loading={busyAction === 'demo'}
                disabled={busyAction !== null}
                onClick={() => void handleLoadDemo()}
              >
                载入演示数据
              </HoloButton>
              <HoloButton
                size="sm"
                variant="ghost"
                icon="trash"
                loading={busyAction === 'clearDemo'}
                disabled={busyAction !== null || totalDemoCount === 0}
                onClick={() => setConfirmAction('clearDemo')}
              >
                清除演示数据
              </HoloButton>
              <HoloButton
                size="sm"
                variant="danger"
                icon="trash"
                loading={busyAction === 'clearAll'}
                disabled={busyAction !== null || sessions.length === 0}
                onClick={() => setConfirmAction('clearAll')}
              >
                清空全部
              </HoloButton>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-frost/40">
            导出内容遵循当前「数据范围」筛选；演示数据仅用于面试演示与界面预览，分析正式结果时请筛选「仅正式数据」。所有导出均在本机浏览器内生成。
          </p>
        </HoloPanel>

        {loading ? (
          <HoloPanel className="mt-3 px-4 py-10 text-center">
            <div className="hud-kicker">LOADING // 正在读取调研数据</div>
          </HoloPanel>
        ) : (
          <>
            {/* 信任变化 */}
            <section className="mt-3">
              <TrustPanel stages={trustStages} transitions={stats.trustTransitions} />
            </section>

            {/* 维度统计 */}
            <section className="mt-3">
              <div className="hud-kicker">DIMENSIONS // 三大数据维度</div>
              <div className="mt-2 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                {stats.dimensions.map((dim) => (
                  <HoloPanel key={dim.id} className="px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-frost">{dim.label}</h3>
                      <span className="hud-number text-[11px] text-frost/45">
                        主问题作答 {dim.answeredResponses}/{dim.totalResponses} 人次
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-frost/45">{dim.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {dim.primaryQuestionIds.map((id) => (
                        <span key={id} className="hud-number border border-cyanx/35 bg-cyanx/[0.06] px-1.5 py-0 text-[10px] text-cyanx/90">
                          {id}
                        </span>
                      ))}
                      {dim.relatedQuestionIds
                        .filter((id) => !dim.primaryQuestionIds.includes(id))
                        .map((id) => (
                          <span key={id} className="hud-number border border-frost/15 px-1.5 py-0 text-[10px] text-frost/45">
                            {id}
                          </span>
                        ))}
                    </div>
                    {dim.trustAverage !== null && (
                      <div className="chip mt-2">信任四阶段均值 {dim.trustAverage.toFixed(2)} / 4</div>
                    )}
                    <ul className="mt-2.5 space-y-1.5 border-t border-frost/10 pt-2.5">
                      {dim.highlights.map((h) => (
                        <li key={h.questionId} className="text-[12px] leading-relaxed">
                          <span className="text-frost/50">{h.title}：</span>
                          <span className="text-frost/85">{h.value}</span>
                        </li>
                      ))}
                    </ul>
                  </HoloPanel>
                ))}
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-frost/40">
                维度归属依据正式调研题目定义：每题有一个主维度，部分题目同时计入关联维度（如 Q04、Q05、Q13、Q15、Q16 同时关联「公众信任」）。带色标签为主维度题目，灰色标签为关联维度题目。
              </p>
            </section>

            {/* 各题分布 */}
            <section className="mt-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="hud-kicker">QUESTION DISTRIBUTIONS // {QUESTIONS.length} 题</div>
                  <h2 className="mt-0.5 text-base font-semibold text-frost">各题作答分布</h2>
                </div>
                <span className="text-[11px] text-frost/40">
                  题目文字与选项均来自正式调研题目原文；比例以已作答该题的人数为分母（Q02 另行说明）。
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                {stats.questions.map((stat) => (
                  <QuestionCard key={stat.questionId} stat={stat} />
                ))}
              </div>
            </section>

            {/* 后续访谈与反馈 */}
            <section className="mt-4">
              <HoloPanel className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="hud-kicker">FOLLOW-UP // 后续访谈与活动反馈</div>
                    <h2 className="mt-0.5 text-base font-semibold text-frost">访谈意愿与开放式反馈</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="chip">已提交 {stats.followUp.submitted} 份</span>
                    <span className="chip">愿意访谈 {stats.followUp.willingYes}</span>
                    <span className="chip">暂不确定 {stats.followUp.willingUnsure}</span>
                    <span className="chip">暂不愿意 {stats.followUp.willingNo}</span>
                  </div>
                </div>
                {stats.followUp.feedbacks.length === 0 ? (
                  <p className="mt-3 text-xs text-frost/45">暂无后续访谈反馈（参与者在结局档案页选填提交）。</p>
                ) : (
                  <div className="scroll-thin mt-3 grid max-h-[360px] grid-cols-1 gap-2 overflow-y-auto pr-1 lg:grid-cols-2">
                    {stats.followUp.feedbacks.map((f, i) => (
                      <div key={`${f.participantId}-${i}`} className="border border-frost/10 bg-ink/40 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-frost/45">
                          <span className="hud-number text-frost/70">{f.participantId}</span>
                          <span className="chip px-1.5 py-0 text-[10px]">
                            意愿：{f.willing === 'yes' ? '愿意' : f.willing === 'unsure' ? '暂不确定' : f.willing === 'no' ? '暂不愿意' : '未选择'}
                          </span>
                          <span className="ml-auto">{fmtDateTime(f.submittedAt)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-frost/85">
                          {f.feedback.trim() ? f.feedback : '未填写文字反馈。'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </HoloPanel>
            </section>

            {/* 会话明细 */}
            <section className="mt-4">
              <HoloPanel className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="hud-kicker">SESSIONS // 匿名会话明细</div>
                    <h2 className="mt-0.5 text-base font-semibold text-frost">会话记录（{stats.sessions.length}）</h2>
                  </div>
                  <span className="text-[11px] text-frost/40">仅包含随机匿名编号，不收集任何个人身份信息</span>
                </div>
                <div className="mt-3">
                  <SessionsTable sessions={stats.sessions} onViewArchive={handleViewArchive} />
                </div>
              </HoloPanel>
            </section>
          </>
        )}

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-frost/10 pt-3 text-[11px] leading-relaxed text-frost/40">
          <span>
            数据存储：未配置后端时保存在本机浏览器 LocalStorage（键名 {STORAGE_KEYS.sessions} / {STORAGE_KEYS.responses}）；配置 VITE_SURVEY_API_URL 后将同步至调研后端。
          </span>
          <span>
            安全提示：本页口令门仅为本地演示实现；正式部署必须启用服务端访问控制，并遵循匿名化与数据最小化原则。作答明细列定义见 README「数据说明」。
          </span>
        </footer>
      </div>

      {/* 清空确认 */}
      <Modal
        open={confirmAction !== null}
        onClose={() => {
          if (busyAction === null) setConfirmAction(null);
        }}
        title={confirmAction === 'clearAll' ? '清空全部调研数据？' : '清除演示数据？'}
        kicker={confirmAction === 'clearAll' ? 'DANGER // 不可恢复' : 'DEMO DATA // 仅演示数据'}
        size="sm"
        alert={confirmAction === 'clearAll'}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <HoloButton variant="ghost" onClick={() => setConfirmAction(null)} disabled={busyAction !== null}>
              取消
            </HoloButton>
            <HoloButton
              variant={confirmAction === 'clearAll' ? 'danger' : 'primary'}
              icon="trash"
              loading={busyAction !== null}
              onClick={() => void runConfirmedAction()}
            >
              {confirmAction === 'clearAll' ? '确认清空全部数据' : '确认清除演示数据'}
            </HoloButton>
          </div>
        }
      >
        {confirmAction === 'clearAll' ? (
          <div className="space-y-2 text-[13px] leading-relaxed text-frost/75">
            <p>
              将删除当前存储中的全部会话与作答记录（含正式数据与演示数据），且无法恢复。正在进行的体验进度也会被清除。
            </p>
            <p className="text-amberx/85">建议先点击「导出 JSON 备份」保存数据。此操作不会删除已下载到本机的导出文件。</p>
          </div>
        ) : (
          <p className="text-[13px] leading-relaxed text-frost/75">
            将删除所有标记为「演示」的会话与作答记录（当前 {totalDemoCount} 份演示会话），正式参与者数据不受影响。
          </p>
        )}
      </Modal>
    </div>
  );
}
