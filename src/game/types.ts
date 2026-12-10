export type GameScreen = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';
export type DifficultyMode = 'standard' | 'hardcore';
export type PlayMode = 'solo' | 'multiplayer';
export type DayPhase = 'Day' | 'Dusk' | 'Night';
export type HotbarSlot = 1 | 2 | 3 | 4;
export type ChestTier = 'wood' | 'iron' | 'gold';

export type HairStyle = 'crop' | 'spiky' | 'long' | 'ponytail' | 'beanie' | 'ranger';
export type FaceEyeStyle = 'classic' | 'determined' | 'calm' | 'scar';
export type FaceMouthStyle = 'smile' | 'serious' | 'smirk' | 'open';
export type FaceDetailStyle = 'none' | 'freckles' | 'bandage' | 'warpaint' | 'beard';
export type ShirtStyle = 'flannel' | 'vest' | 'hoodie' | 'parka';

export interface CharacterAppearance {
  presetName: string;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  eyeStyle: FaceEyeStyle;
  eyeColor: string;
  mouthStyle: FaceMouthStyle;
  faceDetail: FaceDetailStyle;
  shirtStyle: ShirtStyle;
  shirtColor: string;
  pantsColor: string;
  bootsColor: string;
  packColor: string;
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  presetName: 'Forest Scout',
  skinColor: '#e6be9e',
  hairStyle: 'beanie',
  hairColor: '#3b2618',
  eyeStyle: 'classic',
  eyeColor: '#111827',
  mouthStyle: 'smile',
  faceDetail: 'none',
  shirtStyle: 'flannel',
  shirtColor: '#b4532a',
  pantsColor: '#2a313c',
  bootsColor: '#1b1512',
  packColor: '#4b5c3e',
};

export const CHARACTER_PRESETS: CharacterAppearance[] = [
  DEFAULT_APPEARANCE,
  {
    presetName: 'Timber Jack',
    skinColor: '#d7a17c',
    hairStyle: 'spiky',
    hairColor: '#231710',
    eyeStyle: 'determined',
    eyeColor: '#1f2937',
    mouthStyle: 'serious',
    faceDetail: 'beard',
    shirtStyle: 'flannel',
    shirtColor: '#991b1b',
    pantsColor: '#1e3a5f',
    bootsColor: '#2d1c12',
    packColor: '#5c4033',
  },
  {
    presetName: 'Night Ranger',
    skinColor: '#f1d2b8',
    hairStyle: 'ranger',
    hairColor: '#7c2d12',
    eyeStyle: 'scar',
    eyeColor: '#0f766e',
    mouthStyle: 'smirk',
    faceDetail: 'warpaint',
    shirtStyle: 'vest',
    shirtColor: '#1f4d3a',
    pantsColor: '#1f242d',
    bootsColor: '#111317',
    packColor: '#374151',
  },
  {
    presetName: 'Camp Medic',
    skinColor: '#8d5524',
    hairStyle: 'ponytail',
    hairColor: '#171717',
    eyeStyle: 'calm',
    eyeColor: '#1c1917',
    mouthStyle: 'smile',
    faceDetail: 'bandage',
    shirtStyle: 'hoodie',
    shirtColor: '#2563eb',
    pantsColor: '#334155',
    bootsColor: '#1e293b',
    packColor: '#b91c1c',
  },
  {
    presetName: 'Trailblazer',
    skinColor: '#c68642',
    hairStyle: 'long',
    hairColor: '#a16207',
    eyeStyle: 'determined',
    eyeColor: '#3f2a1d',
    mouthStyle: 'smirk',
    faceDetail: 'freckles',
    shirtStyle: 'parka',
    shirtColor: '#7c3aed',
    pantsColor: '#27272a',
    bootsColor: '#292524',
    packColor: '#0f766e',
  },
];

export interface InventoryState {
  wood: number;
  scrap: number;
  coal: number;
  berries: number;
  rawMeat: number;
  steak: number;
  stew: number;
  bearTraps: number;
}

export interface GearState {
  axeLevel: number;
  spearLevel: number;
  sackLevel: number;
  hasLantern: boolean;
  wallLevel: number;
  hasFoodProcessor: boolean;
  hasBiofuel: boolean;
}

export interface LostKidState {
  id: number;
  name: string;
  rescued: boolean;
  bonus: string;
  distance: number;
  angleDeg: number;
  x: number;
  z: number;
}

export interface MapMarker {
  kind: 'cabin' | 'temple' | 'chest' | 'kid' | 'deer' | 'processor' | 'workbench' | 'campfire';
  x: number;
  z: number;
  label?: string;
  tier?: ChestTier;
  active?: boolean;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  color: number;
  appearance?: CharacterAppearance;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  flashlightOn: boolean;
  activeSlot: HotbarSlot;
  spearLevel: number;
  hasLantern: boolean;
  swingAt: number;
  hurtAt: number;
  alive: boolean;
}

export interface RunStats {
  treesChopped: number;
  enemiesDefeated: number;
  nightsSurvived: number;
  fuelAdded: number;
}

export interface BannerEvent {
  id: number;
  title: string;
  subtitle: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: PlayMode;
  roomCode: string | null;
  playerId: string | null;
  playerName: string;
  peersCount: number;
  peers: RemotePlayerState[];
  difficulty: DifficultyMode;
  night: number;
  maxNights: number;
  phase: DayPhase;
  phaseProgress: number;
  hp: number;
  maxHp: number;
  hunger: number;
  warmth: number;
  battery: number;
  sackUsed: number;
  sackMax: number;
  campfireFuel: number;
  campfireMaxFuel: number;
  campfireLevel: number;
  safeRadius: number;
  inSafeZone: boolean;
  nearCampfire: boolean;
  nearWorkbench: boolean;
  nearProcessor: boolean;
  flashlightOn: boolean;
  pointerLocked: boolean;
  activeSlot: HotbarSlot;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  worldRadius: number;
  mapMarkers: MapMarker[];
  inventory: InventoryState;
  gear: GearState;
  kids: LostKidState[];
  promptText: string | null;
  alertText: string | null;
  hurtSeq: number;
  lastDamageAmount: number;
  banner: BannerEvent | null;
  deerDistance: number | null;
  deerStunned: boolean;
  stats: RunStats;
  bestNight: number;
  bestRescued: number;
  deathReason: string | null;
  muted: boolean;
  wsError: string | null;
}

export interface CraftRecipe {
  id: string;
  name: string;
  category: 'Tools' | 'Camp' | 'Supplies';
  description: string;
  cost: Partial<InventoryState>;
  maxed?: (gear: GearState, inv: InventoryState) => boolean;
  levelLabel?: (gear: GearState) => string;
}

export const CRAFT_RECIPES: CraftRecipe[] = [
  {
    id: 'upgrade_axe',
    name: 'Upgrade Axe',
    category: 'Tools',
    description: 'Boosts tree-chopping speed and melee damage per swing.',
    cost: { wood: 5, scrap: 4 },
    maxed: (g) => g.axeLevel >= 3,
    levelLabel: (g) => (g.axeLevel >= 3 ? 'Max Lv 3' : `Lv ${g.axeLevel} → ${g.axeLevel + 1}`),
  },
  {
    id: 'craft_spear',
    name: 'Hunter Spear',
    category: 'Tools',
    description: 'Long-reach weapon for fending off Shadow Wolves and Cultists.',
    cost: { wood: 4, scrap: 5 },
    maxed: (g) => g.spearLevel >= 2,
    levelLabel: (g) =>
      g.spearLevel === 0 ? 'Craft Lv 1' : g.spearLevel === 1 ? 'Lv 1 → 2' : 'Max Lv 2',
  },
  {
    id: 'upgrade_sack',
    name: 'Explorer Sack',
    category: 'Tools',
    description: 'Expands how much Wood, Scrap, Coal & Food you can carry.',
    cost: { wood: 4, scrap: 3 },
    maxed: (g) => g.sackLevel >= 3,
    levelLabel: (g) =>
      g.sackLevel === 1 ? 'Old → Good (35)' : g.sackLevel === 2 ? 'Good → Giant (60)' : 'Giant (60)',
  },
  {
    id: 'craft_lantern',
    name: 'Brass Lantern',
    category: 'Tools',
    description: 'Passive warm aura around you that slows night warmth drain.',
    cost: { scrap: 6, coal: 2 },
    maxed: (g) => g.hasLantern,
    levelLabel: (g) => (g.hasLantern ? 'Equipped' : 'Craft'),
  },
  {
    id: 'food_processor',
    name: 'Food Processor',
    category: 'Camp',
    description: 'Builds a camp Food Processor to turn Raw Meat & Berries into Hearty Stew.',
    cost: { wood: 6, scrap: 6 },
    maxed: (g) => g.hasFoodProcessor,
    levelLabel: (g) => (g.hasFoodProcessor ? 'Built at Camp' : 'Build'),
  },
  {
    id: 'camp_walls',
    name: 'Log Walls',
    category: 'Camp',
    description: 'Builds defensive wooden log walls around camp that block Wolves & Cultists.',
    cost: { wood: 10, scrap: 3 },
    maxed: (g) => g.wallLevel >= 3,
    levelLabel: (g) => `Tier ${g.wallLevel}/3`,
  },
  {
    id: 'biofuel_rig',
    name: 'Biofuel Burner',
    category: 'Camp',
    description: 'Steadily feeds ember energy back into the campfire at night.',
    cost: { scrap: 8, coal: 4, wood: 6 },
    maxed: (g) => g.hasBiofuel,
    levelLabel: (g) => (g.hasBiofuel ? 'Active' : 'Build'),
  },
  {
    id: 'bear_trap',
    name: 'Bear Trap (x2)',
    category: 'Camp',
    description: 'Press [T] to place on the forest floor. Traps wolves and stuns The Deer.',
    cost: { scrap: 4, wood: 2 },
  },
  {
    id: 'berry_stew',
    name: 'Hearty Berry Stew',
    category: 'Supplies',
    description: 'Press [Q] or slot [4] to restore +45 Health and +55 Hunger.',
    cost: { berries: 4, wood: 1 },
  },
  {
    id: 'battery_cell',
    name: 'Dynamo Recharge',
    category: 'Supplies',
    description: 'Refills your Flashlight Battery to 100% immediately.',
    cost: { scrap: 2, coal: 1 },
  },
];

export interface ServerWorldState {
  roomCode: string;
  difficulty: DifficultyMode;
  night: number;
  phase: DayPhase;
  phaseProgress: number;
  campfireFuel: number;
  campfireMaxFuel: number;
  campfireLevel: number;
  safeRadius: number;
  wallLevel: number;
  hasFoodProcessor: boolean;
  hasBiofuel: boolean;
  kidsRescued: boolean[];
  treesAlive: boolean[];
  rocksAlive: boolean[];
  chestsOpened: boolean[];
  bushesReady: boolean[];
  rabbits: Array<{ id: number; x: number; z: number; yaw: number; alive: boolean }>;
  wolves: Array<{ id: number; x: number; z: number; yaw: number; alive: boolean; guardKidId: number | null }>;
  cultists: Array<{ id: number; x: number; z: number; yaw: number; alive: boolean }>;
  traps: Array<{ id: number; x: number; z: number; active: boolean }>;
  deer: { active: boolean; x: number; z: number; yaw: number; stunned: boolean };
  players: RemotePlayerState[];
  alert: string | null;
}
