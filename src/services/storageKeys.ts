export const STORAGE_KEYS = {
  sessions: 'cell01.survey.v1.sessions',
  responses: 'cell01.survey.v1.responses',
  currentSessionId: 'cell01.game.v1.currentSessionId',
  settings: 'cell01.settings.v1',
  adminUnlocked: 'cell01.admin.v1.unlocked',
} as const;

export const DATA_CHANGE_EVENT = 'cell01:data-changed';
