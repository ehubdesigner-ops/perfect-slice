import { Grid3X3, Play, Star, Volume2, VolumeX } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  coins: number;
  totalStars: number;
  highestUnlocked: number;
  totalLevels: number;
  muted: boolean;
  onPlay: () => void;
  onOpenLevels: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  coins,
  totalStars,
  highestUnlocked,
  totalLevels,
  muted,
  onPlay,
  onOpenLevels,
  onToggleMute,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-5 py-6 sm:py-8">
      {/* Top quiet utility bar */}
      <div className="pointer-events-auto flex w-full max-w-[440px] items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#2b2338] bg-[#fffdf9] px-3 py-1.5 shadow-[0_3px_0_rgba(43,35,56,0.16)]">
            <span className="inline-block h-4 w-4 rounded-full border-2 border-[#2b2338] bg-[#fbbf24]" />
            <span className="font-display text-sm font-bold tabular-nums text-[#2b2338]">
              {coins}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#2b2338] bg-[#fffdf9] px-3 py-1.5 shadow-[0_3px_0_rgba(43,35,56,0.16)]">
            <Star className="h-4 w-4 fill-[#fbbf24] text-[#2b2338]" strokeWidth={2.5} />
            <span className="font-display text-sm font-bold tabular-nums text-[#2b2338]">
              {totalStars}/{totalLevels * 3}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="toy-btn toy-btn-cream flex h-11 w-11 items-center justify-center rounded-2xl cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-5 w-5" strokeWidth={2.6} />
          ) : (
            <Volume2 className="h-5 w-5" strokeWidth={2.6} />
          )}
        </button>
      </div>

      {/* Upper emblem lockup (center left clear for live 3D spinning hero object!) */}
      <div className="mt-2 flex flex-col items-center">
        <svg
          viewBox="0 0 380 128"
          className="w-[300px] sm:w-[350px] drop-shadow-[0_6px_0_rgba(43,35,56,0.16)]"
          role="img"
          aria-label="PERFECT SLICE!"
        >
          {/* Decorative angled slice slash ribbon behind title */}
          <line
            x1="28"
            y1="100"
            x2="352"
            y2="24"
            stroke="#fbbf24"
            strokeWidth="11"
            strokeLinecap="round"
            opacity="0.95"
          />
          <line
            x1="28"
            y1="100"
            x2="352"
            y2="24"
            stroke="#2b2338"
            strokeWidth="15"
            strokeLinecap="round"
            opacity="0.22"
          />
          {/* Top word: PERFECT */}
          <text
            x="190"
            y="58"
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize="54"
            fill="#ff6b4a"
            stroke="#2b2338"
            strokeWidth="11"
            paintOrder="stroke fill"
            letterSpacing="2"
          >
            PERFECT
          </text>
          {/* Bottom word: SLICE! */}
          <text
            x="190"
            y="108"
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize="56"
            fill="#fffdf8"
            stroke="#2b2338"
            strokeWidth="11"
            paintOrder="stroke fill"
            letterSpacing="3"
          >
            SLICE!
          </text>
        </svg>

        <p className="mt-1 font-display text-sm font-semibold tracking-[0.14em] text-[#2b2338]/80">
          CUT SMART. BALANCE PERFECT.
        </p>
      </div>

      {/* Spacer keeps central 3D hero object completely unobstructed */}
      <div className="flex-1" />

      {/* Bottom primary actions */}
      <div className="pointer-events-auto flex w-full max-w-[360px] flex-col items-center gap-3 pb-2">
        <button
          type="button"
          data-start="true"
          onClick={onPlay}
          className="toy-btn toy-btn-coral flex w-full items-center justify-center gap-3 rounded-3xl py-4 px-8 font-display text-2xl font-bold tracking-wide cursor-pointer"
        >
          <Play className="h-7 w-7 fill-white text-white" strokeWidth={2.5} />
          <span>{highestUnlocked > 1 ? `PLAY LV ${highestUnlocked}` : 'PLAY'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenLevels}
          className="toy-btn toy-btn-cream flex w-full items-center justify-center gap-2.5 rounded-2xl py-3 px-6 font-display text-lg font-bold cursor-pointer"
        >
          <Grid3X3 className="h-5 w-5" strokeWidth={2.6} />
          <span>LEVELS ({totalLevels})</span>
        </button>

        <PWAInstallButton />
      </div>
    </div>
  );
}
