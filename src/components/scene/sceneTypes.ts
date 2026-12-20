import type { MotionProps } from 'framer-motion';
import type { ScenePreview, StoryContext, StoryNode } from '../../game/types';

export interface SceneProps {
  node: StoryNode;
  ctx: StoryContext;
  preview: ScenePreview;
  isFeedback: boolean;
}

// framer-motion 11 的 SVG pathLength 目标类型与当前 @types/react 不兼容，经 MotionProps 索引类型传递（运行时行为不变）
export function pathInitial(pathLength: number, opacity?: number): MotionProps['initial'] {
  return (opacity === undefined ? { pathLength } : { pathLength, opacity }) as unknown as MotionProps['initial'];
}

export function pathAnimate(opacity?: number): MotionProps['animate'] {
  return (opacity === undefined ? { pathLength: 1 } : { pathLength: 1, opacity }) as unknown as MotionProps['animate'];
}
