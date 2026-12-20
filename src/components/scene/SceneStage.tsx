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

const STATUS_DOT: Record<StoryNode['cellState'], string> = {
  idle: 'bg-frost/50',
  talking: 'bg-cyanx',
  thinking: 'bg-bluex',
  analyzing: 'bg-cyanx',
  alert: 'bg-alertx',
  complete: 'bg-cyanx',
};

export function SceneStage({
  session,
  node,
  preview,
}: {
  session: GameSession;
  node: StoryNode;
  preview: ScenePreview;
}): JSX.Element {
  const ctx = useMemo(() => getStoryContext(session), [session]);
  const Scene = SCENES[node.visual] ?? CoreScene;
  const isFeedback = node.kind === 'feedback';
  const isAlert = node.cellState === 'alert';

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden rounded-xl border border-cyanx/20 bg-abyss/45 shadow-[inset_0_0_60px_rgba(0,217,255,0.05)]">
      {/* 场景 HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3.5 pb-2 pt-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${isAlert ? 'bg-alertx' : 'bg-cyanx'} ${
              isAlert ? 'animate-pulse' : ''
            }`}
          />
          <span className="truncate font-hud text-[11px] font-semibold tracking-[0.16em] text-frost/70">
            {node.sceneLabel}
          </span>
        </div>
        <div
          className={`flex shrink-0 items-center gap-1.5 border px-2 py-0.5 text-[10px] tracking-wide ${
            isAlert
              ? 'border-alertx/45 bg-alertx/10 text-alertx'
              : 'border-cyanx/25 bg-ink/55 text-cyanx/85'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[node.cellState]} ${isAlert ? 'animate-ping' : ''}`} />
          <span className="hidden sm:inline text-frost/50">CELL-01</span>
          {node.cellStatusLabel}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={node.id}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.01 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
        >
          <Scene node={node} ctx={ctx} preview={preview} isFeedback={isFeedback} />
        </motion.div>
      </AnimatePresence>

      {/* 边角装饰 */}
      <div className="pointer-events-none absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-cyanx/35" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-cyanx/35" />
    </div>
  );
}
