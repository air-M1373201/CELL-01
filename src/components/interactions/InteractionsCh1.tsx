import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { HoloButton, HoloPanel } from '../ui/Holo';
import { ConfirmBar, InteractionFrame, SelectableCard, useSubmitGuard } from './parts';
import { useGameStore } from '../../game/store';
import { useSfx } from '../../hooks/useSfx';
import { DIRECTION_OPTION_MAP } from '../../data/directions';
import {
  PROTOCOL_OPTIONS,
  QUESTION_MAP,
  UPGRADE_AREAS,
  UPGRADE_TOTAL_POINTS,
} from '../../data/questions';
import { ORGANELLE_INFO, ORGANELLE_ORDER } from '../../data/organelles';
import type { CollaborationModeId, DirectionId, ProtocolOptionId } from '../../game/types';

/* ───────────────────────── 序章：知情同意 ───────────────────────── */
export function ConsentPanel(): JSX.Element {
  const session = useGameStore((s) => s.session);
  const giveConsent = useGameStore((s) => s.giveConsent);
  const navigate = useNavigate();
  const sfx = useSfx();
  const [busy, setBusy] = useState(false);
  const declined = session?.status === 'declined';

  const act = async (accept: boolean) => {
    if (busy) return;
    setBusy(true);
    sfx(accept ? 'confirm' : 'close');
    try {
      await giveConsent(accept);
    } finally {
      setBusy(false);
    }
  };

  if (declined) {
    return (
      <HoloPanel brackets className="px-4 py-4 sm:px-5">
        <div className="flex items-center gap-2">
          <Icon name="shield" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">CONNECTION CLOSED // 已暂缓连接</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-frost/85">
          你已选择暂不参与。本次没有建立连接，也没有记录任何正式调研作答。
        </p>
        <p className="mt-1 text-xs leading-relaxed text-frost/55">
          如果改变主意，可以随时重新建立连接；也可以直接返回封面。
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <HoloButton variant="primary" icon="check-circle" loading={busy} onClick={() => void act(true)}>
            重新考虑并建立连接
          </HoloButton>
          <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
            返回封面
          </HoloButton>
        </div>
      </HoloPanel>
    );
  }

  const points = [
    {
      icon: 'shield',
      title: '匿名记录',
      text: '只生成随机匿名编号，记录选择、查阅顺序与操作时间；不收集姓名、学校、联系方式等个人信息。',
    },
    {
      icon: 'handshake',
      title: '自愿参与',
      text: '参与完全自愿，题目没有标准答案，也不设知识考核；你可以随时保存并退出，之后再继续。',
    },
    {
      icon: 'database',
      title: '数据用途',
      text: '数据仅用于 iGEM 团队科普调研的统计分析，不用于商业用途；本体验为虚构科幻模拟，不执行真实实验。',
    },
  ];

  return (
    <HoloPanel brackets className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="fingerprint" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">BEFORE WE CONNECT // 连接前说明</span>
        </div>
        <span className="chip">科普调研 · 约 8–12 分钟</span>
      </div>

      <ul className="mt-3 space-y-2">
        {points.map((p) => (
          <li key={p.title} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border border-cyanx/30 bg-cyanx/[0.07] text-cyanx">
              <Icon name={p.icon} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-[13px] font-medium text-frost">{p.title}：</span>
              <span className="text-xs leading-relaxed text-frost/65">{p.text}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-col gap-2 border-t border-frost/10 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[11px] leading-snug text-frost/45">是否建立连接由你决定，两种选择都不会带来任何不利影响。</span>
        <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
          <HoloButton variant="ghost" onClick={() => void act(false)} disabled={busy}>
            暂不参与
          </HoloButton>
          <HoloButton variant="primary" icon="check-circle" onClick={() => void act(true)} loading={busy}>
            同意并建立连接
          </HoloButton>
        </div>
      </div>
    </HoloPanel>
  );
}

/* ───────────────────────── Q01 四封合作邀请 ───────────────────────── */
export function InvitationsChoice(): JSX.Element {
  const question = QUESTION_MAP.Q01;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    const dir = selected && selected !== 'E' ? (DIRECTION_OPTION_MAP[selected] as DirectionId | undefined) : undefined;
    setPreview({ selectedOptionId: selected, directionId: dir });
  }, [selected, setPreview]);

  const pick = (id: string) => {
    setSelected(id);
    sfx('select');
  };

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion('Q01', { optionIds: [selected] });
    });

  const main = question.options.filter((o) => o.id !== 'E');
  const randomOpt = question.options.find((o) => o.id === 'E');

  return (
    <InteractionFrame
      question={question}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="确认研究方向"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              selected === 'E'
                ? '系统会随机分配一个研究方向，并围绕该方向展开同样完整的后续流程。'
                : '确认后，后续的报告与事件将围绕所选方向展开；所有方向都经历相同的验证流程。'
            }
          />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {main.map((opt) => (
          <SelectableCard
            key={opt.id}
            tag={opt.id}
            icon={opt.icon ?? 'dna'}
            title={opt.title ?? opt.label}
            description={opt.description}
            selected={selected === opt.id}
            onClick={() => pick(opt.id)}
          />
        ))}
      </div>
      {randomOpt && (
        <div className="mt-2">
          <SelectableCard
            tag={randomOpt.id}
            icon={randomOpt.icon ?? 'shuffle'}
            title={randomOpt.title ?? randomOpt.label}
            description={randomOpt.description}
            selected={selected === randomOpt.id}
            onClick={() => pick(randomOpt.id)}
          />
        </div>
      )}
    </InteractionFrame>
  );
}

/* ───────────────────────── Q02 系统升级计划 ───────────────────────── */
export function UpgradeConsole(): JSX.Element {
  const question = QUESTION_MAP.Q02;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [allocation, setAllocation] = useState<Record<string, number>>(() =>
    Object.fromEntries(UPGRADE_AREAS.map((a) => [a.id, 0])),
  );
  const { guard, submitting, error } = useSubmitGuard();

  const total = UPGRADE_AREAS.reduce((sum, a) => sum + allocation[a.id], 0);
  const remaining = UPGRADE_TOTAL_POINTS - total;
  const max = Math.max(0, ...Object.values(allocation));
  const topNames = max > 0 ? UPGRADE_AREAS.filter((a) => allocation[a.id] === max).map((a) => a.title) : [];

  useEffect(() => {
    setPreview({ allocation });
  }, [allocation, setPreview]);

  const change = (id: string, delta: number) => {
    setAllocation((prev) => {
      const current = prev[id] ?? 0;
      const used = UPGRADE_AREAS.reduce((sum, a) => sum + (prev[a.id] ?? 0), 0);
      if (delta > 0 && (used >= UPGRADE_TOTAL_POINTS || current >= UPGRADE_TOTAL_POINTS)) return prev;
      if (delta < 0 && current <= 0) return prev;
      sfx('tap');
      return { ...prev, [id]: current + delta };
    });
  };

  const submit = () =>
    guard(async () => {
      sfx('confirm');
      await answerQuestion('Q02', { answerData: { allocation } });
    });

  return (
    <InteractionFrame
      question={question}
      extraHeader={
        <span className={`chip ${remaining === 0 ? '' : 'chip-amber'}`}>
          剩余升级点 <span className="hud-number">{remaining}</span> / {UPGRADE_TOTAL_POINTS}
        </span>
      }
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="写入升级计划"
            disabled={remaining !== 0}
            loading={submitting}
            onClick={() => void submit()}
            hint={
              remaining !== 0
                ? `还需要分配 ${remaining} 个升级点，可以集中投给一项，也可以分散到多项。`
                : topNames.length > 0
                  ? `当前投入最多：${topNames.join('、')}（${max} 点）。`
                  : '请分配升级点。'
            }
          />
        </>
      }
    >
      <div className="space-y-1.5">
        {UPGRADE_AREAS.map((area) => {
          const pts = allocation[area.id] ?? 0;
          const isTop = max > 0 && pts === max;
          return (
            <div
              key={area.id}
              className={`flex items-center gap-2.5 border px-2.5 py-1.5 transition-colors sm:px-3 ${
                pts > 0 ? 'border-cyanx/40 bg-cyanx/[0.06]' : 'border-frost/12 bg-ink/40'
              }`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center border ${pts > 0 ? 'border-cyanx/50 text-cyanx' : 'border-frost/15 text-frost/55'}`}>
                <Icon name={area.icon} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-frost">{area.title}</span>
                  {isTop && <span className="chip px-1.5 py-0 text-[9.5px]">当前最多</span>}
                </div>
                <div className="truncate text-[11px] text-frost/55">{area.description}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`减少${area.title}的升级点`}
                  disabled={pts <= 0}
                  onClick={() => change(area.id, -1)}
                  className="flex h-8 w-8 items-center justify-center border border-frost/20 text-frost/80 transition-colors hover:border-cyanx/60 hover:text-cyanx disabled:opacity-30"
                >
                  <Icon name="minus" className="h-3.5 w-3.5" />
                </button>
                <span
                  className={`hud-number flex h-8 w-8 items-center justify-center border text-sm font-semibold ${
                    pts > 0 ? 'border-cyanx/60 bg-cyanx/10 text-cyanx' : 'border-frost/15 text-frost/60'
                  }`}
                >
                  {pts}
                </span>
                <button
                  type="button"
                  aria-label={`增加${area.title}的升级点`}
                  disabled={remaining <= 0 || pts >= UPGRADE_TOTAL_POINTS}
                  onClick={() => change(area.id, 1)}
                  className="flex h-8 w-8 items-center justify-center border border-frost/20 text-frost/80 transition-colors hover:border-cyanx/60 hover:text-cyanx disabled:opacity-30"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-frost/45">
        <span className="flex items-center gap-1.5">
          <Icon name="info" className="h-3.5 w-3.5 shrink-0 text-cyanx/70" />
          五项均为已有基础能力，6 个升级点只代表下一阶段的额外优化优先级。
        </span>
        <button
          type="button"
          onClick={() => {
            setAllocation(Object.fromEntries(UPGRADE_AREAS.map((a) => [a.id, 0])));
            sfx('tap');
          }}
          className="shrink-0 text-cyanx/70 underline decoration-dotted underline-offset-2 hover:text-cyanx"
        >
          重置
        </button>
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── Q03 选择你的科研伙伴 ───────────────────────── */
const COLLAB_MODE_BY_OPTION: Record<string, CollaborationModeId> = {
  A: 'command',
  B: 'assistant',
  C: 'collaborative',
};

export function CollaborationChoice(): JSX.Element {
  const question = QUESTION_MAP.Q03;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<string | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({
      selectedOptionId: selected,
      collaborationMode: selected ? COLLAB_MODE_BY_OPTION[selected] : undefined,
    });
  }, [selected, setPreview]);

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion('Q03', { optionIds: [selected] });
    });

  return (
    <InteractionFrame
      question={question}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="建立协作链路"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint="协作模式会影响后续 CELL-01 的主动程度与表达方式；三种模式没有优劣之分。"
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

/* ───────────────────────── Q04 签署权限协议 ───────────────────────── */
export function ProtocolChoice(): JSX.Element {
  const question = QUESTION_MAP.Q04;
  const answerQuestion = useGameStore((s) => s.answerQuestion);
  const setPreview = useGameStore((s) => s.setPreview);
  const sfx = useSfx();
  const [selected, setSelected] = useState<ProtocolOptionId | null>(null);
  const { guard, submitting, error } = useSubmitGuard();

  useEffect(() => {
    setPreview({
      protocol: selected ?? undefined,
      permissions: selected ? PROTOCOL_OPTIONS[selected].permissions : undefined,
      originalPermissions: undefined,
    });
  }, [selected, setPreview]);

  const submit = () =>
    guard(async () => {
      if (!selected) return;
      sfx('confirm');
      await answerQuestion('Q04', { optionIds: [selected] });
    });

  return (
    <InteractionFrame
      question={question}
      footer={
        <>
          {error && <p className="mb-2 text-xs text-alertx">{error}</p>}
          <ConfirmBar
            label="签署权限协议"
            icon="shield-check"
            disabled={!selected}
            loading={submitting}
            onClick={() => void submit()}
            hint="签署后，CELL-01 会按协议规定的方式请求确认或执行操作，并保留操作记录。"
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
              setSelected(opt.id as ProtocolOptionId);
              sfx('select');
            }}
          />
        ))}
      </div>
    </InteractionFrame>
  );
}

/* ───────────────────────── 第三章：探索虚拟细胞（非题目） ───────────────────────── */
export function OrganelleExplorer(): JSX.Element {
  const organelle = useGameStore((s) => s.preview.organelle ?? null);
  const setPreview = useGameStore((s) => s.setPreview);
  const advance = useGameStore((s) => s.advance);
  const sfx = useSfx();
  const [busy, setBusy] = useState(false);
  const info = organelle ? ORGANELLE_INFO[organelle] : null;

  const start = async () => {
    if (busy) return;
    setBusy(true);
    sfx('scan');
    try {
      await advance();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hud-kicker">LAB EXPLORATION // 观察虚拟细胞</span>
        <span className="chip">非题目 · 可自由探索</span>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-frost/85 sm:text-sm">
        在启动模拟前，先看看虚拟细胞吧。拖拽细胞模型可以旋转视角，点击发光节点或下方按钮，可以查看细胞核、线粒体与细胞膜的说明。
      </p>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {ORGANELLE_ORDER.map((id) => {
          const meta = ORGANELLE_INFO[id];
          const active = organelle === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setPreview({ organelle: id });
                sfx('select');
              }}
              data-selected={active}
              className="option-card flex flex-col items-center gap-1 px-1.5 py-2 text-center"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }} />
              <span className="text-xs font-medium text-frost">{meta.label}</span>
              <span className="text-[10px] text-frost/45">{meta.en}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 border border-cyanx/20 bg-ink/45 px-3 py-2.5">
        {info ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-frost">{info.label}</span>
              <span className="chip px-1.5 py-0 text-[10px]">{info.tagline}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-frost/75">{info.description}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-frost/50">{info.inModel}</p>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-frost/50">
            还没有选择细胞结构。你可以继续观察，也可以不查看任何说明，直接启动模拟分析。
          </p>
        )}
      </div>

      <ConfirmBar
        hint="准备好后，CELL-01 将开始运行虚拟细胞模拟。"
        label="启动模拟分析"
        icon="scan-eye"
        loading={busy}
        onClick={() => void start()}
      />
    </div>
  );
}
