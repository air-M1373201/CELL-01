import { AnimatePresence, motion } from 'framer-motion';
import { CharacterPortrait } from './CharacterPortrait';
import { getCharacterPlacement, type StageCharacter, type StageMode } from './placements';

export interface CharacterStageProps {
  cast: StageCharacter[];
  /** 当前发言角色；系统发言或展示答题面板时传 null */
  speaking: StageCharacter | null;
  mode: StageMode;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * 角色站位层：根据当前剧情节点决定出场人物，并保持同一场景内人物位置稳定，
 * 只根据当前发言者切换气泡与轻微的明暗变化。
 */
export function CharacterStage({
  cast,
  speaking,
  mode,
  reducedMotion = false,
  className = '',
}: CharacterStageProps): JSX.Element {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} data-character-stage={mode} aria-hidden="true">
      <AnimatePresence initial={false}>
        {cast.map((id) => (
          <motion.div
            key={id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.4, ease: 'easeOut' }}
            className={`absolute ${getCharacterPlacement(mode, id, cast)}`}
          >
            <CharacterPortrait
              id={id}
              active={speaking === id}
              muted={mode === 'dialogue' && speaking !== null && speaking !== id}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
