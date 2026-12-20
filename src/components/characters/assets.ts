export type CharacterId = 'player' | 'cell' | 'researcher' | 'system';

export interface CharacterAsset {
  id: CharacterId;
  name: string;
  role: string;
  src: string;
  alt: string;
  /** 立绘原始宽高比（width / height），用于在布局中预留空间 */
  ratio: number;
}

const assetUrl = (file: string): string => `${import.meta.env.BASE_URL}assets/characters/${file}`;

/**
 * 角色素材统一入口：替换立绘时只需覆盖 public/assets/characters/ 下的同名图片，
 * 或在 src/data 中更新此映射即可。
 */
export const CHARACTER_ASSETS: Record<CharacterId, CharacterAsset> = {
  player: {
    id: 'player',
    name: '玩家',
    role: '临时科研伙伴 · 见习研究员',
    src: assetUrl('player.png'),
    alt: '玩家：年轻的见习研究员，身穿白色实验服',
    ratio: 458 / 913,
  },
  cell: {
    id: 'cell',
    name: 'CELL-01',
    role: 'AI 科研伙伴',
    src: assetUrl('cell01.png'),
    alt: 'CELL-01：悬浮在场景中的蓝色半透明数字细胞',
    ratio: 429 / 362,
  },
  researcher: {
    id: 'researcher',
    name: '研究员',
    role: '专业科研人员',
    src: assetUrl('researcher.png'),
    alt: '研究员：手持记录板的专业科研人员',
    ratio: 457 / 908,
  },
  system: {
    id: 'system',
    name: '系统',
    role: '科研终端标识',
    src: assetUrl('system.png'),
    alt: '系统：科研终端六边形标识',
    ratio: 300 / 338,
  },
};
