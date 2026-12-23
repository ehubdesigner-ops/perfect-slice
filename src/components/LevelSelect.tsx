import { ArrowLeft, Lock, Star } from 'lucide-react';
import { CHAPTERS, LEVELS } from '../game/levels';
import type { SaveData } from '../game/types';

interface LevelSelectProps {
  save: SaveData;
  currentLevel: number;
  onSelectLevel: (levelNum: number) => void;
  onBack: () => void;
}

export function LevelSelect({
  save,
  currentLevel,
  onSelectLevel,
  onBack,
}: LevelSelectProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center bg-[#fff3e4] px-4 py-5">
      {/* Top Bar */}
      <div className="flex w-full max-w-[460px] items-center justify-between pb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="toy-btn toy-btn-cream flex h-11 w-11 items-center justify-center rounded-2xl cursor-pointer"
        >
          <ArrowLeft className="h-6 w-6" strokeWidth={2.8} />
        </button>

        <h1 className="font-display text-2xl font-bold text-[#2b2338]">
          Select Level
        </h1>

        <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#2b2338] bg-[#fffdf9] px-3 py-1.5 shadow-[0_3px_0_rgba(43,35,56,0.14)]">
          <Star className="h-4 w-4 fill-[#fbbf24] text-[#2b2338]" strokeWidth={2.5} />
          <span className="font-display text-sm font-bold tabular-nums text-[#2b2338]">
            {Object.values(save.levels).reduce((acc, l) => acc + l.stars, 0)}/{LEVELS.length * 3}
          </span>
        </div>
      </div>

      {/* Scrollable Chapter Grid */}
      <div className="custom-scroll w-full max-w-[460px] flex-1 space-y-5 pb-6 pr-1">
        {CHAPTERS.map((chap) => {
          const levels = LEVELS.filter(
            (l) => l.level >= chap.range[0] && l.level <= chap.range[1]
          );
          return (
            <section key={chap.name}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="font-display text-lg font-bold text-[#2b2338]">
                  {chap.name}
                </h2>
                <span className="text-xs font-extrabold text-[#2b2338]/60 tabular-nums">
                  LV {chap.range[0]}–{chap.range[1]}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                {levels.map((lv) => {
                  const unlocked = lv.level <= save.highestUnlocked;
                  const prog = save.levels[lv.level];
                  const isCurrent = lv.level === currentLevel;
                  return (
                    <button
                      key={lv.level}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectLevel(lv.level)}
                      aria-label={`Level ${lv.level}: ${lv.title}${unlocked ? '' : ' (Locked)'}`}
                      className={`toy-btn flex aspect-square flex-col items-center justify-center rounded-2xl border-[2.5px] border-[#2b2338] p-1 ${
                        !unlocked
                          ? 'bg-[#e9dfd3] text-[#2b2338]/40 opacity-75 shadow-[0_3px_0_rgba(43,35,56,0.12)] cursor-not-allowed'
                          : isCurrent
                            ? 'bg-[#ff6b4a] text-white shadow-[0_4px_0_#c93b1e] cursor-pointer'
                            : prog?.completed
                              ? 'bg-[#fffdf9] text-[#2b2338] shadow-[0_4px_0_rgba(43,35,56,0.18)] cursor-pointer'
                              : 'bg-[#fef3c7] text-[#2b2338] shadow-[0_4px_0_#d97706] cursor-pointer'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <span className="font-display text-lg font-bold leading-none tabular-nums">
                            {lv.level}
                          </span>
                          <div className="mt-1 flex items-center gap-0.5">
                            {[0, 1, 2].map((s) => (
                              <Star
                                key={s}
                                className={`h-2.5 w-2.5 ${
                                  prog && s < prog.stars
                                    ? 'fill-[#fbbf24] text-[#2b2338]'
                                    : isCurrent
                                      ? 'fill-white/30 text-white/60'
                                      : 'fill-[#e5dfd5] text-[#2b2338]/30'
                                }`}
                                strokeWidth={2}
                              />
                            ))}
                          </div>
                        </>
                      ) : (
                        <Lock className="h-4 w-4" strokeWidth={2.5} />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
