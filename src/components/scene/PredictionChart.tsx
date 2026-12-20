import { useId, useMemo } from 'react';
import { motion } from 'framer-motion';
import type { PredictionChartMode } from '../../game/types';
import { useGameStore } from '../../game/store';
import { pathAnimate, pathInitial } from './sceneTypes';

const W = 440;
const H = 230;
const PAD = { left: 34, right: 424, top: 22, bottom: 190 };

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

const X = (t: number) => PAD.left + t * (PAD.right - PAD.left);
const Y = (v: number) => PAD.bottom - clamp01(v) * (PAD.bottom - PAD.top);

function aiValue(t: number): number {
  return 0.24 + 0.5 * sigmoid((t - 0.36) * 8) + 0.03 * Math.sin(t * 10) + 0.018 * Math.sin(t * 21 + 1);
}
function bandUpper(t: number): number {
  return aiValue(t) + 0.08 + 0.026 * Math.sin(t * 5);
}
function bandLower(t: number): number {
  return aiValue(t) - 0.075 - 0.02 * Math.sin(t * 4 + 1);
}
function validationValue(t: number): number {
  return aiValue(t) + 0.02 * Math.sin(t * 9 + 0.8) - 0.014 * (1 - t);
}
function evidenceValue(t: number): number {
  return aiValue(t) - 0.21 * sigmoid((t - 0.58) * 14) + 0.018 * Math.sin(t * 12);
}
function correctedValue(t: number): number {
  return aiValue(t) - 0.145 * sigmoid((t - 0.54) * 11) + 0.016 * Math.sin(t * 9);
}

function samplePath(fn: (t: number) => number, from = 0, to = 1, steps = 72): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = from + ((to - from) * i) / steps;
    pts.push(`${i === 0 ? 'M' : 'L'}${X(t).toFixed(2)} ${Y(fn(t)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function bandPath(lo: (t: number) => number, hi: (t: number) => number, steps = 56): string {
  const up: string[] = [];
  const down: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    up.push(`${i === 0 ? 'M' : 'L'}${X(t).toFixed(2)} ${Y(hi(t)).toFixed(2)}`);
    down.unshift(`L${X(t).toFixed(2)} ${Y(lo(t)).toFixed(2)}`);
  }
  return `${up.join(' ')} ${down.join(' ')} Z`;
}

function diffAreaPath(steps = 48): string {
  const up: string[] = [];
  const down: string[] = [];
  const from = 0.5;
  for (let i = 0; i <= steps; i += 1) {
    const t = from + ((1 - from) * i) / steps;
    up.push(`${i === 0 ? 'M' : 'L'}${X(t).toFixed(2)} ${Y(aiValue(t)).toFixed(2)}`);
    down.unshift(`L${X(t).toFixed(2)} ${Y(evidenceValue(t)).toFixed(2)}`);
  }
  return `${up.join(' ')} ${down.join(' ')} Z`;
}

function diffCorrectedPath(steps = 48): string {
  const up: string[] = [];
  const down: string[] = [];
  const from = 0.5;
  for (let i = 0; i <= steps; i += 1) {
    const t = from + ((1 - from) * i) / steps;
    up.push(`${i === 0 ? 'M' : 'L'}${X(t).toFixed(2)} ${Y(aiValue(t)).toFixed(2)}`);
    down.unshift(`L${X(t).toFixed(2)} ${Y(correctedValue(t)).toFixed(2)}`);
  }
  return `${up.join(' ')} ${down.join(' ')} Z`;
}

export function PredictionChart({
  mode,
  className = '',
  showAxisText = true,
}: {
  mode: PredictionChartMode;
  className?: string;
  showAxisText?: boolean;
}): JSX.Element {
  const uid = useId().replace(/:/g, '');
  const reduced = useGameStore((s) => s.settings.reducedMotion);
  const paths = useMemo(
    () => ({
      ai: samplePath(aiValue),
      band: bandPath(bandLower, bandUpper),
      bandCorrected: bandPath(
        (t) => correctedValue(t) - 0.065 - 0.02 * Math.sin(t * 4 + 1),
        (t) => correctedValue(t) + 0.07 + 0.025 * Math.sin(t * 5),
      ),
      validation: samplePath(validationValue),
      evidence: samplePath(evidenceValue, 0.44, 1),
      corrected: samplePath(correctedValue, 0.3, 1),
      diff: diffAreaPath(),
      diffCorrected: diffCorrectedPath(),
    }),
    [],
  );

  const showBand = mode !== 'anomaly' && mode !== 'corrected';
  const showValidation = mode === 'validated' || mode === 'anomaly' || mode === 'corrected';
  const showEvidence = mode === 'anomaly' || mode === 'corrected';
  const showCorrected = mode === 'corrected';
  const aiFaded = mode === 'corrected' || mode === 'anomaly';
  const dur = reduced ? 0 : 1.15;

  const anchorDots: { t: number; label: string }[] =
    mode === 'explained' ? [{ t: 0.22, label: '依据' }, { t: 0.48, label: '推理步骤' }, { t: 0.78, label: '局限' }] : [];

  const valDots = [0.2, 0.36, 0.52, 0.68, 0.84, 0.96];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-auto w-full ${className}`} role="img" aria-label="科研预测曲线示意图">
      <defs>
        <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${uid}-diff`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF5263" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#FFB454" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={`${uid}-diffc`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFB454" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#9D7BFF" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      {/* 网格 */}
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <line key={`h${v}`} x1={PAD.left} x2={PAD.right} y1={Y(v)} y2={Y(v)} stroke="rgba(160, 200, 255, 0.1)" strokeWidth="1" />
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <line key={`v${t}`} x1={X(t)} x2={X(t)} y1={PAD.top} y2={PAD.bottom} stroke="rgba(160, 200, 255, 0.07)" strokeWidth="1" />
      ))}
      <line x1={PAD.left} x2={PAD.right} y1={PAD.bottom} y2={PAD.bottom} stroke="rgba(0, 217, 255, 0.4)" strokeWidth="1.2" />
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.bottom} stroke="rgba(0, 217, 255, 0.4)" strokeWidth="1.2" />

      {showAxisText && (
        <>
          <text x={PAD.left + 4} y={PAD.top + 4} fontSize="9.5" fill="rgba(180, 215, 245, 0.55)" fontFamily="Rajdhani, sans-serif" letterSpacing="0.14em">
            SIMULATED DATA · 示意数据
          </text>
          <text x={X(0.5)} y={H - 10} fontSize="10" fill="rgba(180, 215, 245, 0.55)" textAnchor="middle">
            模拟时间 / 研究进程 →
          </text>
          <text x={PAD.left - 6} y={PAD.top + 6} fontSize="9" fill="rgba(180, 215, 245, 0.5)" textAnchor="end">
            高
          </text>
          <text x={PAD.left - 6} y={PAD.bottom} fontSize="9" fill="rgba(180, 215, 245, 0.5)" textAnchor="end">
            低
          </text>
        </>
      )}

      <g key={mode}>
        {/* 置信带 */}
        {showBand && (
          <motion.path
            d={paths.band}
            fill={`url(#${uid}-band)`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.9, delay: 0.5 }}
          />
        )}
        {showCorrected && (
          <motion.path
            d={paths.bandCorrected}
            fill={`url(#${uid}-band)`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.75 }}
            transition={{ duration: reduced ? 0 : 0.9, delay: 0.7 }}
          />
        )}

        {/* 差异区域 */}
        {mode === 'anomaly' && (
          <motion.path
            d={paths.diff}
            fill={`url(#${uid}-diff)`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.7, delay: 0.8 }}
          />
        )}
        {mode === 'corrected' && (
          <motion.path
            d={paths.diffCorrected}
            fill={`url(#${uid}-diffc)`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.7, delay: 0.8 }}
          />
        )}

        {/* AI 预测曲线 */}
        <motion.path
          d={paths.ai}
          fill="none"
          stroke="#00D9FF"
          strokeWidth={aiFaded ? 2 : 2.6}
          strokeLinecap="round"
          opacity={aiFaded ? 0.4 : 1}
          strokeDasharray={mode === 'corrected' ? '6 5' : undefined}
          initial={pathInitial(reduced ? 1 : 0)}
          animate={pathAnimate(aiFaded ? 0.42 : 1)}
          transition={{ duration: dur, ease: 'easeInOut' }}
          style={{ filter: aiFaded ? undefined : 'drop-shadow(0 0 5px rgba(0, 217, 255, 0.75))' }}
        />

        {/* 解释锚点 */}
        {anchorDots.length > 0 &&
          anchorDots.map((dot, i) => (
            <motion.g
              key={dot.label}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reduced ? 0 : 0.35, delay: 0.7 + i * 0.22 }}
              style={{ transformOrigin: `${X(dot.t)}px ${Y(aiValue(dot.t))}px` }}
            >
              <line
                x1={X(dot.t)}
                x2={X(dot.t)}
                y1={Y(aiValue(dot.t))}
                y2={PAD.bottom}
                stroke="rgba(0, 217, 255, 0.35)"
                strokeDasharray="3 4"
              />
              <circle cx={X(dot.t)} cy={Y(aiValue(dot.t))} r="4.5" fill="#05101F" stroke="#7FEAFF" strokeWidth="2" />
              <text x={X(dot.t)} y={Y(aiValue(dot.t)) - 12} fontSize="10.5" fill="#AEEFFF" textAnchor="middle">
                {dot.label}
              </text>
            </motion.g>
          ))}

        {/* 独立验证 */}
        {showValidation && (
          <>
            <motion.path
              d={paths.validation}
              fill="none"
              stroke="#B79BFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              initial={pathInitial(reduced ? 1 : 0, 0)}
              animate={pathAnimate(1)}
              transition={{ duration: dur, ease: 'easeInOut', delay: reduced ? 0 : 0.45 }}
              style={{ filter: 'drop-shadow(0 0 5px rgba(157, 123, 255, 0.65))' }}
            />
            {valDots.map((t, i) => (
              <motion.circle
                key={t}
                cx={X(t)}
                cy={Y(validationValue(t))}
                r="3.2"
                fill="#D9CCFF"
                stroke="#7C5CE6"
                strokeWidth="1.2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduced ? 0 : 0.25, delay: reduced ? 0 : 0.6 + i * 0.09 }}
              />
            ))}
          </>
        )}

        {/* 新证据 / 验证数据偏离 */}
        {showEvidence && (
          <motion.path
            d={paths.evidence}
            fill="none"
            stroke="#FFB454"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={pathInitial(reduced ? 1 : 0, 0)}
            animate={pathAnimate(1)}
            transition={{ duration: dur * 0.85, ease: 'easeInOut', delay: reduced ? 0 : 0.55 }}
            style={{ filter: 'drop-shadow(0 0 6px rgba(255, 180, 84, 0.65))' }}
          />
        )}
        {showEvidence &&
          [0.66, 0.78, 0.9, 0.98].map((t) => (
            <motion.circle
              key={t}
              cx={X(t)}
              cy={Y(evidenceValue(t))}
              r="3.4"
              fill="#FFE0B3"
              stroke="#FF8A4D"
              strokeWidth="1.3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.25, delay: reduced ? 0 : 0.9 }}
            />
          ))}

        {/* 修正报告曲线 */}
        {showCorrected && (
          <motion.path
            d={paths.corrected}
            fill="none"
            stroke="#7CEBFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="7 5"
            initial={pathInitial(reduced ? 1 : 0, 0)}
            animate={pathAnimate(1)}
            transition={{ duration: dur, ease: 'easeInOut', delay: reduced ? 0 : 0.8 }}
            style={{ filter: 'drop-shadow(0 0 6px rgba(0, 217, 255, 0.6))' }}
          />
        )}

        {/* 异常偏离标记 */}
        {mode === 'anomaly' && (
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : 1.15 }}
          >
            <line
              x1={X(0.7)}
              x2={X(0.7)}
              y1={Y(aiValue(0.7))}
              y2={Y(evidenceValue(0.7))}
              stroke="#FF5263"
              strokeWidth="1.6"
              strokeDasharray="3 3"
            />
            <circle cx={X(0.7)} cy={Y(evidenceValue(0.7))} r="7" fill="none" stroke="#FF5263" strokeWidth="1.8">
              {!reduced && (
                <animate attributeName="r" values="6;12;6" dur="1.8s" repeatCount="indefinite" />
              )}
            </circle>
            <text x={X(0.7) - 10} y={Y(aiValue(0.7)) - 10} fontSize="10.5" fill="#FFB0B7" textAnchor="end">
              预测偏差
            </text>
          </motion.g>
        )}

        {/* 初始预测终点脉冲 */}
        {mode === 'initial' && (
          <motion.circle
            cx={X(1)}
            cy={Y(aiValue(1))}
            r="6"
            fill="none"
            stroke="#7FEAFF"
            strokeWidth="1.8"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.9, 0.2, 0.9], scale: [0.9, 1.5, 0.9] }}
            transition={{ duration: 2, repeat: Infinity, delay: reduced ? 0 : 1.2 }}
            style={{ transformOrigin: `${X(1)}px ${Y(aiValue(1))}px` }}
          />
        )}
      </g>
    </svg>
  );
}
