import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { HoloButton } from '../ui/Holo';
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
      <div className="vn-surface px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex items-center gap-2">
          <Icon name="shield" className="h-[18px] w-[18px] text-cyanx/85" />
          <h2 className="text-[16px] font-semibold text-frost">连接已暂缓</h2>
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-frost/85">
          你已选择暂不参与。本次没有建立连接，也没有记录任何正式调研作答。
        </p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-frost/55">
          如果改变主意，可以随时重新建立连接；也可以直接返回封面。
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <HoloButton variant="primary" icon="check-circle" loading={busy} onClick={() => void act(true)}>
            重新考虑并建立连接
          </HoloButton>
          <HoloButton variant="ghost" icon="home" onClick={() => navigate('/')}>
            返回封面
          </HoloButton>
        </div>
      </div>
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
    <div className="vn-surface px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="fingerprint" className="h-[18px] w-[18px] text-cyanx/85" />
          <h2 className="text-[16px] font-semibold text-frost">连接前说明</h2>
        </div>
        <span className="text-[11.5px] text-frost/45">约 8–12 分钟</span>
      </div>

      <ul className="mt-4 space-y-3.5">
        {points.map((p) => (
          <li key={p.title} className="flex items-start gap-2.5">
            <Icon name={p.icon} className="mt-[3px] h-4 w-4 shrink-0 text-cyanx/75" />
            <div className="min-w-0 text-[12.5px] leading-relaxed text-frost/65">
              <span className="font-medium text-frost">{p.title}：</span>
              {p.text}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 space-y-3 border-t border-frost/10 pt-4">
        <p className="text-[11.5px] leading-relaxed text-frost/45">是否建立连接由你决定，两种选择都不会带来任何不利影响。</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <HoloButton variant="ghost" onClick={() => void act(false)} disabled={busy}>
            暂不参与
          </HoloButton>
          <HoloButton variant="primary" icon="check-circle" onClick={() => void act(true)} loading={busy}>
            同意并建立连接
          </HoloButton>
        </div>
      </div>
    </div>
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
        <span className={`text-[11.5px] ${remaining === 0 ? 'text-frost/45' : 'text-amberx/85'}`}>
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
      <div className="border border-frost/10 bg-ink/25 px-3 sm:px-3.5">
        {UPGRADE_AREAS.map((area) => {
          const pts = allocation[area.id] ?? 0;
          return (
            <div
              key={area.id}
              className="flex items-center gap-3 border-b border-frost/[0.07] py-2.5 last:border-b-0"
            >
              <Icon
                name={area.icon}
                className={`h-[18px] w-[18px] shrink-0 transition-colors ${pts > 0 ? 'text-cyanx' : 'text-frost/40'}`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-medium text-frost">{area.title}</div>
                <div className="truncate text-[11.5px] text-frost/50">{area.description}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={`减少${area.title}的升级点`}
                  disabled={pts <= 0}
                  onClick={() => change(area.id, -1)}
                  className="flex h-9 w-9 items-center justify-center border border-frost/15 text-frost/75 transition-colors hover:border-cyanx/50 hover:text-cyanx disabled:opacity-25"
                >
                  <Icon name="minus" className="h-4 w-4" />
                </button>
                <span
                  className={`hud-number flex h-9 w-9 items-center justify-center text-[15px] font-semibold ${
                    pts > 0 ? 'text-cyanx' : 'text-frost/50'
                  }`}
                >
                  {pts}
                </span>
                <button
                  type="button"
                  aria-label={`增加${area.title}的升级点`}
                  disabled={remaining <= 0 || pts >= UPGRADE_TOTAL_POINTS}
                  onClick={() => change(area.id, 1)}
                  className="flex h-9 w-9 items-center justify-center border border-frost/15 text-frost/75 transition-colors hover:border-cyanx/50 hover:text-cyanx disabled:opacity-25"
                >
                  <Icon name="plus" className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] leading-relaxed text-frost/40">
        <span className="flex items-center gap-1.5">
          <Icon name="info" className="h-3.5 w-3.5 shrink-0 text-cyanx/60" />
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
        <span className="text-[11.5px] font-medium tracking-[0.14em] text-cyanx/75">观察虚拟细胞</span>
        <span className="text-[11.5px] text-frost/45">可自由探索</span>
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-frost/80 sm:text-sm">
        在启动模拟前，先看看虚拟细胞吧。拖拽细胞模型可以旋转视角，点击发光节点或下方按钮，可以查看细胞核、线粒体与细胞膜的说明。
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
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
              className="option-card flex flex-col items-center gap-1 px-2 py-2.5 text-center"
            >
              <span
                className="h-1.5 w-1.5 rounded-full transition-opacity"
                style={{ background: meta.color, opacity: active ? 1 : 0.55 }}
              />
              <span className="text-[12.5px] font-medium text-frost">{meta.label}</span>
              <span className="text-[10px] text-frost/40">{meta.en}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 border-l-2 border-cyanx/40 bg-ink/30 px-3 py-2.5">
        {info ? (
          <>
            <div className="flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-frost">{info.label}</span>
              <span className="text-[11px] text-frost/45">{info.tagline}</span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-frost/75">{info.description}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-frost/45">{info.inModel}</p>
          </>
        ) : (
          <p className="text-[12.5px] leading-relaxed text-frost/45">
            还没有选择细胞结构。你可以继续观察，也可以不查看任何说明，直接启动模拟分析。
          </p>
        )}
      </div>

      <div className="mt-4">
        <ConfirmBar
          hint="准备好后，CELL-01 将开始运行虚拟细胞模拟。"
          label="启动模拟分析"
          icon="scan-eye"
          loading={busy}
          onClick={() => void start()}
        />
      </div>
    </div>
  );
}
