import { useSyncExternalStore } from 'react';
import { surveyService } from '../../services/surveyService';

function subscribe(notify: () => void) {
  window.addEventListener('cell01:sync', notify);
  return () => window.removeEventListener('cell01:sync', notify);
}

export function SyncStatus({ sessionId }: { sessionId: string }) {
  const status = useSyncExternalStore(subscribe, () => surveyService.getSyncState?.(sessionId));
  if (!status) return null;
  return (
    <div className="relative z-10 text-center text-xs text-frost/80" role="status">
      {status === 'synced' ? '已同步' : status === 'pending' ? '已保存到本机，正在同步' : (
        <>
          已保存在本机，尚未同步。
          <button type="button" className="text-cyanx underline" onClick={() =>
            void surveyService.retrySync?.(sessionId).catch(() => undefined)}>重试同步</button>
        </>
      )}
    </div>
  );
}
