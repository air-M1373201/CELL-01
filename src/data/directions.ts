import type { DirectionContent, DirectionId } from '../game/types';

export const DIRECTION_ORDER: DirectionId[] = ['health', 'agriculture', 'environment', 'basic'];
export const DIRECTIONS: Record<DirectionId, DirectionContent> = {
  health: {
    id: 'health', optionId: 'A', title: '医疗健康', icon: 'activity',
    invitation: '帮助研究疾病发生机制，辅助药物研发与个体化医学研究。',
    reply: '一个细胞受到影响后，还能恢复原来的状态吗？这可能是一条理解疾病的线索。',
    observation: '我们先看看细胞受到影响以后，能不能恢复原来的状态。',
    unexpectedFinding: '炎症反应逐渐减弱时，一条原本不活跃的细胞调节通路突然被激活了！',
    outlook: '今天，我们看到了细胞恢复过程中的一个例外。以后研究疾病时，我想再看看，这个例外在什么条件下会出现。',
    example: '细胞受影响后的恢复',
  },
  agriculture: {
    id: 'agriculture', optionId: 'B', title: '农业与食品', icon: 'sparkles',
    invitation: '帮助研究作物生长、环境适应及食品生产中的生物学问题。',
    reply: '你选了农业与食品。干旱过去以后，作物的细胞又会发生什么变化呢？',
    observation: '我们来看看植物细胞经历一段干旱后会怎样。',
    unexpectedFinding: '模拟干旱结束后，植物细胞里的一条调节通路才开始活跃起来！',
    outlook: '干旱过去，细胞里的变化还在继续。下次我们可以追踪作物恢复的那段时间。',
    example: '作物经历干旱后的变化',
  },
  environment: {
    id: 'environment', optionId: 'C', title: '环境保护', icon: 'globe-2',
    invitation: '帮助研究环境变化与污染物对生物细胞的影响。',
    reply: '环境里的污染物减少了，细胞会立刻恢复吗？我们从这个问题开始。',
    observation: '我们来看看外界污染物减少后，细胞会有什么反应。',
    unexpectedFinding: '模拟环境中的污染物已经被移除，但细胞内的一条调节通路仍然持续活跃！',
    outlook: '污染物移除后，那条通路还活跃了一阵。环境恢复和细胞恢复之间，也许有一段时间差。',
    example: '污染物移除后的反应',
  },
  basic: {
    id: 'basic', optionId: 'D', title: '基础生命科学', icon: 'dna',
    invitation: '帮助探索细胞内部尚未被充分理解的生命活动。',
    reply: '一直在变化的细胞，怎样让自己保持稳定？我也想知道。',
    observation: '我们来追踪细胞从变化中恢复稳定的过程。',
    unexpectedFinding: '在细胞恢复正常状态的过程中，同一条调节通路竟然反复启动了好几次！',
    outlook: '那条通路为什么会反复启动？这个小小的例外，给我们留下了下一个问题。',
    example: '调节通路反复启动',
  },
};

export const DIRECTION_OPTION_MAP: Record<string, DirectionId> = Object.fromEntries(
  DIRECTION_ORDER.map((id) => [DIRECTIONS[id].optionId, id]),
);

export const RESEARCH_TOPIC = '外界条件改变后，细胞怎样恢复稳定？';
export const PREDICTION = '这条通路活跃时，细胞会更快恢复稳定。';
