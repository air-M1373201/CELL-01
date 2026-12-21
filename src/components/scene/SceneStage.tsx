import type { ScenePreview } from '../../game/types';
import { useGameStore } from '../../game/store';
import { ORGANELLE_INFO } from '../../data/organelles';
import { VirtualCell } from '../cell/VirtualCell';
import { Icon } from '../ui/Icon';
import { HoloPanel } from '../ui/Holo';

export function SceneStage({ preview }: { preview: ScenePreview }): JSX.Element {
  const organelle = preview.organelle ?? null;
  const scanning = preview.scanning === true;
  const info = organelle ? ORGANELLE_INFO[organelle] : null;
  const setPreview = useGameStore((s) => s.setPreview);

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden">
      <div className="absolute inset-0 px-2 pb-2 pt-6 sm:px-6 sm:pb-3 sm:pt-8">
        <VirtualCell
          selected={scanning ? null : organelle}
          scanning={scanning}
          interactive={!scanning}
          onSelect={(id) => setPreview({ organelle: id })}
        />
      </div>
      <div className="pointer-events-none absolute right-3 top-8 sm:top-10">
        <span className="chip">
          <Icon name={scanning ? 'activity' : 'rotate-ccw'} className="h-3 w-3" />
          {scanning ? '正在模拟分析' : '拖动旋转 · 点击发光节点'}
        </span>
      </div>
      <div
        aria-live="polite"
        className="pointer-events-none absolute bottom-3 left-3 max-w-[76%] sm:left-5 sm:max-w-[330px]"
      >
        <HoloPanel brackets className="px-3 py-2 sm:px-4 sm:py-2.5">
          {scanning ? (
            <div className="font-display text-xs font-semibold tracking-wider text-frost">模拟信号轨迹</div>
          ) : info ? (
            <>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: info.color, boxShadow: `0 0 10px ${info.color}` }} />
                <span className="font-display text-xs font-semibold tracking-wider text-frost sm:text-sm">{info.label}</span>
                <span className="font-hud text-[10px] tracking-[0.18em] text-frost/45">{info.en}</span>
                <span className="chip ml-auto hidden px-1.5 py-0 text-[10px] sm:inline-flex">{info.tagline}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-frost/75 sm:text-xs">{info.description}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-frost/50">{info.inModel}</p>
            </>
          ) : (
            <>
              <div className="font-display text-xs font-semibold tracking-wider text-frost">虚拟细胞模型</div>
              <p className="mt-1 text-[11px] leading-snug text-frost/65 sm:text-xs">
                点发光部位或同名按钮可查看说明。你也可以直接开始模拟。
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
