import { useCallback } from 'react';
import { useGameStore } from '../game/store';
import { playSfx, type SfxName } from '../services/sound';

export function useSfx(): (name: SfxName) => void {
  const enabled = useGameStore((s) => s.settings.sound);
  return useCallback((name: SfxName) => playSfx(name, enabled), [enabled]);
}
