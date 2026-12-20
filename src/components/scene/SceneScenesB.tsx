import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from '../ui/Icon';
import { HoloPanel } from '../ui/Holo';
import { PredictionChart } from './PredictionChart';
import { getPublishFeedback, getQ06PresentationOrder } from '../../game/branching';
import { QUESTION_MAP, REPORT_INFO_ITEMS, INVESTIGATION_FILES, TRUST_STAGES, getTrustOption } from '../../data/questions';
import { useGameStore } from '../../game/store';
import type { PredictionChartMode, TrustOptionId } from '../../game/types';
import type { SceneProps } from './sceneTypes';

function useReduced(): boolean {
  return useGameStore((s) => s.settings.reducedMotion);
}

/* ───────────────────────── 研究报告 ───────────────────────── */
export function ReportScene({ ctx, preview }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const saved = ctx.answers.Q06;
  const savedSelected = Array.isArray(saved?.answerData.selected)
    ? (saved?.answerData.selected as unknown[]).filter((v): v is string => typeof v === 'string')
    : [];
  const hasSubmitted = Boolean(saved);
  const selected = hasSubmitted ? (savedSelected.length > 0 ? savedSelected : saved?.optionIds ?? []) : (preview.q06Selected ?? []);
  const programName = ctx.direction?.programName ?? '虚拟细胞研究';
  const order = getQ06PresentationOrder(ctx.session.id);
  const orderedItems = order
    .map((id) => REPORT_INFO_ITEMS.find((item) => item.id === id))
    .filter((item): item is (typeof REPORT_INFO_ITEMS)[number] => Boolean(item));
  const items = orderedItems.length === REPORT_INFO_ITEMS.length ? orderedItems : REPORT_INFO_ITEMS;

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="hud-kicker">PRELIMINARY REPORT // 初步研究报告</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="chip chip-amber">结论尚未验证</span>
          <span className="chip">{hasSubmitted ? '已提交 · 完整报告已展示' : `已选 ${selected.length}/2`}</span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[1.05fr_1fr] sm:gap-3">
        {/* 报告文档 */}
        <div className="holo-panel relative flex min-h-0 flex-col overflow-hidden px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyanx/60 to-transparent" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-hud text-[10px] tracking-[0.2em] text-frost/40">虚拟模拟数据</div>
              <div className="mt-0.5 truncate font-display text-sm font-semibold text-frost sm:text-base">《{programName}》</div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-cyanx/40 bg-cyanx/10 text-cyanx">
              <Icon name="scroll-text" className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            <span className="chip px-1.5 text-[10px]">初步预测</span>
            <span className="chip px-1.5 text-[10px]">未经真实实验验证</span>
            <span className="chip px-1.5 text-[10px]">模型 v0.9-sim</span>
          </div>
          <div className="relative mt-2.5 min-h-0 flex-1 space-y-1.5 overflow-hidden">
            {[92, 78, 86, 60, 71, 44].map((w, i) => (
              <div
                key={i}
                className="h-1.5 rounded-full bg-gradient-to-r from-cyanx/35 via-bluex/20 to-transparent"
                style={{ width: `${w}%` }}
              />
            ))}
            <p className="pt-1 text-[10.5px] leading-snug text-frost/55 sm:text-[11px]">
              本报告呈现 CELL-01 的初步预测与分析摘要。所有结论仍处于“待验证”状态，需经专业人员审核与独立验证。
            </p>
            {!reduced && (
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 animate-scan-move bg-gradient-to-b from-transparent via-cyanx/10 to-transparent" />
            )}
          </div>
          <div className="pointer-events-none absolute bottom-2 right-3 font-hud text-[10px] tracking-[0.24em] text-frost/25">
            CELL-01 LABS
          </div>
        </div>

        {/* 信息条目 */}
        <div className="flex min-h-0 flex-col justify-center gap-1.5">
          {items.map((item) => {
            const idx = selected.indexOf(item.id);
            const picked = idx >= 0;
            const highlighted = hasSubmitted || picked;
            return (
              <div
                key={item.id}
                className={`flex items-center gap-2 border px-2.5 py-1.5 transition-all sm:py-2 ${
                  highlighted
                    ? 'border-cyanx/55 bg-cyanx/[0.08] shadow-[0_0_16px_rgba(0,217,255,0.1)]'
                    : 'border-frost/12 bg-ink/45 opacity-75'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center border text-[11px] ${
                    highlighted ? 'border-cyanx/60 bg-cyanx/15 text-cyanx' : 'border-frost/15 text-frost/45'
                  }`}
                >
                  {hasSubmitted ? (
                    <Icon name="check" className="h-3 w-3" />
                  ) : picked ? (
                    <span className="hud-number">{idx + 1}</span>
                  ) : (
                    <Icon name="lock" className="h-3 w-3" />
                  )}
                </span>
                <Icon name={item.icon} className={`h-3.5 w-3.5 shrink-0 ${highlighted ? 'text-cyanx' : 'text-frost/45'}`} />
                <span className={`truncate text-[11px] sm:text-xs ${highlighted ? 'text-frost' : 'text-frost/60'}`}>
                  {item.question}
                </span>
                {picked && !hasSubmitted && <span className="ml-auto shrink-0 text-[10px] text-cyanx/85">优先 {idx + 1}</span>}
                {hasSubmitted && <span className="ml-auto shrink-0 text-[10px] text-cyanx/85">已展示</span>}
              </div>
            );
          })}
          <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-frost/45">
            <Icon name="info" className="h-3 w-3 shrink-0" />
            {hasSubmitted
              ? '五个问题的内容与展示顺序对所有参与者完全一致；已提交的两项优先关注已锁定。'
              : '需恰好选择两项最关注的信息；提交后统一展示全部五项完整问答。'}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 公开展示平台 ───────────────────────── */
export function ShowcaseScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const choice = isFeedback ? (ctx.branch.publishChoice ?? ctx.answers.Q07?.optionIds[0] ?? null) : (preview.publishState ?? null);
  const info = choice ? getPublishFeedback(choice) : { statusLabel: '待设置展示策略', line: '' };
  const programName = ctx.direction?.programName ?? '虚拟细胞研究';

  const visual = (() => {
    switch (choice) {
      case 'A':
        return {
          icon: 'pause-circle',
          tone: 'border-amberx/40',
          badge: '暂缓展示',
          detail: '报告已锁定，等待进一步验证后再评估公开。',
          showContent: false,
        };
      case 'B':
        return {
          icon: 'users',
          tone: 'border-cyanx/45',
          badge: '仅团队内部 · 已标注不确定性',
          detail: '仅在科研团队内部作为初步研究线索展示。',
          showContent: true,
        };
      case 'C':
        return {
          icon: 'globe-2',
          tone: 'border-cyanx/70',
          badge: '公开 · 已附说明',
          detail: '面向公众展示，并明确标注研究依据、局限与验证状态。',
          showContent: true,
        };
      case 'D':
        return {
          icon: 'scale',
          tone: 'border-violetx/50',
          badge: '提交研究人员评估',
          detail: '是否公开将由专业研究人员评估后决定。',
          showContent: false,
        };
      default:
        return {
          icon: 'scan-eye',
          tone: 'border-frost/15',
          badge: '等待选择',
          detail: '选择公开策略后，展示平台会同步更新状态。',
          showContent: false,
        };
    }
  })();

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="globe-2" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">PUBLIC SHOWCASE // 公开展示平台</span>
        </div>
        <span className={`chip ${choice ? '' : 'chip-amber'}`}>{info.statusLabel}</span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div className={`holo-panel relative flex h-full flex-col overflow-hidden border ${visual.tone} px-3 py-2.5 sm:px-5 sm:py-4`}>
          <div className="grid-overlay pointer-events-none absolute inset-0 opacity-30" />
          {/* 展示窗口头部 */}
          <div className="relative flex items-center justify-between gap-2 border-b border-frost/10 pb-2">
            <div className="flex items-center gap-2 font-hud text-[10px] tracking-[0.2em] text-frost/45">
              <span className={`h-1.5 w-1.5 rounded-full ${reduced ? '' : 'animate-pulse'} ${choice ? 'bg-cyanx' : 'bg-frost/40'}`} />
              OUTREACH TERMINAL · 对外展示预览
            </div>
            <span className="font-hud text-[10px] tracking-[0.18em] text-frost/30">SIMULATED</span>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center gap-3 py-2 sm:gap-5">
            {/* 展示状态图标 */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-36 sm:w-36">
              <div
                className={`absolute inset-0 rounded-full border ${
                  choice === 'A' ? 'border-amberx/25' : choice === 'D' ? 'border-violetx/30' : 'border-cyanx/30'
                }`}
                style={{
                  background:
                    choice === 'A'
                      ? 'radial-gradient(circle, rgba(255,180,84,0.14), transparent 70%)'
                      : choice === 'D'
                        ? 'radial-gradient(circle, rgba(157,123,255,0.16), transparent 70%)'
                        : 'radial-gradient(circle, rgba(0,217,255,0.16), transparent 70%)',
                }}
              />
              <div
                className={`absolute inset-2 rounded-full border border-dashed ${
                  choice === 'A' ? 'border-amberx/25' : choice === 'D' ? 'border-violetx/30' : 'border-cyanx/25'
                } ${reduced ? '' : 'animate-spin-slower'}`}
              />
              <AnimatePresence mode="wait">
                <motion.div
                  key={choice ?? 'none'}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: reduced ? 0 : 0.25 }}
                  className={`relative flex h-12 w-12 items-center justify-center rounded-full border sm:h-16 sm:w-16 ${
                    choice === 'A'
                      ? 'border-amberx/50 text-amberx'
                      : choice === 'D'
                        ? 'border-violetx/60 text-violetx'
                        : 'border-cyanx/60 text-cyanx'
                  }`}
                >
                  <Icon name={visual.icon} className="h-6 w-6 sm:h-8 sm:w-8" />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* 报告卡片预览 */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`chip ${choice === 'A' ? 'chip-amber' : choice === 'D' ? 'chip-violet' : ''}`}>{visual.badge}</span>
                {choice === 'B' && <span className="chip chip-amber">仅团队可见</span>}
              </div>
              <div className={`mt-2 transition ${visual.showContent ? '' : 'opacity-55'}`}>
                <div className="truncate font-display text-sm font-semibold text-frost sm:text-base">《{programName}》初步研究报告</div>
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-[88%] rounded-full bg-cyanx/30" />
                  <div className="h-1.5 w-[72%] rounded-full bg-cyanx/20" />
                  <div className="h-1.5 w-[54%] rounded-full bg-cyanx/15" />
                </div>
                {choice === 'B' && (
                  <div className="mt-2 inline-flex items-center gap-1.5 border border-amberx/35 bg-amberx/10 px-2 py-1 text-[10.5px] text-amberx">
                    <Icon name="triangle-alert" className="h-3 w-3" /> 本报告为初步研究线索，存在不确定性
                  </div>
                )}
                {choice === 'C' && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {['研究依据 · 已说明', '模型局限 · 已说明', '验证状态 · 已标注'].map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1 border border-cyanx/30 bg-cyanx/[0.07] px-1.5 py-0.5 text-[10px] text-cyanx/90">
                        <Icon name="check" className="h-2.5 w-2.5" /> {tag}
                      </span>
                    ))}
                  </div>
                )}
                {!visual.showContent && choice && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] text-frost/50">
                    <Icon name="lock" className="h-3 w-3" /> 报告暂未对外展示内容
                  </div>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-frost/60 sm:text-xs">{visual.detail}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 科研预测 / 信任阶段面板 ───────────────────────── */
const STAGE_ORDER = ['initial', 'validated', 'deviation', 'corrected'] as const;

function deriveChartMode(nodeId: string, override?: PredictionChartMode | null): PredictionChartMode {
  if (override) return override;
  const m = nodeId.match(/(?:q|fb)(\d{2})/);
  const num = m ? m[1] : '';
  switch (num) {
    case '08':
      return 'initial';
    case '09':
      return 'explained';
    case '10':
      return 'reviewed';
    case '11':
      return 'validated';
    case '14':
      return 'corrected';
    default:
      return 'initial';
  }
}

function LegendRow({ mode }: { mode: PredictionChartMode }): JSX.Element {
  const items: { label: string; color: string; dashed?: boolean; show: boolean }[] = [
    { label: 'AI 预测曲线', color: '#00D9FF', show: true },
    { label: '置信区间', color: 'rgba(0,217,255,0.35)', show: mode !== 'anomaly' && mode !== 'corrected' },
    { label: '独立验证', color: '#B79BFF', show: mode === 'validated' || mode === 'anomaly' || mode === 'corrected' },
    { label: '新证据 / 验证数据', color: '#FFB454', show: mode === 'anomaly' || mode === 'corrected' },
    { label: '修正报告', color: '#7CEBFF', dashed: true, show: mode === 'corrected' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {items
        .filter((i) => i.show)
        .map((i) => (
          <span key={i.label} className="inline-flex items-center gap-1.5 text-[10.5px] text-frost/65 sm:text-[11px]">
            <span
              className="inline-block h-0 w-4 border-t-2"
              style={{ borderColor: i.color, borderTopStyle: i.dashed ? 'dashed' : 'solid' }}
            />
            {i.label}
          </span>
        ))}
    </div>
  );
}

function TrustStageProgress({ stageKey, alert = false }: { stageKey: string; alert?: boolean }): JSX.Element {
  const idx = STAGE_ORDER.indexOf(stageKey as (typeof STAGE_ORDER)[number]);
  return (
    <div className="flex items-center gap-1">
      {STAGE_ORDER.map((key, i) => (
        <span
          key={key}
          className={`h-1.5 rounded-full transition-all ${
            i === idx
              ? alert
                ? 'w-5 bg-alertx'
                : 'w-5 bg-cyanx'
              : i < idx
                ? 'w-2.5 bg-cyanx/45'
                : 'w-2.5 bg-frost/15'
          }`}
        />
      ))}
    </div>
  );
}

export function PredictionScene({ node, ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const mode = deriveChartMode(node.id);
  const stage = TRUST_STAGES.find((s) => {
    const map: Record<string, string> = {
      initial: 'Q08',
      validated: 'Q11',
      deviation: 'Q12',
      corrected: 'Q14',
    };
    return map[mode] === s.questionId;
  });
  const stageKey = STAGE_ORDER.find((k) => k === mode) ?? 'initial';
  const trustDraft = preview.trustDraft ?? null;
  const draftOpt = getTrustOption(trustDraft as TrustOptionId | null);
  const qMatch = node.id.match(/(?:q|fb)(\d{2})/);
  const currentQid = qMatch ? (`Q${qMatch[1]}` as keyof typeof ctx.answers) : null;
  const answeredTrust = isFeedback && currentQid ? getTrustOption(ctx.answers[currentQid]?.optionIds[0] as TrustOptionId | undefined) : null;

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="activity" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">PREDICTION &amp; VALIDATION // 预测与验证面板</span>
        </div>
        <div className="flex items-center gap-2">
          <TrustStageProgress stageKey={stageKey} />
          <span className="chip">{stage?.label ?? '科研预测'}</span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[1.6fr_1fr] sm:gap-3">
        <div className="holo-panel relative flex min-h-0 flex-col overflow-hidden px-2 py-2 sm:px-3 sm:py-2.5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyanx/50 to-transparent" />
          <div className="min-h-0 flex-1">
            <PredictionChart mode={mode} showAxisText />
          </div>
          <div className="mt-1 border-t border-frost/10 pt-1.5">
            <LegendRow mode={mode} />
          </div>
        </div>

        <div className="flex min-h-0 flex-col justify-center gap-1.5">
          <HoloPanel brackets className="px-3 py-2 sm:py-2.5">
            <div className="text-[10px] tracking-[0.18em] text-frost/40">当前阶段 // STAGE</div>
            <div className="mt-0.5 text-sm font-semibold text-frost sm:text-[15px]">{stage?.label ?? '科研预测'}</div>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-frost/60">{stage?.context}</p>
          </HoloPanel>
          <HoloPanel className="px-3 py-2">
            <div className="text-[10px] tracking-[0.18em] text-frost/40">研究项目 // PROGRAM</div>
            <div className="mt-0.5 truncate text-xs text-frost/85">{ctx.direction?.programName ?? '虚拟细胞研究'}</div>
            <div className="mt-1 text-[10.5px] text-frost/45">曲线为虚拟模拟示意数据，非真实实验结果</div>
          </HoloPanel>
          {(draftOpt || answeredTrust) && (
            <div className="flex items-center gap-2 border border-cyanx/40 bg-cyanx/[0.08] px-3 py-1.5 text-[11px] text-cyanx">
              <Icon name="check-circle" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {isFeedback ? '已记录你的信任判断：' : '当前标记：'}
                <span className="font-semibold">{answeredTrust?.label ?? draftOpt?.label}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 实验室危机 ───────────────────────── */
export function CrisisScene({ ctx, preview }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const finding = ctx.direction?.newEvidenceFinding ?? '最新研究证据与 CELL-01 此前部分预测不一致。';
  const trustDraft = getTrustOption(preview.trustDraft as TrustOptionId | null);

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`flex h-5 w-5 items-center justify-center ${reduced ? '' : 'animate-pulse'}`}>
            <Icon name="triangle-alert" className="h-4 w-4 text-alertx" />
          </span>
          <span className="hud-kicker text-alertx/90">SYSTEM ALERT // 预测结果与验证数据不一致</span>
        </div>
        <span className="chip chip-alert">异常 · 已暂停相关新结论</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[1.55fr_1fr] sm:gap-3">
        <div className="holo-panel holo-panel-alert corner-brackets corner-brackets-alert relative flex min-h-0 flex-col overflow-hidden px-2 py-2 sm:px-3 sm:py-2.5">
          <div
            className={`pointer-events-none absolute inset-0 ${reduced ? 'opacity-40' : 'animate-pulse opacity-70'}`}
            style={{ background: 'radial-gradient(ellipse at 70% 45%, rgba(255,82,99,0.14), transparent 62%)' }}
          />
          <div className="relative min-h-0 flex-1">
            <PredictionChart mode="anomaly" showAxisText />
          </div>
          <div className="relative mt-1 border-t border-alertx/20 pt-1.5">
            <LegendRow mode="anomaly" />
          </div>
        </div>

        <div className="flex min-h-0 flex-col justify-center gap-1.5">
          <div className="border border-alertx/45 bg-alertx/[0.08] px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10px] tracking-[0.16em] text-alertx/80">
              <Icon name="shield-alert" className="h-3 w-3" /> 新证据提示
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-frost/85 sm:text-xs">{finding}</p>
          </div>
          <HoloPanel className="px-3 py-2">
            <div className="flex items-center gap-2 text-[11px] text-frost/80">
              <span className={`h-1.5 w-1.5 rounded-full bg-alertx ${reduced ? '' : 'animate-ping'}`} />
              CELL-01 已主动报告偏差，并暂停生成相关新结论
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-frost/60">
              <Icon name="user-check" className="h-3.5 w-3.5 text-cyanx" />
              需重新评估：你此刻对这份报告的信任程度
            </div>
          </HoloPanel>
          {trustDraft && (
            <div className="flex items-center gap-2 border border-cyanx/40 bg-cyanx/[0.08] px-3 py-1.5 text-[11px] text-cyanx">
              <Icon name="check-circle" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                当前标记：<span className="font-semibold">{trustDraft.label}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 事件调查档案 ───────────────────────── */
export function InvestigationScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const viewed = isFeedback ? (ctx.answers.Q13?.optionIds ?? []) : (preview.viewedItems ?? []);
  const first = viewed[0] ?? null;

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="scroll-text" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">INCIDENT ARCHIVE // 事件调查档案</span>
        </div>
        <span className="chip">
          已查阅 <span className="hud-number">{viewed.length}</span> / 4
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-3">
        {INVESTIGATION_FILES.map((file) => {
          const idx = viewed.indexOf(file.id);
          const seen = idx >= 0;
          const isFirst = first === file.id;
          return (
            <div
              key={file.id}
              className={`relative flex min-h-0 flex-col justify-between overflow-hidden border px-2.5 py-2 transition-all sm:px-3.5 sm:py-3 ${
                seen
                  ? isFirst
                    ? 'border-cyanx/80 bg-cyanx/[0.1] shadow-[0_0_24px_rgba(0,217,255,0.18)]'
                    : 'border-cyanx/45 bg-cyanx/[0.05]'
                  : 'border-frost/12 bg-abyss/55'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center border font-display text-sm font-bold ${
                      seen ? 'border-cyanx/70 bg-cyanx/15 text-cyanx' : 'border-frost/15 text-frost/45'
                    }`}
                  >
                    {file.id}
                  </span>
                  <div className="min-w-0">
                    <Icon name={file.icon} className={`h-4 w-4 ${seen ? 'text-cyanx' : 'text-frost/45'}`} />
                    <div className={`mt-0.5 truncate text-xs font-semibold sm:text-sm ${seen ? 'text-frost' : 'text-frost/65'}`}>
                      {file.shortTitle}
                    </div>
                  </div>
                </div>
                {seen && (
                  <span className="chip shrink-0 px-1.5 py-0 text-[10px]">{isFirst ? '最先查阅' : `第 ${idx + 1} 份`}</span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-frost/55 sm:text-[11px]">
                {file.label.split('：')[1] ?? file.label}
              </p>
              {!seen && (
                <div className="pointer-events-none absolute bottom-2 right-2.5 font-hud text-[10px] tracking-[0.2em] text-frost/25">
                  SEALED
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-[10.5px] text-frost/50">
        <Icon name="info" className="h-3.5 w-3.5 shrink-0 text-cyanx" />
        {isFeedback
          ? '系统已记录你的首次选择、查阅顺序与查阅内容；它们会纳入本次调研记录。'
          : '先选择你此刻最想了解的档案；首次选择后，仍可继续查阅其他档案。'}
      </div>
    </div>
  );
}

/* ───────────────────────── 未来科研决策窗口 ───────────────────────── */
const FUTURE_WINDOWS = [
  { id: 'disease', icon: 'dna', title: '疾病研究', text: '探索疾病发生与发展的可能机制', direction: 'disease' },
  { id: 'drug', icon: 'pill', title: '药物研发', text: '辅助评估潜在药物的作用与安全性', direction: 'drug' },
  { id: 'personalized', icon: 'fingerprint', title: '个体化健康', text: '理解不同个体之间的生物学差异', direction: 'personalized' },
] as const;

export function FutureScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const selected = isFeedback
    ? (ctx.answers.Q16?.optionIds ?? [])
    : (preview.safeguardIds ?? []);
  const q16 = QUESTION_MAP.Q16;
  const currentDirection = ctx.direction?.id ?? null;
  const anyHighlight = FUTURE_WINDOWS.some((w) => w.direction === currentDirection);

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="globe-2" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">FUTURE WINDOWS // 虚拟细胞未来应用</span>
        </div>
        <span className="chip chip-violet">虚构设想 · 科普模拟</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 sm:gap-3">
        {FUTURE_WINDOWS.map((w, i) => {
          const active = currentDirection === w.direction;
          return (
            <motion.div
              key={w.id}
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: reduced ? 0 : i * 0.08 }}
              className={`relative flex min-h-0 flex-col items-center justify-between overflow-hidden border px-1.5 py-2 text-center sm:px-3 sm:py-3 ${
                active ? 'border-cyanx/65 bg-cyanx/[0.08]' : 'border-cyanx/15 bg-abyss/55'
              }`}
            >
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
                style={{
                  background: 'linear-gradient(to top, rgba(0,217,255,0.12), transparent)',
                }}
              />
              {/* 全息小图标 */}
              <div className="relative flex h-12 w-12 items-center justify-center sm:h-20 sm:w-20">
                <div className="absolute inset-0 rounded-full border border-cyanx/25" />
                <div className={`absolute inset-1.5 rounded-full border border-dashed border-cyanx/35 ${reduced ? '' : 'animate-spin-slower'}`} />
                <div className="absolute inset-2.5 rounded-full bg-cyanx/10 blur-sm" />
                <Icon name={w.icon} className="relative h-5 w-5 text-cyanx sm:h-7 sm:w-7" />
              </div>
              <div className="relative mt-1">
                <div className="text-xs font-semibold text-frost sm:text-sm">{w.title}</div>
                <p className="mt-0.5 hidden text-[10.5px] leading-snug text-frost/55 sm:block">{w.text}</p>
              </div>
              {active && <span className="chip relative mt-1 px-1.5 py-0 text-[9.5px]">当前研究项目</span>}
              {!active && ctx.direction && anyHighlight && (
                <span className="mt-1 h-[18px] text-[9.5px] text-frost/25">未来应用方向</span>
              )}
            </motion.div>
          );
        })}
      </div>

      <div className="holo-panel flex min-h-[52px] items-center gap-2 px-2.5 py-2 sm:px-3.5">
        <Icon name="shield-check" className="h-4 w-4 shrink-0 text-cyanx" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] tracking-[0.16em] text-frost/45">
              {isFeedback ? '你最希望优先完善的保障机制' : '优先完善的保障机制（已选 '}
              {!isFeedback && <span className="hud-number text-cyanx">{selected.length}</span>}
              {!isFeedback && ' / 3）'}
            </span>
            {ctx.direction && !anyHighlight && (
              <span className="chip hidden px-1.5 py-0 text-[10px] sm:inline-flex">当前：{ctx.direction.title}</span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {selected.length === 0 && (
              <span className="text-[11px] text-frost/40">尚未选择——选择后，这里会出现你为未来科研系统设置的保障支柱。</span>
            )}
            {selected.map((id, idx) => {
              const opt = q16.options.find((o) => o.id === id);
              if (!opt) return null;
              return (
                <span key={id} className="chip px-2 py-0.5 text-[10.5px]">
                  <span className="hud-number text-cyanx">0{idx + 1}</span>
                  {opt.title ?? opt.label}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 给未来的一封信 ───────────────────────── */
export function LetterScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const answer = ctx.answers.Q17;
  const text = isFeedback ? (answer && !answer.skipped ? answer.answerText : '') : '';
  const skipped = isFeedback && (!answer || answer.skipped);
  const length = isFeedback ? text.length : (preview.letterLength ?? 0);
  const sealed = isFeedback ? text.length > 0 : Boolean(preview.letterSealed);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden px-4 pb-3 pt-8 sm:px-8 sm:pb-4 sm:pt-10">
      {/* 背景光环 */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className="h-[78%] max-h-[330px] w-[86%] max-w-[560px] rounded-full opacity-70"
          style={{ background: 'radial-gradient(ellipse, rgba(0,217,255,0.14), rgba(157,123,255,0.06) 55%, transparent 72%)' }}
        />
        {!reduced && (
          <div className="absolute h-[66%] max-h-[280px] w-[76%] max-w-[480px] animate-spin-slower rounded-full border border-dashed border-cyanx/20" />
        )}
      </div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 16, rotateX: 18 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="holo-panel-strong corner-brackets relative flex max-h-full w-full max-w-[520px] flex-col overflow-hidden px-4 py-3 sm:px-6 sm:py-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyanx/70 to-transparent" />
        <div className="flex items-center justify-between gap-2">
          <span className="hud-kicker">LETTER TO THE FUTURE // 封存信笺</span>
          <span className={`chip ${sealed ? '' : 'chip-amber'}`}>
            {sealed ? '已封存' : skipped ? '未留下信件' : '选填 · 书写中'}
          </span>
        </div>

        <div className="mt-2.5 flex min-h-0 items-center gap-3 sm:gap-4">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center sm:h-24 sm:w-24">
            <div className="absolute inset-0 rounded-full border border-cyanx/35 bg-cyanx/[0.06]" />
            <div className={`absolute inset-1.5 rounded-full border border-dashed border-violetx/40 ${reduced ? '' : 'animate-spin-slower'}`} />
            <Icon name={sealed ? 'bookmark' : skipped ? 'eye-off' : 'send'} className="relative h-6 w-6 text-cyanx sm:h-8 sm:w-8" />
            {sealed && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reduced ? 0 : 0.3, type: 'spring', stiffness: 220, damping: 14 }}
                className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-cyanx bg-ink text-cyanx"
              >
                <Icon name="check" className="h-3 w-3" />
              </motion.span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-display text-sm font-semibold text-frost sm:text-lg">致未来的 CELL-01</div>
            {sealed ? (
              <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-frost/75 sm:line-clamp-4 sm:text-xs">
                “{text}”
              </p>
            ) : skipped ? (
              <p className="mt-1 text-[11px] leading-relaxed text-frost/55 sm:text-xs">
                你选择了不留下信件。它不会影响你的协作档案，你仍可以在档案中查看自己的选择与变化。
              </p>
            ) : length > 0 ? (
              <div className="mt-1.5 space-y-1.5">
                <div className="h-1.5 w-[90%] rounded-full bg-cyanx/35" />
                <div className="h-1.5 w-[74%] rounded-full bg-cyanx/25" />
                <div className="h-1.5 w-[52%] rounded-full bg-cyanx/15" />
                <div className="pt-0.5 text-[10.5px] text-cyanx/90">
                  已写下 <span className="hud-number">{length}</span> 字，点击「封存」后纳入协作档案
                </div>
              </div>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-frost/55 sm:text-xs">
                把想对未来的自己、以及未来的科研伙伴说的话写下来。信件为选填内容，将封存在你的协作档案中。
              </p>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-frost/10 pt-2 text-[10px] tracking-[0.14em] text-frost/35">
          <span>ANONYMOUS ARCHIVE SEAL</span>
          <span>CELL-01 · 2026</span>
        </div>
      </motion.div>
    </div>
  );
}
