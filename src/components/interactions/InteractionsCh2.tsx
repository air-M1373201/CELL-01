import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../ui/Icon';
import { ConfirmBar, InteractionFrame, SelectableCard, useSubmitGuard } from './parts';
import { KnowledgeAutoCard } from '../story/StoryOverlays';
import { useGameStore } from '../../game/store';
import { useSfx } from '../../hooks/useSfx';
import {
  PERMISSION_DEFS,
  PROTOCOL_OPTIONS,
  QUESTION_MAP,
  REPORT_INFO_ITEMS,
  SAFEGUARD_TARGET_COUNT,
  TRUST_OPTIONS,
  TRUST_STAGES,
  getShortOptionLabel,
  getTrustOption,
} from '../../data/questions';
import { getReportEntryCard } from '../../data/knowledge';
import {
  applyReauthChoice,
  clonePermissions,
  getInitialPermissions,
  getQ06PresentationOrder,
  permissionSummary,
  permissionsEqual,
} from '../../game/branching';
import type {
  KnowledgeId,
  PermissionKey,
  PermissionSet,
  ProtocolOptionId,
  ReauthOptionId,
  TrustOptionId,
} from '../../game/types';

export type TrustQuestionId = 'Q08' | 'Q11' | 'Q12' | 'Q14';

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

/* ───────────────────────── Q06 五选二：优先了解的两项信息 ───────────────────────── */
const Q06_TARGET_COUNT = 2;

export function ReportPriorityPicker(): JSX.Element {
  const question = QUESTION_MAP.Q06;
  const sessionId = useGameStore((s) => s.session?.id ?? '');
  const answers = useGameStore((s) => s.session?.answers);
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const completeAnsweredNode = useGameStore((s) => s.completeAnsweredNode);
  const setPreview = useGameStore((s) => s.setPreview);
  const markCardShown = useGameStore((s) => s.markCardShown);
  const markCardOpened = useGameStore((s) => s.markCardOpened);
  const markCardSkipped = useGameStore((s) => s.markCardSkipped);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string[]>([]);
  const [reportCardId, setReportCardId] = useState<KnowledgeId | null>(null);
  const [reportCardBusy, setReportCardBusy] = useState<'continue' | 'skip' | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  const k05Card = useMemo(() => getReportEntryCard('Q06', 'process'), []);

  const presentationOrder = useMemo(() => getQ06PresentationOrder(sessionId), [sessionId]);
  const orderedItems = useMemo(
    () =>
      presentationOrder
        .map((id) => REPORT_INFO_ITEMS.find((item) => item.id === id))
        .filter((item): item is (typeof REPORT_INFO_ITEMS)[number] => Boolean(item)),
    [presentationOrder],
  );

  const saved = answers?.Q06;
  const savedSelected = useMemo(() => {
    const fromData = saved?.answerData.selected;
    if (Array.isArray(fromData)) return fromData.filter((v): v is string => typeof v === 'string');
    return saved?.optionIds ?? [];
  }, [saved]);

  useEffect(() => {
    setPreview({ q06Selected: saved ? savedSelected : selected });
  }, [selected, saved, savedSelected, setPreview]);

  const full = selected.length >= Q06_TARGET_COUNT;

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) {
        sfx('tap');
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= Q06_TARGET_COUNT) return prev;
      sfx('select');
      return [...prev, id];
    });
  };

  const submit = () =>
    guard(async () => {
      if (selected.length !== Q06_TARGET_COUNT) return;
      sfx('confirm');
      await answerQuestion('Q06', { optionIds: selected }, { stay: true });
    });

  const proceed = () =>
    guard(async () => {
      sfx('advance');
      await completeAnsweredNode();
    });

  const openReportCard = (id: KnowledgeId) => {
    if (reportCardBusy) return;
    sfx('open');
    setReportCardId(id);
    void markCardShown(id).catch((err) => {
      console.error('[CELL-01] 记录科普卡片展示状态失败', err);
    });
  };

  const handleReportCardContinue = async () => {
    if (!reportCardId || reportCardBusy) return;
    setReportCardBusy('continue');
    try {
      await markCardOpened(reportCardId);
    } catch (err) {
      console.error('[CELL-01] 记录科普卡片阅读状态失败', err);
    } finally {
      setReportCardBusy(null);
      setReportCardId(null);
      sfx('tap');
    }
  };

  const handleReportCardSkip = async () => {
    if (!reportCardId || reportCardBusy) return;
    setReportCardBusy('skip');
    try {
      await markCardSkipped(reportCardId);
    } catch (err) {
      console.error('[CELL-01] 记录科普卡片跳过状态失败', err);
    } finally {
      setReportCardBusy(null);
      setReportCardId(null);
      sfx('tap');
    }
  };

  if (saved) {
    return (
      <>
        <div data-q06-locked="true">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-[11.5px] font-medium tracking-[0.14em] text-cyanx/75">研究报告 · 完整内容</span>
            <span className="text-[11.5px] text-frost/45">已提交，选择已锁定</span>
          </div>
          <p className="text-[16px] font-semibold leading-relaxed text-frost sm:text-[17px]">
            以下是你提交后统一展示的完整研究报告。
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-frost/45">
            五项问答的内容与展示顺序对所有参与者完全一致；你提交的两项优先关注已被记录。
          </p>
          <div className="mt-3 space-y-2" data-q06-report="true">
            {REPORT_INFO_ITEMS.map((item) => {
              const entryCard = item.id === 'process' ? k05Card : null;
              return (
                <div
                  key={item.id}
                  data-q06-report-item={item.id}
                  className="border border-frost/10 bg-ink/25 px-3 py-2.5 sm:px-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="hud-number mt-[2px] shrink-0 border border-cyanx/40 px-1.5 py-0.5 text-[10px] leading-none text-cyanx/85">
                      {item.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[13.5px] font-medium leading-snug text-frost">{item.question}</span>
                        {savedSelected.includes(item.id) && (
                          <span className="hud-number border border-cyanx/45 px-1 text-[10px] leading-[16px] text-cyanx/85">
                            我的优先关注
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-frost/70">{item.answer}</p>
                      {entryCard && (
                        <div
                          data-q06-k05-entry="true"
                          className="mt-2 flex flex-wrap items-center gap-2 border border-cyanx/25 bg-cyanx/[0.06] px-2.5 py-2"
                        >
                          <Icon name="book-open" className="h-3.5 w-3.5 shrink-0 text-cyanx/80" />
                          <span className="min-w-0 flex-1 text-[11.5px] leading-snug text-frost/70">
                            {entryCard.triggerLine}
                          </span>
                          <button
                            type="button"
                            data-testid="q06-open-k05"
                            onClick={() => openReportCard(entryCard.id)}
                            className="inline-flex min-h-[30px] shrink-0 items-center gap-1 border border-cyanx/40 px-2 text-[11.5px] text-cyanx/90 transition-colors hover:bg-cyanx/10"
                          >
                            阅读知识卡 {entryCard.code}
                            <Icon name="chevron-right" className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4">
            {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
            <ConfirmBar
              label="继续研究"
              icon="arrow-right"
              loading={submitting}
              onClick={() => void proceed()}
              hint="完整研究报告已展示完毕。点击继续，返回研究进程。"
            />
          </div>
        </div>
        <KnowledgeAutoCard
          cardId={reportCardId}
          mode="report"
          onContinue={() => void handleReportCardContinue()}
          continuing={reportCardBusy === 'continue'}
          onSkip={() => void handleReportCardSkip()}
          skipping={reportCardBusy === 'skip'}
        />
      </>
    );
  }

  return (
    <InteractionFrame
      question={question}
      extraHeader={
        <span className={`text-[11.5px] ${full ? 'text-cyanx/80' : 'text-amberx/85'}`}>
          已选 <span className="hud-number">{selected.length}</span> / {Q06_TARGET_COUNT}
        </span>
      }
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          {full ? (
            <ConfirmBar
              label="提交两项选择并查看完整报告"
              disabled={selected.length !== Q06_TARGET_COUNT}
              loading={submitting}
              onClick={() => void submit()}
              hint={`已选：${selected
                .map((id) => getShortOptionLabel('Q06', id))
                .join('、')}（按选择顺序）。提交后将锁定你的选择，并统一展示全部五项问答。`}
            />
          ) : (
            <p className="text-[11.5px] leading-relaxed text-frost/45">
              还需选择 {Q06_TARGET_COUNT - selected.length} 项。选满两项后即可提交；提交前点击已选项可取消或更换。
            </p>
          )}
        </>
      }
    >
      <div className="space-y-2" data-q06-options="true">
        {orderedItems.map((item) => {
          const idx = selected.indexOf(item.id);
          const isSelected = idx >= 0;
          const disabled = !isSelected && full;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              data-selected={isSelected}
              data-q06-option={item.id}
              disabled={disabled}
              onClick={() => toggle(item.id)}
              className="option-card w-full"
            >
              <span className="flex items-start gap-2.5">
                <Icon
                  name={item.icon}
                  className={`mt-[3px] h-[18px] w-[18px] shrink-0 transition-colors ${
                    isSelected ? 'text-cyanx' : 'text-frost/45'
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="hud-number text-[11px] text-frost/40">{item.code}</span>
                    <span className="text-[14px] font-medium leading-snug text-frost">{item.question}</span>
                    {isSelected && (
                      <span className="hud-number inline-flex h-[18px] items-center border border-cyanx/55 px-1 text-[10px] text-cyanx">
                        优先 {idx + 1}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-[12px] leading-relaxed text-frost/55">{item.shortTitle}</span>
                </span>
                <span
                  className={`mt-[3px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isSelected ? 'border-cyanx bg-cyanx text-ink' : 'border-frost/25'
                  }`}
                  aria-hidden="true"
                >
                  {isSelected && <Icon name="check" className="h-3 w-3" strokeWidth={3} />}
                </span>
              </span>
            </button>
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

/* ───────────────────────── Q08 / Q11 / Q12 / Q14 信任度标定 ───────────────────────── */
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
          <span className="text-[11.5px] text-frost/45">上一阶段你的标记：{prevLabel}</span>
        ) : undefined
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
              className="option-card flex min-h-[52px] items-center justify-center px-2 py-2.5 text-center"
            >
              <span className={`text-[13px] font-medium leading-snug ${active ? 'text-cyanx' : 'text-frost/85'}`}>
                {t.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-l-2 border-cyanx/45 pl-3">
        <div className="text-[12px] font-medium text-frost/90">{stage.label}</div>
        <p className="mt-1 text-[12px] leading-relaxed text-frost/60">{stage.context}</p>
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-frost/40">
        信任程度没有标准答案，可以随你获得的信息上调、下调或保持不变。
      </p>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q15 重新签署协作协议 ───────────────────────── */
function PermStateChip({ on }: { on: boolean }): JSX.Element {
  return (
    <span className={`text-[11px] font-medium ${on ? 'text-cyanx/85' : 'text-frost/45'}`}>
      {on ? '可自主执行' : '需人工确认'}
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
        <span className={`text-[11.5px] ${changedFromOriginal ? 'text-amberx/85' : 'text-frost/45'}`}>
          {changedFromOriginal ? '相对原协议已调整' : '与原协议一致'}
        </span>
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
      <div className="border border-frost/10 bg-ink/25 px-3 py-2.5 sm:px-3.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11.5px] font-medium tracking-[0.1em] text-frost/55">原协议 · 第二章签署</span>
          <span className="text-[11.5px] text-frost/45">{protocolMeta.label}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {PERMISSION_DEFS.map((def) => (
            <span key={def.key} className="inline-flex items-center gap-1.5 text-[11.5px] text-frost/65">
              <Icon name={def.icon} className="h-3.5 w-3.5 text-frost/45" />
              {def.label}
              <span className="text-frost/35">·</span>
              <span className={original[def.key] ? 'text-cyanx/85' : 'text-frost/45'}>
                {original[def.key] ? '可自主' : '需确认'}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* 调整方案 */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {question.options.map((opt) => (
          <SelectableCard
            key={opt.id}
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
        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-frost/65">
          <Icon name="message-circle-question" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-cyanx/75" />
          <span>已记录：暂时无法决定，希望获得专业人员的建议。在获得建议前，将暂时沿用原协议；如需要，你也可以在下方先调整具体权限。</span>
        </p>
      )}

      {/* 具体权限微调 */}
      <div className="mt-4 border-t border-frost/10 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[12.5px] font-medium text-frost/90">具体权限</span>
          <span className="text-[11px] text-frost/45">
            {!choice ? '选择方案后可微调' : modified ? '已微调 · 与所选方案预设不同' : '与所选方案预设一致'}
          </span>
        </div>
        <div className="mt-2">
          {PERMISSION_DEFS.map((def) => {
            const on = perms[def.key];
            return (
              <div key={def.key} className="flex items-center gap-2.5 border-b border-frost/[0.06] py-2 last:border-b-0">
                <Icon
                  name={def.icon}
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${on ? 'text-cyanx' : 'text-frost/40'}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[13px] font-medium text-frost">{def.label}</span>
                    <PermStateChip on={on} />
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-frost/45">{def.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${def.label}：${on ? '可自主执行' : '需人工确认'}`}
                  onClick={() => togglePerm(def.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
                    on ? 'border-cyanx/60 bg-cyanx/25' : 'border-frost/20 bg-frost/[0.08]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 rounded-full transition-all ${
                      on ? 'left-[22px] bg-cyanx' : 'left-0.5 bg-frost/55'
                    }`}
                    style={{ width: '18px', height: '18px' }}
                  />
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-frost/40">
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
        <span className={`text-[11.5px] ${full ? 'text-frost/45' : 'text-amberx/85'}`}>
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
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {question.options.map((opt) => {
          const idx = selected.indexOf(opt.id);
          const isSelected = idx >= 0;
          const disabled = !isSelected && full;
          return (
            <SelectableCard
              key={opt.id}
              icon={opt.icon}
              title={opt.title ?? opt.label}
              selected={isSelected}
              disabled={disabled}
              onClick={() => toggle(opt.id)}
              badge={
                isSelected ? (
                  <span className="hud-number inline-flex h-[18px] items-center border border-cyanx/55 px-1 text-[10px] text-cyanx">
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

