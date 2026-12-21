import type { OrganelleId } from '../game/types';

export interface OrganelleInfo {
  id: OrganelleId;
  label: string;
  en: string;
  tagline: string;
  description: string;
  inModel: string;
  color: string;
}

export const ORGANELLE_INFO: Record<OrganelleId, OrganelleInfo> = {
  nucleus: {
    id: 'nucleus',
    label: '细胞核',
    en: 'NUCLEUS',
    tagline: '调控中心',
    description: '这里储存着细胞大部分遗传信息。',
    inModel: '模型用它来表示细胞怎样调节基因活动。',
    color: '#B79BFF',
  },
  mitochondrion: {
    id: 'mitochondrion',
    label: '线粒体',
    en: 'MITOCHONDRION',
    tagline: '能量工厂',
    description: '它参与细胞的能量转换。',
    inModel: '观察窗里的亮点用来示意能量活动。',
    color: '#FFB454',
  },
  membrane: {
    id: 'membrane',
    label: '细胞膜',
    en: 'CELL MEMBRANE',
    tagline: '边界与通道',
    description: '这是细胞与外界的边界。',
    inModel: '物质和信号可通过它进出细胞。',
    color: '#4FE6FF',
  },
};

export const ORGANELLE_ORDER: OrganelleId[] = ['nucleus', 'mitochondrion', 'membrane'];
