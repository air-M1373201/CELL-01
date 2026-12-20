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
    description: '遗传信息的主要储存场所，调控基因表达与细胞活动。',
    inModel: '在虚拟细胞中，细胞核对应基因调控网络，用来模拟细胞在不同条件下的响应。',
    color: '#B79BFF',
  },
  mitochondrion: {
    id: 'mitochondrion',
    label: '线粒体',
    en: 'MITOCHONDRION',
    tagline: '能量工厂',
    description: '参与能量代谢与信号调节，被称为细胞的“能量工厂”。',
    inModel: '在虚拟细胞中，线粒体对应代谢与能量模块，影响细胞在压力下的反应方式。',
    color: '#FFB454',
  },
  membrane: {
    id: 'membrane',
    label: '细胞膜',
    en: 'CELL MEMBRANE',
    tagline: '边界与通道',
    description: '包裹细胞，并通过膜上的通道与外界交换物质与信息。',
    inModel: '在虚拟细胞中，细胞膜对应物质交换与环境感知模块，决定细胞如何“接收信号”。',
    color: '#4FE6FF',
  },
};

export const ORGANELLE_ORDER: OrganelleId[] = ['nucleus', 'mitochondrion', 'membrane'];
