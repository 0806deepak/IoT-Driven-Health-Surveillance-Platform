import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  pendingCount: number;
  onSyncNow?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline,
  pendingCount,
  onSyncNow,
}) => {
  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-sm"
    >
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
      <span>
        {!isOnline
          ? `Offline Mode — Cached clinical data active${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}`
          : `${pendingCount} offline action(s) pending sync`}
      </span>
      {isOnline && pendingCount > 0 && onSyncNow && (
        <button
          type="button"
          onClick={onSyncNow}
          className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          Sync Now
        </button>
      )}
    </div>
  );
};
