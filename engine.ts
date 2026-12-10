import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ForestAudio } from './audio';
import {
  createBearTrapModel,
  createBerryBushModel,
  createCabinLandmark,
  createCampfireModel,
  createChestModel,
  createCoalRockModel,
  createCultistModel,
  createDeerModel,
  createFoodProcessorModel,
  createKidCampModel,
  createNameplateSprite,
  createPineTreeModel,
  createPlayerModel,
  createRabbitModel,
  createSkyDome,
  createTempleModel,
  createWallSegment,
  createWorkbenchModel,
  createWolfModel,
  type CampfireRig,
  type ChestRig,
  type CultistRig,
  type DeerRig,
  type FoodProcessorRig,
  type PlayerRig,
  type RabbitRig,
  type SkyRig,
  type WolfRig,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  CRAFT_RECIPES,
  DEFAULT_APPEARANCE,
  type BannerEvent,
  type CharacterAppearance,
  type ChestTier,
  type DayPhase,
  type DifficultyMode,
  type GameScreen,
  type GearState,
  type HotbarSlot,
  type HudSnapshot,
  type InventoryState,
  type LostKidState,
  type MapMarker,
  type PlayMode,
  type RemotePlayerState,
  type RunStats,
  type ServerWorldState,
} from './types';

interface TreeNode {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  regrowNight: number;
  wobble: number;
}

interface RockNode {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  alive: boolean;
  regrowNight: number;
  wobble: number;
}

interface ChestNode {
  rig: ChestRig;
  x: number;
  z: number;
  tier: ChestTier;
  opened: boolean;
  regrowNight: number;
}

interface BushNode {
  mesh: THREE.Group;
  x: number;
  z: number;
  hasBerries: boolean;
  regrowNight: number;
}

interface RabbitNode {
  id: number;
  rig: RabbitRig;
  x: number;
  z: number;
  yaw: number;
  alive: boolean;
  regrowNight: number;
  dirTimer: number;
}

interface KidCampNode {
  id: number;
  name: string;
  bonus: string;
  x: number;
  z: number;
  rescued: boolean;
  campMesh: THREE.Group;
  campfireSeatMesh: THREE.Group;
}

interface WolfEntity {
  id: number;
  rig: WolfRig;
  x: number;
  z: number;
  hp: number;
  homeX: number;
  homeZ: number;
  guardKidId: number | null;
  attackCd: number;
  stunTimer: number;
  alive: boolean;
}

interface CultistEntity {
  id: number;
  rig: CultistRig;
  x: number;
  z: number;
  hp: number;
  homeX: number;
  homeZ: number;
  attackCd: number;
  stunTimer: number;
  alive: boolean;
}

interface BearTrapNode {
  id: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  active: boolean;
}

interface RemotePeerVisual {
  rig: PlayerRig;
  sprite: THREE.Sprite;
  lastSwingAt: number;
  lastHurtAt: number;
  hurtTimer: number;
  targetX: number;
  targetZ: number;
  targetYaw: number;
}

const STORAGE_KEY = '99_nights_forest_save_v2';
const TEMPLE_COORDS: Array<[number, number]> = [
  [-36, -6],
  [6, 38],
  [36, 4],
];
const CABIN_COORDS: Array<[number, number]> = [
  [-18, 14],
  [19, -14],
];

// Pre-allocated math helpers (Zero GC in render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _zenithColor = new THREE.Color();
const _horizonColor = new THREE.Color();
const _vtxColor = new THREE.Color();

const _dayZenith = new THREE.Color(0x3a82d6);
const _dayHorizon = new THREE.Color(0xa6d4eb);
const _duskZenith = new THREE.Color(0x28325c);
const _duskHorizon = new THREE.Color(0xe07443);
const _nightZenith = new THREE.Color(0x030612);
const _nightHorizon = new THREE.Color(0x0e192b);

const _sunColor = new THREE.Color(0xffe6b3);
const _duskSunColor = new THREE.Color(0xf97316);
const _moonColor = new THREE.Color(0x769cd4);
const _hurtEmissive = new THREE.Color(0xdc2626);
const _zeroEmissive = new THREE.Color(0x000000);

const DAY_DURATION = 42;
const DUSK_DURATION = 8;
const NIGHT_DURATION = 34;
const FULL_CYCLE = DAY_DURATION + DUSK_DURATION + NIGHT_DURATION;
const WORLD_RADIUS = 56;

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToggleWorkbench: () => void;
  onToggleMap: () => void;
}

export class ForestSurvivalEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio = new ForestAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private skyRig!: SkyRig;
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Actors & World
  private playerRig!: PlayerRig;
  private appearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private customizingPreview = false;

  private deerRig!: DeerRig;
  private campfireRig!: CampfireRig;
  private processorRig!: FoodProcessorRig;
  private workbenchPos = new THREE.Vector3(4.5, 0, -2.5);
  private processorPos = new THREE.Vector3(-4.4, 0, -2.4);
  private wallSegments: THREE.Group[] = [];
  private lastWallLevelRendered = 0;
  private emberPoints!: THREE.Points;
  private emberPositions!: Float32Array;
  private fireflies!: THREE.Points;

  private trees: TreeNode[] = [];
  private rocks: RockNode[] = [];
  private chests: ChestNode[] = [];
  private bushes: BushNode[] = [];
  private rabbits: RabbitNode[] = [];
  private kidCamps: KidCampNode[] = [];
  private wolves: WolfEntity[] = [];
  private cultists: CultistEntity[] = [];
  private bearTraps: BearTrapNode[] = [];
  private remotePeers = new Map<string, RemotePeerVisual>();
  private latestPeers: RemotePlayerState[] = [];

  // Input & 360 Camera state
  private keys = new Set<string>();
  private cameraYaw = 0;
  private cameraPitch = 0.44;
  private cameraDist = 13.0;
  private pointerLocked = false;
  private isRightDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private moveJoystick = { x: 0, y: 0 };
  private swingCooldown = 0;
  private swingAnim = 0;

  // Game & Mode State
  private screen: GameScreen = 'title';
  private mode: PlayMode = 'solo';
  private difficulty: DifficultyMode = 'standard';
  private night = 1;
  private maxNights = 99;
  private cycleTime = 10;
  private prevPhase: DayPhase = 'Day';

  private playerX = 0;
  private playerZ = 4.2;
  private playerYaw = Math.PI;
  private hp = 100;
  private maxHp = 100;
  private hunger = 100;
  private warmth = 100;
  private battery = 100;

  private hurtFlash = 0;
  private hurtSeq = 0;
  private lastDamageAmount = 0;
  private cameraShake = 0;
  private lastServerHurtAt = 0;

  private campfireFuel = 80;
  private campfireMaxFuel = 100;
  private campfireLevel = 1;
  private safeRadius = 8.5;

  private flashlightOn = false;
  private activeSlot: HotbarSlot = 1;

  private inventory: InventoryState = {
    wood: 4,
    scrap: 2,
    coal: 0,
    berries: 2,
    rawMeat: 0,
    steak: 0,
    stew: 0,
    bearTraps: 0,
  };

  private gear: GearState = {
    axeLevel: 1,
    spearLevel: 0,
    sackLevel: 1,
    hasLantern: false,
    wallLevel: 0,
    hasFoodProcessor: false,
    hasBiofuel: false,
  };

  private stats: RunStats = {
    treesChopped: 0,
    enemiesDefeated: 0,
    nightsSurvived: 0,
    fuelAdded: 0,
  };

  private bestNight = 1;
  private bestRescued = 0;
  private deathReason: string | null = null;
  private alertText: string | null = null;
  private alertTimer = 0;
  private promptText: string | null = null;

  private bannerCounter = 0;
  private banner: BannerEvent | null = null;
  private bannerTimer = 0;

  private deerActive = false;
  private deerX = 0;
  private deerZ = -42;
  private deerYaw = 0;
  private deerStunTimer = 0;
  private deerAttackCd = 0;
  private deerOrbitAngle = 0;

  private ws: WebSocket | null = null;
  private roomCode: string | null = null;
  private playerId: string | null = null;
  private playerName = 'Explorer';
  private wsError: string | null = null;
  private netSyncAccum = 0;
  private mpPhase: DayPhase = 'Day';
  private mpPhaseProgress = 0;
  private mpPrevNight = 1;
  private mpPrevPhase: DayPhase = 'Day';

  private hudSyncAccum = 0;
  private contextLost = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.loadSave();
    this.initRendererAndScene();
    this.buildWorld();
    this.bindEvents();
    this.pushHudSnapshot();
    this.tick();
  }

  private loadSave(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          bestNight?: number;
          bestRescued?: number;
          appearance?: CharacterAppearance;
        };
        if (typeof parsed.bestNight === 'number') this.bestNight = parsed.bestNight;
        if (typeof parsed.bestRescued === 'number') this.bestRescued = parsed.bestRescued;
        if (parsed.appearance) {
          this.appearance = { ...DEFAULT_APPEARANCE, ...parsed.appearance };
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveProgress(): void {
    const rescuedCount = this.kidCamps.filter((k) => k.rescued).length;
    if (this.night > this.bestNight) this.bestNight = this.night;
    if (rescuedCount > this.bestRescued) this.bestRescued = rescuedCount;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          bestNight: this.bestNight,
          bestRescued: this.bestRescued,
          appearance: this.appearance,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  public getAppearance(): CharacterAppearance {
    return { ...this.appearance };
  }

  public setAppearance(next: CharacterAppearance): void {
    this.appearance = { ...next };
    this.rebuildPlayerRig();
    this.saveProgress();
  }

  public setCustomizerPreview(active: boolean): void {
    this.customizingPreview = active;
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = createPlayerModel(this.textures, this.appearance, true);
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.lanternMesh.visible = this.gear.hasLantern;
    this.scene.add(this.playerRig.root);
    this.updateEquippedMesh();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _dayHorizon.clone();
    this.fog = new THREE.FogExp2(0x8bbad4, 0.0065);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.2, 190);
    this.camera.position.set(0, 8, 14);
    this.camera.lookAt(0, 1.2, 0);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.skyRig = createSkyDome();
    this.scene.add(this.skyRig.root);

    this.hemiLight = new THREE.HemisphereLight(0x9bd2f2, 0x293322, 0.8);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe6b3, 1.5);
    this.dirLight.position.set(22, 34, 18);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
  }

  private buildWorld(): void {
    const groundGeo = new THREE.CircleGeometry(140, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.groundMap,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const clearingGeo = new THREE.CircleGeometry(7.2, 32);
    clearingGeo.rotateX(-Math.PI / 2);
    const clearingMat = new THREE.MeshStandardMaterial({
      color: 0x35291e,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const clearing = new THREE.Mesh(clearingGeo, clearingMat);
    clearing.position.y = 0.015;
    clearing.receiveShadow = true;
    this.scene.add(clearing);

    this.campfireRig = createCampfireModel(this.textures, this.safeRadius);
    this.scene.add(this.campfireRig.root);

    const workbench = createWorkbenchModel(this.textures);
    workbench.position.copy(this.workbenchPos);
    workbench.rotation.y = -0.35;
    this.scene.add(workbench);

    this.processorRig = createFoodProcessorModel(this.textures);
    this.processorRig.root.position.copy(this.processorPos);
    this.processorRig.root.rotation.y = 0.45;
    this.processorRig.root.visible = false;
    this.scene.add(this.processorRig.root);

    // Ranger Cabins
    for (const [cx, cz] of CABIN_COORDS) {
      const cabin = createCabinLandmark(this.textures);
      cabin.position.set(cx, 0, cz);
      cabin.rotation.y = cx < 0 ? 0.6 : -2.2;
      this.scene.add(cabin);
    }

    // 3 Ancient Forest Temples
    for (const [tx, tz] of TEMPLE_COORDS) {
      const temple = createTempleModel(this.textures);
      temple.position.set(tx, 0, tz);
      temple.lookAt(0, 0, 0);
      this.scene.add(temple);
    }

    this.rebuildPlayerRig();

    this.deerRig = createDeerModel();
    this.deerRig.root.visible = false;
    this.scene.add(this.deerRig.root);

    // Embers
    const emberCount = 36;
    this.emberPositions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      this.emberPositions[i * 3] = (Math.random() - 0.5) * 1.1;
      this.emberPositions[i * 3 + 1] = 0.3 + Math.random() * 4.2;
      this.emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));
    this.emberPoints = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xfb923c, size: 0.14, transparent: true, opacity: 0.85 }),
    );
    this.scene.add(this.emberPoints);

    // Fireflies
    const ffCount = 90;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      const r = 10 + Math.random() * 42;
      const a = Math.random() * Math.PI * 2;
      ffPos[i * 3] = Math.cos(a) * r;
      ffPos[i * 3 + 1] = 0.8 + Math.random() * 3.0;
      ffPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflies = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({ color: 0xa3e635, size: 0.16, transparent: true, opacity: 0.55 }),
    );
    this.scene.add(this.fireflies);

    // Outer perimeter forest border
    const wallTreeGeo = new THREE.ConeGeometry(2.2, 7.5, 6);
    const wallTreeMat = new THREE.MeshStandardMaterial({ color: 0x132619, roughness: 0.9 });
    const outerTrees = new THREE.InstancedMesh(wallTreeGeo, wallTreeMat, 96);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const r = WORLD_RADIUS + 2 + (i % 3) * 3.5;
      dummy.position.set(Math.cos(a) * r, 3.6, Math.sin(a) * r);
      dummy.scale.setScalar(0.9 + (i % 4) * 0.22);
      dummy.rotation.y = a;
      dummy.updateMatrix();
      outerTrees.setMatrixAt(i, dummy.matrix);
    }
    outerTrees.computeBoundingSphere();
    this.scene.add(outerTrees);

    this.populateForestProps();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private clearDynamicWorldNodes(): void {
    for (const t of this.trees) this.scene.remove(t.mesh);
    for (const r of this.rocks) this.scene.remove(r.mesh);
    for (const c of this.chests) this.scene.remove(c.rig.root);
    for (const b of this.bushes) this.scene.remove(b.mesh);
    for (const rb of this.rabbits) this.scene.remove(rb.rig.root);
    for (const k of this.kidCamps) {
      this.scene.remove(k.campMesh);
      this.scene.remove(k.campfireSeatMesh);
    }
    for (const w of this.wolves) this.scene.remove(w.rig.root);
    for (const cu of this.cultists) this.scene.remove(cu.rig.root);
    for (const bt of this.bearTraps) this.scene.remove(bt.mesh);
    for (const ws of this.wallSegments) this.scene.remove(ws);
    for (const peer of this.remotePeers.values()) this.scene.remove(peer.rig.root);

    this.trees = [];
    this.rocks = [];
    this.chests = [];
    this.bushes = [];
    this.rabbits = [];
    this.kidCamps = [];
    this.wolves = [];
    this.cultists = [];
    this.bearTraps = [];
    this.wallSegments = [];
    this.remotePeers.clear();
    this.lastWallLevelRendered = 0;
  }

  private populateForestProps(): void {
    this.clearDynamicWorldNodes();

    for (let i = 0; i < 72; i++) {
      const a = i * 2.39996;
      const r = 9.8 + Math.sqrt(i / 72) * 41;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Avoid placing trees directly inside Temple pads
      const insideTemple = TEMPLE_COORDS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 5.2);
      const scale = insideTemple ? 0.001 : 0.85 + ((i * 7) % 10) * 0.045;
      const mesh = createPineTreeModel(this.textures, scale, ((i % 5) - 2) * 0.15);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = a;
      if (insideTemple) mesh.visible = false;
      this.scene.add(mesh);
      this.trees.push({
        mesh,
        x,
        z,
        hp: 45,
        maxHp: 45,
        alive: !insideTemple,
        regrowNight: 0,
        wobble: 0,
      });
    }

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.25;
      const r = 13 + (i % 4) * 9.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const mesh = createCoalRockModel(this.textures);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = a;
      this.scene.add(mesh);
      this.rocks.push({ mesh, x, z, hp: 50, alive: true, regrowNight: 0, wobble: 0 });
    }

    // 18 Wood/Iron Chests + 3 Gold Temple Chests
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.12;
      const r = 11 + (i % 5) * 8.2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const tier: ChestTier = i % 3 === 0 ? 'iron' : 'wood';
      const rig = createChestModel(this.textures, tier);
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = a * 0.5;
      this.scene.add(rig.root);
      this.chests.push({ rig, x, z, tier, opened: false, regrowNight: 0 });
    }
    for (const [tx, tz] of TEMPLE_COORDS) {
      const rig = createChestModel(this.textures, 'gold');
      rig.root.position.set(tx, 0.9, tz - 0.5);
      rig.root.lookAt(0, 0.9, 0);
      this.scene.add(rig.root);
      this.chests.push({ rig, x: tx, z: tz - 0.5, tier: 'gold', opened: false, regrowNight: 0 });
    }

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.4;
      const r = 9 + (i % 4) * 9;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const mesh = createBerryBushModel();
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
      this.bushes.push({ mesh, x, z, hasBerries: true, regrowNight: 0 });
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.6;
      const r = 12 + (i % 3) * 8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const rig = createRabbitModel();
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);
      this.rabbits.push({
        id: i + 1,
        rig,
        x,
        z,
        yaw: a,
        alive: true,
        regrowNight: 0,
        dirTimer: 2,
      });
    }

    const kidConfigs = [
      { id: 1, name: 'Maya', bonus: '-25% Hunger Drain', x: -24, z: -22, color: 0x3b82f6 },
      { id: 2, name: 'Leo', bonus: '+30% Gather Speed', x: 28, z: -24, color: 0x10b981 },
      { id: 3, name: 'Noah', bonus: 'Camp Warmth Aura', x: -30, z: 26, color: 0x8b5cf6 },
      { id: 4, name: 'Chloe', bonus: 'Steady Ember Trickle', x: 32, z: 30, color: 0xec4899 },
    ];

    for (const cfg of kidConfigs) {
      const campMesh = createKidCampModel(this.textures, cfg.color);
      campMesh.position.set(cfg.x, 0, cfg.z);
      this.scene.add(campMesh);

      const seatMesh = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.48, 0.28),
        new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.75 }),
      );
      body.position.y = 0.34;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.65 }),
      );
      head.position.y = 0.74;
      seatMesh.add(body, head);
      const seatAngle = (cfg.id / 4) * Math.PI * 2 + 0.6;
      seatMesh.position.set(Math.cos(seatAngle) * 2.5, 0, Math.sin(seatAngle) * 2.5);
      seatMesh.lookAt(0, 0.4, 0);
      seatMesh.visible = false;
      this.scene.add(seatMesh);

      this.kidCamps.push({
        id: cfg.id,
        name: cfg.name,
        bonus: cfg.bonus,
        x: cfg.x,
        z: cfg.z,
        rescued: false,
        campMesh,
        campfireSeatMesh: seatMesh,
      });

      if (this.mode === 'solo') {
        const guardCount = cfg.id <= 2 ? 1 : 2;
        for (let g = 0; g < guardCount; g++) {
          this.spawnWolf(cfg.x + (g === 0 ? 3.2 : -3.2), cfg.z + 2.4, cfg.id, this.wolves.length + 1);
        }
      }
    }

    if (this.mode === 'solo') {
      for (const [tx, tz] of TEMPLE_COORDS) {
        this.spawnCultist(tx + 2.4, tz + 2.4, this.cultists.length + 1, tx + 2.4, tz + 2.4);
      }
    }
  }

  private spawnWolf(x: number, z: number, guardKidId: number | null, id: number): WolfEntity {
    const rig = createWolfModel();
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);
    const w: WolfEntity = {
      id,
      rig,
      x,
      z,
      hp: 42 + Math.floor(this.night * 1.5),
      homeX: x,
      homeZ: z,
      guardKidId,
      attackCd: 0,
      stunTimer: 0,
      alive: true,
    };
    this.wolves.push(w);
    return w;
  }

  private spawnCultist(
    x: number,
    z: number,
    id: number,
    homeX = 0,
    homeZ = 0,
  ): CultistEntity {
    const rig = createCultistModel();
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);
    const c: CultistEntity = {
      id,
      rig,
      x,
      z,
      hp: 55 + Math.floor(this.night * 2),
      homeX,
      homeZ,
      attackCd: 0,
      stunTimer: 0,
      alive: true,
    };
    this.cultists.push(c);
    return c;
  }

  private rebuildCampWalls(level: number): void {
    for (const ws of this.wallSegments) this.scene.remove(ws);
    this.wallSegments = [];
    this.lastWallLevelRendered = level;
    if (level <= 0) return;

    const segments = level * 9;
    const radius = 6.2;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      if (Math.abs(Math.sin(angle)) < 0.2) continue;
      const seg = createWallSegment(this.textures);
      seg.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      seg.rotation.y = -angle + Math.PI / 2;
      this.scene.add(seg);
      this.wallSegments.push(seg);
    }
  }

  private triggerBanner(title: string, subtitle: string): void {
    this.bannerCounter += 1;
    this.banner = { id: this.bannerCounter, title, subtitle };
    this.bannerTimer = 3.5;
  }

  private getSackMax(): number {
    return this.gear.sackLevel === 1 ? 20 : this.gear.sackLevel === 2 ? 35 : 60;
  }

  private getSackUsed(): number {
    return (
      this.inventory.wood +
      this.inventory.scrap +
      this.inventory.coal +
      this.inventory.berries +
      this.inventory.rawMeat +
      this.inventory.steak +
      this.inventory.stew
    );
  }

  private addSoloResource(
    key: 'wood' | 'scrap' | 'coal' | 'berries' | 'rawMeat',
    amount: number,
  ): number {
    const space = Math.max(0, this.getSackMax() - this.getSackUsed());
    const gained = Math.min(amount, space);
    if (gained <= 0 && amount > 0) {
      this.showAlert('Explorer Sack full! Fuel campfire or upgrade Sack at Workbench.', 2.2);
      return 0;
    }
    this.inventory[key] += gained;
    return gained;
  }

  private connectWebSocket(onOpenPayload: Record<string, unknown>): void {
    this.disconnectWebSocket();
    this.wsError = null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify(onOpenPayload));
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'room:error') {
        this.wsError = String(msg.message || 'Unable to join room.');
        this.pushHudSnapshot();
        return;
      }

      if (msg.type === 'room:joined') {
        this.roomCode = String(msg.roomCode);
        this.playerId = String(msg.playerId);
        this.mode = 'multiplayer';
        this.screen = 'playing';
        this.customizingPreview = false;
        this.mpPrevNight = 1;
        this.mpPrevPhase = 'Day';
        this.populateForestProps();
        this.triggerBanner('99 NIGHTS IN THE FOREST', `Co-op Room ${this.roomCode}`);
        this.pushHudSnapshot();
        return;
      }

      if (msg.type === 'state:sync') {
        this.applyServerState(
          msg.world as ServerWorldState,
          msg.self as {
            id: string;
            hp: number;
            hunger: number;
            warmth: number;
            battery: number;
            hurtAt: number;
            lastDmg: number;
            alive: boolean;
            deathReason: string | null;
            flashlightOn: boolean;
            activeSlot: HotbarSlot;
            inventory: InventoryState;
            gear: GearState;
            stats: RunStats;
          },
        );
      }
    };

    ws.onerror = () => {
      this.wsError = 'WebSocket connection failed.';
      this.pushHudSnapshot();
    };
  }

  private disconnectWebSocket(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.roomCode = null;
    this.playerId = null;
    this.latestPeers = [];
  }

  public createMultiplayerRoom(name: string, difficulty: DifficultyMode): void {
    this.audio.unlock();
    this.playerName = name.trim() || 'Explorer';
    this.difficulty = difficulty;
    this.mode = 'multiplayer';
    this.connectWebSocket({
      type: 'room:create',
      name: this.playerName,
      difficulty,
      appearance: this.appearance,
    });
  }

  public joinMultiplayerRoom(roomCode: string, name: string): void {
    this.audio.unlock();
    this.playerName = name.trim() || 'Explorer';
    this.mode = 'multiplayer';
    this.connectWebSocket({
      type: 'room:join',
      roomCode: roomCode.trim().toUpperCase(),
      name: this.playerName,
      appearance: this.appearance,
    });
  }

  public respawnInMultiplayer(): void {
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:respawn' }));
      this.screen = 'playing';
      this.playerX = 0;
      this.playerZ = 4.2;
      this.pushHudSnapshot();
    }
  }

  private applyServerState(
    world: ServerWorldState,
    self: {
      id: string;
      hp: number;
      hunger: number;
      warmth: number;
      battery: number;
      hurtAt: number;
      lastDmg: number;
      alive: boolean;
      deathReason: string | null;
      flashlightOn: boolean;
      activeSlot: HotbarSlot;
      inventory: InventoryState;
      gear: GearState;
      stats: RunStats;
    },
  ): void {
    this.difficulty = world.difficulty;
    this.night = world.night;
    this.mpPhase = world.phase;
    this.mpPhaseProgress = world.phaseProgress;
    this.campfireFuel = world.campfireFuel;
    this.campfireMaxFuel = world.campfireMaxFuel;
    this.campfireLevel = world.campfireLevel;
    this.safeRadius = world.safeRadius;
    this.campfireRig.safeRing.scale.setScalar(this.safeRadius);
    this.processorRig.root.visible = world.hasFoodProcessor;

    if (world.wallLevel !== this.lastWallLevelRendered) {
      this.rebuildCampWalls(world.wallLevel);
    }

    if (world.night !== this.mpPrevNight) {
      this.mpPrevNight = world.night;
      this.audio.playDawn();
      this.triggerBanner(`NIGHT ${world.night}`, 'Dawn breaks over the pine forest');
    }
    if (world.phase !== this.mpPrevPhase) {
      if (world.phase === 'Night') {
        this.audio.playDeerHorn();
        this.triggerBanner(`NIGHT ${world.night}`, 'The Deer is hunting. Stay near firelight.');
      }
      this.mpPrevPhase = world.phase;
    }

    if (self.hurtAt > this.lastServerHurtAt) {
      this.lastServerHurtAt = self.hurtAt;
      this.triggerLocalHurtFx(self.lastDmg || 14);
    }
    this.hp = self.hp;
    this.hunger = self.hunger;
    this.warmth = self.warmth;
    this.battery = self.battery;
    this.flashlightOn = self.flashlightOn;
    this.activeSlot = self.activeSlot;
    this.inventory = { ...self.inventory };
    this.gear = { ...self.gear };
    this.stats = { ...self.stats };
    this.playerRig.lanternMesh.visible = self.gear.hasLantern;
    this.updateEquippedMesh();

    if (!self.alive && this.screen === 'playing') {
      this.screen = 'gameover';
      this.deathReason = self.deathReason;
      this.unlockPointer();
    } else if (self.alive && this.screen === 'gameover') {
      this.screen = 'playing';
      this.deathReason = null;
    }

    world.treesAlive.forEach((alive, i) => {
      if (this.trees[i]) {
        this.trees[i].alive = alive;
        this.trees[i].mesh.visible = alive;
      }
    });
    world.rocksAlive.forEach((alive, i) => {
      if (this.rocks[i]) {
        this.rocks[i].alive = alive;
        this.rocks[i].mesh.visible = alive;
      }
    });
    world.chestsOpened?.forEach((opened, i) => {
      const ch = this.chests[i];
      if (ch) {
        ch.opened = opened;
        ch.rig.lidPivot.rotation.x = opened ? -1.15 : 0;
      }
    });
    world.bushesReady.forEach((ready, i) => {
      if (this.bushes[i]) {
        this.bushes[i].hasBerries = ready;
        this.bushes[i].mesh.scale.setScalar(ready ? 1 : 0.75);
      }
    });
    world.kidsRescued.forEach((rescued, i) => {
      const kc = this.kidCamps[i];
      if (kc) {
        kc.rescued = rescued;
        kc.campMesh.visible = !rescued;
        kc.campfireSeatMesh.visible = rescued;
      }
    });

    for (const rbState of world.rabbits) {
      const local = this.rabbits.find((r) => r.id === rbState.id);
      if (local) {
        local.alive = rbState.alive;
        local.x = rbState.x;
        local.z = rbState.z;
        local.yaw = rbState.yaw;
        local.rig.root.visible = rbState.alive;
        local.rig.root.position.set(rbState.x, 0, rbState.z);
        local.rig.root.rotation.y = rbState.yaw;
      }
    }

    for (const ws of world.wolves) {
      let local = this.wolves.find((w) => w.id === ws.id);
      if (!local) {
        local = this.spawnWolf(ws.x, ws.z, ws.guardKidId, ws.id);
      }
      local.alive = ws.alive;
      local.x = ws.x;
      local.z = ws.z;
      local.rig.root.visible = ws.alive;
      local.rig.root.position.set(ws.x, 0, ws.z);
      local.rig.root.rotation.y = ws.yaw;
    }

    for (const cs of world.cultists) {
      let local = this.cultists.find((c) => c.id === cs.id);
      if (!local) {
        local = this.spawnCultist(cs.x, cs.z, cs.id);
      }
      local.alive = cs.alive;
      local.x = cs.x;
      local.z = cs.z;
      local.rig.root.visible = cs.alive;
      local.rig.root.position.set(cs.x, 0, cs.z);
      local.rig.root.rotation.y = cs.yaw;
    }

    for (const ts of world.traps) {
      let local = this.bearTraps.find((t) => t.id === ts.id);
      if (!local) {
        const mesh = createBearTrapModel();
        mesh.position.set(ts.x, 0, ts.z);
        this.scene.add(mesh);
        local = { id: ts.id, mesh, x: ts.x, z: ts.z, active: ts.active };
        this.bearTraps.push(local);
      }
      local.active = ts.active;
      local.mesh.visible = ts.active;
    }

    this.deerActive = world.deer.active;
    this.deerX = world.deer.x;
    this.deerZ = world.deer.z;
    this.deerYaw = world.deer.yaw;
    this.deerStunTimer = world.deer.stunned ? 1 : 0;
    this.deerRig.root.visible = world.deer.active;
    if (world.deer.active) {
      this.deerRig.root.position.set(world.deer.x, 0, world.deer.z);
      this.deerRig.root.rotation.y = world.deer.yaw;
    }

    const activeIds = new Set<string>();
    this.latestPeers = world.players.filter((p) => p.id !== self.id);
    for (const rp of this.latestPeers) {
      activeIds.add(rp.id);
      let vis = this.remotePeers.get(rp.id);
      if (!vis) {
        const peerApp: CharacterAppearance = rp.appearance ?? {
          ...DEFAULT_APPEARANCE,
          shirtColor: `#${rp.color.toString(16).padStart(6, '0')}`,
        };
        const rig = createPlayerModel(this.textures, peerApp, false);
        const sprite = createNameplateSprite(rp.name);
        rig.root.add(sprite);
        rig.root.position.set(rp.x, 0, rp.z);
        this.scene.add(rig.root);
        vis = {
          rig,
          sprite,
          lastSwingAt: rp.swingAt,
          lastHurtAt: rp.hurtAt,
          hurtTimer: 0,
          targetX: rp.x,
          targetZ: rp.z,
          targetYaw: rp.yaw,
        };
        this.remotePeers.set(rp.id, vis);
      }
      vis.targetX = rp.x;
      vis.targetZ = rp.z;
      vis.targetYaw = rp.yaw;
      vis.rig.root.visible = rp.alive;
      vis.rig.axeMesh.visible = rp.activeSlot !== 2 || rp.spearLevel === 0;
      vis.rig.spearMesh.visible = rp.activeSlot === 2 && rp.spearLevel > 0;
      vis.rig.lanternMesh.visible = rp.hasLantern;
      if (rp.swingAt > vis.lastSwingAt) {
        vis.lastSwingAt = rp.swingAt;
        vis.rig.rightArm.rotation.x = -Math.PI * 0.7;
      }
      if (rp.hurtAt > vis.lastHurtAt) {
        vis.lastHurtAt = rp.hurtAt;
        vis.hurtTimer = 0.45;
      }
    }
    for (const [id, vis] of this.remotePeers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.rig.root);
        this.remotePeers.delete(id);
      }
    }

    if (world.alert) {
      this.alertText = world.alert;
      this.alertTimer = 1.5;
    }
  }

  public startNewGame(difficulty: DifficultyMode): void {
    this.audio.unlock();
    this.disconnectWebSocket();
    this.mode = 'solo';
    this.difficulty = difficulty;
    this.screen = 'playing';
    this.customizingPreview = false;
    this.night = 1;
    this.cycleTime = 10;
    this.prevPhase = 'Day';

    this.playerX = 0;
    this.playerZ = 4.2;
    this.playerYaw = Math.PI;
    this.cameraYaw = 0;
    this.cameraPitch = 0.44;
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.warmth = 100;
    this.battery = 100;
    this.hurtFlash = 0;
    this.cameraShake = 0;

    this.campfireFuel = difficulty === 'hardcore' ? 65 : 85;
    this.campfireMaxFuel = 100;
    this.campfireLevel = 1;
    this.safeRadius = 8.5;
    this.campfireRig.safeRing.scale.setScalar(this.safeRadius);
    this.processorRig.root.visible = false;

    this.flashlightOn = false;
    this.activeSlot = 1;
    this.inventory = {
      wood: difficulty === 'hardcore' ? 2 : 5,
      scrap: 2,
      coal: 0,
      berries: 2,
      rawMeat: 0,
      steak: 0,
      stew: 0,
      bearTraps: 0,
    };
    this.gear = {
      axeLevel: 1,
      spearLevel: 0,
      sackLevel: 1,
      hasLantern: false,
      wallLevel: 0,
      hasFoodProcessor: false,
      hasBiofuel: false,
    };
    this.stats = {
      treesChopped: 0,
      enemiesDefeated: 0,
      nightsSurvived: 0,
      fuelAdded: 0,
    };
    this.deathReason = null;
    this.deerActive = false;
    this.deerRig.root.visible = false;
    this.playerRig.lanternMesh.visible = false;

    this.populateForestProps();
    this.updateEquippedMesh();
    this.triggerBanner('99 NIGHTS IN THE FOREST', 'Keep the fire alive. Beware The Deer.');
    this.showAlert('Press [M] for Live Map · [V] for 360° Mouse Look', 4.2);
    this.pushHudSnapshot();
  }

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore if blocked in sandbox
    }
  }

  public unlockPointer(): void {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  public resumeGame(): void {
    if (this.screen === 'paused') {
      this.screen = 'playing';
      this.pushHudSnapshot();
    }
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.unlockPointer();
      this.pushHudSnapshot();
    } else if (this.screen === 'paused') {
      this.screen = 'playing';
      this.pushHudSnapshot();
    }
  }

  public returnToTitle(): void {
    this.disconnectWebSocket();
    this.unlockPointer();
    this.screen = 'title';
    this.mode = 'solo';
    this.pushHudSnapshot();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudSnapshot();
  }

  public setSlot(slot: HotbarSlot): void {
    if (slot === 2 && this.gear.spearLevel === 0) {
      this.showAlert('Craft a Hunter Spear at the Workbench first!', 2.0);
      return;
    }
    if (slot === 3) {
      this.toggleFlashlight();
      return;
    }
    if (slot === 4) {
      this.consumeFood();
      return;
    }
    this.activeSlot = slot;
    this.updateEquippedMesh();
    this.pushHudSnapshot();
  }

  public toggleFlashlight(): void {
    this.audio.unlock();
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:flashlight' }));
      this.audio.playFlashlight();
      return;
    }
    if (!this.flashlightOn && this.battery <= 1) {
      this.showAlert('Flashlight battery depleted! Recharge at Workbench.', 2.2);
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlight();
    this.pushHudSnapshot();
  }

  public consumeFood(): void {
    this.audio.unlock();
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:eat' }));
      this.audio.playPickup();
      return;
    }
    if (this.inventory.stew > 0) {
      this.inventory.stew -= 1;
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.hunger = Math.min(100, this.hunger + 55);
      this.audio.playPickup();
      this.showAlert('Ate Hearty Berry Stew (+45 HP, +55 Hunger)', 2.0);
      this.pushHudSnapshot();
    } else if (this.inventory.steak > 0) {
      this.inventory.steak -= 1;
      this.hp = Math.min(this.maxHp, this.hp + 30);
      this.hunger = Math.min(100, this.hunger + 45);
      this.audio.playPickup();
      this.showAlert('Ate Cooked Steak (+30 HP, +45 Hunger)', 2.0);
      this.pushHudSnapshot();
    } else if (this.inventory.berries > 0) {
      this.inventory.berries -= 1;
      this.hp = Math.min(this.maxHp, this.hp + 10);
      this.hunger = Math.min(100, this.hunger + 22);
      this.audio.playPickup();
      this.showAlert('Ate Forest Berries (+10 HP, +22 Hunger)', 1.8);
      this.pushHudSnapshot();
    } else {
      this.showAlert('No food left — forage Berry Bushes or hunt Rabbits!', 2.0);
    }
  }

  public placeBearTrap(): void {
    if (this.screen !== 'playing') return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:trap' }));
      this.audio.playCraft();
      return;
    }
    if (this.inventory.bearTraps <= 0) {
      this.showAlert('No Bear Traps! Craft them at the Workbench.', 2.0);
      return;
    }
    this.inventory.bearTraps -= 1;
    const mesh = createBearTrapModel();
    mesh.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(mesh);
    this.bearTraps.push({
      id: this.bearTraps.length + 1,
      mesh,
      x: this.playerX,
      z: this.playerZ,
      active: true,
    });
    this.audio.playCraft();
    this.showAlert('Bear Trap armed!', 1.8);
    this.pushHudSnapshot();
  }

  public feedCampfire(): void {
    if (this.screen !== 'playing') return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:interact' }));
      this.audio.playFireFeed();
      return;
    }
    const dist = Math.hypot(this.playerX, this.playerZ);
    if (dist > 4.6) {
      this.showAlert('Move closer to the Campfire to add fuel.', 1.8);
      return;
    }
    if (this.inventory.rawMeat > 0) {
      this.inventory.rawMeat -= 1;
      this.inventory.steak += 1;
      this.audio.playFireFeed();
      this.showAlert('Cooked Raw Meat into Steak!', 2.0);
      this.pushHudSnapshot();
      return;
    }
    let added = 0;
    if (this.inventory.coal > 0) {
      this.inventory.coal -= 1;
      added = 34;
    } else if (this.inventory.wood > 0) {
      const use = Math.min(3, this.inventory.wood);
      this.inventory.wood -= use;
      added = use * 11;
    } else {
      this.showAlert('Need Wood or Coal to stoke the Campfire!', 2.0);
      return;
    }

    this.campfireFuel += added;
    this.stats.fuelAdded += added;
    this.audio.playFireFeed();

    while (this.campfireFuel >= this.campfireMaxFuel && this.campfireLevel < 6) {
      this.campfireFuel -= this.campfireMaxFuel * 0.45;
      this.campfireLevel += 1;
      this.campfireMaxFuel = 100 + (this.campfireLevel - 1) * 25;
      this.safeRadius = 8.5 + (this.campfireLevel - 1) * 1.6;
      this.campfireRig.safeRing.scale.setScalar(this.safeRadius);
      this.showAlert(`Campfire Upgraded to Level ${this.campfireLevel}! Safe zone expanded.`, 3.0);
    }
    this.campfireFuel = Math.min(this.campfireMaxFuel, this.campfireFuel);
    this.pushHudSnapshot();
  }

  public skipToNight(): void {
    if (this.screen !== 'playing') return;
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:skipDusk' }));
      return;
    }
    if (this.getCurrentPhase() === 'Day') {
      this.cycleTime = DAY_DURATION + 0.5;
      this.showAlert('Dusk settles over the pine forest...', 2.2);
      this.pushHudSnapshot();
    }
  }

  public craftItem(recipeId: string): boolean {
    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:craft', recipeId }));
      this.audio.playCraft();
      return true;
    }
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (recipe.maxed && recipe.maxed(this.gear, this.inventory)) return false;

    for (const [key, amt] of Object.entries(recipe.cost)) {
      const k = key as keyof InventoryState;
      if ((this.inventory[k] ?? 0) < (amt ?? 0)) {
        this.showAlert('Not enough materials!', 1.8);
        return false;
      }
    }
    for (const [key, amt] of Object.entries(recipe.cost)) {
      const k = key as keyof InventoryState;
      this.inventory[k] -= amt ?? 0;
    }

    switch (recipeId) {
      case 'upgrade_axe':
        this.gear.axeLevel = Math.min(3, this.gear.axeLevel + 1);
        this.activeSlot = 1;
        break;
      case 'craft_spear':
        this.gear.spearLevel = Math.min(2, this.gear.spearLevel + 1);
        this.activeSlot = 2;
        break;
      case 'upgrade_sack':
        this.gear.sackLevel = Math.min(3, this.gear.sackLevel + 1);
        break;
      case 'craft_lantern':
        this.gear.hasLantern = true;
        this.playerRig.lanternMesh.visible = true;
        break;
      case 'food_processor':
        this.gear.hasFoodProcessor = true;
        this.processorRig.root.visible = true;
        break;
      case 'camp_walls':
        this.gear.wallLevel = Math.min(3, this.gear.wallLevel + 1);
        this.rebuildCampWalls(this.gear.wallLevel);
        break;
      case 'biofuel_rig':
        this.gear.hasBiofuel = true;
        break;
      case 'bear_trap':
        this.inventory.bearTraps += 2;
        break;
      case 'berry_stew':
        this.inventory.stew += 1;
        break;
      case 'battery_cell':
        this.battery = 100;
        break;
    }

    this.updateEquippedMesh();
    this.audio.playCraft();
    this.showAlert(`Crafted ${recipe.name}!`, 2.2);
    this.pushHudSnapshot();
    return true;
  }

  public setMobileMove(x: number, y: number): void {
    this.moveJoystick.x = x;
    this.moveJoystick.y = y;
  }

  public triggerAction(): void {
    if (this.screen !== 'playing') return;
    this.audio.unlock();
    this.performSwing();
  }

  public triggerInteract(): void {
    if (this.screen !== 'playing') return;
    this.audio.unlock();
    this.performInteract();
  }

  private updateEquippedMesh(): void {
    const useSpear = this.activeSlot === 2 && this.gear.spearLevel > 0;
    this.playerRig.axeMesh.visible = !useSpear;
    this.playerRig.spearMesh.visible = useSpear;
    const sackScale = this.gear.sackLevel === 1 ? 1 : this.gear.sackLevel === 2 ? 1.18 : 1.38;
    this.playerRig.packMesh.scale.setScalar(sackScale);
  }

  private showAlert(msg: string, duration = 2.5): void {
    this.alertText = msg;
    this.alertTimer = duration;
  }

  private getCurrentPhase(): DayPhase {
    if (this.mode === 'multiplayer') return this.mpPhase;
    if (this.cycleTime < DAY_DURATION) return 'Day';
    if (this.cycleTime < DAY_DURATION + DUSK_DURATION) return 'Dusk';
    return 'Night';
  }

  private openSoloChest(c: ChestNode): void {
    c.opened = true;
    c.rig.lidPivot.rotation.x = -1.15;
    c.regrowNight = this.night + (c.tier === 'gold' ? 5 : 3);
    this.audio.playRescue();
    if (c.tier === 'gold') {
      this.addSoloResource('scrap', 6);
      this.addSoloResource('coal', 4);
      this.inventory.stew += 2;
      this.inventory.bearTraps += 2;
      if (this.gear.axeLevel < 2) this.gear.axeLevel = 2;
      this.showAlert('Gold Temple Chest! (+6 Scrap, +4 Coal, +2 Stew, +2 Traps)', 3.2);
    } else if (c.tier === 'iron') {
      const s = this.addSoloResource('scrap', 4);
      const cl = this.addSoloResource('coal', 2);
      this.inventory.stew += 1;
      this.showAlert(`Iron Chest! (+${s} Scrap, +${cl} Coal, +1 Stew)`, 2.4);
    } else {
      const w = this.addSoloResource('wood', 3);
      const s = this.addSoloResource('scrap', 3);
      const b = this.addSoloResource('berries', 1);
      this.showAlert(`Wood Chest! (+${w} Wood, +${s} Scrap, +${b} Berry)`, 2.2);
    }
    this.pushHudSnapshot();
  }

  private performInteract(): void {
    const distCamp = Math.hypot(this.playerX, this.playerZ);
    const distBench = Math.hypot(
      this.playerX - this.workbenchPos.x,
      this.playerZ - this.workbenchPos.z,
    );
    const distProc = Math.hypot(
      this.playerX - this.processorPos.x,
      this.playerZ - this.processorPos.z,
    );

    if (distBench < 3.5) {
      this.unlockPointer();
      this.callbacks.onToggleWorkbench();
      return;
    }

    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:interact' }));
      if (distCamp < 4.5) this.audio.playFireFeed();
      else this.audio.playPickup();
      return;
    }

    if (this.gear.hasFoodProcessor && distProc < 3.2) {
      if (this.inventory.rawMeat >= 1 && this.inventory.berries >= 2) {
        this.inventory.rawMeat -= 1;
        this.inventory.berries -= 2;
        this.inventory.stew += 1;
        this.audio.playCraft();
        this.showAlert('Food Processor made Hearty Stew!', 2.2);
        this.pushHudSnapshot();
        return;
      }
      if (this.inventory.berries >= 3) {
        this.inventory.berries -= 3;
        this.inventory.stew += 1;
        this.audio.playCraft();
        this.showAlert('Food Processor blended Berry Stew!', 2.2);
        this.pushHudSnapshot();
        return;
      }
      if (this.inventory.wood >= 3) {
        this.inventory.wood -= 3;
        this.campfireFuel = Math.min(this.campfireMaxFuel, this.campfireFuel + 24);
        this.audio.playFireFeed();
        this.showAlert('Processed Wood into +24% Biofuel!', 2.2);
        this.pushHudSnapshot();
        return;
      }
      this.showAlert('Feed Raw Meat+Berries or 3 Wood into the Food Processor!', 2.2);
      return;
    }

    for (const k of this.kidCamps) {
      if (k.rescued) continue;
      if (Math.hypot(this.playerX - k.x, this.playerZ - k.z) < 3.6) {
        const guarded = this.wolves.some(
          (w) => w.alive && w.guardKidId === k.id && Math.hypot(w.x - k.x, w.z - k.z) < 12,
        );
        if (guarded) {
          this.showAlert(`Defeat the Wolf guarding ${k.name} first!`, 2.4);
          return;
        }
        k.rescued = true;
        k.campMesh.visible = false;
        k.campfireSeatMesh.visible = true;
        this.audio.playRescue();
        this.saveProgress();
        this.showAlert(`Rescued ${k.name}! Bonus active: ${k.bonus}`, 3.6);
        this.pushHudSnapshot();
        return;
      }
    }

    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(this.playerX - ch.x, this.playerZ - ch.z) < 3.2) {
        this.openSoloChest(ch);
        return;
      }
    }

    for (const b of this.bushes) {
      if (b.hasBerries && Math.hypot(this.playerX - b.x, this.playerZ - b.z) < 2.6) {
        b.hasBerries = false;
        b.regrowNight = this.night + 1;
        b.mesh.scale.setScalar(0.75);
        const gained = this.addSoloResource('berries', 2 + Math.floor(Math.random() * 2));
        this.audio.playPickup();
        if (gained > 0) this.showAlert(`+${gained} Berries harvested`, 1.6);
        this.pushHudSnapshot();
        return;
      }
    }

    if (distCamp < 4.5) {
      this.feedCampfire();
    }
  }

  private performSwing(): void {
    if (this.swingCooldown > 0) return;
    const leoBonus = this.kidCamps.find((k) => k.id === 2)?.rescued ? 0.78 : 1.0;
    this.swingCooldown = 0.34 * leoBonus;
    this.swingAnim = 1.0;

    if (this.pointerLocked || this.flashlightOn) {
      this.playerYaw = this.cameraYaw + Math.PI;
    }

    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:swing' }));
      this.audio.playChop();
      return;
    }

    const useSpear = this.activeSlot === 2 && this.gear.spearLevel > 0;
    const reach = useSpear ? 3.8 : 3.2;
    const meleeDmg = useSpear
      ? 28 + (this.gear.spearLevel - 1) * 16
      : 16 + (this.gear.axeLevel - 1) * 10;
    const chopDmg = (15 + (this.gear.axeLevel - 1) * 12) * (leoBonus < 1 ? 1.3 : 1);

    let hitEnemy = false;
    for (const w of this.wolves) {
      if (!w.alive) continue;
      const dist = Math.hypot(w.x - this.playerX, w.z - this.playerZ);
      if (dist <= reach) {
        w.hp -= meleeDmg;
        w.stunTimer = 0.35;
        const pushX = (w.x - this.playerX) / Math.max(0.1, dist);
        const pushZ = (w.z - this.playerZ) / Math.max(0.1, dist);
        w.x += pushX * 1.4;
        w.z += pushZ * 1.4;
        hitEnemy = true;
        if (w.hp <= 0) {
          w.alive = false;
          w.rig.root.visible = false;
          this.stats.enemiesDefeated += 1;
          this.addSoloResource('scrap', 2);
          this.addSoloResource('rawMeat', 1);
          this.showAlert('Shadow Wolf defeated! (+2 Scrap, +1 Raw Meat)', 2.0);
        }
      }
    }

    for (const c of this.cultists) {
      if (!c.alive) continue;
      const dist = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
      if (dist <= reach) {
        c.hp -= meleeDmg;
        c.stunTimer = 0.4;
        const pushX = (c.x - this.playerX) / Math.max(0.1, dist);
        const pushZ = (c.z - this.playerZ) / Math.max(0.1, dist);
        c.x += pushX * 1.2;
        c.z += pushZ * 1.2;
        hitEnemy = true;
        if (c.hp <= 0) {
          c.alive = false;
          c.rig.root.visible = false;
          this.stats.enemiesDefeated += 1;
          this.addSoloResource('coal', 1);
          this.addSoloResource('scrap', 3);
          this.showAlert('Cultist defeated! (+1 Coal, +3 Scrap)', 2.2);
        }
      }
    }

    if (hitEnemy) {
      this.audio.playChop();
      this.pushHudSnapshot();
      return;
    }

    for (const rb of this.rabbits) {
      if (!rb.alive) continue;
      if (Math.hypot(rb.x - this.playerX, rb.z - this.playerZ) <= reach) {
        rb.alive = false;
        rb.rig.root.visible = false;
        rb.regrowNight = this.night + 2;
        const gained = this.addSoloResource('rawMeat', 1);
        this.audio.playChop();
        if (gained > 0) this.showAlert('Hunted Rabbit (+1 Raw Meat — cook at fire!)', 2.0);
        this.pushHudSnapshot();
        return;
      }
    }

    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(ch.x - this.playerX, ch.z - this.playerZ) <= 3.0) {
        this.openSoloChest(ch);
        return;
      }
    }

    for (const r of this.rocks) {
      if (!r.alive) continue;
      if (Math.hypot(r.x - this.playerX, r.z - this.playerZ) <= 3.1) {
        r.hp -= chopDmg;
        r.wobble = 1.0;
        this.audio.playMine();
        if (r.hp <= 0) {
          r.alive = false;
          r.mesh.visible = false;
          r.regrowNight = this.night + 3;
          const cGain = this.addSoloResource('coal', 2);
          const sGain = this.addSoloResource('scrap', 2);
          this.showAlert(`Mined Coal Vein (+${cGain} Coal, +${sGain} Scrap)`, 2.0);
        }
        this.pushHudSnapshot();
        return;
      }
    }

    let bestTree: TreeNode | null = null;
    let bestDist = 3.3;
    for (const t of this.trees) {
      if (!t.alive) continue;
      const dist = Math.hypot(t.x - this.playerX, t.z - this.playerZ);
      if (dist < bestDist) {
        bestDist = dist;
        bestTree = t;
      }
    }
    if (bestTree) {
      bestTree.hp -= chopDmg;
      bestTree.wobble = 1.0;
      this.addSoloResource('wood', 1);
      this.audio.playChop();
      if (bestTree.hp <= 0) {
        bestTree.alive = false;
        bestTree.mesh.visible = false;
        bestTree.regrowNight = this.night + 2;
        this.addSoloResource('wood', 3);
        this.stats.treesChopped += 1;
        this.showAlert('Timber! (+4 Wood total)', 1.8);
      }
      this.pushHudSnapshot();
      return;
    }

    this.audio.playFlashlight();
  }

  private handleNightTransition(): void {
    for (const t of this.trees) {
      if (!t.alive && this.night >= t.regrowNight && t.maxHp > 0) {
        const insideTemple = TEMPLE_COORDS.some(([tx, tz]) => Math.hypot(t.x - tx, t.z - tz) < 5.2);
        if (!insideTemple) {
          t.alive = true;
          t.hp = t.maxHp;
          t.mesh.visible = true;
        }
      }
    }
    for (const r of this.rocks) {
      if (!r.alive && this.night >= r.regrowNight) {
        r.alive = true;
        r.hp = 50;
        r.mesh.visible = true;
      }
    }
    for (const c of this.chests) {
      if (c.opened && this.night >= c.regrowNight) {
        c.opened = false;
        c.rig.lidPivot.rotation.x = 0;
      }
    }
    for (const b of this.bushes) {
      if (!b.hasBerries && this.night >= b.regrowNight) {
        b.hasBerries = true;
        b.mesh.scale.setScalar(1.0);
      }
    }
    for (const rb of this.rabbits) {
      if (!rb.alive && this.night >= rb.regrowNight) {
        rb.alive = true;
        rb.rig.root.visible = true;
      }
    }
  }

  private triggerLocalHurtFx(damage: number): void {
    this.hurtFlash = 0.55;
    this.cameraShake = 0.45;
    this.hurtSeq += 1;
    this.lastDamageAmount = Math.round(damage);
    this.audio.playHurt();
  }

  private updateSimulation(dt: number): void {
    const elapsed = this.clock.getElapsedTime();
    this.animateCampfire(elapsed, dt);

    if (this.gear.hasFoodProcessor || this.processorRig.root.visible) {
      this.processorRig.bladeGroup.rotation.y += dt * 4.5;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.banner = null;
      }
    }

    if (this.screen !== 'playing') {
      this.updateSkyAndLighting('Day', elapsed);
      if (this.screen === 'title') {
        if (this.customizingPreview) {
          // Close-up 3/4 view on player character for live body/hair/face/clothes customization
          const angle = elapsed * 0.45;
          this.camera.position.set(
            this.playerX + Math.sin(angle) * 3.1,
            1.65,
            this.playerZ + Math.cos(angle) * 3.1,
          );
          this.camera.lookAt(this.playerX, 1.15, this.playerZ);
        } else {
          const orbitA = elapsed * 0.14;
          this.camera.position.set(Math.sin(orbitA) * 13, 6.2, Math.cos(orbitA) * 13);
          this.camera.lookAt(0, 1.6, 0);
        }
      }
      return;
    }

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertText = null;
    }
    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    if (this.swingAnim > 0) this.swingAnim = Math.max(0, this.swingAnim - dt * 4.5);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);

    if (this.keys.has('KeyJ')) this.cameraYaw += dt * 2.1;
    if (this.keys.has('KeyL')) this.cameraYaw -= dt * 2.1;

    const phase = this.getCurrentPhase();

    if (this.mode === 'solo') {
      this.cycleTime += dt;
      if (this.cycleTime >= FULL_CYCLE) {
        this.cycleTime -= FULL_CYCLE;
        this.stats.nightsSurvived += 1;
        if (this.night >= this.maxNights) {
          this.screen = 'victory';
          this.saveProgress();
          this.audio.playRescue();
          this.unlockPointer();
          this.pushHudSnapshot();
          return;
        }
        this.night += 1;
        this.saveProgress();
        this.handleNightTransition();
        this.audio.playDawn();
        this.triggerBanner(`NIGHT ${this.night}`, 'Dawn breaks — gather supplies!');
      }

      const curPhase = this.getCurrentPhase();
      if (curPhase !== this.prevPhase) {
        if (curPhase === 'Night') {
          this.audio.playDeerHorn();
          this.deerActive = true;
          const spawnA = Math.random() * Math.PI * 2;
          this.deerX = Math.cos(spawnA) * 38;
          this.deerZ = Math.sin(spawnA) * 38;
          this.deerRig.root.visible = true;
          this.triggerBanner(`NIGHT ${this.night}`, 'The Deer is hunting. Stay in firelight!');

          const activeRoaming = this.wolves.filter((w) => w.alive && w.guardKidId === null).length;
          const targetWolves = Math.min(5, 1 + Math.floor(this.night / 3));
          for (let i = activeRoaming; i < targetWolves; i++) {
            const wa = Math.random() * Math.PI * 2;
            this.spawnWolf(Math.cos(wa) * 34, Math.sin(wa) * 34, null, this.wolves.length + 1);
          }

          const cultistInterval = this.difficulty === 'hardcore' ? 2 : 3;
          if (this.night % cultistInterval === 0) {
            const count = Math.min(3, 1 + Math.floor(this.night / 10));
            for (let c = 0; c < count; c++) {
              const ca = Math.random() * Math.PI * 2;
              this.spawnCultist(Math.cos(ca) * 36, Math.sin(ca) * 36, this.cultists.length + 1);
            }
            this.showAlert('Warning: Forest Cultists are marching toward camp!', 3.6);
          }
        } else if (curPhase === 'Day') {
          this.deerActive = false;
          this.deerRig.root.visible = false;
        }
        this.prevPhase = curPhase;
      }

      this.updateSurvivalMeters(dt, curPhase);
      this.updateRabbitsSolo(dt, elapsed);
      this.updateDeerAI(dt, elapsed, curPhase);
      this.updateWolvesAndCultists(dt, elapsed, curPhase);
    } else {
      this.updateRemotePeers(dt, elapsed);
      if (this.deerActive) {
        const stride = Math.sin(elapsed * 8) * 0.5;
        this.deerRig.leftLeg.rotation.x = stride;
        this.deerRig.rightLeg.rotation.x = -stride;
        this.deerRig.leftArm.rotation.x = -stride * 0.7;
        this.deerRig.rightArm.rotation.x = stride * 0.7;
        this.deerRig.head.rotation.z =
          this.deerStunTimer > 0 ? Math.sin(elapsed * 26) * 0.25 : Math.sin(elapsed * 1.4) * 0.1;
      }
      for (const rb of this.rabbits) {
        if (rb.alive) rb.rig.body.position.y = Math.abs(Math.sin(elapsed * 8 + rb.id)) * 0.18;
      }
    }

    this.updateSkyAndLighting(phase, elapsed);
    this.updatePlayerMovementAnd360Camera(dt, elapsed);
    this.updatePropsAndPrompts(dt, elapsed);

    if (this.mode === 'multiplayer' && this.ws?.readyState === WebSocket.OPEN) {
      this.netSyncAccum += dt;
      if (this.netSyncAccum >= 0.065) {
        this.netSyncAccum = 0;
        this.ws.send(
          JSON.stringify({
            type: 'player:move',
            x: this.playerX,
            z: this.playerZ,
            yaw: this.playerYaw,
            activeSlot: this.activeSlot,
          }),
        );
      }
    }

    this.audio.updateCampfireProximity(
      Math.hypot(this.playerX, this.playerZ),
      this.campfireFuel / this.campfireMaxFuel,
    );

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.pushHudSnapshot();
    }
  }

  private updateSkyAndLighting(phase: DayPhase, elapsed: number): void {
    let nightFactor = 0;
    let cycleRatio = 0.2;
    if (this.mode === 'multiplayer') {
      if (phase === 'Day') cycleRatio = this.mpPhaseProgress * 0.5;
      else if (phase === 'Dusk') {
        nightFactor = this.mpPhaseProgress * 0.75;
        cycleRatio = 0.5 + this.mpPhaseProgress * 0.1;
      } else {
        nightFactor =
          this.mpPhaseProgress < 0.85 ? 1 : 1 - (this.mpPhaseProgress - 0.85) / 0.15;
        cycleRatio = 0.6 + this.mpPhaseProgress * 0.4;
      }
    } else {
      cycleRatio = this.cycleTime / FULL_CYCLE;
      if (phase === 'Dusk') {
        nightFactor = ((this.cycleTime - DAY_DURATION) / DUSK_DURATION) * 0.75;
      } else if (phase === 'Night') {
        const t = (this.cycleTime - DAY_DURATION - DUSK_DURATION) / NIGHT_DURATION;
        nightFactor = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
      }
    }

    // Update sky dome vertex colors for zenith-to-horizon gradient
    if (phase === 'Dusk') {
      const t =
        this.mode === 'multiplayer'
          ? this.mpPhaseProgress
          : (this.cycleTime - DAY_DURATION) / DUSK_DURATION;
      _zenithColor.copy(_dayZenith).lerp(_duskZenith, t);
      _horizonColor.copy(_dayHorizon).lerp(_duskHorizon, t);
      this.dirLight.color.copy(_sunColor).lerp(_duskSunColor, t);
    } else {
      _zenithColor.copy(_dayZenith).lerp(_nightZenith, nightFactor);
      _horizonColor.copy(_dayHorizon).lerp(_nightHorizon, nightFactor);
      this.dirLight.color.copy(_sunColor).lerp(_moonColor, nightFactor);
    }

    const posAttr = this.skyRig.domeGeo.attributes.position;
    const colAttr = this.skyRig.domeGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const yNorm = THREE.MathUtils.clamp(posAttr.getY(i) / 125, 0, 1);
      _vtxColor.copy(_horizonColor).lerp(_zenithColor, Math.pow(yNorm, 0.62));
      colAttr.setXYZ(i, _vtxColor.r, _vtxColor.g, _vtxColor.b);
    }
    colAttr.needsUpdate = true;

    // Position sky centered on player so horizon stays infinite
    this.skyRig.root.position.set(this.playerX, 0, this.playerZ);

    // Sun & Moon arc across the sky
    const sunAngle = cycleRatio * Math.PI * 2;
    const sunY = Math.sin(sunAngle) * 86;
    const sunX = Math.cos(sunAngle) * 86;
    this.skyRig.sunMesh.position.set(sunX, sunY, -28);
    this.skyRig.sunMesh.visible = sunY > -6;

    this.skyRig.moonMesh.position.set(-sunX, -sunY, 28);
    this.skyRig.moonMesh.visible = -sunY > -6;

    // Stars & clouds
    this.skyRig.starsMat.opacity = Math.max(0, nightFactor * 0.95);
    this.skyRig.clouds.rotation.y = elapsed * 0.015;
    this.skyRig.cloudMat.color.copy(_horizonColor).lerp(new THREE.Color(0xffffff), 0.55 - nightFactor * 0.45);
    this.skyRig.cloudMat.opacity = 0.85 - nightFactor * 0.5;

    // Background & horizon-matched fog (crisp clear sky in Day, eerie thick mist at Night!)
    (this.scene.background as THREE.Color).copy(_horizonColor);
    this.fog.color.copy(_horizonColor);
    this.fog.density = THREE.MathUtils.lerp(0.0065, 0.036, nightFactor);

    this.dirLight.intensity = THREE.MathUtils.lerp(1.55, 0.32, nightFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.82, 0.24, nightFactor);
    this.dirLight.position.set(this.playerX + 18, 30, this.playerZ + 14);
    this.dirLight.target.position.set(this.playerX, 0, this.playerZ);

    const ffMat = this.fireflies.material as THREE.PointsMaterial;
    ffMat.opacity = 0.1 + nightFactor * 0.65;
  }

  private updateRemotePeers(dt: number, elapsed: number): void {
    for (const vis of this.remotePeers.values()) {
      const dx = vis.targetX - vis.rig.root.position.x;
      const dz = vis.targetZ - vis.rig.root.position.z;
      const moving = Math.hypot(dx, dz) > 0.04;

      vis.rig.root.position.x = THREE.MathUtils.damp(vis.rig.root.position.x, vis.targetX, 14, dt);
      vis.rig.root.position.z = THREE.MathUtils.damp(vis.rig.root.position.z, vis.targetZ, 14, dt);
      vis.rig.root.rotation.y = dampAngle(vis.rig.root.rotation.y, vis.targetYaw, 14, dt);

      if (moving) {
        const stride = Math.sin(elapsed * 12) * 0.6;
        vis.rig.leftLeg.rotation.x = stride;
        vis.rig.rightLeg.rotation.x = -stride;
      } else {
        vis.rig.leftLeg.rotation.x = 0;
        vis.rig.rightLeg.rotation.x = 0;
      }

      vis.rig.rightArm.rotation.x = THREE.MathUtils.damp(vis.rig.rightArm.rotation.x, 0, 10, dt);

      if (vis.hurtTimer > 0) {
        vis.hurtTimer = Math.max(0, vis.hurtTimer - dt);
        const pulse = Math.sin(elapsed * 38) > 0 ? 1.5 : 0.4;
        for (const m of vis.rig.flashMaterials) {
          m.emissive.copy(_hurtEmissive);
          m.emissiveIntensity = pulse;
        }
        vis.rig.bodyPivot.rotation.x = -0.32 * (vis.hurtTimer / 0.45);
      } else {
        for (const m of vis.rig.flashMaterials) {
          m.emissive.copy(_zeroEmissive);
          m.emissiveIntensity = 0;
        }
        vis.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(vis.rig.bodyPivot.rotation.x, 0, 14, dt);
      }
    }
  }

  private updateRabbitsSolo(dt: number, elapsed: number): void {
    for (const rb of this.rabbits) {
      if (!rb.alive) continue;
      rb.dirTimer -= dt;
      if (rb.dirTimer <= 0) {
        rb.dirTimer = 2 + Math.random() * 2.5;
        rb.yaw += (Math.random() - 0.5) * 2.2;
      }
      const nx = rb.x + Math.sin(rb.yaw) * 2.2 * dt;
      const nz = rb.z + Math.cos(rb.yaw) * 2.2 * dt;
      const r = Math.hypot(nx, nz);
      if (r > 8 && r < 46) {
        rb.x = nx;
        rb.z = nz;
      } else {
        rb.yaw += Math.PI;
      }
      rb.rig.root.position.set(rb.x, 0, rb.z);
      rb.rig.root.rotation.y = rb.yaw;
      rb.rig.body.position.y = Math.abs(Math.sin(elapsed * 8 + rb.id)) * 0.18;
    }
  }

  private animateCampfire(elapsed: number, dt: number): void {
    const fuelRatio = Math.max(0, this.campfireFuel / this.campfireMaxFuel);
    const flicker = 0.88 + Math.sin(elapsed * 11) * 0.09 + Math.cos(elapsed * 19) * 0.06;
    const flameScale = fuelRatio > 0.01 ? (0.45 + fuelRatio * 0.75) * flicker : 0.05;

    this.campfireRig.flameOuter.scale.set(flameScale, flameScale * (0.9 + flicker * 0.2), flameScale);
    this.campfireRig.flameInner.scale.set(flameScale, flameScale * 1.05, flameScale);
    this.campfireRig.flameCore.scale.setScalar(flameScale);

    this.campfireRig.fireLight.intensity =
      fuelRatio > 0.01 ? (16 + this.campfireLevel * 5 + fuelRatio * 18) * flicker : 1.5;
    this.campfireRig.fireLight.distance = this.safeRadius * 2.5 + 8;

    const ringMat = this.campfireRig.safeRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = fuelRatio > 0.01 ? 0.24 : 0.06;

    const pos = this.emberPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + dt * (1.2 + (i % 3) * 0.45);
      if (y > 4.4 || fuelRatio <= 0.01) {
        y = 0.25;
        pos.setX(i, (Math.random() - 0.5) * 0.9);
        pos.setZ(i, (Math.random() - 0.5) * 0.9);
      }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  private updatePlayerMovementAnd360Camera(dt: number, elapsed: number): void {
    let inRight = this.moveJoystick.x;
    let inFwd = -this.moveJoystick.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inRight -= 1;

    const fwdX = -Math.sin(this.cameraYaw);
    const fwdZ = -Math.cos(this.cameraYaw);
    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);

    let mx = fwdX * inFwd + rightX * inRight;
    let mz = fwdZ * inFwd + rightZ * inRight;
    const mag = Math.hypot(mx, mz);
    const speed = 7.6;
    let moving = false;

    if (mag > 0.05) {
      moving = true;
      mx /= mag;
      mz /= mag;
      const nextX = this.playerX + mx * speed * dt;
      const nextZ = this.playerZ + mz * speed * dt;

      if (Math.hypot(nextX, nextZ) < WORLD_RADIUS - 1.5 && Math.hypot(nextX, nextZ) > 1.55) {
        this.playerX = nextX;
        this.playerZ = nextZ;
      }

      const moveYaw = Math.atan2(mx, mz);
      this.playerYaw = dampAngle(this.playerYaw, moveYaw, 15, dt);
    } else if (this.pointerLocked && this.flashlightOn) {
      this.playerYaw = dampAngle(this.playerYaw, this.cameraYaw + Math.PI, 14, dt);
    }

    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;

    if (this.hurtFlash > 0) {
      const pulse = Math.sin(elapsed * 42) > 0 ? 1.8 : 0.55;
      for (const m of this.playerRig.flashMaterials) {
        m.emissive.copy(_hurtEmissive);
        m.emissiveIntensity = pulse;
      }
      const ratio = this.hurtFlash / 0.55;
      this.playerRig.bodyPivot.rotation.x = -0.36 * ratio;
      this.playerRig.bodyPivot.rotation.z = Math.sin(elapsed * 32) * 0.14 * ratio;
    } else {
      for (const m of this.playerRig.flashMaterials) {
        m.emissive.copy(_zeroEmissive);
        m.emissiveIntensity = 0;
      }
      this.playerRig.bodyPivot.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.rotation.x,
        0,
        14,
        dt,
      );
      this.playerRig.bodyPivot.rotation.z = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.rotation.z,
        0,
        14,
        dt,
      );
    }

    if (moving) {
      const stride = Math.sin(elapsed * 12) * 0.6;
      this.playerRig.leftLeg.rotation.x = stride;
      this.playerRig.rightLeg.rotation.x = -stride;
      this.playerRig.leftArm.rotation.x = this.flashlightOn ? -Math.PI / 2.6 : -stride * 0.55;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        this.flashlightOn ? -Math.PI / 2.6 : 0,
        12,
        dt,
      );
    }

    if (this.swingAnim > 0) {
      this.playerRig.rightArm.rotation.x = -Math.PI * 0.78 * Math.sin(this.swingAnim * Math.PI);
    } else {
      this.playerRig.rightArm.rotation.x = moving ? Math.sin(elapsed * 12) * 0.45 : 0;
    }

    this.playerRig.flashLightBeam.intensity =
      this.flashlightOn && this.battery > 0 ? 45 : 0;

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const heightOff = Math.sin(this.cameraPitch) * this.cameraDist + 1.4;
    _camGoal.set(
      this.playerX + Math.sin(this.cameraYaw) * horizDist,
      heightOff,
      this.playerZ + Math.cos(this.cameraYaw) * horizDist,
    );

    if (this.cameraShake > 0) {
      _camGoal.x += (Math.random() - 0.5) * this.cameraShake * 0.9;
      _camGoal.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 14, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 14, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 14, dt);
    _lookGoal.set(this.playerX, 1.35, this.playerZ);
    this.camera.lookAt(_lookGoal);
  }

  private updateSurvivalMeters(dt: number, phase: DayPhase): void {
    const hardMult = this.difficulty === 'hardcore' ? 1.35 : 1.0;
    const distCamp = Math.hypot(this.playerX, this.playerZ);
    const inSafe = distCamp <= this.safeRadius && this.campfireFuel > 0;

    const chloeSaved = this.kidCamps.find((k) => k.id === 4)?.rescued ?? false;
    const fuelDrainBase = phase === 'Night' ? 1.55 : 0.75;
    let netDrain = fuelDrainBase * hardMult;
    if (this.gear.hasBiofuel) netDrain *= 0.58;
    if (chloeSaved) netDrain *= 0.75;
    this.campfireFuel = Math.max(0, this.campfireFuel - netDrain * dt);

    const mayaSaved = this.kidCamps.find((k) => k.id === 1)?.rescued ?? false;
    const hungerRate = 0.62 * hardMult * (mayaSaved ? 0.75 : 1);
    this.hunger = Math.max(0, this.hunger - hungerRate * dt);
    if (this.hunger <= 0) {
      this.damagePlayer(3.5 * dt, 'Starved in the forest', 0, 0);
    }

    const noahSaved = this.kidCamps.find((k) => k.id === 3)?.rescued ?? false;
    if (inSafe) {
      this.warmth = Math.min(100, this.warmth + 14 * dt);
    } else if (phase === 'Night') {
      let coldRate = 2.6 * hardMult;
      if (this.gear.hasLantern) coldRate *= 0.45;
      if (noahSaved) coldRate *= 0.65;
      this.warmth = Math.max(0, this.warmth - coldRate * dt);
      if (this.warmth <= 0) {
        this.damagePlayer(4.2 * dt, 'Froze in the midnight mist', 0, 0);
      }
    } else {
      this.warmth = Math.min(100, this.warmth + 4 * dt);
    }

    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - 2.6 * dt);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlight();
        this.showAlert('Flashlight battery died!', 2.2);
      }
    } else if (phase === 'Day') {
      this.battery = Math.min(100, this.battery + 1.8 * dt);
    }
  }

  private updateDeerAI(dt: number, elapsed: number, phase: DayPhase): void {
    if (!this.deerActive || phase === 'Day') return;

    if (this.deerAttackCd > 0) this.deerAttackCd -= dt;
    if (this.deerStunTimer > 0) {
      this.deerStunTimer -= dt;
      this.deerRig.head.rotation.z = Math.sin(elapsed * 26) * 0.25;
      this.deerRig.leftEyeMat.emissiveIntensity = 0.8;
      this.deerRig.rightEyeMat.emissiveIntensity = 0.8;
      return;
    }

    this.deerRig.leftEyeMat.emissiveIntensity = 3.5;
    this.deerRig.rightEyeMat.emissiveIntensity = 3.5;
    this.deerRig.head.rotation.z = Math.sin(elapsed * 1.4) * 0.1;

    const distToPlayer = Math.hypot(this.playerX - this.deerX, this.playerZ - this.deerZ);
    if (this.flashlightOn && this.battery > 0 && distToPlayer < 17) {
      const fx = Math.sin(this.playerYaw);
      const fz = Math.cos(this.playerYaw);
      const dx = (this.deerX - this.playerX) / Math.max(0.1, distToPlayer);
      const dz = (this.deerZ - this.playerZ) / Math.max(0.1, distToPlayer);
      if (fx * dx + fz * dz > 0.78) {
        this.deerStunTimer = 2.4;
        this.battery = Math.max(0, this.battery - 4);
        this.audio.playDeerHorn();
        this.showAlert('Flashlight beam stunned The Deer!', 1.8);
        return;
      }
    }

    for (const trap of this.bearTraps) {
      if (trap.active && Math.hypot(trap.x - this.deerX, trap.z - this.deerZ) < 1.5) {
        trap.active = false;
        trap.mesh.visible = false;
        this.deerStunTimer = 4.0;
        this.audio.playDeerHorn();
        this.showAlert('Bear Trap snapped on The Deer!', 2.2);
        return;
      }
    }

    const playerInSafe =
      Math.hypot(this.playerX, this.playerZ) <= this.safeRadius && this.campfireFuel > 0;
    const deerSpeed = 4.8 + Math.min(2.4, this.night * 0.08);

    let targetX = this.playerX;
    let targetZ = this.playerZ;

    if (playerInSafe) {
      this.deerOrbitAngle += dt * 0.45;
      const orbitR = this.safeRadius + 2.2;
      targetX = Math.cos(this.deerOrbitAngle) * orbitR;
      targetZ = Math.sin(this.deerOrbitAngle) * orbitR;
    }

    const dx = targetX - this.deerX;
    const dz = targetZ - this.deerZ;
    const distTarget = Math.hypot(dx, dz);

    if (distTarget > 0.3) {
      this.deerX += (dx / distTarget) * deerSpeed * dt;
      this.deerZ += (dz / distTarget) * deerSpeed * dt;
      this.deerYaw = Math.atan2(this.playerX - this.deerX, this.playerZ - this.deerZ);
    }

    const deerDistFire = Math.hypot(this.deerX, this.deerZ);
    if (this.campfireFuel > 0 && deerDistFire < this.safeRadius + 1.4) {
      const push = (this.safeRadius + 1.4) / Math.max(0.1, deerDistFire);
      this.deerX *= push;
      this.deerZ *= push;
    }

    const stride = Math.sin(elapsed * 8) * 0.5;
    this.deerRig.leftLeg.rotation.x = stride;
    this.deerRig.rightLeg.rotation.x = -stride;
    this.deerRig.leftArm.rotation.x = -stride * 0.7;
    this.deerRig.rightArm.rotation.x = stride * 0.7;

    this.deerRig.root.position.set(this.deerX, 0, this.deerZ);
    this.deerRig.root.rotation.y = this.deerYaw;

    if (!playerInSafe && distToPlayer < 2.1 && this.deerAttackCd <= 0) {
      this.deerAttackCd = 1.9;
      this.damagePlayer(
        this.difficulty === 'hardcore' ? 38 : 28,
        'Caught by The Deer in the dark',
        this.deerX,
        this.deerZ,
      );
      this.deerX -= ((this.playerX - this.deerX) / Math.max(0.1, distToPlayer)) * 5;
      this.deerZ -= ((this.playerZ - this.deerZ) / Math.max(0.1, distToPlayer)) * 5;
    }
  }

  private updateWolvesAndCultists(dt: number, elapsed: number, phase: DayPhase): void {
    const fireAlive = this.campfireFuel > 0;
    const playerDistFire = Math.hypot(this.playerX, this.playerZ);
    const palisadeSlow = this.gear.wallLevel > 0 ? 0.58 : 1.0;

    for (const w of this.wolves) {
      if (!w.alive) continue;
      if (w.attackCd > 0) w.attackCd -= dt;
      if (w.stunTimer > 0) {
        w.stunTimer -= dt;
        continue;
      }

      for (const trap of this.bearTraps) {
        if (trap.active && Math.hypot(trap.x - w.x, trap.z - w.z) < 1.2) {
          trap.active = false;
          trap.mesh.visible = false;
          w.hp -= 35;
          w.stunTimer = 2.2;
          this.audio.playWolfGrowl();
          if (w.hp <= 0) {
            w.alive = false;
            w.rig.root.visible = false;
            this.stats.enemiesDefeated += 1;
            this.addSoloResource('scrap', 2);
          }
        }
      }
      if (!w.alive) continue;

      const distPlayer = Math.hypot(this.playerX - w.x, this.playerZ - w.z);
      const aggroRange = w.guardKidId !== null ? 13 : phase === 'Night' ? 24 : 9;
      let tx = w.homeX;
      let tz = w.homeZ;
      let speed = 2.2;

      if (distPlayer < aggroRange && !(fireAlive && playerDistFire < this.safeRadius - 0.5)) {
        tx = this.playerX;
        tz = this.playerZ;
        speed = 5.1 * palisadeSlow;
      } else if (phase === 'Day' && w.guardKidId === null) {
        const a = Math.atan2(w.z, w.x);
        tx = Math.cos(a) * 48;
        tz = Math.sin(a) * 48;
        speed = 4.5;
      }

      const dx = tx - w.x;
      const dz = tz - w.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        w.x += (dx / dist) * speed * dt;
        w.z += (dz / dist) * speed * dt;
        w.rig.root.rotation.y = Math.atan2(dx, dz);
        const legSwing = Math.sin(elapsed * 14) * 0.45;
        w.rig.legs[0].rotation.x = legSwing;
        w.rig.legs[1].rotation.x = -legSwing;
        w.rig.legs[2].rotation.x = -legSwing;
        w.rig.legs[3].rotation.x = legSwing;
      }

      const dFire = Math.hypot(w.x, w.z);
      if (fireAlive && dFire < this.safeRadius) {
        const push = this.safeRadius / Math.max(0.1, dFire);
        w.x *= push;
        w.z *= push;
      }
      if (this.gear.wallLevel > 0 && dFire < 6.4 && dFire > 5.7) {
        w.x += (w.x / dFire) * dt * 3.0;
        w.z += (w.z / dFire) * dt * 3.0;
      }

      w.rig.root.position.set(w.x, 0, w.z);

      if (distPlayer < 1.55 && w.attackCd <= 0) {
        w.attackCd = 1.4;
        this.audio.playWolfGrowl();
        this.damagePlayer(14, 'Mauled by a Shadow Wolf', w.x, w.z);
      }
    }

    for (const c of this.cultists) {
      if (!c.alive) continue;
      if (c.attackCd > 0) c.attackCd -= dt;
      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        continue;
      }

      const distPlayer = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
      const isGuard = c.homeX !== 0 || c.homeZ !== 0;
      let tx = c.homeX;
      let tz = c.homeZ;
      if (!isGuard || distPlayer < 14) {
        tx = this.playerX;
        tz = this.playerZ;
      }

      const speed = 3.9 * palisadeSlow;
      const dx = tx - c.x;
      const dz = tz - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        c.x += (dx / dist) * speed * dt;
        c.z += (dz / dist) * speed * dt;
        c.rig.root.rotation.y = Math.atan2(dx, dz);
        const stride = Math.sin(elapsed * 10) * 0.4;
        c.rig.leftLeg.rotation.x = stride;
        c.rig.rightLeg.rotation.x = -stride;
      }

      const dFire = Math.hypot(c.x, c.z);
      if (this.gear.wallLevel > 0 && dFire < 6.4 && dFire > 5.7) {
        c.x += (c.x / dFire) * dt * 2.4;
        c.z += (c.z / dFire) * dt * 2.4;
      }

      c.rig.root.position.set(c.x, 0, c.z);

      if (distPlayer < 1.75 && c.attackCd <= 0) {
        c.attackCd = 1.6;
        this.damagePlayer(18, 'Struck down by a Forest Cultist', c.x, c.z);
      }
    }
  }

  private damagePlayer(amount: number, reason: string, attackerX: number, attackerZ: number): void {
    this.hp = Math.max(0, this.hp - amount);
    if (amount >= 5) {
      this.triggerLocalHurtFx(amount);
      if (attackerX !== 0 || attackerZ !== 0) {
        const dx = this.playerX - attackerX;
        const dz = this.playerZ - attackerZ;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        const kx = this.playerX + (dx / d) * 1.4;
        const kz = this.playerZ + (dz / d) * 1.4;
        if (Math.hypot(kx, kz) < WORLD_RADIUS - 1.5 && Math.hypot(kx, kz) > 1.55) {
          this.playerX = kx;
          this.playerZ = kz;
        }
      }
    }
    if (this.hp <= 0 && this.screen === 'playing') {
      this.screen = 'gameover';
      this.deathReason = reason;
      this.unlockPointer();
      this.saveProgress();
      this.pushHudSnapshot();
    }
  }

  private updatePropsAndPrompts(dt: number, elapsed: number): void {
    for (const t of this.trees) {
      if (t.wobble > 0) {
        t.wobble = Math.max(0, t.wobble - dt * 5);
        t.mesh.rotation.z = Math.sin(elapsed * 45) * 0.08 * t.wobble;
      } else {
        t.mesh.rotation.z = 0;
      }
    }
    for (const r of this.rocks) {
      if (r.wobble > 0) {
        r.wobble = Math.max(0, r.wobble - dt * 6);
        r.mesh.rotation.z = Math.sin(elapsed * 40) * 0.06 * r.wobble;
      } else {
        r.mesh.rotation.z = 0;
      }
    }
    for (const k of this.kidCamps) {
      if (!k.rescued) {
        const beacon = k.campMesh.getObjectByName('beacon');
        if (beacon) {
          beacon.rotation.y = elapsed * 1.8;
          beacon.position.y = 2.55 + Math.sin(elapsed * 2.5) * 0.16;
        }
      }
    }

    let prompt: string | null = null;
    for (const k of this.kidCamps) {
      if (!k.rescued && Math.hypot(this.playerX - k.x, this.playerZ - k.z) < 3.6) {
        prompt = `[E] Rescue ${k.name} (${k.bonus})`;
        break;
      }
    }
    if (!prompt) {
      for (const ch of this.chests) {
        if (!ch.opened && Math.hypot(this.playerX - ch.x, this.playerZ - ch.z) < 3.2) {
          const label = ch.tier === 'gold' ? 'Gold Temple Chest' : ch.tier === 'iron' ? 'Iron Chest' : 'Wood Chest';
          prompt = `[E] Open ${label}`;
          break;
        }
      }
    }
    if (!prompt) {
      for (const b of this.bushes) {
        if (b.hasBerries && Math.hypot(this.playerX - b.x, this.playerZ - b.z) < 2.6) {
          prompt = '[E] Pick Berries';
          break;
        }
      }
    }
    if (
      !prompt &&
      (this.gear.hasFoodProcessor || this.processorRig.root.visible) &&
      Math.hypot(this.playerX - this.processorPos.x, this.playerZ - this.processorPos.z) < 3.2
    ) {
      prompt = '[E] Use Food Processor (Stew / Biofuel)';
    } else if (
      !prompt &&
      Math.hypot(this.playerX - this.workbenchPos.x, this.playerZ - this.workbenchPos.z) < 3.5
    ) {
      prompt = '[E] Open Crafting Workbench';
    } else if (!prompt && Math.hypot(this.playerX, this.playerZ) < 4.5) {
      prompt =
        this.inventory.rawMeat > 0
          ? '[E] Cook Raw Meat at Campfire'
          : '[E] Fuel Campfire (Wood / Coal)';
    }
    this.promptText = prompt;
  }

  private buildMapMarkers(): MapMarker[] {
    const markers: MapMarker[] = [
      { kind: 'campfire', x: 0, z: 0, label: 'Campfire' },
      { kind: 'workbench', x: this.workbenchPos.x, z: this.workbenchPos.z, label: 'Workbench' },
    ];
    if (this.gear.hasFoodProcessor || this.processorRig.root.visible) {
      markers.push({
        kind: 'processor',
        x: this.processorPos.x,
        z: this.processorPos.z,
        label: 'Processor',
      });
    }
    for (const [cx, cz] of CABIN_COORDS) {
      markers.push({ kind: 'cabin', x: cx, z: cz, label: 'Cabin' });
    }
    for (const [tx, tz] of TEMPLE_COORDS) {
      markers.push({ kind: 'temple', x: tx, z: tz, label: 'Temple' });
    }
    for (const ch of this.chests) {
      if (!ch.opened) {
        markers.push({ kind: 'chest', x: ch.x, z: ch.z, tier: ch.tier });
      }
    }
    for (const k of this.kidCamps) {
      if (!k.rescued) {
        markers.push({ kind: 'kid', x: k.x, z: k.z, label: k.name });
      }
    }
    if (this.deerActive) {
      markers.push({ kind: 'deer', x: this.deerX, z: this.deerZ, label: 'The Deer' });
    }
    return markers;
  }

  private pushHudSnapshot(): void {
    const phase = this.getCurrentPhase();
    let phaseProgress = 0;
    if (this.mode === 'multiplayer') {
      phaseProgress = this.mpPhaseProgress;
    } else if (phase === 'Day') {
      phaseProgress = this.cycleTime / DAY_DURATION;
    } else if (phase === 'Dusk') {
      phaseProgress = (this.cycleTime - DAY_DURATION) / DUSK_DURATION;
    } else {
      phaseProgress = (this.cycleTime - DAY_DURATION - DUSK_DURATION) / NIGHT_DURATION;
    }

    const kids: LostKidState[] = this.kidCamps.map((k) => {
      const dx = k.x - this.playerX;
      const dz = k.z - this.playerZ;
      return {
        id: k.id,
        name: k.name,
        rescued: k.rescued,
        bonus: k.bonus,
        distance: Math.round(Math.hypot(dx, dz)),
        angleDeg: (Math.atan2(dz, dx) * 180) / Math.PI,
        x: k.x,
        z: k.z,
      };
    });

    const distCamp = Math.hypot(this.playerX, this.playerZ);

    this.callbacks.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      roomCode: this.roomCode,
      playerId: this.playerId,
      playerName: this.playerName,
      peersCount: this.latestPeers.length + (this.mode === 'multiplayer' ? 1 : 0),
      peers: this.latestPeers,
      difficulty: this.difficulty,
      night: this.night,
      maxNights: this.maxNights,
      phase,
      phaseProgress: Math.min(1, Math.max(0, phaseProgress)),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hunger: Math.round(this.hunger),
      warmth: Math.round(this.warmth),
      battery: Math.round(this.battery),
      sackUsed: this.getSackUsed(),
      sackMax: this.getSackMax(),
      campfireFuel: Math.round(this.campfireFuel),
      campfireMaxFuel: this.campfireMaxFuel,
      campfireLevel: this.campfireLevel,
      safeRadius: this.safeRadius,
      inSafeZone: distCamp <= this.safeRadius && this.campfireFuel > 0,
      nearCampfire: distCamp < 4.5,
      nearWorkbench:
        Math.hypot(this.playerX - this.workbenchPos.x, this.playerZ - this.workbenchPos.z) < 3.5,
      nearProcessor:
        (this.gear.hasFoodProcessor || this.processorRig.root.visible) &&
        Math.hypot(this.playerX - this.processorPos.x, this.playerZ - this.processorPos.z) < 3.2,
      flashlightOn: this.flashlightOn,
      pointerLocked: this.pointerLocked,
      activeSlot: this.activeSlot,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      worldRadius: WORLD_RADIUS,
      mapMarkers: this.buildMapMarkers(),
      inventory: { ...this.inventory },
      gear: { ...this.gear },
      kids,
      promptText: this.promptText,
      alertText: this.alertText,
      hurtSeq: this.hurtSeq,
      lastDamageAmount: this.lastDamageAmount,
      banner: this.banner,
      deerDistance: this.deerActive
        ? Math.round(Math.hypot(this.playerX - this.deerX, this.playerZ - this.deerZ))
        : null,
      deerStunned: this.deerStunTimer > 0,
      stats: { ...this.stats },
      bestNight: this.bestNight,
      bestRescued: this.bestRescued,
      deathReason: this.deathReason,
      muted: this.audio.isMuted(),
      wsError: this.wsError,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;
    const dt = Math.min(0.08, this.clock.getDelta());
    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.screen === 'playing') {
      if (e.code === 'Space') this.triggerAction();
      else if (e.code === 'KeyE') this.triggerInteract();
      else if (e.code === 'KeyF') this.toggleFlashlight();
      else if (e.code === 'KeyQ') this.consumeFood();
      else if (e.code === 'KeyT') this.placeBearTrap();
      else if (e.code === 'KeyM') {
        this.unlockPointer();
        this.callbacks.onToggleMap();
      } else if (e.code === 'KeyV') {
        if (this.pointerLocked) this.unlockPointer();
        else this.requestPointerLock();
      } else if (e.code === 'KeyC') {
        this.unlockPointer();
        this.callbacks.onToggleWorkbench();
      } else if (e.code === 'Digit1') this.setSlot(1);
      else if (e.code === 'Digit2') this.setSlot(2);
      else if (e.code === 'Digit3') this.setSlot(3);
      else if (e.code === 'Digit4') this.setSlot(4);
      else if (e.code === 'Escape') this.togglePause();
    } else if (this.screen === 'paused' && e.code === 'Escape') {
      this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    if (e.button === 2) {
      this.isRightDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      this.triggerAction();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.isRightDragging = false;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    if (this.pointerLocked) {
      this.cameraYaw -= e.movementX * 0.0042;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + e.movementY * 0.0032,
        0.18,
        1.15,
      );
    } else if (this.isRightDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.cameraYaw -= dx * 0.0065;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0045, 0.18, 1.15);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.screen !== 'playing') return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.008, 7.0, 20.0);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHudSnapshot();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.tick();
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointerup', this.onPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    this.disconnectWebSocket();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
