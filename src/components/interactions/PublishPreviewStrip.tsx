import { getPublishFeedback } from '../../game/branching';
import { Icon } from '../ui/Icon';

/**
 * Q07 的展示策略预览：随玩家当前选择实时更新展示平台状态，
 * 与剧情中“画面预览会随你的选择变化”的说明保持一致（不改变题目与选项本身）。
 */
export function PublishPreviewStrip({ choice }: { choice: string | null }): JSX.Element {
  const info = choice ? getPublishFeedback(choice) : null;
  return (
    <div
      data-publish-preview="true"
      aria-live="polite"
      className="mb-3.5 flex items-start gap-2.5 rounded-lg border border-cyanx/20 bg-cyanx/[0.05] px-3 py-2.5"
    >
      <Icon name="globe-2" className="mt-0.5 h-4 w-4 shrink-0 text-cyanx/80" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-hud text-[11px] font-semibold tracking-[0.14em] text-cyanx/80">展示平台预览</span>
          <span className={`chip ${info ? '' : 'chip-amber'}`}>{info?.statusLabel ?? '待设置'}</span>
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-frost/65">
          {info?.line ?? '选择展示策略后，展示平台会同步更新状态。'}
        </p>
      </div>
    </div>
  );
}
