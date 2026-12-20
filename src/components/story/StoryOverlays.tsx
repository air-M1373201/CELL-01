import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Icon } from '../ui/Icon';
import { HoloButton, Modal, Toggle } from '../ui/Holo';
import { KNOWLEDGE_CARDS, KNOWLEDGE_MAP } from '../../data/knowledge';
import type { ChapterDef, GameSettings, KnowledgeId } from '../../game/types';

/* ───────────────────────── 知识卡示意图 ───────────────────────── */
function KnowledgeDiagram({ id }: { id: KnowledgeId }): JSX.Element {
  const common = 'w-full h-auto';
  const label = { fill: 'rgba(230,241,255,0.72)', fontSize: 10, fontFamily: 'Noto Sans SC, Microsoft YaHei, sans-serif' } as const;
  const tiny = { fill: 'rgba(0,217,255,0.75)', fontSize: 8, letterSpacing: '0.12em', fontFamily: 'Rajdhani, sans-serif' } as const;

  switch (id) {
    case 'virtual_cell':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="虚拟细胞示意：计算模型中模拟的细胞结构">
          <defs>
            <radialGradient id="kd-cell" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.02" />
            </radialGradient>
          </defs>
          <g opacity="0.35" stroke="rgba(0,217,255,0.35)" strokeWidth="0.6">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <line key={`v${i}`} x1={40 + i * 32} y1="10" x2={40 + i * 32} y2="140" />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <line key={`h${i}`} x1="20" y1={22 + i * 34} x2="300" y2={22 + i * 34} />
            ))}
          </g>
          <circle cx="160" cy="75" r="52" fill="url(#kd-cell)" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" />
          <circle cx="160" cy="75" r="52" fill="none" stroke="rgba(0,217,255,0.4)" strokeWidth="1" strokeDasharray="4 6" className="animate-spin-slower" style={{ transformOrigin: '160px 75px' }} />
          <circle cx="160" cy="75" r="17" fill="rgba(157,123,255,0.28)" stroke="rgba(157,123,255,0.85)" strokeWidth="1.2" />
          <circle cx="155" cy="71" r="4" fill="rgba(157,123,255,0.6)" />
          <ellipse cx="122" cy="92" rx="9" ry="4.5" fill="rgba(255,180,84,0.32)" stroke="rgba(255,180,84,0.8)" strokeWidth="1" transform="rotate(-24 122 92)" />
          <ellipse cx="198" cy="58" rx="9" ry="4.5" fill="rgba(255,180,84,0.32)" stroke="rgba(255,180,84,0.8)" strokeWidth="1" transform="rotate(28 198 58)" />
          <circle cx="190" cy="102" r="2.2" fill="rgba(0,217,255,0.8)" />
          <circle cx="132" cy="52" r="1.8" fill="rgba(0,217,255,0.7)" />
          <text x="228" y="40" {...tiny}>IN SILICO MODEL</text>
          <text x="228" y="118" {...label}>计算模型</text>
          <text x="228" y="132" {...label} fill="rgba(230,241,255,0.45)">≠ 真实细胞</text>
        </svg>
      );
    case 'ai_agent':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="AI Agent 示意：接收信息、分析判断、给出建议或执行">
          {[
            { x: 50, title: '接收信息', icon: 'IN' },
            { x: 160, title: '分析判断', icon: 'AI' },
            { x: 270, title: '建议 / 执行', icon: 'OUT' },
          ].map((n, i) => (
            <g key={n.title}>
              <rect x={n.x - 36} y="48" width="72" height="46" rx="6" fill={i === 1 ? 'rgba(0,217,255,0.14)' : 'rgba(11,22,40,0.8)'} stroke={i === 1 ? 'rgba(0,217,255,0.85)' : 'rgba(140,180,235,0.4)'} strokeWidth="1.2" />
              <text x={n.x} y="67" textAnchor="middle" {...tiny}>{n.icon}</text>
              <text x={n.x} y="82" textAnchor="middle" {...label}>{n.title}</text>
            </g>
          ))}
          <line x1="88" y1="71" x2="122" y2="71" stroke="rgba(0,217,255,0.7)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <line x1="198" y1="71" x2="232" y2="71" stroke="rgba(0,217,255,0.7)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <path d="M 270 96 C 270 126, 160 132, 160 100" fill="none" stroke="rgba(157,123,255,0.65)" strokeWidth="1.2" strokeDasharray="4 5" className="animate-dash-flow" />
          <text x="160" y="24" textAnchor="middle" {...tiny}>SENSE → REASON → ACT</text>
          <text x="160" y="143" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">能力来自模型与规则，不是真实的意识</text>
        </svg>
      );
    case 'black_box':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="AI 黑盒示意：输入与输出可见，中间推理过程不透明">
          <rect x="108" y="34" width="104" height="76" rx="8" fill="rgba(11,22,40,0.9)" stroke="rgba(157,123,255,0.7)" strokeWidth="1.4" />
          <text x="160" y="84" textAnchor="middle" fill="rgba(157,123,255,0.9)" fontSize="30" fontFamily="Orbitron, sans-serif">?</text>
          <line x1="48" y1="62" x2="104" y2="62" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <line x1="48" y1="84" x2="104" y2="84" stroke="rgba(0,217,255,0.45)" strokeWidth="1.2" strokeDasharray="3 5" className="animate-dash-flow" />
          <line x1="216" y1="72" x2="270" y2="72" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <rect x="18" y="48" width="36" height="24" rx="4" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.5)" />
          <text x="36" y="64" textAnchor="middle" {...label}>输入</text>
          <rect x="266" y="60" width="40" height="24" rx="4" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.5)" />
          <text x="286" y="76" textAnchor="middle" {...label}>输出</text>
          <text x="160" y="132" textAnchor="middle" {...tiny}>INPUT → ? ? ? → OUTPUT</text>
        </svg>
      );
    case 'prediction_error':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="预测偏差示意：模型曲线与部分真实验证点偏离">
          <line x1="36" y1="122" x2="292" y2="122" stroke="rgba(230,241,255,0.28)" strokeWidth="1" />
          <line x1="36" y1="122" x2="36" y2="18" stroke="rgba(230,241,255,0.28)" strokeWidth="1" />
          <path d="M 42 108 C 90 100, 130 78, 174 62 C 214 48, 250 44, 286 40" fill="none" stroke="rgba(0,217,255,0.85)" strokeWidth="1.8" />
          {[
            [70, 101],
            [108, 88],
            [146, 72],
            [184, 60],
            [222, 48],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill="rgba(157,123,255,0.9)" />
          ))}
          <circle cx="250" cy="76" r="14" fill="rgba(255,180,84,0.14)" stroke="rgba(255,180,84,0.9)" strokeWidth="1.3" strokeDasharray="3 3" />
          <circle cx="250" cy="76" r="3.6" fill="#FFB454" />
          <line x1="250" y1="46" x2="250" y2="62" stroke="rgba(255,180,84,0.8)" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="252" y="98" {...label} fill="rgba(255,180,84,0.9)">偏差</text>
          <text x="44" y="20" {...tiny}>MODEL CURVE</text>
          <text x="232" y="18" {...label} fill="rgba(157,123,255,0.85)">● 真实验证点</text>
          <text x="44" y="140" {...label} fill="rgba(230,241,255,0.45)">数据、假设与现实之间总有差距</text>
        </svg>
      );
    case 'human_verification':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="人工验证示意：人工审核、独立验证、真实实验">
          {[
            { x: 54, t1: '人工审核', t2: '检查逻辑与依据', c: '#00D9FF' },
            { x: 160, t1: '独立验证', t2: '不同方法再检验', c: '#9D7BFF' },
            { x: 266, t1: '真实实验', t2: '现实世界确认', c: '#FFB454' },
          ].map((s, i) => (
            <g key={s.t1}>
              <circle cx={s.x} cy="56" r="20" fill="rgba(11,22,40,0.8)" stroke={s.c} strokeOpacity="0.8" strokeWidth="1.3" />
              <text x={s.x} y="61" textAnchor="middle" fill={s.c} fontSize="13" fontFamily="Orbitron, sans-serif">{i + 1}</text>
              <text x={s.x} y="98" textAnchor="middle" {...label} fill="rgba(230,241,255,0.88)">{s.t1}</text>
              <text x={s.x} y="113" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">{s.t2}</text>
            </g>
          ))}
          <line x1="76" y1="56" x2="136" y2="56" stroke="rgba(0,217,255,0.6)" strokeWidth="1.3" strokeDasharray="5 5" className="animate-dash-flow" />
          <line x1="182" y1="56" x2="242" y2="56" stroke="rgba(0,217,255,0.6)" strokeWidth="1.3" strokeDasharray="5 5" className="animate-dash-flow" />
          <text x="160" y="24" textAnchor="middle" {...tiny}>AI GIVES CLUES · HUMANS VERIFY</text>
          <text x="160" y="140" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">AI 给线索，验证确认真实性</text>
        </svg>
      );
    case 'autonomous_iteration':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="自主迭代示意：运行、反馈、调整、再运行的循环">
          <circle cx="160" cy="76" r="48" fill="none" stroke="rgba(0,217,255,0.4)" strokeWidth="1.2" strokeDasharray="6 6" className="animate-spin-slower" style={{ transformOrigin: '160px 76px' }} />
          <circle cx="160" cy="76" r="26" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.8)" strokeWidth="1.3" />
          <text x="160" y="80" textAnchor="middle" fill="rgba(0,217,255,0.92)" fontSize="12" fontFamily="Orbitron, sans-serif">CELL-01</text>
          {[
            { x: 160, y: 28, t: '运行' },
            { x: 208, y: 76, t: '反馈' },
            { x: 160, y: 124, t: '调整' },
            { x: 112, y: 76, t: '再运行' },
          ].map((n) => (
            <g key={n.t}>
              <circle cx={n.x} cy={n.y} r="4" fill="#00D9FF" />
              <text x={n.x} y={n.y - 9} textAnchor="middle" {...label}>{n.t}</text>
            </g>
          ))}
          <text x="34" y="24" {...tiny}>ITERATION LOOP</text>
          <text x="286" y="140" textAnchor="end" {...label} fill="rgba(230,241,255,0.45)">自主程度越高，越需要权限与监督</text>
        </svg>
      );
    default:
      return <svg viewBox="0 0 320 150" className={common} />;
  }
}

/* ───────────────────────── 知识库弹窗 ───────────────────────── */
export function KnowledgeModal({
  open,
  onClose,
  focusId,
}: {
  open: boolean;
  onClose: () => void;
  focusId: KnowledgeId | null;
}): JSX.Element {
  const [activeId, setActiveId] = useState<KnowledgeId>('virtual_cell');

  useEffect(() => {
    if (open) setActiveId(focusId ?? 'virtual_cell');
  }, [open, focusId]);

  const card = KNOWLEDGE_MAP[activeId] ?? KNOWLEDGE_CARDS[0];

  return (
    <Modal open={open} onClose={onClose} size="lg" title="科普知识卡" kicker="KNOWLEDGE CARDS // 边体验边了解">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[210px_minmax(0,1fr)]">
        <div className="scroll-thin flex gap-1.5 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:pb-0">
          {KNOWLEDGE_CARDS.map((k) => {
            const active = k.id === activeId;
            return (
              <button
                key={k.id}
                type="button"
                aria-pressed={active}
                data-selected={active}
                onClick={() => setActiveId(k.id)}
                className="option-card w-auto min-w-[168px] shrink-0 px-2.5 py-2 sm:w-full sm:min-w-0"
              >
                <span className={`block text-[12.5px] font-medium leading-snug ${active ? 'text-cyanx' : 'text-frost/90'}`}>
                  {k.title}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-snug text-frost/50">{k.tagline}</span>
              </button>
            );
          })}
        </div>

        <div className="min-w-0 border border-cyanx/20 bg-ink/45 p-3 sm:p-4">
          <div className="hud-kicker">CARD · {card.id.toUpperCase()}</div>
          <h3 className="mt-1 text-base font-semibold text-frost sm:text-lg">{card.title}</h3>
          <p className="mt-0.5 text-xs text-cyanx/80">{card.tagline}</p>
          <div className="mt-2.5 border border-cyanx/15 bg-ink/60 px-2 py-2">
            <KnowledgeDiagram id={card.id} />
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-frost/85">{card.summary}</p>
          <ul className="mt-2.5 space-y-1.5">
            {card.points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[12px] leading-relaxed text-frost/70">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyanx/80" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}

/* ───────────────────────── 设置弹窗 ───────────────────────── */
export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
}): JSX.Element {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="显示与音效"
      kicker="SETTINGS // 本机设置"
      footer={
        <div className="flex justify-end">
          <HoloButton variant="primary" icon="check" onClick={onClose}>
            完成
          </HoloButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="border-b border-frost/10 pb-4">
          <Toggle
            checked={settings.sound}
            onChange={(v) => onChange({ sound: v })}
            label="音效与提示音"
            description="操作、确认与警报的合成提示音；不包含任何背景音乐。"
          />
        </div>
        <div className="border-b border-frost/10 pb-4">
          <Toggle
            checked={settings.reducedMotion}
            onChange={(v) => onChange({ reducedMotion: v })}
            label="减少动态效果"
            description="降低粒子、旋转、扫描与转场动画的强度，保留必要的状态变化。"
          />
        </div>
        <Toggle
          checked={settings.typewriter}
          onChange={(v) => onChange({ typewriter: v })}
          label="打字机文字效果"
          description="对话逐字显示，点击可立即显示全文；关闭后对话直接完整显示。"
        />
        <p className="flex items-start gap-1.5 border border-frost/10 bg-ink/40 px-2.5 py-2 text-[11px] leading-relaxed text-frost/50">
          <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyanx/70" />
          以上设置只保存在本机浏览器，可随时修改，不影响已保存的体验进度。
        </p>
      </div>
    </Modal>
  );
}

/* ───────────────────────── 剧情内二级菜单 ───────────────────────── */
export function StoryMenu({
  open,
  onClose,
  settings,
  onChange,
  onOpenKnowledge,
  onExit,
}: {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onOpenKnowledge: () => void;
  onExit: () => void;
}): JSX.Element {
  return (
    <Modal open={open} onClose={onClose} size="sm" title="菜单">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenKnowledge();
          }}
          className="option-card flex w-full items-center justify-between gap-3"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon name="book-open" className="h-4 w-4 shrink-0 text-cyanx" />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-frost">科普知识卡</span>
              <span className="mt-0.5 block text-xs leading-snug text-frost/50">
                回顾虚拟细胞、AI Agent 与验证相关的小知识
              </span>
            </span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-frost/40" />
        </button>

        <div className="space-y-4 border-t border-frost/10 pt-4">
          <Toggle
            checked={settings.sound}
            onChange={(v) => onChange({ sound: v })}
            label="音效与提示音"
            description="操作、确认与警报的合成提示音，不含背景音乐。"
          />
          <Toggle
            checked={settings.reducedMotion}
            onChange={(v) => onChange({ reducedMotion: v })}
            label="减少动态效果"
            description="降低粒子、旋转、转场与扫描动画的强度。"
          />
          <Toggle
            checked={settings.typewriter}
            onChange={(v) => onChange({ typewriter: v })}
            label="打字机文字效果"
            description="对话逐字显示，点击可立即显示全文；关闭后直接完整显示。"
          />
        </div>

        <div className="border-t border-frost/10 pt-4">
          <HoloButton
            variant="ghost"
            icon="log-out"
            className="w-full"
            onClick={() => {
              onClose();
              onExit();
            }}
          >
            保存并返回封面
          </HoloButton>
        </div>

        <p className="text-[11px] leading-relaxed text-frost/40">
          设置只保存在本机浏览器；你的作答进度会自动保存，可随时从这里继续。
        </p>
      </div>
    </Modal>
  );
}

/* ───────────────────────── 退出确认 ───────────────────────── */
export function ExitConfirm({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}): JSX.Element {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="保存并返回封面？"
      kicker="SESSION PAUSED // 进度自动保存"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <HoloButton variant="ghost" onClick={onClose}>
            继续体验
          </HoloButton>
          <HoloButton variant="primary" icon="home" onClick={onConfirm}>
            保存并返回封面
          </HoloButton>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-frost/85">
        你的作答进度已自动保存在本机浏览器中。下次打开封面，点击「继续上次任务」即可从这里继续。
      </p>
      <p className="mt-2 text-xs leading-relaxed text-frost/50">
        继续时将回到当前环节的开头；已经确认提交的选择不会丢失。
      </p>
    </Modal>
  );
}

/* ───────────────────────── 章节引入过场 ───────────────────────── */
export function ChapterIntro({
  chapter,
  reducedMotion,
  onDone,
}: {
  chapter: ChapterDef;
  reducedMotion: boolean;
  onDone: () => void;
}): JSX.Element {
  useEffect(() => {
    const timer = window.setTimeout(onDone, reducedMotion ? 600 : 1900);
    const onKey = () => onDone();
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone, reducedMotion]);

  const duration = reducedMotion ? 0 : 0.35;

  return (
    <motion.div
      role="presentation"
      onClick={onDone}
      className="fixed inset-0 z-[85] flex cursor-pointer items-center justify-center bg-ink/92 px-5 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration }}
    >
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-25" />
      <motion.div
        className="relative w-full max-w-xl text-center"
        initial={{ opacity: 0, y: reducedMotion ? 0 : 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reducedMotion ? 0 : -10 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
      >
        {chapter.number != null && (
          <div className="font-display text-[64px] font-bold leading-none tracking-[0.12em] text-cyanx/20 sm:text-[96px]">
            {String(chapter.number).padStart(2, '0')}
          </div>
        )}
        <div className="mx-auto mt-2 h-px w-32 bg-gradient-to-r from-transparent via-cyanx/70 to-transparent sm:w-48" />
        <div className="hud-kicker mt-6 text-[11px] tracking-[0.32em]">{chapter.code}</div>
        <h2 className="font-display mt-2 text-2xl font-bold tracking-[0.1em] text-frost sm:text-4xl">
          {chapter.title}
        </h2>
        <p className="mt-3 text-sm text-frost/65 sm:text-base">{chapter.subtitle}</p>
        <p className="mt-8 text-[11px] tracking-[0.14em] text-frost/35">点击任意位置继续</p>
      </motion.div>
    </motion.div>
  );
}
