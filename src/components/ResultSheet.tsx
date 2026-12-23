import { ArrowRight, RotateCcw, Star } from 'lucide-react';
import type { SliceEvaluation } from '../game/types';

interface ResultSheetProps {
  evaluation: SliceEvaluation;
  isLastLevel: boolean;
  onNext: () => void;
  onRetry: () => void;
}

export function ResultSheet({
  evaluation,
  isLastLevel,
  onNext,
  onRetry,
}: ResultSheetProps) {
  const {
    accuracy,
    stars,
    passed,
    verdict,
    verdictLabel,
    weightLeftDisplay,
    weightRightDisplay,
    totalWeight,
    coinsEarned,
  } = evaluation;

  const leftPct = totalWeight > 0 ? Math.round((evaluation.weightLeft / totalWeight) * 100) : 50;
  const rightPct = 100 - leftPct;

  const headlineColor =
    verdict === 'perfect'
      ? 'text-[#d97706]'
      : verdict === 'amazing'
        ? 'text-[#16a34a]'
        : verdict === 'great'
          ? 'text-[#0284c7]'
          : verdict === 'passed'
            ? 'text-[#22c55e]'
            : 'text-[#e11d48]';

  // Gentle seesaw tilt based on imbalance (-14deg to +14deg)
  const imbalance = Math.max(-1, Math.min(1, (evaluation.weightRight - evaluation.weightLeft) / Math.max(1, totalWeight)));
  const beamTilt = imbalance * 24;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-5 sm:pb-7">
      <div className="pointer-events-auto animate-pop-in toy-card w-full max-w-[420px] rounded-[28px] px-5 pt-4 pb-5">
        {/* Verdict & 3 chunky animated Star sockets */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 -mt-9 mb-1">
            {[0, 1, 2].map((i) => {
              const filled = i < stars;
              const isMid = i === 1;
              return (
                <div
                  key={i}
                  className={filled ? 'animate-star-pop' : ''}
                  style={{ animationDelay: `${i * 110}ms` }}
                >
                  <Star
                    className={`${isMid ? 'h-12 w-12 -mt-2' : 'h-10 w-10'} drop-shadow-[0_3px_0_rgba(43,35,56,0.28)] ${
                      filled
                        ? 'fill-[#fbbf24] text-[#2b2338]'
                        : 'fill-[#e5dfd5] text-[#2b2338]/40'
                    }`}
                    strokeWidth={2.5}
                  />
                </div>
              );
            })}
          </div>

          <h2 className={`font-display text-3xl font-bold tracking-tight ${headlineColor}`}>
            {verdictLabel}
          </h2>

          <div className="mt-1 flex items-center gap-3 text-sm font-bold text-[#2b2338]/75">
            <span className="font-display text-lg text-[#2b2338] tabular-nums">
              {accuracy}% Balance
            </span>
            {passed && coinsEarned > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-display text-base text-[#b45309] tabular-nums">
                  <span className="inline-block h-3.5 w-3.5 rounded-full border-[1.8px] border-[#2b2338] bg-[#fbbf24]" />
                  +{coinsEarned}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Diegetic mini balance seesaw scale showing real gram split */}
        <div className="mt-3 mb-4 flex flex-col items-center">
          <div className="relative flex w-full items-end justify-center pt-2 pb-1">
            <div
              className="flex w-full max-w-[290px] items-center justify-between border-b-[5px] border-[#2b2338] pb-1.5 transition-transform duration-500 ease-out"
              style={{ transform: `rotate(${beamTilt}deg)` }}
            >
              <div className="flex flex-col items-start">
                <span className="font-display text-xl font-bold leading-none text-[#2b2338] tabular-nums">
                  {weightLeftDisplay}g
                </span>
                <span className="text-xs font-extrabold text-[#2b2338]/60 tabular-nums">
                  {leftPct}%
                </span>
              </div>
              <div className="h-3 w-3 rounded-full border-2 border-[#2b2338] bg-[#fbbf24]" />
              <div className="flex flex-col items-end">
                <span className="font-display text-xl font-bold leading-none text-[#2b2338] tabular-nums">
                  {weightRightDisplay}g
                </span>
                <span className="text-xs font-extrabold text-[#2b2338]/60 tabular-nums">
                  {rightPct}%
                </span>
              </div>
            </div>
          </div>
          {/* Fulcrum triangle */}
          <div className="h-0 w-0 border-x-[9px] border-b-[10px] border-x-transparent border-b-[#2b2338]" />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            aria-label="Retry level"
            className={`toy-btn ${
              passed ? 'toy-btn-cream px-5' : 'toy-btn-coral flex-1'
            } flex items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-lg font-bold cursor-pointer`}
          >
            <RotateCcw className="h-5 w-5" strokeWidth={2.8} />
            <span>{passed ? 'Retry' : 'Try Again'}</span>
          </button>

          {passed && (
            <button
              type="button"
              data-start="true"
              onClick={onNext}
              className="toy-btn toy-btn-green flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 px-6 font-display text-xl font-bold cursor-pointer"
            >
              <span>{isLastLevel ? 'Play Again' : 'Next Level'}</span>
              <ArrowRight className="h-6 w-6" strokeWidth={3} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
