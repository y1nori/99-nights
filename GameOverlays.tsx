import React, { useEffect, useState } from 'react';
import { Flame, RotateCcw, ShieldAlert, Trophy, UserCog, Users } from 'lucide-react';
import type { CharacterAppearance, DifficultyMode, HudSnapshot } from '../game/types';
import { CharacterCustomizer } from './CharacterCustomizer';

interface GameOverlaysProps {
  hud: HudSnapshot;
  appearance: CharacterAppearance;
  customizerOpen: boolean;
  onOpenCustomizer: () => void;
  onCloseCustomizer: () => void;
  onChangeAppearance: (next: CharacterAppearance) => void;
  onStartSolo: (difficulty: DifficultyMode) => void;
  onCreateRoom: (name: string, difficulty: DifficultyMode) => void;
  onJoinRoom: (roomCode: string, name: string) => void;
  onRespawnMp: () => void;
  onResume: () => void;
  onBackToTitle: () => void;
}

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  appearance,
  customizerOpen,
  onOpenCustomizer,
  onCloseCustomizer,
  onChangeAppearance,
  onStartSolo,
  onCreateRoom,
  onJoinRoom,
  onRespawnMp,
  onResume,
  onBackToTitle,
}) => {
  const [selectedDiff, setSelectedDiff] = useState<DifficultyMode>(hud.difficulty);
  const [lobbyTab, setLobbyTab] = useState<'solo' | 'coop'>('solo');
  const [nickname, setNickname] = useState('Explorer');
  const [roomInput, setRoomInput] = useState('');
  const [introDone, setIntroDone] = useState(false);

  // Read ?room=CODE from URL if shared
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setRoomInput(code.toUpperCase());
      setLobbyTab('coop');
      setIntroDone(true);
    }
  }, []);

  // Dramatic 3.3s zoom/fade intro on first Title load
  useEffect(() => {
    if (hud.screen === 'title' && !introDone) {
      const t = window.setTimeout(() => setIntroDone(true), 3300);
      return () => window.clearTimeout(t);
    }
  }, [hud.screen, introDone]);

  if (hud.screen === 'playing') return null;

  if (hud.screen === 'title') {
    if (!introDone) {
      return (
        <div
          onClick={() => setIntroDone(true)}
          className="fixed inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-[#040609]/85 p-6 text-center"
        >
          <div className="animate-title-zoom flex flex-col items-center">
            <p className="text-xs font-semibold tracking-[0.35em] text-amber-400 uppercase">
              Survive the Darkness
            </p>
            <h1 className="font-display mt-3 text-4xl font-bold text-white sm:text-6xl">
              99 NIGHTS IN THE FOREST
            </h1>
          </div>
        </div>
      );
    }

    if (customizerOpen) {
      return (
        <CharacterCustomizer
          appearance={appearance}
          onChange={onChangeAppearance}
          onClose={onCloseCustomizer}
        />
      );
    }

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-[#05070a]/92 via-[#070a0e]/65 to-[#05070a]/80 p-6">
        <div className="w-full max-w-xl rounded-xl border border-white/12 bg-[#0d1117]/95 p-7 text-center shadow-2xl">
          <p className="text-xs font-medium tracking-widest text-amber-400 uppercase">
            Forest Survival Horror
          </p>
          <h1
            className="font-display mt-1.5 text-3xl font-bold tracking-wide text-white sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            99 Nights in the Forest
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-300">
            Tend the campfire, loot temple chests, build walls &amp; the food processor,
            rescue all four kids, and survive The Deer.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400 font-mono-num">
            <span>Best Night: {hud.bestNight} / 99</span>
            <span aria-hidden="true">·</span>
            <span>Most Kids Rescued: {hud.bestRescued} / 4</span>
            <button
              type="button"
              onClick={onOpenCustomizer}
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1 font-sans text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
            >
              <UserCog className="h-3.5 w-3.5" />
              Customize Character ({appearance.presetName})
            </button>
          </div>

          {/* Solo vs Co-op Multiplayer Switch */}
          <div className="mt-5 flex items-center justify-center gap-1 rounded-lg bg-[#151a23] p-1">
            <button
              type="button"
              onClick={() => setLobbyTab('solo')}
              className={`flex-1 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                lobbyTab === 'solo'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Solo Survival
            </button>
            <button
              type="button"
              onClick={() => setLobbyTab('coop')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                lobbyTab === 'coop'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Co-op Multiplayer
            </button>
          </div>

          {/* Difficulty Selector */}
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDiff('standard')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedDiff === 'standard'
                  ? 'bg-white/15 text-white border border-white/25'
                  : 'border border-white/10 bg-[#161b22] text-slate-400 hover:text-white'
              }`}
            >
              Standard Mode
            </button>
            <button
              type="button"
              onClick={() => setSelectedDiff('hardcore')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedDiff === 'hardcore'
                  ? 'bg-red-600/85 text-white border border-red-400/50'
                  : 'border border-white/10 bg-[#161b22] text-slate-400 hover:text-white'
              }`}
            >
              Hardcore Mode
            </button>
          </div>

          {lobbyTab === 'solo' ? (
            <button
              type="button"
              onClick={() => onStartSolo(selectedDiff)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Flame className="h-4 w-4" />
              Enter the Forest
            </button>
          ) : (
            <div className="mt-5 space-y-3 text-left">
              <div>
                <label className="block text-[11px] font-medium text-slate-400">
                  Explorer Name
                </label>
                <input
                  type="text"
                  maxLength={14}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Explorer"
                  className="mt-1 w-full rounded-lg border border-white/12 bg-[#141922] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onCreateRoom(nickname, selectedDiff)}
                  className="flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  <Flame className="h-4 w-4" />
                  Create Co-op Room
                </button>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={8}
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    placeholder="ROOM CODE"
                    className="w-full rounded-lg border border-white/12 bg-[#141922] px-3 py-2 text-xs font-mono-num uppercase text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={roomInput.trim().length < 4}
                    onClick={() => onJoinRoom(roomInput, nickname)}
                    className="rounded-lg border border-white/15 bg-[#1e2633] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#293446] disabled:opacity-40"
                  >
                    Join
                  </button>
                </div>
              </div>

              {hud.wsError && (
                <p className="text-center text-xs font-medium text-red-400">
                  {hud.wsError}
                </p>
              )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-left text-xs text-slate-400 sm:grid-cols-3">
            <div>
              <span className="font-semibold text-slate-200">WASD</span> Move
            </div>
            <div>
              <span className="font-semibold text-slate-200">Mouse / R-Drag</span> 360° Cam
            </div>
            <div>
              <span className="font-semibold text-slate-200">Click / Space</span> Chop &amp; Fight
            </div>
            <div>
              <span className="font-semibold text-slate-200">E</span> Loot / Fire / Rescue
            </div>
            <div>
              <span className="font-semibold text-slate-200">M / C</span> Live Map / Craft
            </div>
            <div>
              <span className="font-semibold text-slate-200">F / V</span> Light / Cam Lock
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05070a]/82 p-6">
        <div className="w-full max-w-sm rounded-xl border border-white/12 bg-[#11151b] p-7 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
          <p className="mt-2 text-xs text-slate-400 font-mono-num">
            Night {hud.night} of 99 · {hud.kids.filter((k) => k.rescued).length}/4 Kids Rescued
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              Resume Survival
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="rounded-lg border border-white/12 bg-[#181e27] px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-[#212935]"
            >
              Return to Lobby
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = hud.screen === 'victory';
  const rescuedCount = hud.kids.filter((k) => k.rescued).length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05070a]/88 p-6">
      <div className="w-full max-w-md rounded-xl border border-white/12 bg-[#11151b] p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/5">
          {isVictory ? (
            <Trophy className="h-6 w-6 text-amber-400" />
          ) : (
            <ShieldAlert className="h-6 w-6 text-red-400" />
          )}
        </div>
        <h2 className="font-display mt-4 text-2xl font-bold text-white">
          {isVictory ? 'Survived All 99 Nights!' : 'You Perished in the Forest'}
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          {isVictory
            ? 'Dawn breaks for the 99th time. The Deer retreats forever.'
            : hud.deathReason ?? 'The darkness claimed another explorer.'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-lg border border-white/10 bg-[#0b0e13] p-4 text-left text-xs font-mono-num">
          <div>
            <div className="text-slate-400">Night Reached</div>
            <div className="mt-0.5 text-base font-bold text-amber-400">
              {hud.night} / 99
            </div>
          </div>
          <div>
            <div className="text-slate-400">Kids Rescued</div>
            <div className="mt-0.5 text-base font-bold text-emerald-400">
              {rescuedCount} / 4
            </div>
          </div>
          <div>
            <div className="text-slate-400">Trees Chopped</div>
            <div className="mt-0.5 text-base font-bold text-white">
              {hud.stats.treesChopped}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Monsters Defeated</div>
            <div className="mt-0.5 text-base font-bold text-white">
              {hud.stats.enemiesDefeated}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {hud.mode === 'multiplayer' && !isVictory ? (
            <button
              type="button"
              onClick={onRespawnMp}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              Revive at Campfire
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartSolo(hud.difficulty)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTitle}
            className="rounded-lg border border-white/12 bg-[#181e27] px-5 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
