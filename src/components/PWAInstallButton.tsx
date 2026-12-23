import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as installed app on Android/iOS
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install app on phone"
        className="toy-btn toy-btn-gold flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 px-5 font-display text-base font-bold cursor-pointer"
      >
        <Download className="h-4.5 w-4.5" strokeWidth={2.7} />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2b2338]/50 px-5">
          <div className="animate-pop-in toy-card w-full max-w-[360px] rounded-[28px] p-5 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-[#ff6b4a]" strokeWidth={2.6} />
                <h2 className="font-display text-xl font-bold text-[#2b2338]">
                  Install on Mobile
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="toy-btn toy-btn-cream flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer"
              >
                <X className="h-4.5 w-4.5" strokeWidth={2.8} />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm font-bold text-[#2b2338]/85">
                <li>1. Open this game in Safari on your iPhone or iPad.</li>
                <li>2. Tap the Share button at the bottom of the screen.</li>
                <li>3. Scroll down and tap Add to Home Screen.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm font-bold text-[#2b2338]/85">
                <li>1. Open the published game URL in Chrome on Android.</li>
                <li>2. Tap the 3-dot menu in the top-right corner.</li>
                <li>3. Tap Install app or Add to Home screen.</li>
                <li>4. Launch PERFECT SLICE! full-screen and offline like a native game.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="toy-btn toy-btn-coral mt-4 w-full rounded-2xl py-2.5 font-display text-base font-bold cursor-pointer"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
