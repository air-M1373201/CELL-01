import { CHARACTER_ASSETS } from './assets';
import type { StageCharacter } from './placements';

export interface CharacterPortraitProps {
  id: StageCharacter;
  /** 是否为当前发言角色（轻微提亮，不使用表情或姿态暗示情绪） */
  active?: boolean;
  /** 非发言角色轻微压暗，突出当前说话者 */
  muted?: boolean;
  className?: string;
}

/**
 * 可复用的角色立绘组件：只负责呈现立绘与说话状态，
 * 位置、尺寸由外层容器（CharacterStage 或自定义场景）通过 className 控制。
 */
// 字面量类名，确保 Tailwind 能扫描到并在产物中保留对应样式
const ID_CLASS: Record<StageCharacter, string> = {
  player: 'character-player',
  cell: 'character-cell',
  researcher: 'character-researcher',
};

export function CharacterPortrait({ id, active = false, muted = false, className = '' }: CharacterPortraitProps): JSX.Element {
  const asset = CHARACTER_ASSETS[id];
  const classes = [
    'character-portrait',
    ID_CLASS[id],
    active ? 'is-active' : '',
    muted ? 'is-muted' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} data-character={id} data-active={active || undefined} data-muted={muted || undefined}>
      {id === 'cell' && <span className="character-aura" aria-hidden="true" />}
      <img src={asset.src} alt={asset.alt} draggable={false} className="character-img" />
    </div>
  );
}
