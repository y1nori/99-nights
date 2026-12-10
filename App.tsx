import React, { useEffect, useRef, useState } from 'react';
import {
  Axe,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Eye,
  FastForward,
  Flame,
  Flashlight,
  Hammer,
  Map as MapIcon,
  Moon,
  Pause,
  Sun,
  Sunset,
  Sword,
  Users,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CraftingModal } from './components/CraftingModal';
import { ForestMapModal, MiniMapWidget } from './components/ForestMapModal';
import { GameOverlays } from './components/GameOverlays';
import { ForestSurvivalEngine } from './game/engine';
import {
  DEFAULT_APPEARANCE,
  type CharacterAppearance,
  type DifficultyMode,
  type HotbarSlot,
  type HudSnapshot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  mode: 'solo',
  roomCode: null,
  playerId: null,
  playerName: 'Explorer',
  peersCount: 1,
  peers: [],
  difficulty: 'standard',
  night: 1,
  maxNights: 99,
  phase: 'Day',
  phaseProgress: 0,
  hp: 100,
  maxHp: 100,
  hunger: 100,
  warmth: 100,
  battery: 100,
  sackUsed: 9,
  sackMax: 20,
  campfireFuel: 85,
  campfireMaxFuel: 100,
  campfireLevel: 1,
  safeRadius: 8.5,
  inSafeZone: true,
  nearCampfire: true,
  nearWorkbench: false,
  nearProcessor: false,
  flashlightOn: false,
  pointerLocked: false,
  activeSlot: 1,
  playerX: 0,
  playerZ: 4.2,
  playerYaw: Math.PI,
  worldRadius: 56,
  mapMarkers: [],
  inventory: {
    wood: 5,
    scrap: 2,
    coal: 0,
    berries: 2,
    rawMeat: 0,
    steak: 0,
    stew: 0,
    bearTraps: 0,
  },
  gear: {
    axeLevel: 1,
    spearLevel: 0,
    sackLevel: 1,
    hasLantern: false,
    wallLevel: 0,
    hasFoodProcessor: false,
    hasBiofuel: false,
  },
  kids: [],
  promptText: null,
  alertText: null,
  hurtSeq: 0,
  lastDamageAmount: 0,
  banner: null,
  deerDistance: null,
  deerStunned: false,
  stats: { treesChopped: 0, enemiesDefeated: 0, nightsSurvived: 0, fuelAdded: 0 },
  bestNight: 1,
  bestRescued: 0,
  deathReason: null,
  muted: false,
  wsError: null,
};

function directionArrow(angleDeg: number): string {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return '→';
  if (norm < 67.5) return '↘';
  if (norm < 112.5) return '↓';
  if (norm < 157.5) return '↙';
  if (norm < 202.5) return '←';
  if (norm < 247.5) return '↖';
  if (norm < 292.5) return '↑';
  return '↗';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ForestSurvivalEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [appearance, setAppearance] = useState<CharacterAppearance>(DEFAULT_APPEARANCE);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hurtOverlayActive, setHurtOverlayActive] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const lastHurtSeqRef = useRef(0);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new ForestSurvivalEngine(mountEl, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onToggleWorkbench: () => {
        setMapOpen(false);
        setWorkbenchOpen((prev) => !prev);
      },
      onToggleMap: () => {
        setWorkbenchOpen(false);
        setMapOpen((prev) => !prev);
      },
    });
    engineRef.current = engine;
    setAppearance(engine.getAppearance());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Trigger crimson hit flash + floating damage indicator whenever hurtSeq increments
  useEffect(() => {
    if (hud.hurtSeq > lastHurtSeqRef.current) {
      lastHurtSeqRef.current = hud.hurtSeq;
      setHurtOverlayActive(true);
      const t = window.setTimeout(() => setHurtOverlayActive(false), 380);
      return () => window.clearTimeout(t);
    }
  }, [hud.hurtSeq]);

  const handleStartSolo = (diff: DifficultyMode) => {
    setWorkbenchOpen(false);
    setMapOpen(false);
    setCustomizerOpen(false);
    engineRef.current?.setCustomizerPreview(false);
    engineRef.current?.startNewGame(diff);
  };

  const handleCreateRoom = (name: string, diff: DifficultyMode) => {
    setWorkbenchOpen(false);
    setMapOpen(false);
    setCustomizerOpen(false);
    engineRef.current?.setCustomizerPreview(false);
    engineRef.current?.createMultiplayerRoom(name, diff);
  };

  const handleJoinRoom = (code: string, name: string) => {
    setWorkbenchOpen(false);
    setMapOpen(false);
    setCustomizerOpen(false);
    engineRef.current?.setCustomizerPreview(false);
    engineRef.current?.joinMultiplayerRoom(code, name);
  };

  const handleOpenCustomizer = () => {
    setCustomizerOpen(true);
    engineRef.current?.setCustomizerPreview(true);
  };

  const handleCloseCustomizer = () => {
    setCustomizerOpen(false);
    engineRef.current?.setCustomizerPreview(false);
  };

  const handleChangeAppearance = (next: CharacterAppearance) => {
    setAppearance(next);
    engineRef.current?.setAppearance(next);
  };

  const handleCopyRoomCode = () => {
    if (!hud.roomCode) return;
    const shareUrl = `${window.location.origin}/?room=${hud.roomCode}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const unrescuedKids = hud.kids.filter((k) => !k.rescued);
  const rescuedCount = hud.kids.length - unrescuedKids.length;
  const fuelPct = Math.min(
    100,
    Math.round((hud.campfireFuel / Math.max(1, hud.campfireMaxFuel)) * 100),
  );
  const foodCount = hud.inventory.berries + hud.inventory.steak + hud.inventory.stew;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#06080b]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Low-HP & Damage Impact Vignette */}
      {hud.screen === 'playing' && (hurtOverlayActive || hud.hp < 35) && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
          style={{
            boxShadow: hurtOverlayActive
              ? 'inset 0 0 150px rgba(239, 68, 68, 0.85)'
              : 'inset 0 0 110px rgba(220, 38, 38, 0.45)',
            backgroundColor: hurtOverlayActive ? 'rgba(185, 28, 28, 0.18)' : 'transparent',
          }}
        />
      )}

      {/* Floating Damage Badge on Hit */}
      {hud.screen === 'playing' && hurtOverlayActive && hud.lastDamageAmount > 0 && (
        <div className="pointer-events-none fixed top-1/3 left-1/2 z-20 -translate-x-1/2 font-mono-num text-xl font-bold text-red-400 drop-shadow-lg">
          -{hud.lastDamageAmount} HP
        </div>
      )}

      {/* Cinematic Zooming & Fading Intro / Night Banner */}
      {hud.screen === 'playing' && hud.banner && (
        <div
          key={hud.banner.id}
          className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center text-center"
        >
          <div className="animate-title-zoom px-4">
            <div className="font-display text-3xl font-bold text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] sm:text-5xl">
              {hud.banner.title}
            </div>
            <div className="mt-2 text-sm font-medium tracking-wider text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              {hud.banner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Playing HUD */}
      {hud.screen === 'playing' && (
        <>
          {/* Top-Center Roblox-Style Day / Night Clock + Contextual Prompts */}
          <div className="pointer-events-none fixed top-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/14 bg-[#0d1117]/90 px-4 py-2 shadow-lg">
              {hud.phase === 'Night' ? (
                <Moon className="h-4 w-4 text-indigo-300" />
              ) : hud.phase === 'Dusk' ? (
                <Sunset className="h-4 w-4 text-amber-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-300" />
              )}
              <div className="font-display text-sm font-bold text-white">
                {hud.phase === 'Night' ? 'Night' : 'Day'}{' '}
                <span className="font-mono-num text-amber-400">{hud.night}</span>
                <span className="font-mono-num text-xs text-slate-400"> / {hud.maxNights}</span>
              </div>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.phase === 'Night'
                      ? 'bg-indigo-400'
                      : hud.phase === 'Dusk'
                        ? 'bg-amber-500'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.round(hud.phaseProgress * 100)}%` }}
                />
              </div>
            </div>

            {hud.alertText && (
              <div className="rounded-lg border border-amber-400/30 bg-[#14110b]/92 px-4 py-1.5 text-xs font-medium text-amber-200 shadow-lg">
                {hud.alertText}
              </div>
            )}

            {hud.promptText && (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="pointer-events-auto rounded-lg border border-white/20 bg-[#10161f]/94 px-4 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#1b2432]"
              >
                {hud.promptText}
              </button>
            )}
          </div>

          {/* Top-Left Survival Vitals & Campfire Meter */}
          <div className="pointer-events-auto fixed top-4 left-4 z-20 w-60 rounded-xl border border-white/12 bg-[#0d1117]/88 p-3.5 shadow-lg">
            <div className="space-y-2 text-xs">
              <VitalBar label="Health" value={hud.hp} max={hud.maxHp} color="bg-rose-500" />
              <VitalBar label="Hunger" value={hud.hunger} max={100} color="bg-amber-500" />
              <VitalBar label="Warmth" value={hud.warmth} max={100} color="bg-sky-400" />
              <VitalBar label="Battery" value={hud.battery} max={100} color="bg-yellow-300" />
            </div>

            <div className="mt-3 border-t border-white/10 pt-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5 font-medium">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  Campfire Lv {hud.campfireLevel}
                </span>
                <span className="font-mono-num text-amber-300">{fuelPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-orange-600 to-amber-400"
                  style={{ width: `${fuelPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>{hud.inSafeZone ? 'In Safe Firelight' : 'Outside Firelight'}</span>
                <span className="font-mono-num">Kids {rescuedCount}/4</span>
              </div>
            </div>

            {hud.mode === 'multiplayer' && hud.roomCode && (
              <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-emerald-300 font-mono-num">
                  <Users className="h-3.5 w-3.5" />
                  {hud.roomCode} ({hud.peersCount})
                </span>
                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  className="flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-white/20"
                >
                  <Copy className="h-3 w-3" />
                  {copiedCode ? 'Copied' : 'Invite'}
                </button>
              </div>
            )}
          </div>

          {/* Top-Right Controls & Lost Kids Compass */}
          <div className="pointer-events-auto fixed top-4 right-4 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.unlockPointer();
                  setWorkbenchOpen(false);
                  setMapOpen((m) => !m);
                }}
                title="Open Forest Map [M]"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  mapOpen
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-[#0d1117]/88 text-slate-200 hover:bg-[#1a212c]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map [M]
              </button>

              <button
                type="button"
                onClick={() => {
                  if (hud.pointerLocked) engineRef.current?.unlockPointer();
                  else engineRef.current?.requestPointerLock();
                }}
                title="Toggle 360° Mouse Look [V]"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  hud.pointerLocked
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-[#0d1117]/88 text-slate-200 hover:bg-[#1a212c]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {hud.pointerLocked ? '360° Locked [Esc]' : '360° Cam [V]'}
              </button>

              {hud.phase === 'Day' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.skipToNight()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0d1117]/88 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1a212c] whitespace-nowrap"
                >
                  <FastForward className="h-3.5 w-3.5 text-amber-400" />
                  Wait Dusk
                </button>
              )}

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#0d1117]/88 text-slate-200 transition-colors hover:bg-[#1a212c]"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="Pause game"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#0d1117]/88 text-slate-200 transition-colors hover:bg-[#1a212c]"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>

            {unrescuedKids.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#0d1117]/86 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-slate-300">
                  <Compass className="h-3.5 w-3.5 text-sky-400" />
                  Lost Kids
                </div>
                <div className="mt-1.5 space-y-1 font-mono-num text-[11px] text-slate-400">
                  {unrescuedKids.map((k) => (
                    <div key={k.id} className="flex items-center justify-between gap-4">
                      <span className="text-slate-200">{k.name}</span>
                      <span>
                        {k.distance}m {directionArrow(k.angleDeg)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {hud.deerDistance !== null && (
              <div className="rounded-lg border border-red-500/35 bg-[#1b0c0e]/90 px-3 py-1.5 text-xs font-semibold text-red-300 font-mono-num">
                {hud.deerStunned
                  ? `The Deer Stunned (${hud.deerDistance}m)`
                  : `The Deer Stalking · ${hud.deerDistance}m`}
              </div>
            )}
          </div>

          {/* Bottom-Center Collapsible Action & Hotbar Dock */}
          <div className="pointer-events-auto fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="mb-1.5 flex items-center gap-1 rounded-md border border-white/10 bg-[#0d1117]/88 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> Show Hotbar
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> Hide Hotbar
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/12 bg-[#0d1117]/92 px-4 py-2.5 shadow-2xl">
                <div className="flex items-center gap-2.5 border-r border-white/10 pr-3 text-xs font-mono-num text-slate-300">
                  <span className="text-amber-300">
                    Sack {hud.sackUsed}/{hud.sackMax}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>Wood {hud.inventory.wood}</span>
                  <span>Scrap {hud.inventory.scrap}</span>
                  <span>Coal {hud.inventory.coal}</span>
                  {hud.inventory.rawMeat > 0 && (
                    <span className="text-rose-300">Meat {hud.inventory.rawMeat}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <HotbarButton
                    keyHint="1"
                    label={`Axe Lv${hud.gear.axeLevel}`}
                    active={hud.activeSlot === 1}
                    onClick={() => engineRef.current?.setSlot(1)}
                    icon={<Axe className="h-4 w-4" />}
                  />
                  <HotbarButton
                    keyHint="2"
                    label={hud.gear.spearLevel > 0 ? `Spear Lv${hud.gear.spearLevel}` : 'No Spear'}
                    active={hud.activeSlot === 2}
                    disabled={hud.gear.spearLevel === 0}
                    onClick={() => engineRef.current?.setSlot(2)}
                    icon={<Sword className="h-4 w-4" />}
                  />
                  <HotbarButton
                    keyHint="F"
                    label={hud.flashlightOn ? 'Light On' : 'Light Off'}
                    active={hud.flashlightOn}
                    onClick={() => engineRef.current?.toggleFlashlight()}
                    icon={<Flashlight className="h-4 w-4" />}
                  />
                  <HotbarButton
                    keyHint="Q"
                    label={`Eat (${foodCount})`}
                    active={false}
                    onClick={() => engineRef.current?.consumeFood()}
                    icon={<Utensils className="h-4 w-4" />}
                  />
                </div>

                <div className="flex items-center gap-1.5 border-l border-white/10 pl-3">
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.unlockPointer();
                      setWorkbenchOpen((o) => !o);
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Hammer className="h-3.5 w-3.5" />
                    Craft [C]
                  </button>
                  {hud.nearCampfire && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.feedCampfire()}
                      className="flex items-center gap-1.5 rounded-lg border border-orange-400/40 bg-orange-950/70 px-3 py-2 text-xs font-semibold text-orange-200 transition-colors hover:bg-orange-900/80 whitespace-nowrap"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {hud.inventory.rawMeat > 0 ? 'Cook Meat [E]' : 'Fuel Fire [E]'}
                    </button>
                  )}
                  {hud.nearProcessor && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerInteract()}
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-950/75 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/80 whitespace-nowrap"
                    >
                      <Utensils className="h-3.5 w-3.5" />
                      Process Food [E]
                    </button>
                  )}
                  {hud.inventory.bearTraps > 0 && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.placeBearTrap()}
                      className="rounded-lg border border-white/12 bg-[#171d26] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#212936] whitespace-nowrap"
                    >
                      Trap [T] ({hud.inventory.bearTraps})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom-Left Live Moving Mini-Map (Desktop) */}
          <div className="fixed bottom-4 left-4 z-20 hidden md:block">
            <MiniMapWidget
              hud={hud}
              onExpand={() => {
                engineRef.current?.unlockPointer();
                setWorkbenchOpen(false);
                setMapOpen(true);
              }}
            />
          </div>

          {/* Mobile Touch Controls */}
          <div className="pointer-events-auto fixed bottom-24 left-4 z-20 grid grid-cols-3 gap-1 md:hidden">
            <div />
            <TouchMoveBtn label="▲" onHold={(on) => engineRef.current?.setMobileMove(0, on ? -1 : 0)} />
            <div />
            <TouchMoveBtn label="◀" onHold={(on) => engineRef.current?.setMobileMove(on ? -1 : 0, 0)} />
            <TouchMoveBtn label="▼" onHold={(on) => engineRef.current?.setMobileMove(0, on ? 1 : 0)} />
            <TouchMoveBtn label="▶" onHold={(on) => engineRef.current?.setMobileMove(on ? 1 : 0, 0)} />
          </div>
          <div className="pointer-events-auto fixed right-4 bottom-24 z-20 flex flex-col gap-2 md:hidden">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerAction()}
              className="rounded-lg bg-amber-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-lg"
            >
              Chop / Hit
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.triggerInteract()}
              className="rounded-lg border border-white/15 bg-[#121720]/90 px-4 py-3 text-xs font-bold text-white shadow-lg"
            >
              Interact
            </button>
          </div>
        </>
      )}

      <CraftingModal
        open={workbenchOpen && hud.screen === 'playing'}
        inventory={hud.inventory}
        gear={hud.gear}
        onCraft={(id) => engineRef.current?.craftItem(id)}
        onClose={() => setWorkbenchOpen(false)}
      />

      <ForestMapModal
        open={mapOpen && hud.screen === 'playing'}
        hud={hud}
        onClose={() => setMapOpen(false)}
      />

      <GameOverlays
        hud={hud}
        appearance={appearance}
        customizerOpen={customizerOpen}
        onOpenCustomizer={handleOpenCustomizer}
        onCloseCustomizer={handleCloseCustomizer}
        onChangeAppearance={handleChangeAppearance}
        onStartSolo={handleStartSolo}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onRespawnMp={() => engineRef.current?.respawnInMultiplayer()}
        onResume={() => engineRef.current?.resumeGame()}
        onBackToTitle={() => {
          setWorkbenchOpen(false);
          setMapOpen(false);
          setCustomizerOpen(false);
          engineRef.current?.setCustomizerPreview(false);
          engineRef.current?.returnToTitle();
        }}
      />
    </div>
  );
}

const VitalBar: React.FC<{ label: string; value: number; max: number; color: string }> = ({
  label,
  value,
  max,
  color,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span>{label}</span>
        <span className="font-mono-num text-slate-200">{value}</span>
      </div>
      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className={`h-full transition-all duration-150 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const HotbarButton: React.FC<{
  keyHint: string;
  label: string;
  active: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ keyHint, label, active, disabled, icon, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
      active
        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
        : disabled
          ? 'border-white/5 bg-[#13171e] text-slate-600 cursor-not-allowed'
          : 'border-white/10 bg-[#151a22] text-slate-200 hover:bg-[#1e2530]'
    }`}
  >
    <span className="font-mono-num text-[10px] text-slate-400">{keyHint}</span>
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);

const TouchMoveBtn: React.FC<{ label: string; onHold: (active: boolean) => void }> = ({
  label,
  onHold,
}) => (
  <button
    type="button"
    onPointerDown={() => onHold(true)}
    onPointerUp={() => onHold(false)}
    onPointerLeave={() => onHold(false)}
    className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#11161e]/88 text-sm font-bold text-white"
  >
    {label}
  </button>
);
