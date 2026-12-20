import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../ui/Icon';
import { HoloButton, HoloPanel } from '../ui/Holo';
import { ConfirmBar, InteractionFrame, SelectableCard, useSubmitGuard } from './parts';
import { useGameStore } from '../../game/store';
import { useSfx } from '../../hooks/useSfx';
import {
  INVESTIGATION_FILES,
  PERMISSION_DEFS,
  PROTOCOL_OPTIONS,
  QUESTION_MAP,
  REPORT_INFO_ITEMS,
  SAFEGUARD_TARGET_COUNT,
  TRUST_OPTIONS,
  TRUST_STAGES,
  getTrustOption,
} from '../../data/questions';
import {
  applyReauthChoice,
  clonePermissions,
  getInitialPermissions,
  getInvestigationContent,
  permissionSummary,
  permissionsEqual,
  resolveDirection,
} from '../../game/branching';
import type {
  DirectionContent,
  PermissionKey,
  PermissionSet,
  ProtocolOptionId,
  ReauthOptionId,
  TrustOptionId,
} from '../../game/types';

export type TrustQuestionId = 'Q08' | 'Q09' | 'Q10' | 'Q11' | 'Q12' | 'Q14';

/* ───────────────────────── Q05 意料之外的研究结果 ───────────────────────── */
export function IncidentChoice(): JSX.Element {
  const question = QUESTION_MAP.Q05;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ selectedOptionId: selected });
  }, [selected, setPreview]);

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion('Q05', { optionIds: [selected] });
    });

  return (
    <InteractionFrame
      question={question}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="确认处理方案"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint="无论选择哪种处理方式，研究员随后都会介入并组织独立验证；四种方式没有对错之分。"
          />
        </>
      }
    >
      <div className="space-y-2">
        {question.options.map((opt) => (
          <SelectableCard
            key={opt.id}
            tag={opt.id}
            icon={opt.icon}
            title={opt.title ?? opt.label}
            description={opt.description}
            selected={selected === opt.id}
            onClick={() => {
              setSelected(opt.id);
              sfx('select');
            }}
          />
        ))}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q06 打开研究报告 ───────────────────────── */
function getReportDetail(id: string, direction: DirectionContent | null): string {
  switch (id) {
    case 'basis':
      return direction?.predictionBasis ?? '基于多轮虚拟细胞模拟与公开生物学数据形成初步预测。';
    case 'process':
      return direction?.analysisLogic ?? '整合多轮模拟轨迹，估计不同条件下的变化趋势。';
    case 'limitations':
      return direction?.modelLimitations ?? '虚拟细胞是对真实生命的简化，无法覆盖全部真实生物过程。';
    case 'human_review':
      return '研究员已完成初步人工审核，暂未发现明显问题。人工审核只检查逻辑与依据，不等同于真实实验验证。';
    case 'validation':
      return '独立验证工作尚未完成。当前结论仅来自虚拟模拟，仍需独立的实验证据支持。';
    default:
      return '';
  }
}

export function ReportBrowser(): JSX.Element {
  const question = QUESTION_MAP.Q06;
  const direction = useGameStore((s) => (s.session ? resolveDirection(s.session) : null));
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [order, setOrder] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ viewedItems: order, viewedCount: order.length });
  }, [order, setPreview]);

  const toggleItem = (id: string) => {
    if (openId === id) {
      setOpenId(null);
      sfx('close');
      return;
    }
    setOpenId(id);
    setOrder((prev) => (prev.includes(id) ? prev : [...prev, id]));
    sfx('open');
  };

  const submit = () =>
    guard(async () => {
      sfx('confirm');
      await answerQuestion('Q06', { optionIds: order });
    });

  const labels = order
    .map((id) => REPORT_INFO_ITEMS.find((i) => i.id === id)?.label)
    .filter(Boolean) as string[];

  return (
    <InteractionFrame
      question={question}
      extraHeader={<span className="chip">已查阅 <span className="hud-number">{order.length}</span> / 5</span>}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label={order.length === 0 ? '不查阅，直接进入下一环节' : `完成查阅并继续（已查阅 ${order.length}/5）`}
            icon={order.length === 0 ? 'arrow-right' : 'check'}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              order.length === 0
                ? '你可以查阅任意数量的信息，也可以不查阅直接继续；你的选择会被如实记录。'
                : `已查阅：${labels.join('、')}。查阅顺序会被如实记录。`
            }
          />
        </>
      }
    >
      <div className="space-y-1.5">
        {REPORT_INFO_ITEMS.map((item) => {
          const viewedIndex = order.indexOf(item.id);
          const viewed = viewedIndex >= 0;
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              className={`border transition-colors ${
                isOpen
                  ? 'border-cyanx/50 bg-cyanx/[0.07]'
                  : viewed
                    ? 'border-cyanx/30 bg-cyanx/[0.04]'
                    : 'border-frost/12 bg-ink/40'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleItem(item.id)}
                className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left sm:px-3"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center border ${
                    viewed ? 'border-cyanx/50 bg-cyanx/10 text-cyanx' : 'border-frost/15 text-frost/60'
                  }`}
                >
                  <Icon name={item.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-medium text-frost">{item.label}</span>
                    {viewed && (
                      <span className="hud-number inline-flex h-4 items-center border border-cyanx/50 px-1 text-[10px] text-cyanx">
                        已查阅 · 第 {viewedIndex + 1} 项
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-frost/55">{item.summary}</span>
                </span>
                <Icon
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                  className="h-4 w-4 shrink-0 text-frost/50"
                />
              </button>
              {isOpen && (
                <div className="border-t border-cyanx/15 px-3 py-2">
                  <p className="text-[12px] leading-relaxed text-frost/85">{getReportDetail(item.id, direction)}</p>
                  <p className="mt-1 text-[10.5px] text-frost/40">
                    来源：CELL-01 初步研究报告（DOC-RPT-001）· 虚拟模拟数据
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q07 报告可以公开吗 ───────────────────────── */
export function PublishChoice(): JSX.Element {
  const question = QUESTION_MAP.Q07;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ publishState: selected });
  }, [selected, setPreview]);

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion('Q07', { optionIds: [selected] });
    });

  return (
    <InteractionFrame
      question={question}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="确认展示方式"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint="展示平台的预览会随你的选择变化；展示策略不涉及对研究结论本身的评价，四种方式没有对错之分。"
          />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {question.options.map((opt) => (
          <SelectableCard
            key={opt.id}
            tag={opt.id}
            icon={opt.icon}
            title={opt.title ?? opt.label}
            description={opt.description}
            selected={selected === opt.id}
            onClick={() => {
              setSelected(opt.id);
              sfx('select');
            }}
          />
        ))}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q08–Q12 / Q14 信任度标定 ───────────────────────── */
export function TrustCalibrator({ questionId }: { questionId: TrustQuestionId }): JSX.Element {
  const question = QUESTION_MAP[questionId];
  const answers = useGameStore((s) => s.session?.answers);
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<TrustOptionId | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  const stage = TRUST_STAGES.find((s) => s.questionId === questionId) ?? TRUST_STAGES[0];
  const stageIndex = TRUST_STAGES.findIndex((s) => s.questionId === questionId);
  const prevStage = stageIndex > 0 ? TRUST_STAGES[stageIndex - 1] : null;
  const prevOptionId = prevStage && answers ? answers[prevStage.questionId]?.optionIds[0] : undefined;
  const prevLabel = getTrustOption(prevOptionId)?.label ?? null;

  useEffect(() => {
    setPreview({ trustDraft: selected });
  }, [selected, setPreview]);

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion(questionId, { optionIds: [selected] });
    });

  const selectedLabel = getTrustOption(selected)?.label;

  return (
    <InteractionFrame
      question={question}
      extraHeader={
        prevLabel ? (
          <span className="chip">上一阶段你的标记：{prevLabel}</span>
        ) : (
          <span className="chip">第 <span className="hud-number">{question.number}</span> / 17 题</span>
        )
      }
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="记录信任标记"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              selected
                ? `已标记：${selectedLabel}。这个标记会与前后阶段一起记录，用来观察你的信任变化。`
                : '请选择一个最符合你此刻感受的选项；也可以选择「信息不足，无法判断」。'
            }
          />
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TRUST_OPTIONS.map((t) => {
          const active = selected === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              data-selected={active}
              onClick={() => {
                setSelected(t.id);
                sfx('select');
              }}
              className="option-card flex min-h-[52px] items-center justify-center px-2 py-2 text-center"
            >
              <span className={`text-[12.5px] font-medium leading-snug ${active ? 'text-cyanx' : 'text-frost/85'}`}>
                {t.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 border border-cyanx/20 bg-ink/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip px-1.5 py-0 text-[10px]">当前阶段</span>
          <span className="text-xs font-medium text-frost/90">{stage.label}</span>
        </div>
        <p className="mt-1 text-[11.5px] leading-relaxed text-frost/65">{stage.context}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-frost/45">
          信任程度没有标准答案，可以随你获得的信息上调、下调或保持不变。
        </p>
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q13 四份调查档案 ───────────────────────── */
export function InvestigationArchives(): JSX.Element {
  const question = QUESTION_MAP.Q13;
  const direction = useGameStore((s) => (s.session ? resolveDirection(s.session) : null));
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [viewed, setViewed] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ viewedItems: viewed, viewedCount: viewed.length });
  }, [viewed, setPreview]);

  const toggleFile = (id: string) => {
    if (openId === id) {
      setOpenId(null);
      sfx('close');
      return;
    }
    setOpenId(id);
    setViewed((prev) => (prev.includes(id) ? prev : [...prev, id]));
    sfx('open');
  };

  const submit = () =>
    guard(async () => {
      if (viewed.length === 0) return;
      sfx('confirm');
      await answerQuestion('Q13', { optionIds: viewed });
    });

  const names = viewed
    .map((id) => INVESTIGATION_FILES.find((f) => f.id === id)?.shortTitle)
    .filter(Boolean) as string[];
  const firstShort = names[0] ?? '';

  return (
    <InteractionFrame
      question={question}
      extraHeader={<span className="chip">已查阅 <span className="hud-number">{viewed.length}</span> / 4</span>}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label={
              viewed.length === 0
                ? '请先打开一份档案'
                : viewed.length === 1
                  ? `提交「${firstShort}」并继续`
                  : `完成查阅并继续（已查阅 ${viewed.length}/4）`
            }
            disabled={viewed.length === 0}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              viewed.length === 0
                ? '先打开你最想先了解的那一份；完成首次选择后，仍可继续查阅其他档案。'
                : `你最先查阅的是「${firstShort}」${
                    names.length > 1 ? `，随后查阅了「${names.slice(1).join('」「')}」` : ''
                  }。查阅顺序会被如实记录。`
            }
          />
        </>
      }
    >
      <div className="space-y-1.5">
        {INVESTIGATION_FILES.map((file) => {
          const viewedIndex = viewed.indexOf(file.id);
          const opened = viewedIndex >= 0;
          const isOpen = openId === file.id;
          const content = getInvestigationContent(file.id, direction);
          return (
            <div
              key={file.id}
              className={`border transition-colors ${
                isOpen
                  ? 'border-cyanx/50 bg-cyanx/[0.07]'
                  : opened
                    ? 'border-cyanx/30 bg-cyanx/[0.04]'
                    : 'border-frost/12 bg-ink/40'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleFile(file.id)}
                className="flex w-full items-start gap-2.5 px-2.5 py-2 text-left sm:px-3"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center border ${
                    opened ? 'border-cyanx/50 bg-cyanx/10 text-cyanx' : 'border-frost/15 text-frost/60'
                  }`}
                >
                  <Icon name={file.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-medium leading-snug text-frost">{file.label}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`hud-number inline-flex h-4 items-center border px-1 text-[10px] ${
                        opened ? 'border-cyanx/50 text-cyanx' : 'border-frost/20 text-frost/45'
                      }`}
                    >
                      {file.id}
                    </span>
                    {opened ? (
                      <span className="text-[10.5px] text-cyanx/80">
                        {viewedIndex === 0 ? '最先查阅' : `第 ${viewedIndex + 1} 份查阅`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-frost/40">
                        <Icon name="lock" className="h-2.5 w-2.5" />
                        未查阅 · 点击打开
                      </span>
                    )}
                  </span>
                </span>
                <Icon
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                  className="mt-1 h-4 w-4 shrink-0 text-frost/50"
                />
              </button>
              {isOpen && (
                <div className="space-y-1.5 border-t border-cyanx/15 px-3 py-2">
                  <p className="text-[12px] leading-relaxed text-frost/85">{content.paragraph1}</p>
                  <p className="text-[12px] leading-relaxed text-frost/70">{content.paragraph2}</p>
                  <p className="text-[10.5px] text-frost/40">来源：研究所问题调查档案 · {file.shortTitle}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q15 重新签署协作协议 ───────────────────────── */
function PermStateChip({ on }: { on: boolean }): JSX.Element {
  return on ? (
    <span className="chip px-1.5 py-0 text-[9.5px]">可自主执行</span>
  ) : (
    <span className="inline-flex h-[18px] items-center border border-frost/20 px-1.5 text-[9.5px] text-frost/60">
      需人工确认
    </span>
  );
}

export function ReauthorizeConsole(): JSX.Element {
  const question = QUESTION_MAP.Q15;
  const session = useGameStore((s) => s.session);
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const initialProtocol: ProtocolOptionId = session?.branch.initialProtocol ?? 'A';
  const initialPermissions = session?.branch.initialPermissions;

  const original = useMemo<PermissionSet>(
    () => clonePermissions(initialPermissions ?? getInitialPermissions(initialProtocol)),
    [initialPermissions, initialProtocol],
  );

  const [choice, setChoice] = useState<ReauthOptionId | null>(null);
  const [perms, setPerms] = useState<PermissionSet>(() => clonePermissions(original));
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ reauthChoice: choice, permissions: perms, originalPermissions: original });
  }, [choice, perms, original, setPreview]);

  const preset = choice ? applyReauthChoice(choice, original) : null;
  const modified = preset ? !permissionsEqual(preset, perms) : false;
  const changedFromOriginal = !permissionsEqual(original, perms);

  const pickChoice = (id: ReauthOptionId) => {
    setChoice(id);
    setPerms(clonePermissions(applyReauthChoice(id, original)));
    sfx('select');
  };

  const togglePerm = (key: PermissionKey) => {
    setPerms((prev) => ({ ...prev, [key]: !prev[key] }));
    sfx('tap');
  };

  const submit = () =>
    guard(async () => {
      if (!choice) return;
      sfx('seal');
      await answerQuestion('Q15', { optionIds: [choice], answerData: { finalPermissions: perms } });
    });

  const protocolMeta = PROTOCOL_OPTIONS[initialProtocol];
  const chosenOption = question.options.find((o) => o.id === choice);

  return (
    <InteractionFrame
      question={question}
      extraHeader={
        <span className="chip">{changedFromOriginal ? '相对原协议已调整' : '与原协议一致'}</span>
      }
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="重新签署协作协议"
            icon="shield-check"
            disabled={!choice}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              choice
                ? `已选「${chosenOption?.title ?? choice}」。最终权限：${permissionSummary(perms)}。${
                    modified ? '你在该方案预设的基础上做了微调。' : ''
                  }`
                : '请选择一种调整方案；选定后还可以在下方微调具体权限。'
            }
          />
        </>
      }
    >
      {/* 原协议 */}
      <HoloPanel className="px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="hud-kicker">原协议 · 第二章签署</span>
          <span className="chip">{protocolMeta.label}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PERMISSION_DEFS.map((def) => (
            <span
              key={def.key}
              className="inline-flex items-center gap-1 border border-frost/15 bg-ink/40 px-1.5 py-0.5 text-[10.5px] text-frost/65"
            >
              <Icon name={def.icon} className="h-3 w-3 text-frost/50" />
              {def.label}
              <span className="text-frost/40">·</span>
              <span className={original[def.key] ? 'text-cyanx/90' : 'text-frost/55'}>
                {original[def.key] ? '可自主' : '需确认'}
              </span>
            </span>
          ))}
        </div>
      </HoloPanel>

      {/* 调整方案 */}
      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {question.options.map((opt) => (
          <SelectableCard
            key={opt.id}
            tag={opt.id}
            icon={opt.icon}
            title={opt.title ?? opt.label}
            description={opt.description}
            selected={choice === opt.id}
            onClick={() => pickChoice(opt.id as ReauthOptionId)}
            className={opt.id === 'E' ? 'sm:col-span-2' : undefined}
          />
        ))}
      </div>

      {choice === 'E' && (
        <p className="mt-2 flex items-start gap-1.5 border border-cyanx/25 bg-cyanx/[0.05] px-2.5 py-1.5 text-[11px] leading-relaxed text-frost/70">
          <Icon name="message-circle-question" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyanx/80" />
          已记录：暂时无法决定，希望获得专业人员的建议。在获得建议前，将暂时沿用原协议；如需要，你也可以在下方先调整具体权限。
        </p>
      )}

      {/* 具体权限微调 */}
      <div className="mt-2.5 border border-cyanx/20 bg-ink/35 px-2.5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="hud-kicker">具体权限 · 可在预设基础上微调</span>
          <span className="text-[10.5px] text-frost/45">
            {!choice ? '选择方案后可微调' : modified ? '已微调 · 与所选方案预设不同' : '与所选方案预设一致'}
          </span>
        </div>
        <div className="mt-2 space-y-1.5">
          {PERMISSION_DEFS.map((def) => {
            const on = perms[def.key];
            return (
              <div
                key={def.key}
                className={`flex items-center gap-2.5 border px-2 py-1.5 ${
                  on ? 'border-cyanx/35 bg-cyanx/[0.05]' : 'border-frost/12 bg-ink/40'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center border ${
                    on ? 'border-cyanx/50 text-cyanx' : 'border-frost/15 text-frost/55'
                  }`}
                >
                  <Icon name={def.icon} className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12.5px] font-medium text-frost">{def.label}</span>
                    <PermStateChip on={on} />
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-frost/50">{def.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${def.label}：${on ? '可自主执行' : '需人工确认'}`}
                  onClick={() => togglePerm(def.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
                    on ? 'border-cyanx/70 bg-cyanx/30' : 'border-frost/25 bg-frost/10'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 rounded-full transition-all ${
                      on
                        ? 'left-[22px] bg-cyanx shadow-[0_0_10px_rgba(0,217,255,0.7)]'
                        : 'left-0.5 bg-frost/60'
                    }`}
                    style={{ width: '18px', height: '18px' }}
                  />
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-frost/45">
          「可自主执行」表示该操作可由 AI 自主完成并保留记录；「需人工确认」表示执行前需要人工确认。无论怎样设置，每一项操作都会留下记录。
        </p>
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q16 未来系统建设计划 ───────────────────────── */
export function SafeguardPlanner(): JSX.Element {
  const question = QUESTION_MAP.Q16;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string[]>([]);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ safeguardIds: selected });
  }, [selected, setPreview]);

  const full = selected.length >= SAFEGUARD_TARGET_COUNT;

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) {
        sfx('tap');
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= SAFEGUARD_TARGET_COUNT) return prev;
      sfx('select');
      return [...prev, id];
    });
  };

  const submit = () =>
    guard(async () => {
      if (selected.length !== SAFEGUARD_TARGET_COUNT) return;
      sfx('confirm');
      await answerQuestion('Q16', { optionIds: selected });
    });

  const titles = selected.map((id) => {
    const opt = question.options.find((o) => o.id === id);
    const item = opt?.title ?? opt?.label ?? id;
    return item.replace(/。$/, '');
  });

  return (
    <InteractionFrame
      question={question}
      extraHeader={
        <span className={`chip ${full ? '' : 'chip-amber'}`}>
          已选 <span className="hud-number">{selected.length}</span> / {SAFEGUARD_TARGET_COUNT}
        </span>
      }
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label={`写入建设计划（${selected.length}/${SAFEGUARD_TARGET_COUNT}）`}
            disabled={selected.length !== SAFEGUARD_TARGET_COUNT}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              selected.length < SAFEGUARD_TARGET_COUNT
                ? `还需要选择 ${SAFEGUARD_TARGET_COUNT - selected.length} 项；点击已选项可以取消并重新选择。`
                : `已选：${titles.join('、')}（按点击顺序排列）。八项机制没有对错或优劣之分。`
            }
          />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {question.options.map((opt) => {
          const idx = selected.indexOf(opt.id);
          const isSelected = idx >= 0;
          const disabled = !isSelected && full;
          return (
            <SelectableCard
              key={opt.id}
              tag={opt.id}
              icon={opt.icon}
              title={opt.title ?? opt.label}
              selected={isSelected}
              disabled={disabled}
              onClick={() => toggle(opt.id)}
              badge={
                isSelected ? (
                  <span className="hud-number inline-flex h-4 items-center border border-cyanx/60 bg-cyanx/10 px-1 text-[10px] text-cyanx">
                    优先 {idx + 1}
                  </span>
                ) : undefined
              }
            />
          );
        })}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q17 给未来科研伙伴的一封信 ───────────────────────── */
const LETTER_MAX = 500;

export function LetterComposer(): JSX.Element {
  const question = QUESTION_MAP.Q17;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [text, setText] = useState('');
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({ letterLength: text.length, letterSealed: false });
  }, [text.length, setPreview]);

  const trimmed = text.trim();

  const submit = () =>
    guard(async () => {
      if (!trimmed) return;
      sfx('seal');
      await answerQuestion('Q17', { answerText: text });
    });

  const skip = () =>
    guard(async () => {
      sfx('advance');
      await answerQuestion('Q17', { skipped: true });
    });

  return (
    <InteractionFrame
      question={question}
      extraHeader={<span className="chip">选填 · 最多 {LETTER_MAX} 字</span>}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="封存这封信"
            icon="bookmark"
            disabled={trimmed.length === 0}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              trimmed.length === 0
                ? '这是一道选填题。你可以写下想说的话，也可以直接跳过；跳过不会影响你的协作档案。'
                : '封信后会匿名纳入你的协作档案与调研记录；请勿写入姓名、学校等个人身份信息。'
            }
            secondary={
              <HoloButton
                variant="ghost"
                icon="arrow-right"
                disabled={submitting}
                onClick={() => void skip()}
                className="w-full sm:w-auto"
              >
                跳过，直接完成
              </HoloButton>
            }
          />
        </>
      }
    >
      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, LETTER_MAX))}
          maxLength={LETTER_MAX}
          rows={6}
          aria-label="给未来科研伙伴的一封信"
          placeholder="写下你想对未来科研伙伴说的话……（选填）"
          className="holo-input scroll-thin min-h-[132px] w-full resize-y text-[13px] leading-relaxed"
        />
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-frost/45">
          <span>可以写下期待、顾虑或建议；内容会按原文匿名存档。</span>
          <span className={`hud-number shrink-0 text-[11px] ${text.length >= LETTER_MAX ? 'text-cyanx' : ''}`}>
            {text.length} / {LETTER_MAX}
          </span>
        </div>
      </div>
    </InteractionFrame>
  );
}
