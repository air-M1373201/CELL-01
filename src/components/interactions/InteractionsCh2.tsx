import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../ui/Icon';
import { HoloButton } from '../ui/Holo';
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
  getShortOptionLabel,
  getTrustOption,
} from '../../data/questions';
import {
  applyReauthChoice,
  clonePermissions,
  getInitialPermissions,
  getInvestigationContent,
  getQ06PresentationOrder,
  permissionSummary,
  permissionsEqual,
  resolveDirection,
} from '../../game/branching';
import type {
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
  const sfx = useSfx();
  const [selected, setSelected] = useState<string[]>([]);
  const { guard, submitting, error } = useSubmitGuard();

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

  if (saved) {
    return (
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
          {REPORT_INFO_ITEMS.map((item) => (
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
                </div>
              </div>
            </div>
          ))}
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
      extraHeader={<span className="text-[11.5px] text-frost/45">已查阅 <span className="hud-number">{viewed.length}</span> / 4</span>}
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
      <div className="border border-frost/10 bg-ink/25">
        {INVESTIGATION_FILES.map((file) => {
          const viewedIndex = viewed.indexOf(file.id);
          const opened = viewedIndex >= 0;
          const isOpen = openId === file.id;
          const content = getInvestigationContent(file.id, direction);
          return (
            <div
              key={file.id}
              className={`border-b border-frost/[0.07] transition-colors last:border-b-0 ${
                isOpen ? 'bg-cyanx/[0.05]' : ''
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleFile(file.id)}
                className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left sm:px-3.5"
              >
                <Icon
                  name={file.icon}
                  className={`mt-[2px] h-[18px] w-[18px] shrink-0 transition-colors ${opened ? 'text-cyanx' : 'text-frost/40'}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium leading-snug text-frost">{file.label}</span>
                  {opened && (
                    <span className="mt-0.5 block text-[11px] text-cyanx/75">
                      {viewedIndex === 0 ? '最先查阅' : `第 ${viewedIndex + 1} 份查阅`}
                    </span>
                  )}
                </span>
                <Icon
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                  className="mt-1 h-4 w-4 shrink-0 text-frost/35"
                />
              </button>
              {isOpen && (
                <div className="space-y-1.5 border-t border-frost/[0.07] px-3 py-3 sm:pl-[42px] sm:pr-3.5">
                  <p className="text-[13px] leading-relaxed text-frost/80">{content.paragraph1}</p>
                  <p className="text-[13px] leading-relaxed text-frost/65">{content.paragraph2}</p>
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
      extraHeader={<span className="text-[11.5px] text-frost/45">选填</span>}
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
                : '信件会匿名纳入你的协作档案；请勿写入姓名、学校等个人身份信息。'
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
          className="holo-input scroll-thin min-h-[150px] w-full resize-y text-[14px] leading-relaxed"
        />
        <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-frost/45">
          <span>可以写下期待、顾虑或建议；内容会按原文匿名存档。</span>
          <span className={`hud-number shrink-0 text-[11px] ${text.length >= LETTER_MAX ? 'text-cyanx' : ''}`}>
            {text.length} / {LETTER_MAX}
          </span>
        </div>
      </div>
    </InteractionFrame>
  );
}
