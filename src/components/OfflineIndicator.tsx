import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[106px] lg:top-auto lg:bottom-5 left-4 right-4 sm:right-auto z-40 inline-flex items-center gap-2 rounded-xl bg-ink text-white px-3.5 py-2.5 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-300" />
      <span>Offline mode — savings are saved locally on this device.</span>
    </div>
  );
}
