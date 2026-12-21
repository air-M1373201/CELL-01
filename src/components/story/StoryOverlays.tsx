import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Icon } from '../ui/Icon';
import { HoloButton, Modal, Toggle } from '../ui/Holo';
import {
  GENERAL_CARDS,
  KNOWLEDGE_CARDS,
  KNOWLEDGE_MAP,
  RESEARCH_CARDS,
  getKnowledgeCategoryLabel,
  getKnowledgeSummary,
  getResearchArchiveSections,
  type KnowledgeCardDef,
} from '../../data/knowledge';
import type { ChapterDef, DirectionContent, GameSettings, KnowledgeId } from '../../game/types';

/* ───────────────────────── 知识卡示意图 ───────────────────────── */
function KnowledgeDiagram({ id }: { id: KnowledgeId }): JSX.Element {
  const common = 'w-full h-auto';
  const label = { fill: 'rgba(230,241,255,0.72)', fontSize: 10, fontFamily: 'Noto Sans SC, Microsoft YaHei, sans-serif' } as const;
  const tiny = { fill: 'rgba(0,217,255,0.75)', fontSize: 8, letterSpacing: '0.12em', fontFamily: 'Rajdhani, sans-serif' } as const;

  switch (id) {
    case 'k01':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="虚拟细胞示意：在计算模型中模拟细胞的部分生命活动">
          <defs>
            <radialGradient id="kd-k01-cell" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.02" />
            </radialGradient>
          </defs>
          <g opacity="0.3" stroke="rgba(0,217,255,0.35)" strokeWidth="0.6">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <line key={`v${i}`} x1={24 + i * 38} y1="12" x2={24 + i * 38} y2="136" />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <line key={`h${i}`} x1="14" y1={24 + i * 34} x2="306" y2={24 + i * 34} />
            ))}
          </g>
          <circle cx="92" cy="76" r="42" fill="url(#kd-k01-cell)" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" />
          <circle cx="92" cy="76" r="42" fill="none" stroke="rgba(0,217,255,0.4)" strokeWidth="1" strokeDasharray="4 6" className="animate-spin-slower" style={{ transformOrigin: '92px 76px' }} />
          <circle cx="92" cy="76" r="14" fill="rgba(157,123,255,0.28)" stroke="rgba(157,123,255,0.85)" strokeWidth="1.2" />
          <ellipse cx="62" cy="90" rx="8" ry="4" fill="rgba(255,180,84,0.32)" stroke="rgba(255,180,84,0.8)" strokeWidth="1" transform="rotate(-24 62 90)" />
          <ellipse cx="122" cy="60" rx="8" ry="4" fill="rgba(255,180,84,0.32)" stroke="rgba(255,180,84,0.8)" strokeWidth="1" transform="rotate(28 122 60)" />
          <line x1="140" y1="76" x2="176" y2="76" stroke="rgba(0,217,255,0.7)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <rect x="182" y="42" width="118" height="68" rx="6" fill="rgba(11,22,40,0.8)" stroke="rgba(157,123,255,0.6)" strokeWidth="1.2" />
          <text x="241" y="60" textAnchor="middle" {...tiny}>IN SILICO MODEL</text>
          <text x="241" y="78" textAnchor="middle" {...label} fill="rgba(230,241,255,0.9)">计算模型</text>
          <text x="241" y="94" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">模拟 · 预测</text>
          <text x="160" y="140" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">虚拟细胞 ≠ 真实细胞 · 结果仍需实验验证</text>
        </svg>
      );
    case 'k02':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="AI Agent 与虚拟细胞协作示意：理解任务、调用工具、分步执行">
          {[
            { x: 46, t1: '理解任务', t2: '目标与约束', icon: 'TASK' },
            { x: 160, t1: '调用工具', t2: '模型与数据', icon: 'TOOL' },
            { x: 274, t1: '分步执行', t2: '调整下一步', icon: 'STEP' },
          ].map((n, i) => (
            <g key={n.t1}>
              <rect x={n.x - 44} y="42" width="88" height="54" rx="6" fill={i === 1 ? 'rgba(0,217,255,0.14)' : 'rgba(11,22,40,0.8)'} stroke={i === 1 ? 'rgba(0,217,255,0.85)' : 'rgba(140,180,235,0.4)'} strokeWidth="1.2" />
              <text x={n.x} y="58" textAnchor="middle" {...tiny}>{n.icon}</text>
              <text x={n.x} y="74" textAnchor="middle" {...label} fill="rgba(230,241,255,0.9)">{n.t1}</text>
              <text x={n.x} y="88" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">{n.t2}</text>
            </g>
          ))}
          <line x1="90" y1="69" x2="116" y2="69" stroke="rgba(0,217,255,0.7)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <line x1="204" y1="69" x2="230" y2="69" stroke="rgba(0,217,255,0.7)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <path d="M 274 100 C 274 126, 160 132, 160 102" fill="none" stroke="rgba(157,123,255,0.65)" strokeWidth="1.2" strokeDasharray="4 5" className="animate-dash-flow" />
          <text x="160" y="22" textAnchor="middle" {...tiny}>AGENT × VIRTUAL CELL</text>
          <text x="160" y="142" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">自主程度受任务设计与权限设置约束</text>
        </svg>
      );
    case 'k03':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="数据不足时虚拟细胞的预测示意：已有数据、规律推断与不确定的预测">
          <line x1="30" y1="108" x2="296" y2="108" stroke="rgba(230,241,255,0.25)" strokeWidth="1" />
          <line x1="30" y1="108" x2="30" y2="26" stroke="rgba(230,241,255,0.25)" strokeWidth="1" />
          <path d="M 38 98 C 70 90, 96 76, 128 64" fill="none" stroke="rgba(0,217,255,0.9)" strokeWidth="1.8" />
          {[[46, 95], [68, 88], [90, 79], [112, 69], [128, 64]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill="rgba(157,123,255,0.9)" />
          ))}
          <path d="M 128 64 C 160 50, 192 44, 222 42" fill="none" stroke="rgba(0,217,255,0.65)" strokeWidth="1.6" strokeDasharray="5 5" className="animate-dash-flow" />
          <circle cx="256" cy="56" r="24" fill="rgba(255,180,84,0.08)" stroke="rgba(255,180,84,0.75)" strokeWidth="1.2" strokeDasharray="3 4" />
          <text x="256" y="63" textAnchor="middle" fill="rgba(255,180,84,0.95)" fontSize="18" fontFamily="Orbitron, sans-serif">?</text>
          <text x="40" y="26" {...tiny}>已有数据 → 规律推断 → 预测</text>
          <text x="38" y="134" {...label} fill="rgba(157,123,255,0.9)">● 已有数据</text>
          <text x="132" y="134" {...label} fill="rgba(0,217,255,0.85)">┅ 模型推断</text>
          <text x="218" y="134" {...label} fill="rgba(255,180,84,0.9)">? 不确定预测</text>
        </svg>
      );
    case 'k04':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="细胞相似性比较示意：两个细胞在部分指标上接近，但并非完全相同">
          <circle cx="78" cy="70" r="38" fill="rgba(0,217,255,0.10)" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" />
          <circle cx="126" cy="70" r="38" fill="rgba(157,123,255,0.10)" stroke="rgba(157,123,255,0.75)" strokeWidth="1.4" />
          <text x="54" y="74" textAnchor="middle" {...label}>细胞 A</text>
          <text x="150" y="74" textAnchor="middle" {...label}>细胞 B</text>
          <text x="102" y="58" textAnchor="middle" {...tiny}>≈</text>
          <text x="248" y="16" textAnchor="middle" {...tiny}>COMPARED METRICS</text>
          {[
            { y: 42, t: '基因表达' },
            { y: 72, t: '分子组成' },
            { y: 102, t: '功能状态' },
          ].map((d) => (
            <g key={d.t}>
              <rect x="196" y={d.y - 14} width="104" height="24" rx="4" fill="rgba(11,22,40,0.8)" stroke="rgba(140,180,235,0.4)" strokeWidth="1" />
              <text x="248" y={d.y + 2} textAnchor="middle" {...label} fill="rgba(230,241,255,0.8)">{d.t}</text>
            </g>
          ))}
          <text x="160" y="142" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">相似 ≠ 完全相同，不能直接证明行为一致</text>
        </svg>
      );
    case 'k05':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="AI 黑盒示意：输入与输出可见，中间计算过程难以完整解释">
          <rect x="108" y="30" width="104" height="76" rx="8" fill="rgba(11,22,40,0.9)" stroke="rgba(157,123,255,0.7)" strokeWidth="1.4" />
          <text x="160" y="82" textAnchor="middle" fill="rgba(157,123,255,0.9)" fontSize="30" fontFamily="Orbitron, sans-serif">?</text>
          <line x1="60" y1="58" x2="104" y2="58" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <line x1="60" y1="80" x2="104" y2="80" stroke="rgba(0,217,255,0.45)" strokeWidth="1.2" strokeDasharray="3 5" className="animate-dash-flow" />
          <line x1="216" y1="68" x2="258" y2="68" stroke="rgba(0,217,255,0.75)" strokeWidth="1.4" strokeDasharray="5 5" className="animate-dash-flow" />
          <rect x="18" y="46" width="42" height="24" rx="4" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.5)" />
          <text x="39" y="62" textAnchor="middle" {...label}>输入</text>
          <rect x="256" y="56" width="44" height="24" rx="4" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.5)" />
          <text x="278" y="72" textAnchor="middle" {...label}>输出</text>
          <text x="160" y="20" textAnchor="middle" {...tiny}>INPUT → ? ? ? → OUTPUT</text>
          <text x="160" y="138" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">能提供解释 ≠ 预测一定正确</text>
        </svg>
      );
    case 'k06':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="预测不等于事实示意：模型预测与真实观察存在偏差">
          <line x1="36" y1="118" x2="292" y2="118" stroke="rgba(230,241,255,0.28)" strokeWidth="1" />
          <line x1="36" y1="118" x2="36" y2="22" stroke="rgba(230,241,255,0.28)" strokeWidth="1" />
          <path d="M 42 104 C 90 96, 130 74, 174 58 C 214 44, 250 40, 286 36" fill="none" stroke="rgba(0,217,255,0.85)" strokeWidth="1.8" />
          {[
            [70, 97],
            [108, 84],
            [146, 68],
            [184, 56],
            [222, 44],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill="rgba(157,123,255,0.9)" />
          ))}
          <circle cx="250" cy="74" r="14" fill="rgba(255,180,84,0.14)" stroke="rgba(255,180,84,0.9)" strokeWidth="1.3" strokeDasharray="3 3" />
          <circle cx="250" cy="74" r="3.6" fill="#FFB454" />
          <line x1="250" y1="44" x2="250" y2="60" stroke="rgba(255,180,84,0.8)" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="254" y="100" {...label} fill="rgba(255,180,84,0.9)">偏差</text>
          <text x="44" y="20" {...tiny}>PREDICTION ≠ OBSERVATION</text>
          <text x="42" y="136" {...label} fill="rgba(0,217,255,0.85)">━ 模型预测</text>
          <text x="128" y="136" {...label} fill="rgba(157,123,255,0.9)">● 真实观察</text>
          <text x="232" y="136" {...label} fill="rgba(230,241,255,0.45)">仍需实验验证</text>
        </svg>
      );
    case 'k07':
      return (
        <svg viewBox="0 0 320 150" className={common} role="img" aria-label="AI 反馈与迭代示意：运行、反馈、调整、再运行的循环">
          <circle cx="160" cy="74" r="46" fill="none" stroke="rgba(0,217,255,0.4)" strokeWidth="1.2" strokeDasharray="6 6" className="animate-spin-slower" style={{ transformOrigin: '160px 74px' }} />
          <circle cx="160" cy="74" r="25" fill="rgba(0,217,255,0.1)" stroke="rgba(0,217,255,0.8)" strokeWidth="1.3" />
          <text x="160" y="78" textAnchor="middle" fill="rgba(0,217,255,0.92)" fontSize="11" fontFamily="Orbitron, sans-serif">CELL-01</text>
          {[
            { x: 160, y: 26, t: '运行' },
            { x: 206, y: 74, t: '反馈' },
            { x: 160, y: 122, t: '调整' },
            { x: 114, y: 74, t: '再运行' },
          ].map((n) => (
            <g key={n.t}>
              <circle cx={n.x} cy={n.y} r="4" fill="#00D9FF" />
              <text x={n.x} y={n.y - 9} textAnchor="middle" {...label}>{n.t}</text>
            </g>
          ))}
          <text x="20" y="22" {...tiny}>FEEDBACK LOOP</text>
          <text x="160" y="142" textAnchor="middle" {...label} fill="rgba(230,241,255,0.45)">记住一次错误 ≠ 已完成学习 · 仍需评估验证</text>
        </svg>
      );
    default:
      return <svg viewBox="0 0 320 150" className={common} />;
  }
}

/* ───────────────────────── 科研档案卡片正文（R01：预测依据 / 推理过程 / 局限与不确定性） ───────────────────────── */
function ResearchArchiveBody({
  card,
  direction,
}: {
  card: KnowledgeCardDef;
  direction: DirectionContent | null;
}): JSX.Element {
  const sections = getResearchArchiveSections(direction);
  return (
    <div data-knowledge-card={card.code} className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="hud-kicker text-violetx/90">RESEARCH ARCHIVE · {card.code}</span>
        <span className="chip chip-violet px-1.5 py-0 text-[10px]">科研档案 · 剧情证据</span>
      </div>
      <h3 className="mt-1 text-base font-semibold text-frost sm:text-lg">{card.title}</h3>
      <p className="mt-0.5 text-xs text-violetx/85">{card.tagline}</p>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-y border-violetx/25 bg-violetx/[0.06] px-2.5 py-2">
        <span className="min-w-0 text-[12.5px] font-medium text-frost/90">
          《{direction?.displayTitle ?? '初步预测研究报告'}》
        </span>
        <span className="text-[10.5px] tracking-[0.08em] text-frost/45">初步预测阶段 · 尚未人工审核 / 独立验证</span>
      </div>

      <div className="mt-3 space-y-2.5" data-research-sections="true">
        {sections.map((sec, index) => (
          <section
            key={sec.key}
            data-research-section={sec.key}
            className="border border-frost/10 border-l-2 border-l-violetx/60 bg-ink/35 px-3 py-2.5"
          >
            <div className="flex items-center gap-2">
              <Icon name={sec.icon} className="h-4 w-4 shrink-0 text-violetx" />
              <span className="hud-number text-[10px] text-frost/40">0{index + 1}</span>
              <h4 className="text-[13px] font-semibold tracking-wide text-frost">{sec.label}</h4>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-frost/80">{sec.text}</p>
          </section>
        ))}
      </div>

      <p className="mt-3 text-[12.5px] leading-relaxed text-frost/75">{card.summary}</p>
      <ul className="mt-2.5 space-y-1.5">
        {card.points.map((p) => (
          <li key={p} className="flex items-start gap-2 text-[12px] leading-relaxed text-frost/65">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violetx/80" />
            {p}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-start gap-1.5 border border-violetx/20 bg-violetx/[0.05] px-2.5 py-2 text-[11.5px] leading-relaxed text-frost/60">
        <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violetx/80" />
        本档案仅记录当前初步预测阶段的信息；专业人员审核与独立验证尚未完成，后续进展会随剧情另行更新。它属于剧情中的科研证据记录，不是额外的调研题目。
      </p>
    </div>
  );
}

/* ───────────────────────── 知识卡正文（科普箱、自动弹出与报告内入口共用） ───────────────────────── */
export function KnowledgeCardBody({
  card,
  direction = null,
}: {
  card: KnowledgeCardDef;
  direction?: DirectionContent | null;
}): JSX.Element {
  if (card.category === 'research') {
    return <ResearchArchiveBody card={card} direction={direction} />;
  }
  const summary = getKnowledgeSummary(card, direction?.id ?? null);
  return (
    <div data-knowledge-card={card.code} className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="hud-kicker">KNOWLEDGE CARD · {card.code}</span>
        <span className="chip px-1.5 py-0 text-[10px]">通用科普</span>
      </div>
      <h3 className="mt-1 text-base font-semibold text-frost sm:text-lg">{card.title}</h3>
      <p className="mt-0.5 text-xs text-cyanx/80">{card.tagline}</p>
      <div className="mt-2.5 border border-cyanx/15 bg-ink/60 px-2 py-2">
        <KnowledgeDiagram id={card.illustration ?? card.id} />
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-frost/85">{summary}</p>
      <ul className="mt-2.5 space-y-1.5">
        {card.points.map((p) => (
          <li key={p} className="flex items-start gap-2 text-[12px] leading-relaxed text-frost/70">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyanx/80" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────── 科普箱（常驻入口 · 随时查阅已解锁的科普卡片与科研档案） ───────────────────────── */
export function ScienceBoxModal({
  open,
  onClose,
  focusId,
  unlockedIds,
  direction = null,
}: {
  open: boolean;
  onClose: () => void;
  focusId: KnowledgeId | null;
  unlockedIds: KnowledgeId[];
  direction?: DirectionContent | null;
}): JSX.Element {
  const [activeId, setActiveId] = useState<KnowledgeId>('k01');
  const unlockedSet = new Set(unlockedIds);
  const unlockedCount = KNOWLEDGE_CARDS.filter((k) => unlockedSet.has(k.id)).length;

  useEffect(() => {
    if (!open) return;
    if (focusId) {
      setActiveId(focusId);
      return;
    }
    const firstUnlocked = KNOWLEDGE_CARDS.find((k) => unlockedSet.has(k.id));
    setActiveId(firstUnlocked ? firstUnlocked.id : 'k01');
  }, [open, focusId]);

  const card = KNOWLEDGE_MAP[activeId] ?? KNOWLEDGE_CARDS[0];
  const activeUnlocked = unlockedSet.has(card.id);
  const groups: { category: 'general' | 'research'; cards: KnowledgeCardDef[] }[] = [
    { category: 'general', cards: GENERAL_CARDS },
    { category: 'research', cards: RESEARCH_CARDS },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="科普箱"
      kicker={`SCIENCE BOX // 研究间隙随时查阅 · 已解锁 ${unlockedCount}/${KNOWLEDGE_CARDS.length} 张`}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[11.5px] leading-relaxed text-frost/45">
            查阅科普箱不会影响当前剧情、题目选择或研究进度。未解锁的卡片会在主线剧情中自然出现。
          </span>
          <HoloButton
            variant="primary"
            icon="check"
            onClick={onClose}
            data-testid="science-box-close"
            className="w-full shrink-0 whitespace-nowrap sm:w-auto"
          >
            关闭，返回当前研究
          </HoloButton>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[228px_minmax(0,1fr)]">
        <div className="scroll-thin flex gap-2 overflow-x-auto pb-1 sm:flex-col sm:gap-3 sm:overflow-visible sm:pb-0">
          {groups.map(({ category, cards }) => {
            const unlockedInGroup = cards.filter((k) => unlockedSet.has(k.id)).length;
            return (
              <div
                key={category}
                data-science-box-group={category}
                className="flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-stretch sm:gap-1.5"
              >
                <div className="flex shrink-0 items-center gap-1.5 px-0.5 text-[10.5px] tracking-[0.12em] text-frost/45">
                  <span
                    className={`h-1 w-1 shrink-0 rounded-full ${category === 'research' ? 'bg-violetx' : 'bg-cyanx'}`}
                  />
                  <span className="whitespace-nowrap">{getKnowledgeCategoryLabel(category)}</span>
                  <span className="hud-number text-[10px] text-frost/30">
                    {unlockedInGroup}/{cards.length}
                  </span>
                </div>
                {cards.map((k) => {
                  const unlocked = unlockedSet.has(k.id);
                  const active = k.id === activeId && unlocked;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      aria-pressed={active}
                      data-selected={active}
                      data-knowledge-tab={k.code}
                      data-locked={!unlocked || undefined}
                      onClick={() => setActiveId(k.id)}
                      className="option-card w-auto min-w-[152px] shrink-0 px-2.5 py-2 text-left sm:w-full sm:min-w-0"
                    >
                      <span className="flex items-center justify-between gap-1.5">
                        <span className={`hud-number text-[10px] ${active ? 'text-cyanx' : 'text-frost/40'}`}>
                          {k.code}
                        </span>
                        {unlocked ? (
                          <span className={`text-[10px] ${active ? 'text-cyanx/80' : 'text-frost/40'}`}>已解锁</span>
                        ) : (
                          <Icon name="lock" className="h-3 w-3 text-frost/35" />
                        )}
                      </span>
                      {unlocked ? (
                        <>
                          <span
                            className={`mt-0.5 block text-[12.5px] font-medium leading-snug ${
                              active ? 'text-cyanx' : 'text-frost/90'
                            }`}
                          >
                            {k.title}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] leading-snug text-frost/50">{k.tagline}</span>
                        </>
                      ) : (
                        <>
                          <span className="mt-0.5 block text-[12.5px] font-medium leading-snug text-frost/40">
                            ？？？ 尚未解锁
                          </span>
                          <span className="mt-0.5 block text-[10.5px] leading-snug text-frost/30">
                            继续主线剧情即可解锁
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="min-w-0 border border-cyanx/20 bg-ink/45 p-3 sm:p-4" data-science-box-content="true">
          {activeUnlocked ? (
            <KnowledgeCardBody card={card} direction={direction} />
          ) : (
            <div
              data-science-box-locked={card.code}
              className="flex min-h-[240px] flex-col items-center justify-center px-4 py-8 text-center"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-frost/15 bg-frost/[0.04] text-frost/45">
                <Icon name="lock" className="h-5 w-5" />
              </div>
              <div className="hud-kicker mt-3 text-frost/45">LOCKED · {card.code}</div>
              <p className="mt-1.5 text-sm font-medium text-frost/75">这张卡片尚未解锁</p>
              <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-frost/45">
                它会在主线剧情推进时自然弹出；阅读并收起后自动收入科普箱。这里不会提前展示未解锁卡片的正文。
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ───────────────────────── 科普卡片弹窗（剧情自动弹出 / 报告条目旁入口；仅正常关闭，无跳过） ───────────────────────── */
export function KnowledgeAutoCard({
  cardId,
  onContinue,
  continuing = false,
  mode = 'auto',
  direction = null,
}: {
  cardId: KnowledgeId | null;
  onContinue: () => void;
  continuing?: boolean;
  mode?: 'auto' | 'report';
  direction?: DirectionContent | null;
}): JSX.Element {
  const card = cardId ? KNOWLEDGE_MAP[cardId] : null;
  const isReport = mode === 'report';
  const isResearch = card?.category === 'research';

  return (
    <Modal
      open={Boolean(card)}
      onClose={onContinue}
      hideClose
      size="md"
      kicker={
        isReport
          ? 'SCIENCE BOX // 报告辅助阅读 · 关闭后返回报告'
          : isResearch
            ? 'SCIENCE BOX // 研究档案卡片 · 读后自动收入科普箱'
            : 'SCIENCE BOX // 科普卡片 · 读后自动收入科普箱'
      }
      title={card ? `${card.code} · ${card.title}` : '科普卡片'}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[11.5px] leading-relaxed text-frost/45">
            {isReport
              ? '完整研究报告已保留在下方。阅读完成后点击按钮，返回报告；卡片会自动收入科普箱。'
              : '剧情已暂停。关闭卡片后，它会自动收入科普箱，可在研究间隙随时重新查看。'}
          </span>
          <HoloButton
            variant="primary"
            icon="arrow-right"
            loading={continuing}
            onClick={onContinue}
            data-testid="knowledge-auto-continue"
            className="w-full shrink-0 whitespace-nowrap sm:w-auto"
          >
            {isReport ? '关闭并返回报告' : '收起并继续研究'}
          </HoloButton>
        </div>
      }
    >
      {card && (
        <div data-knowledge-auto={card.code}>
          <KnowledgeCardBody card={card} direction={direction} />
        </div>
      )}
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
          label="对话逐段呈现"
          description="多段对话会按段落快速依次淡入，无需逐句点击；关闭后全部对话一次性直接显示。"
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
  onOpenScienceBox,
  onExit,
}: {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onOpenScienceBox: () => void;
  onExit: () => void;
}): JSX.Element {
  return (
    <Modal open={open} onClose={onClose} size="sm" title="菜单">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenScienceBox();
          }}
          className="option-card flex w-full items-center justify-between gap-3"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon name="book-open" className="h-4 w-4 shrink-0 text-cyanx" />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-frost">科普箱</span>
              <span className="mt-0.5 block text-xs leading-snug text-frost/50">
                重看已解锁的科普卡片与科研档案，不影响当前研究进度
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
            label="对话逐段呈现"
            description="多段对话按段落快速依次淡入，无需逐句点击；关闭后一次性直接显示。"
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
