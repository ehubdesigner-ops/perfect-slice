import { Grid3X3, Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  levelNumber: number;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onLevels: () => void;
  onHome: () => void;
  onToggleMute: () => void;
}

export function PauseModal({
  levelNumber,
  muted,
  onResume,
  onRestart,
  onLevels,
  onHome,
  onToggleMute,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2b2338]/45 px-5">
      <div className="animate-pop-in toy-card w-full max-w-[340px] rounded-[30px] px-6 py-6 text-center">
        <h2 className="font-display text-3xl font-bold text-[#2b2338]">Paused</h2>
        <p className="mt-0.5 text-sm font-bold text-[#2b2338]/65 tabular-nums">
          Level {levelNumber}
        </p>

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="toy-btn toy-btn-green flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 font-display text-xl font-bold cursor-pointer"
          >
            <Play className="h-5 w-5 fill-white" strokeWidth={2.5} />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="toy-btn toy-btn-gold flex w-full items-center justify-center gap-2.5 rounded-2xl py-3 font-display text-lg font-bold cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" strokeWidth={2.6} />
            <span>Restart</span>
          </button>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onLevels}
              aria-label="Open level selection"
              className="toy-btn toy-btn-cream flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold cursor-pointer"
            >
              <Grid3X3 className="h-5 w-5" strokeWidth={2.4} />
              <span>Levels</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="toy-btn toy-btn-cream flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold cursor-pointer"
            >
              {muted ? (
                <VolumeX className="h-5 w-5" strokeWidth={2.4} />
              ) : (
                <Volume2 className="h-5 w-5" strokeWidth={2.4} />
              )}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={onHome}
              aria-label="Go to home screen"
              className="toy-btn toy-btn-cream flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold cursor-pointer"
            >
              <Home className="h-5 w-5" strokeWidth={2.4} />
              <span>Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
