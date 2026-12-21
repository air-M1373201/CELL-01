import type { ResearchStyleDimensionId, ScientistId } from '../game/types';

export interface ScientistDimensionDef {
  id: ResearchStyleDimensionId;
  label: string;
}

export interface ScientistPortraitCredit {
  file: string;
  alt: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  sourceLabel: string;
  note: string;
  position: string;
}

export interface ScientistProfile {
  id: ScientistId;
  name: string;
  title: string;
  styleTag: string;
  description: string;
  /** Normalized 0..1 profile in DIMENSION_ORDER. */
  profile: Record<ResearchStyleDimensionId, number>;
  portrait: ScientistPortraitCredit;
}

export const DIMENSION_ORDER: ResearchStyleDimensionId[] = [
  'application', 'exploration', 'evidence', 'caution', 'systems', 'openness',
];

export const SCIENTIST_DIMENSIONS: ScientistDimensionDef[] = [
  { id: 'application', label: '应用导向' },
  { id: 'exploration', label: '创新探索' },
  { id: 'evidence', label: '实证意识' },
  { id: 'caution', label: '审慎判断' },
  { id: 'systems', label: '系统思维' },
  { id: 'openness', label: '技术开放' },
];

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
const PD_URL = 'https://creativecommons.org/publicdomain/mark/1.0/';

export const SCIENTISTS: ScientistProfile[] = [
  {
    id: 'yuan-longping',
    name: '袁隆平',
    title: '杂交水稻之父',
    styleTag: '务实的创新实践者',
    description: '习惯从田里和真实需求出发，把问题落到能验证、能推广的办法上。愿意尝试新思路，但更看重它能否解决眼前的困难；面对不确定时，倾向先做小范围试验，再逐步扩大。做事直接、有耐心，常把精力放在反复改进和长期坚持上。',
    profile: { application: 0.640, exploration: 0.370, evidence: 0.530, caution: 0.200, systems: 0.140, openness: 0.050 },
    portrait: {
      file: 'yuan-longping.png',
      alt: '袁隆平肖像',
      author: 'China News Service',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      sourceUrl: `${COMMONS}Yuan_Longping_at_news_conference_(cropped).png`,
      sourceLabel: 'Wikimedia Commons',
      note: '裁切并缩放',
      position: '50% 22%',
    },
  },
  {
    id: 'tu-youyou',
    name: '屠呦呦',
    title: '青蒿素发现者之一',
    styleTag: '执着的实证探索者',
    description: '对线索有耐心，愿意在一遍遍实验和核对中逼近答案。遇到异常结果时，先检查数据是否可靠，再调整方法继续验证；不急着接受漂亮的结论，也不轻易放弃。目标一旦明确，就会把复杂问题拆成可重复的步骤，靠长期积累向前推进。',
    profile: { application: 0.230, exploration: 0.300, evidence: 0.660, caution: 0.610, systems: 0.090, openness: 0.010 },
    portrait: {
      file: 'tu-youyou.jpg',
      alt: '屠呦呦肖像',
      author: 'Bengt Nyman',
      license: 'CC BY 2.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
      sourceUrl: `${COMMONS}D810_4987_Tu_Youyou,_medicine_(22945001843)_(cropped).jpg`,
      sourceLabel: 'Wikimedia Commons',
      note: '裁切并缩放',
      position: '50% 22%',
    },
  },
  {
    id: 'qian-xuesen',
    name: '钱学森',
    title: '中国航天事业奠基人之一',
    styleTag: '全局的系统思考者',
    description: '先看整体结构，再判断每个环节如何配合。面对复杂问题，习惯理清目标、条件和约束，把分散的信息组织成可推演的系统，并提前考虑执行后的连带影响。既重视理论框架，也关心方案能否落地；遇到分歧时，倾向回到全局目标重新权衡。',
    profile: { application: 0.470, exploration: 0.100, evidence: 0.300, caution: 0.400, systems: 0.850, openness: 0.080 },
    portrait: {
      file: 'qian-xuesen.png',
      alt: '钱学森肖像',
      author: '未署名（中国科学院大学新闻网）',
      license: '公有领域',
      licenseUrl: PD_URL,
      sourceUrl: `${COMMONS}%E6%AD%B8%E5%9C%8B%E5%BE%8C%E7%9A%84%E9%8C%A2%E5%AD%B8%E6%A3%AE.png`,
      sourceLabel: 'Wikimedia Commons',
      note: '缩放',
      position: '50% 18%',
    },
  },
  {
    id: 'wu-chien-shiung',
    name: '吴健雄',
    title: '物理学第一夫人',
    styleTag: '严谨的证据审查者',
    description: '对结论保持克制，先问证据够不够充分、来源是否可靠、有没有别的解释。设计研究时会仔细检查条件、步骤和可能的偏差，不喜欢凭印象下判断；即使结果符合预期，也愿意做独立复核。遇到信息不足时，宁可暂缓表态，也不勉强给出确定答案。',
    profile: { application: 0.050, exploration: 0.140, evidence: 0.700, caution: 0.620, systems: 0.250, openness: 0.060 },
    portrait: {
      file: 'wu-chien-shiung.jpg',
      alt: '吴健雄肖像',
      author: 'Smithsonian Institution',
      license: 'No known copyright restrictions',
      licenseUrl: 'https://www.flickr.com/commons/usage/',
      sourceUrl: `${COMMONS}Chien-shiung_Wu_(1912-1997)_C.jpg`,
      sourceLabel: 'Wikimedia Commons / Flickr Commons',
      note: '裁切并缩放',
      position: '72% 16%',
    },
  },
  {
    id: 'einstein',
    name: '爱因斯坦',
    title: '相对论创立者',
    styleTag: '大胆的理论探索者',
    description: '喜欢从根本假设出发，重新审视习以为常的解释。遇到零散现象时，倾向寻找背后统一的结构，并敢于提出与直觉不同、但逻辑自洽的新想法。比起即时应用，更在意想法能否解释更多事实；需要时也会用推演和假想情境来检验方向。',
    profile: { application: 0.150, exploration: 0.720, evidence: 0.230, caution: 0.220, systems: 0.460, openness: 0.340 },
    portrait: {
      file: 'einstein.jpg',
      alt: '爱因斯坦肖像',
      author: 'Orren Jack Turner / Library of Congress',
      license: '公有领域',
      licenseUrl: PD_URL,
      sourceUrl: `${COMMONS}Albert_Einstein_Head_cleaned.jpg`,
      sourceLabel: 'Wikimedia Commons',
      note: '清理并缩放',
      position: '50% 20%',
    },
  },
  {
    id: 'curie',
    name: '居里夫人',
    title: '两届诺贝尔奖得主',
    styleTag: '坚定的未知探索者',
    description: '对新现象有持续的好奇心，愿意进入别人少走的领域，从大量原始样品和重复操作中一点点分离出答案。方向一旦确定，很少因枯燥或挫折停下。既敢于踏入未知，也清楚证据必须经得起反复检验；条件有限时，仍会想办法把实验做扎实。',
    profile: { application: 0.100, exploration: 0.520, evidence: 0.540, caution: 0.300, systems: 0.170, openness: 0.030 },
    portrait: {
      file: 'curie.jpg',
      alt: '居里夫人肖像',
      author: 'Henri Manuel',
      license: '公有领域',
      licenseUrl: PD_URL,
      sourceUrl: `${COMMONS}Marie_Curie_c._1920s.jpg`,
      sourceLabel: 'Wikimedia Commons',
      note: '缩放',
      position: '50% 18%',
    },
  },
  {
    id: 'darwin',
    name: '达尔文',
    title: '进化论奠基人之一',
    styleTag: '审慎的规律发现者',
    description: '善于长期观察和积累细节，不急着用单一案例解释全部现象。面对纷繁材料时，会反复比较差异、寻找重复出现的模式，并主动记下那些不符合预期的反例。提出看法前，习惯留出时间核验；更相信缓慢积累起来、经得起多角度核对的结论。',
    profile: { application: 0.170, exploration: 0.420, evidence: 0.550, caution: 0.360, systems: 0.660, openness: 0.020 },
    portrait: {
      file: 'darwin.jpg',
      alt: '达尔文肖像',
      author: 'Maull & Fox（Henry Maull & John Fox）',
      license: '公有领域',
      licenseUrl: PD_URL,
      sourceUrl: `${COMMONS}Charles_Darwin_seated_crop.jpg`,
      sourceLabel: 'Wikimedia Commons',
      note: '裁切',
      position: '45% 20%',
    },
  },
  {
    id: 'turing',
    name: '图灵',
    title: '计算机科学之父',
    styleTag: '前瞻的技术创新者',
    description: '愿意跳出既有框架思考问题，善于把抽象设想变成可操作的方法或工具，并关注它未来能被怎样使用。对新方法保持开放，不怕从零搭建；推进时也看重过程清晰、错误可追踪。面对限制，倾向重新定义问题，用更简洁的规则打开新的可能。',
    profile: { application: 0.420, exploration: 0.420, evidence: 0.220, caution: 0.100, systems: 0.320, openness: 0.580 },
    portrait: {
      file: 'turing.jpg',
      alt: '图灵肖像',
      author: 'Elliott & Fry',
      license: '公有领域',
      licenseUrl: PD_URL,
      sourceUrl: `${COMMONS}Alan_Turing_(1951)_(crop).jpg`,
      sourceLabel: 'Wikimedia Commons',
      note: '裁切',
      position: '50% 18%',
    },
  },
];

export function getScientist(id: ScientistId): ScientistProfile {
  const scientist = SCIENTISTS.find((item) => item.id === id);
  if (!scientist) throw new Error(`Unknown scientist: ${id}`);
  return scientist;
}
