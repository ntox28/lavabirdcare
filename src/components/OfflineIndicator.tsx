import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2.5 rounded-lg border border-[#B58328]/40 bg-[#1B4332] px-3.5 py-2 text-xs font-medium text-[#FAF9F5] shadow-lg"
    >
      <WifiOff className="h-4 w-4 text-[#E6B85C]" />
      <span>Mode Offline — Menampilkan data tersimpan di perangkat</span>
    </div>
  );
};
