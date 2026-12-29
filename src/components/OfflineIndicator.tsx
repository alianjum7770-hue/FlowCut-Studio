import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { UILanguage } from '../types';

export function OfflineIndicator({ language }: { language: UILanguage }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-[#1B1811] px-3.5 py-2 text-xs font-medium text-[#F9E3B4] shadow-lg md:bottom-4">
      <WifiOff className="h-3.5 w-3.5 text-[#E5A93C]" />
      {language === 'hi'
        ? 'ऑफ़लाइन मोड — सेव किया गया प्रोजेक्ट उपलब्ध है।'
        : 'Offline mode — cached app & saved project available.'}
    </div>
  );
}
