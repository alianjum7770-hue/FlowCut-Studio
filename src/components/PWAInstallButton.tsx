import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { UILanguage } from '../types';

interface PWAInstallButtonProps {
  language: UILanguage;
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const label = language === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-md border border-[#E5A93C]/50 bg-[#E5A93C]/10 px-2.5 py-1 text-xs font-medium text-[#F9E3B4] transition-colors hover:bg-[#E5A93C]/20 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        {label}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.14] bg-[#13151B] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#E5A93C]/50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#E5A93C]" />
          {label}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#13151B] p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {language === 'hi' ? 'iPhone / iPad पर इंस्टॉल करें' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#D1D5DB]">
                {language === 'hi' ? (
                  <>
                    1. Safari में नीचे <strong>Share</strong> बटन दबाएं।<br />
                    2. स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें।
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in Safari.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#E5A93C] py-2 text-sm font-semibold text-[#0B0C0F] hover:bg-[#F0B850] cursor-pointer"
              >
                {language === 'hi' ? 'समझ गया' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
