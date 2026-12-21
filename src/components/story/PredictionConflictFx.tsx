import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Icon } from '../ui/Icon';

/**
 * Q06-2 剧情演出：CELL-01 的预测被新证据推翻。
 * 仅作为剧情内的短暂 HUD 覆盖层，不代表网站或程序报错。
 */
export function PredictionConflictFx({ reducedMotion }: { reducedMotion: boolean }): JSX.Element {
  const overlay = (
    <motion.div
      data-testid="prediction-conflict-fx"
      data-fx-reduced={reducedMotion || undefined}
      role="status"
      aria-label="剧情提示：预测结果与新证据不符"
      className="pointer-events-auto fixed inset-0 z-[70] flex items-start justify-center overflow-hidden px-4 pt-[8vh] sm:pt-[5vh]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.16, ease: 'easeOut' }}
    >
      {/* 红色警示光：单次柔和脉冲，不做高频闪烁 */}
      <div
        aria-hidden="true"
        data-fx-layer="red-glow"
        className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,82,99,0.04)_22%,rgba(255,82,99,0.2)_60%,rgba(255,82,99,0.46)_100%)] ${
          reducedMotion ? 'opacity-80' : 'prediction-red-pulse'
        }`}
      />
      <div aria-hidden="true" className="grid-overlay pointer-events-none absolute inset-0 opacity-20" />

      {/* 终端故障条与横向撕裂带 */}
      {!reducedMotion && (
        <div aria-hidden="true" data-fx-layer="glitch" className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="prediction-glitch-bar prediction-glitch-bar-a" />
          <span className="prediction-glitch-bar prediction-glitch-bar-b" />
          <span className="prediction-glitch-tear" />
        </div>
      )}

      <div data-fx-layer="banner" className={`relative w-full max-w-[520px] ${reducedMotion ? '' : 'prediction-shake'}`}>
        <div className="relative border border-alertx/60 bg-[#12080f]/95 px-4 py-3 shadow-[0_0_50px_rgba(255,82,99,0.32)] sm:px-6 sm:py-4">
          <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-alertx" />
          <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-alertx" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-alertx" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-alertx" />

          <div className="flex items-center justify-between gap-3 font-hud text-[10px] font-semibold uppercase leading-none tracking-[0.2em] text-alertx/90 sm:text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="terminal" className="h-3.5 w-3.5" />
              TERMINAL // PREDICTION CHECK
            </span>
            <span className="hud-number shrink-0 text-frost/40">CONFLICT 01</span>
          </div>

          <div className="mt-2.5 flex items-start gap-2.5 sm:mt-3 sm:gap-3.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-alertx/60 bg-alertx/15 text-alertx sm:h-10 sm:w-10">
              <Icon name="alert-triangle" className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-medium tracking-[0.14em] text-frost/55 sm:text-[11px]">
                CELL-01 预测校验 // 新证据已到达
              </div>
              <div className="prediction-glitch-wrap mt-1 font-display text-[21px] font-bold leading-tight tracking-[0.02em] sm:mt-1.5 sm:text-[27px] md:text-[30px]">
                {!reducedMotion && (
                  <>
                    <span aria-hidden="true" className="prediction-glitch-layer prediction-glitch-layer-a text-cyanx/85">
                      预测结果与新证据不符
                    </span>
                    <span aria-hidden="true" className="prediction-glitch-layer prediction-glitch-layer-b text-alertx/90">
                      预测结果与新证据不符
                    </span>
                  </>
                )}
                <h2
                  data-testid="prediction-conflict-title"
                  className="relative text-white [text-shadow:0_0_18px_rgba(255,82,99,0.65)]"
                >
                  预测结果与新证据不符
                </h2>
              </div>
            </div>
          </div>

          <div className="mt-2.5 border-t border-alertx/20 pt-2 font-hud text-[11px] leading-relaxed tracking-[0.05em] text-frost/65 sm:mt-3 sm:pt-2.5 sm:text-[12px]">
            <p className="flex items-start gap-1.5">
              <span aria-hidden="true" className="text-alertx">&gt;</span>
              <span>第一组：恢复较快，与预测基本一致</span>
            </p>
            <p className="mt-0.5 flex items-start gap-1.5 text-frost/45">
              <span aria-hidden="true" className="text-alertx/70">&gt;</span>
              <span>
                第二组：通路被激活，细胞并未加快恢复
                <span aria-hidden="true" className="prediction-cursor ml-1.5 inline-block h-3 w-1.5 translate-y-0.5 bg-alertx/80" />
              </span>
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
