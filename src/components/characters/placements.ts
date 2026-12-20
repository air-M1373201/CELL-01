export type StageCharacter = 'player' | 'cell' | 'researcher';
export type StageMode = 'dialogue' | 'decision';

/**
 * 角色站位统一在这里维护（均为 Tailwind 固定类名，便于构建时收集）。
 * solo：场景中只有玩家 + CELL-01（或只有研究员）；
 * withResearcher：研究员也在场，三人同时出现在场景中。
 */
type PlacementVariant = 'solo' | 'withResearcher';

const PLACEMENTS: Record<StageMode, Record<StageCharacter, Record<PlacementVariant, string>>> = {
  dialogue: {
    player: {
      solo: 'bottom-0 left-[-4%] h-[52%] sm:left-0 sm:h-[58%] lg:left-[3%] lg:h-[74%] lg:max-h-[660px] xl:left-[4%]',
      withResearcher:
        'bottom-0 left-[-6%] h-[46%] sm:left-0 sm:h-[60%] lg:left-[3%] lg:h-[74%] lg:max-h-[660px] xl:left-[4%]',
    },
    cell: {
      solo: 'bottom-[20%] right-[2%] w-[46%] max-w-[200px] sm:bottom-[22%] sm:right-[4%] sm:w-[36%] sm:max-w-[230px] lg:bottom-auto lg:left-[50%] lg:right-auto lg:top-[24%] lg:w-[21vw] lg:min-w-[230px] lg:max-w-[300px]',
      withResearcher:
        'bottom-[32%] left-1/2 w-[32%] max-w-[132px] -translate-x-1/2 sm:bottom-[34%] sm:max-w-[160px] lg:bottom-auto lg:left-[50%] lg:translate-x-0 lg:top-[24%] lg:w-[21vw] lg:min-w-[230px] lg:max-w-[300px]',
    },
    researcher: {
      solo: 'bottom-0 right-0 h-[50%] sm:right-[2%] sm:h-[56%] lg:right-[3%] lg:h-[76%] lg:max-h-[680px] xl:right-[4%]',
      withResearcher:
        'bottom-0 right-[-6%] h-[48%] sm:right-0 sm:h-[60%] lg:right-[3%] lg:h-[76%] lg:max-h-[680px] xl:right-[4%]',
    },
  },
  decision: {
    player: {
      solo: 'bottom-0 left-0 h-[92%] sm:left-[4%] lg:left-[2%] lg:h-[58%] lg:max-h-[470px]',
      withResearcher: 'bottom-0 left-0 h-[92%] sm:left-[4%] lg:left-[2%] lg:h-[58%] lg:max-h-[470px]',
    },
    cell: {
      solo: 'bottom-[12%] right-[12%] w-[30%] max-w-[110px] sm:right-[18%] lg:bottom-auto lg:left-[42%] lg:right-auto lg:top-[30%] lg:w-[22vw] lg:min-w-[180px] lg:max-w-[220px]',
      withResearcher:
        'bottom-[16%] left-1/2 w-[26%] max-w-[96px] -translate-x-1/2 lg:bottom-auto lg:left-[42%] lg:top-[30%] lg:w-[22vw] lg:min-w-[180px] lg:max-w-[220px] lg:-translate-x-0',
    },
    researcher: {
      solo: 'bottom-0 right-0 h-[92%] sm:right-[4%] lg:right-[2%] lg:h-[60%] lg:max-h-[480px]',
      withResearcher: 'bottom-0 right-0 h-[92%] sm:right-[4%] lg:right-[2%] lg:h-[60%] lg:max-h-[480px]',
    },
  },
};

export function getCharacterPlacement(mode: StageMode, id: StageCharacter, cast: StageCharacter[]): string {
  const variant: PlacementVariant = cast.includes('researcher') ? 'withResearcher' : 'solo';
  return PLACEMENTS[mode][id][variant];
}
