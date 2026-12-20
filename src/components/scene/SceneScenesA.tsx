import { useId } from 'react';
import { motion } from 'framer-motion';
import { CELL01Core } from '../cell/CELL01Core';
import { VirtualCell } from '../cell/VirtualCell';
import { Icon } from '../ui/Icon';
import { HoloPanel } from '../ui/Holo';
import {
  COLLAB_META,
  getInitialPermissions,
  permissionCount,
  permissionSummary,
  permissionsEqual,
} from '../../game/branching';
import {
  PERMISSION_DEFS,
  PROTOCOL_OPTIONS,
  UPGRADE_AREAS,
} from '../../data/questions';
import { DIRECTIONS, DIRECTION_ORDER, DIRECTION_OPTION_MAP } from '../../data/directions';
import { ORGANELLE_INFO } from '../../data/organelles';
import { useGameStore } from '../../game/store';
import type { CollaborationModeId, DirectionId, PermissionSet } from '../../game/types';
import type { SceneProps } from './sceneTypes';
import { pathAnimate, pathInitial } from './sceneTypes';

const DIRECTION_ICONS: Record<DirectionId, string> = {
  disease: 'dna',
  drug: 'pill',
  personalized: 'fingerprint',
  basic: 'microscope',
};

function useReduced(): boolean {
  return useGameStore((s) => s.settings.reducedMotion);
}

/* ───────────────────────── 序章：接入舱 ───────────────────────── */
export function CoreScene({ node }: SceneProps): JSX.Element {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden px-4 pt-7">
      <div className="relative flex aspect-square h-[86%] max-h-[400px] max-w-[92%] items-center justify-center">
        <CELL01Core state={node.cellState} />
      </div>
      <div className="pointer-events-none absolute left-3 top-10 hidden flex-col gap-2 md:flex">
        {[
          { icon: 'dna', label: '虚拟细胞模型', value: '已接入' },
          { icon: 'cpu', label: 'AI Agent', value: '待命中' },
          { icon: 'shield', label: '科研协作协议', value: '待签署' },
        ].map((item) => (
          <div key={item.label} className="holo-panel flex items-center gap-2.5 px-3 py-2">
            <Icon name={item.icon} className="h-4 w-4 text-cyanx" />
            <div>
              <div className="text-[11px] text-frost/60">{item.label}</div>
              <div className="hud-number text-xs text-cyanx">{item.value}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
        <span className="chip">全息接入舱 · 等待建立连接</span>
      </div>
      <div className="pointer-events-none absolute bottom-4 right-4 hidden font-hud text-[10px] tracking-[0.3em] text-frost/35 sm:block">
        HOLO-LINK // STANDBY
      </div>
    </div>
  );
}

/* ───────────────────────── 四封合作邀请 ───────────────────────── */
export function InvitationsScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  let selectedDirection: DirectionId | null = null;
  let randomPending = false;
  if (isFeedback) {
    selectedDirection = ctx.direction?.id ?? ctx.branch.directionId ?? null;
  } else if (preview.selectedOptionId === 'E') {
    randomPending = true;
  } else if (preview.selectedOptionId) {
    selectedDirection = DIRECTION_OPTION_MAP[preview.selectedOptionId] ?? null;
  } else if (preview.directionId) {
    selectedDirection = preview.directionId;
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="message-square" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">INCOMING INVITATIONS // 合作邀请</span>
        </div>
        {randomPending ? (
          <span className="chip chip-violet">
            <Icon name="shuffle" className="h-3 w-3" /> 待系统随机分配
          </span>
        ) : isFeedback && ctx.direction ? (
          <span className="chip">
            <Icon name="check" className="h-3 w-3" /> {ctx.direction.programName}
          </span>
        ) : (
          <span className="chip">4 个方向 · 等价流程</span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-3">
        {DIRECTION_ORDER.map((id, index) => {
          const d = DIRECTIONS[id];
          const active = selectedDirection === id;
          const dimmed = isFeedback && !active;
          return (
            <motion.div
              key={id}
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: dimmed ? 0.42 : 1, y: 0 }}
              transition={{ duration: 0.35, delay: reduced ? 0 : index * 0.08 }}
              className={`relative flex min-h-0 flex-col justify-between overflow-hidden border px-2.5 py-2 transition-all sm:px-3.5 sm:py-3 ${
                active
                  ? 'border-cyanx/80 bg-cyanx/[0.1] shadow-[0_0_26px_rgba(0,217,255,0.22)]'
                  : 'border-cyanx/15 bg-abyss/60'
              }`}
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{ background: active ? 'linear-gradient(90deg, transparent, #7FEAFF, transparent)' : 'rgba(0,217,255,0.2)' }}
              />
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center border sm:h-8 sm:w-8 ${
                      active ? 'border-cyanx/70 bg-cyanx/15 text-cyanx' : 'border-frost/15 bg-frost/[0.03] text-frost/70'
                    }`}
                  >
                    <Icon name={DIRECTION_ICONS[id]} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-[10px] tracking-[0.2em] text-frost/40">INV-0{index + 1}</div>
                    <div className="truncate text-sm font-semibold text-frost sm:text-[15px]">{d.title}</div>
                  </div>
                </div>
                {active && (
                  <span className="chip shrink-0 px-1.5 py-0 text-[10px]">{isFeedback ? '已选定' : '当前选择'}</span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-frost/60 sm:text-xs">{d.invitation}</p>
              {active && (
                <motion.div
                  layoutId="inv-scan"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
                  style={{ background: 'linear-gradient(90deg, transparent, #00D9FF, transparent)' }}
                />
              )}
            </motion.div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-frost/55">
        {isFeedback && ctx.direction ? (
          <span className="flex items-center gap-1.5 truncate">
            <Icon name="dna" className="h-3.5 w-3.5 shrink-0 text-cyanx" />
            <span className="truncate">
              当前模拟系统：{ctx.direction.modelSystem}
              {ctx.directionAssignedBySystem ? '（系统随机分配）' : ''}
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5">
            <Icon name="info" className="h-3.5 w-3.5 text-cyanx" />
            无论选择哪个方向，验证流程与后续题目完全相同。
          </span>
        )}
        <span className="hidden shrink-0 font-hud tracking-[0.2em] text-frost/30 sm:inline">TASK-HALL</span>
      </div>
    </div>
  );
}

/* ───────────────────────── 系统升级计划 ───────────────────────── */
export function UpgradeScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const allocation: Record<string, number> = isFeedback
    ? ((ctx.answers.Q02?.answerData.allocation as Record<string, number> | undefined) ?? {})
    : (preview.allocation ?? {});
  const total = UPGRADE_AREAS.reduce((sum, a) => sum + (allocation[a.id] ?? 0), 0);
  const max = Math.max(0, ...UPGRADE_AREAS.map((a) => allocation[a.id] ?? 0));

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex items-center gap-2">
          <Icon name="sliders-horizontal" className="h-4 w-4 shrink-0 text-cyanx" />
          <span className="hud-kicker whitespace-nowrap text-[10px] tracking-[0.08em] sm:text-[11px] sm:tracking-[0.24em]">
            SYSTEM UPGRADE // 能力升级分配
          </span>
        </div>
        <span className={`chip shrink-0 ${total === 6 ? '' : 'chip-amber'}`}>
          已分配 <span className="hud-number">{total}</span> / 6 点
        </span>
      </div>

      <div className="holo-panel relative flex min-h-0 flex-1 items-stretch gap-1 px-2 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-cyanx/50 to-transparent" />
        {UPGRADE_AREAS.map((area) => {
          const points = allocation[area.id] ?? 0;
          const isTop = max > 0 && points === max;
          const heightPct = points === 0 ? 4 : 16 + (points / 6) * 84;
          return (
            <div key={area.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <div className="flex items-center gap-1">
                <span className={`hud-number text-base leading-none sm:text-lg ${isTop ? 'text-cyanx' : 'text-frost/85'}`}>
                  {points}
                </span>
                {isTop && <span className="hidden text-[10px] text-cyanx/90 sm:inline">优先</span>}
              </div>
              <div className="relative w-full flex-1 overflow-hidden border border-cyanx/10 bg-ink/50">
                <div className="pointer-events-none absolute inset-0 grid-overlay opacity-40" />
                {[1, 2, 3, 4, 5].map((line) => (
                  <div
                    key={line}
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-frost/10"
                    style={{ bottom: `${(line / 6) * 100}%` }}
                  />
                ))}
                <motion.div
                  className="absolute inset-x-1 bottom-0 overflow-hidden rounded-t-[2px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(127,234,255,0.95) 0%, rgba(0,217,255,0.6) 45%, rgba(67,138,255,0.28) 100%)',
                    boxShadow: points > 0 ? '0 0 18px rgba(0,217,255,0.4)' : 'none',
                  }}
                  initial={false}
                  animate={{ height: `${heightPct}%` }}
                  transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
                >
                  {!reduced && points > 0 && (
                    <div className="absolute inset-x-0 h-4 animate-[scan-move_3s_linear_infinite] bg-white/30" />
                  )}
                </motion.div>
              </div>
              <div className="flex flex-col items-center gap-0.5 text-center">
                <Icon name={area.icon} className={`h-3.5 w-3.5 ${isTop ? 'text-cyanx' : 'text-frost/55'}`} />
                <span className={`whitespace-nowrap text-[9px] leading-tight sm:text-[11px] ${isTop ? 'text-frost' : 'text-frost/65'}`}>
                  {area.title}
                </span>
              </div>
              <span className="sr-only">{area.description}</span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-frost/55">
        <span className="flex items-center gap-1.5">
          <Icon name="info" className="h-3.5 w-3.5 shrink-0 text-cyanx" />
          五项均为已有基础能力，升级点只表示下一阶段的额外优化重点。
        </span>
      </div>
    </div>
  );
}

/* ───────────────────────── 协作链路 ───────────────────────── */
export function LinkScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const uid = useId().replace(/:/g, '');
  const reduced = useReduced();
  const mode: CollaborationModeId | null = isFeedback
    ? (ctx.collaborationMode ?? ctx.branch.collaborationMode ?? null)
    : (preview.collaborationMode ?? null);

  const topPath = 'M 112 92 C 170 48, 270 48, 328 92';
  const bottomPath = 'M 328 128 C 270 172, 170 172, 112 128';
  const topStrong = mode === 'command' || mode === 'collaborative';
  const bottomStrong = mode === 'assistant' || mode === 'collaborative';
  const topLabel = mode === 'command' ? '人类提出明确要求' : mode === 'assistant' ? '人类决定是否采纳' : mode === 'collaborative' ? '人类提出与共同确认' : '';
  const bottomLabel = mode === 'command' ? 'AI 执行并反馈' : mode === 'assistant' ? 'AI 主动分析与建议' : mode === 'collaborative' ? 'AI 主动提出方向' : '';

  const colorTop = mode === 'assistant' ? 'rgba(160, 185, 255, 0.35)' : '#38E4FF';
  const colorBottom = mode === 'command' ? 'rgba(160, 185, 255, 0.35)' : mode === 'assistant' ? '#C4B0FF' : '#7FA8FF';

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-3 pb-3 pt-8 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="workflow" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">COLLABORATION LINK // 人机协作链路</span>
        </div>
        <span className="chip">{mode ? COLLAB_META[mode].label : '等待选择模式'}</span>
      </div>

      <div className="relative min-h-0 flex-1">
        <svg viewBox="0 0 440 220" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-h`} cx="50%" cy="40%" r="70%">
              <stop offset="0%" stopColor="#7FEAFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#1B4E88" stopOpacity="0.9" />
            </radialGradient>
            <radialGradient id={`${uid}-a`} cx="50%" cy="40%" r="70%">
              <stop offset="0%" stopColor="#D9CCFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#3C2C8E" stopOpacity="0.9" />
            </radialGradient>
          </defs>

          {/* 背景环 */}
          <circle cx="78" cy="110" r="58" fill="none" stroke="rgba(0,217,255,0.14)" strokeDasharray="2 8" />
          <circle cx="362" cy="110" r="58" fill="none" stroke="rgba(157,123,255,0.2)" strokeDasharray="2 8" />

          {/* 连接通路 */}
          <path d={topPath} fill="none" stroke="rgba(0, 217, 255, 0.12)" strokeWidth="7" strokeLinecap="round" />
          <path d={bottomPath} fill="none" stroke="rgba(157, 123, 255, 0.1)" strokeWidth="7" strokeLinecap="round" />
          <motion.path
            d={topPath}
            fill="none"
            stroke={colorTop}
            strokeWidth={topStrong ? 2.6 : 1.6}
            strokeDasharray={topStrong ? undefined : '5 7'}
            strokeLinecap="round"
            animate={{ opacity: topStrong ? 1 : 0.7 }}
            style={topStrong ? { filter: 'drop-shadow(0 0 6px rgba(0,217,255,0.6))' } : undefined}
          />
          <motion.path
            d={bottomPath}
            fill="none"
            stroke={colorBottom}
            strokeWidth={bottomStrong ? 2.6 : 1.6}
            strokeDasharray={mode === 'assistant' ? '9 6' : bottomStrong ? undefined : '5 7'}
            strokeLinecap="round"
            animate={{ opacity: bottomStrong ? 1 : 0.7 }}
            style={bottomStrong ? { filter: 'drop-shadow(0 0 6px rgba(152,160,255,0.55))' } : undefined}
          />

          {/* 箭头 */}
          {topStrong && <path d="M 334 96 L 322 84 L 318 100 Z" fill={colorTop} />}
          {bottomStrong && <path d="M 106 124 L 118 112 L 122 128 Z" fill={colorBottom} />}

          {/* 流动数据点 */}
          {!reduced &&
            topStrong &&
            [0, 1].map((i) => (
              <circle key={`t${i}`} r="3.2" fill="#D6FAFF">
                <animateMotion dur="1.9s" begin={`${i * 0.95}s`} repeatCount="indefinite" path={topPath} />
              </circle>
            ))}
          {!reduced &&
            bottomStrong &&
            [0, 1].map((i) => (
              <circle key={`b${i}`} r="3.2" fill="#E4DCFF">
                <animateMotion dur="1.9s" begin={`${i * 0.95 + 0.4}s`} repeatCount="indefinite" path={bottomPath} />
              </circle>
            ))}

          {/* 人类节点 */}
          <g>
            <circle cx="78" cy="110" r="38" fill="rgba(5, 14, 28, 0.86)" stroke="rgba(0, 217, 255, 0.6)" strokeWidth="1.6" />
            <circle cx="78" cy="110" r="45" fill="none" stroke="rgba(0, 217, 255, 0.2)" strokeWidth="1" strokeDasharray="3 6" />
            <circle cx="78" cy="102" r="9" fill="none" stroke="#9FEFFF" strokeWidth="2.2" />
            <path d="M 62 128 C 64 116, 92 116, 94 128" fill="none" stroke="#9FEFFF" strokeWidth="2.2" strokeLinecap="round" />
            <text x="78" y="158" textAnchor="middle" fontSize="11" fill="rgba(230,241,255,0.85)" fontWeight="600">
              你 · 科研探索员
            </text>
          </g>

          {/* CELL-01 节点 */}
          <g>
            <circle cx="362" cy="110" r="38" fill="rgba(10, 16, 40, 0.9)" stroke="rgba(157, 123, 255, 0.75)" strokeWidth="1.6" />
            <circle cx="362" cy="110" r="45" fill="none" stroke="rgba(157, 123, 255, 0.28)" strokeWidth="1" strokeDasharray="3 6" />
            <circle cx="362" cy="110" r="22" fill={`url(#${uid}-a)`} opacity="0.9" />
            <circle cx="362" cy="110" r="28" fill="none" stroke="rgba(230, 220, 255, 0.45)" strokeWidth="1" strokeDasharray="14 8" />
            <text x="362" y="114.5" textAnchor="middle" fontSize="12" fill="#F4EFFF" fontWeight="700" fontFamily="Rajdhani, sans-serif">
              01
            </text>
            <text x="362" y="158" textAnchor="middle" fontSize="11" fill="rgba(230,241,255,0.85)" fontWeight="600">
              CELL-01 · AI 科研伙伴
            </text>
          </g>

          {/* 协作模式中央连线 */}
          {mode === 'collaborative' && (
            <g>
              <line x1="220" y1="76" x2="220" y2="144" stroke="rgba(127, 234, 255, 0.5)" strokeWidth="1.2" strokeDasharray="3 4" />
              <rect x="168" y="96" width="104" height="28" rx="2" fill="rgba(5, 14, 28, 0.92)" stroke="rgba(0, 217, 255, 0.65)" />
              <text x="220" y="114" textAnchor="middle" fontSize="11.5" fill="#CFF8FF" fontWeight="600">
                共同讨论决策
              </text>
            </g>
          )}
          {mode === 'assistant' && (
            <g>
              <rect x="178" y="96" width="84" height="28" rx="2" fill="rgba(5, 14, 28, 0.92)" stroke="rgba(157, 123, 255, 0.6)" />
              <text x="220" y="114" textAnchor="middle" fontSize="11.5" fill="#E1D7FF" fontWeight="600">
                建议 · 采纳
              </text>
            </g>
          )}
          {mode === 'command' && (
            <g>
              <rect x="178" y="96" width="84" height="28" rx="2" fill="rgba(5, 14, 28, 0.92)" stroke="rgba(0, 217, 255, 0.6)" />
              <text x="220" y="114" textAnchor="middle" fontSize="11.5" fill="#CFF8FF" fontWeight="600">
                指令 · 执行
              </text>
            </g>
          )}

          {topLabel && (
            <text x="220" y="40" textAnchor="middle" fontSize="11.5" fill="rgba(207, 248, 255, 0.92)">
              {topLabel}
            </text>
          )}
          {bottomLabel && (
            <text x="220" y="198" textAnchor="middle" fontSize="11.5" fill="rgba(225, 215, 255, 0.92)">
              {bottomLabel}
            </text>
          )}
        </svg>
      </div>

      <div className="holo-panel flex items-center gap-3 px-3 py-2">
        <Icon
          name={mode === 'command' ? 'terminal' : mode === 'assistant' ? 'lightbulb' : mode === 'collaborative' ? 'users' : 'workflow'}
          className="h-4 w-4 shrink-0 text-cyanx"
        />
        <p className="min-w-0 text-[11px] leading-snug text-frost/75 sm:text-xs">
          {mode ? (
            <>
              <span className="font-semibold text-frost">{COLLAB_META[mode].label}：</span>
              {COLLAB_META[mode].description} 后续 CELL-01 的主动程度与表达方式会据此调整。
            </>
          ) : (
            '选择一种人机协作模式后，链路图会显示双方的分工方式。三种模式没有优劣之分。'
          )}
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────── 权限管理 ───────────────────────── */
export function PermissionsScene({ node, ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const reduced = useReduced();
  const isReauth = /q15|fb15/.test(node.id);
  const initialPerms: PermissionSet =
    ctx.branch.initialPermissions ?? getInitialPermissions(ctx.branch.initialProtocol ?? 'A');

  let current: PermissionSet = initialPerms;
  let original: PermissionSet = initialPerms;
  let title = '等待签署协议';
  let comparing = false;

  if (isReauth) {
    original = preview.originalPermissions ?? initialPerms;
    const fbFinal = ctx.branch.finalPermissions ?? initialPerms;
    current = isFeedback ? fbFinal : (preview.permissions ?? original);
    comparing = isFeedback || preview.originalPermissions != null || preview.permissions != null;
    title = permissionSummary(current);
  } else if (isFeedback) {
    current = initialPerms;
    title = PROTOCOL_OPTIONS[ctx.branch.initialProtocol ?? 'A'].label;
  } else if (preview.protocol) {
    current = preview.permissions ?? PROTOCOL_OPTIONS[preview.protocol].permissions;
    title = PROTOCOL_OPTIONS[preview.protocol].label;
  } else if (preview.permissions) {
    current = preview.permissions;
    title = permissionSummary(current);
  }

  const count = permissionCount(current);
  const unlocked = count > 0;
  const changed = comparing && !permissionsEqual(original, current);

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="shield-check" className="h-4 w-4 text-cyanx" />
          <span className="hud-kicker">{isReauth ? 'RE-AUTHORIZATION // 重新签署协作协议' : 'PERMISSION PROTOCOL // 权限协议'}</span>
        </div>
        <span className={`chip ${changed ? 'chip-amber' : ''}`}>{title}</span>
      </div>

      <div className="flex min-h-0 flex-1 items-center gap-3 sm:gap-5">
        {/* 全息锁 */}
        <div className="relative flex h-full w-[34%] max-w-[190px] shrink-0 items-center justify-center">
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              className={`h-[82%] max-h-[190px] w-[82%] max-w-[190px] rounded-full border ${
                unlocked ? 'border-cyanx/25' : 'border-amberx/25'
              }`}
              style={{
                background: unlocked
                  ? 'radial-gradient(circle, rgba(0,217,255,0.16), transparent 68%)'
                  : 'radial-gradient(circle, rgba(255,180,84,0.12), transparent 68%)',
              }}
            />
          </div>
          {!reduced && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className={`h-[86%] max-h-[200px] w-[86%] max-w-[200px] animate-spin-slower rounded-full border border-dashed ${
                  unlocked ? 'border-cyanx/25' : 'border-amberx/20'
                }`}
              />
            </div>
          )}
          <motion.svg
            viewBox="0 0 120 140"
            className="relative z-10 h-[78%] max-h-[150px] w-auto"
            animate={reduced ? undefined : { y: [0, -4, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <defs>
              <linearGradient id="lock-body" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={unlocked ? '#7FEAFF' : '#FFD08A'} />
                <stop offset="100%" stopColor={unlocked ? '#4D7BFF' : '#FF9D4D'} />
              </linearGradient>
            </defs>
            <motion.path
              d={unlocked ? 'M 38 62 V 42 A 22 22 0 0 1 82 42 V 32' : 'M 38 62 V 42 A 22 22 0 0 1 82 42 V 62'}
              fill="none"
              stroke={unlocked ? '#7FEAFF' : '#FFC978'}
              strokeWidth="5"
              strokeLinecap="round"
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
            />
            <rect x="26" y="60" width="68" height="54" rx="7" fill="url(#lock-body)" fillOpacity="0.9" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
            <circle cx="60" cy="83" r="6.5" fill="#061120" />
            <rect x="57.2" y="87" width="5.6" height="14" rx="2.4" fill="#061120" />
            <text x="60" y="107" textAnchor="middle" fontSize="7.5" fill="rgba(6,18,32,0.85)" fontWeight="700" fontFamily="Rajdhani, sans-serif" letterSpacing="1">
              {count} / 3 AUTH
            </text>
          </motion.svg>
        </div>

        {/* 摘要 */}
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-frost/55">{isReauth ? '调整后的权限状态' : '当前协议对应的权限状态'}</div>
          <div className="mt-0.5 font-display text-base font-semibold text-frost sm:text-xl">{title}</div>
          <p className="mt-1 text-[11px] leading-relaxed text-frost/60 sm:text-xs">
            {isReauth
              ? changed
                ? `相比初始协议，自主权限由 ${permissionCount(original)} 项调整为 ${count} 项。`
                : '当前权限设置与初始协议一致。'
              : unlocked
                ? `有 ${count} 项操作可在授权范围内由 AI 自主完成，其余仍需人工确认；所有操作保留记录。`
                : '每项操作在开始前都会请求人工确认，确认记录将被保留。'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="chip">已授权 {count} 项</span>
            <span className="chip">需确认 {3 - count} 项</span>
            {changed && <span className="chip chip-amber">较初始协议已调整</span>}
          </div>
        </div>
      </div>

      {/* 权限模块 */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        {PERMISSION_DEFS.map((def) => {
          const on = current[def.key];
          const before = original[def.key];
          const showDiff = comparing && before !== on;
          return (
            <div
              key={def.key}
              className={`relative border px-2 py-1.5 transition-colors sm:px-3 sm:py-2 ${
                on ? 'border-cyanx/55 bg-cyanx/[0.08]' : 'border-frost/15 bg-ink/45'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Icon name={def.icon} className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-cyanx' : 'text-frost/50'}`} />
                <span className="truncate text-[11px] font-medium text-frost sm:text-xs">{def.label}</span>
              </div>
              <div className={`mt-1 flex items-center gap-1 text-[10px] sm:text-[11px] ${on ? 'text-cyanx' : 'text-frost/55'}`}>
                <Icon name={on ? 'unlock' : 'lock'} className="h-3 w-3" />
                {on ? '可自主执行' : '需人工确认'}
              </div>
              {comparing && (
                <div className={`mt-0.5 text-[9.5px] ${showDiff ? 'text-amberx/90' : 'text-frost/35'}`}>
                  {showDiff ? `初始：${before ? '可自主' : '需确认'} → 现为${on ? '可自主' : '需确认'}` : `初始一致 · ${before ? '可自主' : '需确认'}`}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── 探索虚拟细胞 ───────────────────────── */
export function CellScene({ preview }: SceneProps): JSX.Element {
  const organelle = preview.organelle ?? null;
  const info = organelle ? ORGANELLE_INFO[organelle] : null;
  const setPreview = useGameStore((s) => s.setPreview);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 px-2 pb-2 pt-6 sm:px-6 sm:pb-3 sm:pt-8">
        <VirtualCell
          selected={organelle}
          scanning
          interactive
          onSelect={(id) => setPreview({ organelle: id })}
        />
      </div>
      <div className="pointer-events-none absolute right-3 top-8 sm:top-10">
        <span className="chip">
          <Icon name="rotate-ccw" className="h-3 w-3" /> 拖动旋转 · 点击发光节点
        </span>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 max-w-[76%] sm:left-5 sm:max-w-[330px]">
        <HoloPanel brackets className="px-3 py-2 sm:px-4 sm:py-2.5">
          {info ? (
            <>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: info.color, boxShadow: `0 0 10px ${info.color}` }} />
                <span className="font-display text-xs font-semibold tracking-wider text-frost sm:text-sm">{info.label}</span>
                <span className="font-hud text-[10px] tracking-[0.18em] text-frost/45">{info.en}</span>
                <span className="chip ml-auto hidden px-1.5 py-0 text-[10px] sm:inline-flex">{info.tagline}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-frost/75 sm:text-xs">{info.description}</p>
              <p className="mt-0.5 hidden text-[11px] leading-snug text-frost/50 sm:block">{info.inModel}</p>
            </>
          ) : (
            <>
              <div className="font-display text-xs font-semibold tracking-wider text-frost">虚拟细胞模型</div>
              <p className="mt-1 text-[11px] leading-snug text-frost/65 sm:text-xs">
                这是一个用计算模型构建的细胞示意。点击细胞上的发光节点，认识细胞核、线粒体与细胞膜；按住拖动可以旋转模型。
              </p>
            </>
          )}
        </HoloPanel>
      </div>
      <div className="pointer-events-none absolute bottom-4 right-4 hidden font-hud text-[10px] tracking-[0.28em] text-frost/30 md:block">
        LIVE SIMULATION · 虚拟示意
      </div>
    </div>
  );
}

/* ───────────────────────── 意外信号 ───────────────────────── */
export function SignalScene({ ctx, preview, isFeedback }: SceneProps): JSX.Element {
  const uid = useId().replace(/:/g, '');
  const reduced = useReduced();
  const finding = ctx.direction?.unexpectedFinding ?? '模拟数据中出现了一处意料之外的变化。';
  const picked = isFeedback ? ctx.answers.Q05?.optionIds[0] : preview.selectedOptionId ?? null;

  const wavePts: string[] = [];
  for (let i = 0; i <= 90; i += 1) {
    const t = i / 90;
    const base = 0.5 + 0.07 * Math.sin(t * 14) + 0.035 * Math.sin(t * 31 + 1);
    const spike = 0.26 * Math.exp(-Math.pow((t - 0.64) / 0.055, 2)) - 0.1 * Math.exp(-Math.pow((t - 0.72) / 0.05, 2));
    const x = 30 + t * 380;
    const y = 118 - (base + spike) * 74;
    wavePts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const wavePath = wavePts.join(' ');
  const spikePts: string[] = [];
  for (let i = 46; i <= 76; i += 1) {
    const t = i / 90;
    const base = 0.5 + 0.07 * Math.sin(t * 14) + 0.035 * Math.sin(t * 31 + 1);
    const spike = 0.26 * Math.exp(-Math.pow((t - 0.64) / 0.055, 2)) - 0.1 * Math.exp(-Math.pow((t - 0.72) / 0.05, 2));
    const x = 30 + t * 380;
    const y = 118 - (base + spike) * 74;
    spikePts.push(`${spikePts.length === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const spikePath = spikePts.join(' ');

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 pb-3 pt-8 sm:gap-3 sm:px-5 sm:pb-4 sm:pt-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="activity" className="h-4 w-4 text-amberx" />
          <span className="hud-kicker text-amberx/85">UNEXPECTED SIGNAL // 意外信号</span>
        </div>
        <span className="chip chip-amber">
          <Icon name="triangle-alert" className="h-3 w-3" /> 尚未独立验证
        </span>
      </div>

      <div className="holo-panel relative min-h-0 flex-1 overflow-hidden px-2 py-2 sm:px-4 sm:py-3">
        <div className="grid-overlay pointer-events-none absolute inset-0 opacity-40" />
        <svg viewBox="0 0 440 150" className="relative h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#00D9FF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="30" y1="118" x2="410" y2="118" stroke="rgba(0,217,255,0.25)" strokeWidth="1" />
          <line x1="30" y1="44" x2="410" y2="44" stroke="rgba(0,217,255,0.12)" strokeWidth="1" strokeDasharray="3 6" />
          <path d={`${wavePath} L 410 140 L 30 140 Z`} fill={`url(#${uid}-fill)`} />
          <motion.path
            d={wavePath}
            fill="none"
            stroke="#38E4FF"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={pathInitial(reduced ? 1 : 0)}
            animate={pathAnimate()}
            transition={{ duration: reduced ? 0 : 1.5, ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 6px rgba(0,217,255,0.6))' }}
          />
          <motion.path
            d={spikePath}
            fill="none"
            stroke="#FFB454"
            strokeWidth="3"
            strokeLinecap="round"
            initial={pathInitial(reduced ? 1 : 0, 0)}
            animate={pathAnimate(1)}
            transition={{ duration: reduced ? 0 : 0.8, ease: 'easeOut', delay: reduced ? 0 : 1.15 }}
            style={{ filter: 'drop-shadow(0 0 8px rgba(255,180,84,0.75))' }}
          />
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0 : 1.4, duration: 0.4 }}
          >
            <circle cx="298" cy="48" r="14" fill="none" stroke="#FFB454" strokeWidth="1.6" strokeDasharray="4 3">
              {!reduced && <animateTransform attributeName="transform" type="rotate" from="0 298 48" to="360 298 48" dur="6s" repeatCount="indefinite" />}
            </circle>
            <circle cx="298" cy="48" r="4" fill="#FFD699" />
            <line x1="298" y1="34" x2="298" y2="24" stroke="rgba(255,180,84,0.65)" strokeWidth="1.2" />
            <text x="306" y="22" fontSize="11" fill="#FFD699" fontWeight="600">
              信号突变
            </text>
          </motion.g>
        </svg>
        <div className="pointer-events-none absolute left-3 top-2 font-hud text-[10px] tracking-[0.2em] text-frost/35">
          SIMULATION TRACE · 模拟轨迹
        </div>
      </div>

      <div className={`holo-panel flex items-start gap-2.5 px-3 py-2 ${picked ? 'border-cyanx/30' : 'border-amberx/25'}`}>
        <Icon name={picked ? 'bookmark' : 'radar'} className={`mt-0.5 h-4 w-4 shrink-0 ${picked ? 'text-cyanx' : 'text-amberx'}`} />
        <div className="min-w-0">
          <div className="text-[10px] tracking-[0.16em] text-frost/45">意外发现 // UNEXPECTED FINDING</div>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-frost/85 sm:text-xs">{finding}</p>
          {isFeedback && picked && (
            <div className="mt-1 text-[10.5px] text-cyanx/90">
              你的处理方案已记录 · 研究员已介入并组织独立验证
            </div>
          )}
          {!isFeedback && (
            <div className="mt-1 text-[10.5px] text-amberx/85">
              这可能是一个新发现，也可能只是模型预测偏差——目前尚未经过独立验证。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
