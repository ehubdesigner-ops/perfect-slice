/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Pause, RotateCcw, Scale, Volume2, VolumeX } from 'lucide-react';
import { LevelSelect } from './components/LevelSelect';
import { PauseModal } from './components/PauseModal';
import { ResultSheet } from './components/ResultSheet';
import { SliceViewport } from './components/SliceViewport';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { getLevelByNumber, LEVELS } from './game/levels';
import { computeLevelTotalMass } from './game/physics';
import { getTotalStars, loadSaveData, persistSaveData } from './game/storage';
import type { GameScreen, SaveData, SliceEvaluation } from './game/types';

const HINT_COST = 15;

export default function App() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSaveData();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<GameScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [levelNumber, setLevelNumber] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const lvParam = Number(params.get('level'));
      if (Number.isFinite(lvParam) && lvParam >= 1 && lvParam <= LEVELS.length) {
        return Math.floor(lvParam);
      }
    }
    return 1;
  });

  const [evaluation, setEvaluation] = useState<SliceEvaluation | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [hintUsedThisLevel, setHintUsedThisLevel] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [badgePos, setBadgePos] = useState<{
    left: { x: number; y: number } | null;
    right: { x: number; y: number } | null;
  }>({ left: null, right: null });
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const level = useMemo(() => getLevelByNumber(levelNumber), [levelNumber]);
  const totalWeightDisplay = useMemo(
    () => Math.round(computeLevelTotalMass(level.objects)),
    [level]
  );
  const totalStars = useMemo(() => getTotalStars(save), [save]);

  // Sync game state to document.body.dataset.state for testability
  useEffect(() => {
    if (screen === 'result') {
      document.body.dataset.state = 'gameover';
    } else if (screen === 'levels') {
      document.body.dataset.state = 'levels';
    } else {
      document.body.dataset.state = screen;
    }
  }, [screen]);

  const showQuickNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 1600);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  const startLevel = useCallback((num: number) => {
    const clamped = Math.max(1, Math.min(LEVELS.length, num));
    setLevelNumber(clamped);
    setEvaluation(null);
    setShowHint(false);
    setHintUsedThisLevel(false);
    setBadgePos({ left: null, right: null });
    setResetToken((t) => t + 1);
    setScreen('playing');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);

  const handlePlayFromTitle = useCallback(() => {
    soundEngine.playClick();
    startLevel(Math.min(save.highestUnlocked, LEVELS.length));
  }, [save.highestUnlocked, startLevel]);

  const handleToggleMute = useCallback(() => {
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.playClick();
      return { ...prev, muted: nextMuted };
    });
  }, [updateSave]);

  const handleSliceComplete = useCallback(
    (ev: SliceEvaluation) => {
      setEvaluation(ev);
      setScreen('result');

      if (ev.passed) {
        soundEngine.playSuccess(ev.verdict === 'perfect');
        updateSave((prev) => {
          const existing = prev.levels[level.level];
          const bestStars = Math.max(existing?.stars ?? 0, ev.stars) as 0 | 1 | 2 | 3;
          const bestAcc = Math.max(existing?.bestAccuracy ?? 0, ev.accuracy);
          const nextUnlocked = Math.min(
            LEVELS.length,
            Math.max(prev.highestUnlocked, level.level + 1)
          );
          return {
            ...prev,
            highestUnlocked: nextUnlocked,
            coins: prev.coins + ev.coinsEarned,
            levels: {
              ...prev.levels,
              [level.level]: {
                stars: bestStars,
                bestAccuracy: bestAcc,
                completed: true,
              },
            },
          };
        });
      } else {
        soundEngine.playFail();
      }
    },
    [level.level, updateSave]
  );

  const handleRetry = useCallback(() => {
    soundEngine.playClick();
    setEvaluation(null);
    setShowHint(false);
    setBadgePos({ left: null, right: null });
    setResetToken((t) => t + 1);
    setScreen('playing');
  }, []);

  const handleNextLevel = useCallback(() => {
    soundEngine.playClick();
    if (levelNumber >= LEVELS.length) {
      startLevel(1);
    } else {
      startLevel(levelNumber + 1);
    }
  }, [levelNumber, startLevel]);

  const handleHint = useCallback(() => {
    if (evaluation || showHint) return;
    if (hintUsedThisLevel || save.coins >= HINT_COST) {
      if (!hintUsedThisLevel) {
        updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins - HINT_COST) }));
        setHintUsedThisLevel(true);
      }
      soundEngine.playHint();
      setShowHint(true);
      showQuickNotice('Golden line shows the balance!');
    } else {
      showQuickNotice(`Need ${HINT_COST} coins for a hint`);
    }
  }, [evaluation, showHint, hintUsedThisLevel, save.coins, updateSave, showQuickNotice]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (screen === 'title') {
          e.preventDefault();
          handlePlayFromTitle();
        } else if (screen === 'result' && evaluation?.passed) {
          e.preventDefault();
          handleNextLevel();
        }
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (screen === 'playing') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        } else if (screen === 'levels') {
          setScreen('title');
        }
      } else if (e.key.toLowerCase() === 'r') {
        if (screen === 'playing' || screen === 'result' || screen === 'paused') {
          handleRetry();
        }
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, evaluation, handlePlayFromTitle, handleNextLevel, handleRetry, handleToggleMute]);

  const progressPct = (level.level / LEVELS.length) * 100;

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden select-none">
      {/* Live 3D WebGL viewport (always mounted so scene transitions stay smooth) */}
      <SliceViewport
        level={level}
        screen={screen}
        showHint={showHint}
        resetToken={resetToken}
        evaluation={evaluation}
        onSliceComplete={handleSliceComplete}
        onSliceStartAudio={(cat) => soundEngine.playSlice(cat)}
        onBadgeUpdate={setBadgePos}
      />

      {/* TITLE SCREEN */}
      {screen === 'title' && (
        <TitleOverlay
          coins={save.coins}
          totalStars={totalStars}
          highestUnlocked={save.highestUnlocked}
          totalLevels={LEVELS.length}
          muted={save.muted}
          onPlay={handlePlayFromTitle}
          onOpenLevels={() => {
            soundEngine.playClick();
            setScreen('levels');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* GAMEPLAY / RESULT HUD */}
      {(screen === 'playing' || screen === 'result' || screen === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 pt-4 pb-5 sm:py-6">
          {/* TOP BAR */}
          <div className="pointer-events-auto flex w-full max-w-[440px] flex-col gap-3">
            <div className="flex items-center justify-between gap-2.5">
              {/* Level pill + progress bar */}
              <div className="flex flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setScreen('levels');
                  }}
                  aria-label="Open level selector"
                  className="toy-btn toy-btn-cream shrink-0 rounded-2xl px-3.5 py-2 font-display text-base font-bold tabular-nums cursor-pointer"
                >
                  LV {level.level}
                </button>
                <div className="h-3.5 flex-1 overflow-hidden rounded-full border-[2.5px] border-[#2b2338] bg-[#fffdf9] shadow-[0_2px_0_rgba(43,35,56,0.14)]">
                  <div
                    className="h-full rounded-full bg-[#22c55e] transition-all duration-300"
                    style={{ width: `${Math.max(4, progressPct)}%` }}
                  />
                </div>
              </div>

              {/* Coins */}
              <div className="flex shrink-0 items-center gap-1.5 rounded-2xl border-[2.5px] border-[#2b2338] bg-[#fffdf9] px-3 py-1.5 shadow-[0_3px_0_rgba(43,35,56,0.15)]">
                <span className="inline-block h-4 w-4 rounded-full border-2 border-[#2b2338] bg-[#fbbf24]" />
                <span className="font-display text-sm font-bold tabular-nums text-[#2b2338]">
                  {save.coins}
                </span>
              </div>

              {/* Mute */}
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={save.muted ? 'Unmute sound' : 'Mute sound'}
                tabIndex={-1}
                className="toy-btn toy-btn-cream flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl cursor-pointer"
              >
                {save.muted ? (
                  <VolumeX className="h-4.5 w-4.5" strokeWidth={2.7} />
                ) : (
                  <Volume2 className="h-4.5 w-4.5" strokeWidth={2.7} />
                )}
              </button>

              {/* Pause */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('paused');
                }}
                aria-label="Pause game"
                tabIndex={-1}
                className="toy-btn toy-btn-cream flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl cursor-pointer"
              >
                <Pause className="h-4.5 w-4.5" strokeWidth={2.8} />
              </button>
            </div>

            {/* UPPER TARGET INDICATOR */}
            <div className="flex flex-col items-center pt-0.5 text-center">
              <div className="inline-flex items-center gap-2 rounded-2xl border-[2.5px] border-[#2b2338] bg-[#fffdf9] px-4 py-1.5 shadow-[0_3px_0_rgba(43,35,56,0.14)]">
                <Scale className="h-4.5 w-4.5 text-[#ff6b4a]" strokeWidth={2.7} />
                <span className="font-display text-lg font-bold tracking-wide text-[#2b2338] tabular-nums">
                  50% / 50%
                </span>
                <span aria-hidden="true" className="text-[#2b2338]/35">
                  ·
                </span>
                <span className="font-display text-sm font-bold text-[#2b2338]/75 tabular-nums">
                  {totalWeightDisplay}g
                </span>
              </div>

              <p className="mt-1.5 font-display text-base font-semibold text-[#2b2338]/85">
                {level.title} — {level.subtitle}
              </p>

              {level.hasUnevenWeight && !evaluation && (
                <span className="mt-0.5 text-xs font-extrabold tracking-wide text-[#b45309]">
                  Look closely at the heavy core mark (kg)
                </span>
              )}
            </div>
          </div>

          {/* Live feedback toast (e.g. insufficient coins or hint activated) */}
          {notice && (
            <div className="animate-pop-in rounded-2xl border-2 border-[#2b2338] bg-[#fef3c7] px-4 py-1.5 font-display text-sm font-bold text-[#2b2338] shadow-[0_3px_0_rgba(43,35,56,0.16)]">
              {notice}
            </div>
          )}

          {/* BOTTOM CONTROLS (hidden during result sheet) */}
          {screen === 'playing' && (
            <div className="pointer-events-auto flex w-full max-w-[440px] flex-col items-center gap-3 pb-1">
              <p className="animate-gentle-float font-display text-lg font-bold text-[#2b2338]/80">
                Drag to slice!
              </p>

              <div className="flex w-full max-w-[320px] items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleRetry}
                  aria-label="Reset current level"
                  className="toy-btn toy-btn-cream flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 px-4 font-display text-base font-bold cursor-pointer"
                >
                  <RotateCcw className="h-4.5 w-4.5" strokeWidth={2.7} />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  onClick={handleHint}
                  disabled={showHint}
                  aria-label="Show cutting hint"
                  className={`toy-btn ${
                    showHint ? 'toy-btn-cream opacity-65' : 'toy-btn-gold'
                  } flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 px-4 font-display text-base font-bold cursor-pointer`}
                >
                  <Lightbulb className="h-4.5 w-4.5" strokeWidth={2.7} />
                  <span>{showHint ? 'Hint On' : `Hint (${HINT_COST})`}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating gram weight badges anchored over the separated 3D halves */}
      {screen === 'result' && evaluation && badgePos.left && badgePos.right && (
        <div className="pointer-events-none fixed inset-0 z-25">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[2.5px] border-[#2b2338] bg-[#fffdf9] px-3 py-1 font-display text-lg font-bold text-[#2b2338] tabular-nums shadow-[0_3px_0_rgba(43,35,56,0.2)]"
            style={{
              left: Math.max(52, Math.min(window.innerWidth - 52, badgePos.left.x)),
              top: Math.max(150, Math.min(window.innerHeight - 280, badgePos.left.y - 36)),
            }}
          >
            {evaluation.weightLeftDisplay}g
          </div>
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[2.5px] border-[#2b2338] bg-[#fffdf9] px-3 py-1 font-display text-lg font-bold text-[#2b2338] tabular-nums shadow-[0_3px_0_rgba(43,35,56,0.2)]"
            style={{
              left: Math.max(52, Math.min(window.innerWidth - 52, badgePos.right.x)),
              top: Math.max(150, Math.min(window.innerHeight - 280, badgePos.right.y - 36)),
            }}
          >
            {evaluation.weightRightDisplay}g
          </div>
        </div>
      )}

      {/* POST-CUT RESULT SHEET */}
      {screen === 'result' && evaluation && (
        <ResultSheet
          evaluation={evaluation}
          isLastLevel={levelNumber >= LEVELS.length}
          onNext={handleNextLevel}
          onRetry={handleRetry}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && (
        <PauseModal
          levelNumber={level.level}
          muted={save.muted}
          onResume={() => {
            soundEngine.playClick();
            setScreen('playing');
          }}
          onRestart={handleRetry}
          onLevels={() => {
            soundEngine.playClick();
            setScreen('levels');
          }}
          onHome={() => {
            soundEngine.playClick();
            setEvaluation(null);
            setShowHint(false);
            setBadgePos({ left: null, right: null });
            setScreen('title');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* LEVEL SELECT SCREEN */}
      {screen === 'levels' && (
        <LevelSelect
          save={save}
          currentLevel={levelNumber}
          onSelectLevel={(n) => {
            soundEngine.playClick();
            startLevel(n);
          }}
          onBack={() => {
            soundEngine.playClick();
            setScreen(evaluation ? 'result' : 'title');
          }}
        />
      )}
    </main>
  );
}
