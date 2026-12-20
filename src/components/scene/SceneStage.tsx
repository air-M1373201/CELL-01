import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getStoryContext } from '../../game/branching';
import type { GameSession, ScenePreview, StoryNode } from '../../game/types';
import {
  CellScene,
  CoreScene,
  InvitationsScene,
  LinkScene,
  PermissionsScene,
  SignalScene,
  UpgradeScene,
} from './SceneScenesA';
import {
  CrisisScene,
  FutureScene,
  InvestigationScene,
  LetterScene,
  PredictionScene,
  ReportScene,
  ShowcaseScene,
} from './SceneScenesB';
import type { SceneProps } from './sceneTypes';

const SCENES: Record<StoryNode['visual'], (props: SceneProps) => JSX.Element> = {
  core: CoreScene,
  invitations: InvitationsScene,
  upgrade: UpgradeScene,
  link: LinkScene,
  permissions: PermissionsScene,
  cell: CellScene,
  signal: SignalScene,
  report: ReportScene,
  showcase: ShowcaseScene,
  prediction: PredictionScene,
  crisis: CrisisScene,
  investigation: InvestigationScene,
  future: FutureScene,
  letter: LetterScene,
};

export function SceneStage({
  session,
  node,
  preview,
  dim = false,
}: {
  session: GameSession;
  node: StoryNode;
  preview: ScenePreview;
  dim?: boolean;
}): JSX.Element {
  const ctx = useMemo(() => getStoryContext(session), [session]);
  const Scene = SCENES[node.visual] ?? CoreScene;
  const isFeedback = node.kind === 'feedback';

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={node.id}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        >
          <Scene node={node} ctx={ctx} preview={preview} isFeedback={isFeedback} />
        </motion.div>
      </AnimatePresence>

      {/* 决策阶段：压低场景亮度，把视觉重点让给作答面板 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 bg-ink/50 transition-opacity duration-300 ${
          dim ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
