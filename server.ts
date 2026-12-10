import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DAY_DURATION = 42;
const DUSK_DURATION = 8;
const NIGHT_DURATION = 34;
const FULL_CYCLE = DAY_DURATION + DUSK_DURATION + NIGHT_DURATION;
const WORLD_RADIUS = 56;

const PLAYER_COLORS = [0xb4532a, 0x2563eb, 0x059669, 0x7c3aed, 0xdb2777, 0xd97706, 0x0891b2, 0x65a30d];
const TEMPLE_COORDS: Array<[number, number]> = [
  [-36, -6],
  [6, 38],
  [36, 4],
];

interface TreeNode {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  regrowNight: number;
}

interface RockNode {
  x: number;
  z: number;
  hp: number;
  alive: boolean;
  regrowNight: number;
}

interface ChestNode {
  x: number;
  z: number;
  tier: 'wood' | 'iron' | 'gold';
  opened: boolean;
  regrowNight: number;
}

interface BushNode {
  x: number;
  z: number;
  ready: boolean;
  regrowNight: number;
}

interface RabbitNode {
  id: number;
  x: number;
  z: number;
  yaw: number;
  alive: boolean;
  regrowNight: number;
  dirTimer: number;
}

interface WolfNode {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  homeX: number;
  homeZ: number;
  guardKidId: number | null;
  attackCd: number;
  stunTimer: number;
  alive: boolean;
}

interface CultistNode {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  homeX: number;
  homeZ: number;
  attackCd: number;
  stunTimer: number;
  alive: boolean;
}

interface TrapNode {
  id: number;
  x: number;
  z: number;
  active: boolean;
}

interface KidNode {
  id: number;
  name: string;
  bonus: string;
  x: number;
  z: number;
  rescued: boolean;
}

interface ServerPlayer {
  id: string;
  name: string;
  color: number;
  appearance: Record<string, unknown> | undefined;
  ws: WebSocket;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  hunger: number;
  warmth: number;
  battery: number;
  flashlightOn: boolean;
  activeSlot: 1 | 2 | 3 | 4;
  axeLevel: number;
  spearLevel: number;
  sackLevel: number;
  hasLantern: boolean;
  wood: number;
  scrap: number;
  coal: number;
  berries: number;
  rawMeat: number;
  steak: number;
  stew: number;
  bearTraps: number;
  swingAt: number;
  lastSwingMs: number;
  hurtAt: number;
  lastDmg: number;
  alive: boolean;
  deathReason: string | null;
  treesChopped: number;
  enemiesDefeated: number;
  fuelAdded: number;
}

interface RoomState {
  code: string;
  difficulty: 'standard' | 'hardcore';
  night: number;
  cycleTime: number;
  prevPhase: 'Day' | 'Dusk' | 'Night';
  campfireFuel: number;
  campfireMaxFuel: number;
  campfireLevel: number;
  safeRadius: number;
  wallLevel: number;
  hasFoodProcessor: boolean;
  hasBiofuel: boolean;
  trees: TreeNode[];
  rocks: RockNode[];
  chests: ChestNode[];
  bushes: BushNode[];
  rabbits: RabbitNode[];
  kids: KidNode[];
  wolves: WolfNode[];
  cultists: CultistNode[];
  traps: TrapNode[];
  nextEntityId: number;
  deerActive: boolean;
  deerX: number;
  deerZ: number;
  deerYaw: number;
  deerStunTimer: number;
  deerAttackCd: number;
  deerOrbitAngle: number;
  players: Map<string, ServerPlayer>;
  alert: string | null;
  alertTimer: number;
  lastTickMs: number;
}

const rooms = new Map<string, RoomState>();

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(out) ? randomCode() : out;
}

function sanitizeName(raw: unknown): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  const cleaned = str.replace(/[^\w\s-]/g, '').slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Explorer';
}

function sanitizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const up = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return up.length >= 4 && up.length <= 8 ? up : null;
}

function sanitizeAppearance(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const safeHex = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
  const safeStr = (val: unknown, allowed: string[], fallback: string) =>
    typeof val === 'string' && allowed.includes(val) ? val : fallback;

  return {
    presetName: typeof obj.presetName === 'string' ? obj.presetName.slice(0, 20) : 'Custom',
    skinColor: safeHex(obj.skinColor, '#e6be9e'),
    hairStyle: safeStr(obj.hairStyle, ['crop', 'spiky', 'long', 'ponytail', 'beanie', 'ranger'], 'beanie'),
    hairColor: safeHex(obj.hairColor, '#3b2618'),
    eyeStyle: safeStr(obj.eyeStyle, ['classic', 'determined', 'calm', 'scar'], 'classic'),
    eyeColor: safeHex(obj.eyeColor, '#111827'),
    mouthStyle: safeStr(obj.mouthStyle, ['smile', 'serious', 'smirk', 'open'], 'smile'),
    faceDetail: safeStr(obj.faceDetail, ['none', 'freckles', 'bandage', 'warpaint', 'beard'], 'none'),
    shirtStyle: safeStr(obj.shirtStyle, ['flannel', 'vest', 'hoodie', 'parka'], 'flannel'),
    shirtColor: safeHex(obj.shirtColor, '#b4532a'),
    pantsColor: safeHex(obj.pantsColor, '#2a313c'),
    bootsColor: safeHex(obj.bootsColor, '#1b1512'),
    packColor: safeHex(obj.packColor, '#4b5c3e'),
  };
}

function getSackMax(sackLevel: number): number {
  return sackLevel === 1 ? 20 : sackLevel === 2 ? 35 : 60;
}

function getSackUsed(p: ServerPlayer): number {
  return p.wood + p.scrap + p.coal + p.berries + p.rawMeat + p.steak + p.stew;
}

function addResource(
  p: ServerPlayer,
  key: 'wood' | 'scrap' | 'coal' | 'berries' | 'rawMeat',
  amt: number,
): number {
  const cap = getSackMax(p.sackLevel);
  const space = Math.max(0, cap - getSackUsed(p));
  const actual = Math.min(amt, space);
  p[key] += actual;
  return actual;
}

function createRoom(difficulty: 'standard' | 'hardcore'): RoomState {
  const code = randomCode();
  const trees: TreeNode[] = [];
  for (let i = 0; i < 72; i++) {
    const a = i * 2.39996;
    const r = 9.8 + Math.sqrt(i / 72) * 41;
    trees.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      hp: 45,
      maxHp: 45,
      alive: true,
      regrowNight: 0,
    });
  }

  const rocks: RockNode[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.25;
    const r = 13 + (i % 4) * 9.5;
    rocks.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, hp: 50, alive: true, regrowNight: 0 });
  }

  const chests: ChestNode[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.12;
    const r = 11 + (i % 5) * 8.2;
    chests.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      tier: i % 3 === 0 ? 'iron' : 'wood',
      opened: false,
      regrowNight: 0,
    });
  }
  for (const [tx, tz] of TEMPLE_COORDS) {
    chests.push({ x: tx, z: tz - 0.5, tier: 'gold', opened: false, regrowNight: 0 });
  }

  const bushes: BushNode[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.4;
    const r = 9 + (i % 4) * 9;
    bushes.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, ready: true, regrowNight: 0 });
  }

  let nextId = 1;
  const rabbits: RabbitNode[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.6;
    const r = 12 + (i % 3) * 8;
    rabbits.push({
      id: nextId++,
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      yaw: a,
      alive: true,
      regrowNight: 0,
      dirTimer: 2,
    });
  }

  const kids: KidNode[] = [
    { id: 1, name: 'Maya', bonus: '-25% Hunger Drain', x: -24, z: -22, rescued: false },
    { id: 2, name: 'Leo', bonus: '+30% Gather Speed', x: 28, z: -24, rescued: false },
    { id: 3, name: 'Noah', bonus: 'Camp Warmth Aura', x: -30, z: 26, rescued: false },
    { id: 4, name: 'Chloe', bonus: 'Steady Ember Trickle', x: 32, z: 30, rescued: false },
  ];

  const wolves: WolfNode[] = [];
  for (const k of kids) {
    const gCount = k.id <= 2 ? 1 : 2;
    for (let g = 0; g < gCount; g++) {
      const wx = k.x + (g === 0 ? 3.2 : -3.2);
      const wz = k.z + 2.4;
      wolves.push({
        id: nextId++,
        x: wx,
        z: wz,
        yaw: 0,
        hp: 44,
        homeX: wx,
        homeZ: wz,
        guardKidId: k.id,
        attackCd: 0,
        stunTimer: 0,
        alive: true,
      });
    }
  }

  const cultists: CultistNode[] = [];
  for (const [tx, tz] of TEMPLE_COORDS) {
    cultists.push({
      id: nextId++,
      x: tx + 2.5,
      z: tz + 2.5,
      yaw: 0,
      hp: 60,
      homeX: tx + 2.5,
      homeZ: tz + 2.5,
      attackCd: 0,
      stunTimer: 0,
      alive: true,
    });
  }

  const room: RoomState = {
    code,
    difficulty,
    night: 1,
    cycleTime: 4,
    prevPhase: 'Day',
    campfireFuel: difficulty === 'hardcore' ? 65 : 85,
    campfireMaxFuel: 100,
    campfireLevel: 1,
    safeRadius: 8.5,
    wallLevel: 0,
    hasFoodProcessor: false,
    hasBiofuel: false,
    trees,
    rocks,
    chests,
    bushes,
    rabbits,
    kids,
    wolves,
    cultists,
    traps: [],
    nextEntityId: nextId,
    deerActive: false,
    deerX: 0,
    deerZ: -42,
    deerYaw: 0,
    deerStunTimer: 0,
    deerAttackCd: 0,
    deerOrbitAngle: 0,
    players: new Map(),
    alert: 'Co-op Room Ready — Share the room code to play together!',
    alertTimer: 4,
    lastTickMs: Date.now(),
  };

  rooms.set(code, room);
  return room;
}

function getPhase(cycleTime: number): 'Day' | 'Dusk' | 'Night' {
  if (cycleTime < DAY_DURATION) return 'Day';
  if (cycleTime < DAY_DURATION + DUSK_DURATION) return 'Dusk';
  return 'Night';
}

function getPhaseProgress(cycleTime: number, phase: 'Day' | 'Dusk' | 'Night'): number {
  if (phase === 'Day') return cycleTime / DAY_DURATION;
  if (phase === 'Dusk') return (cycleTime - DAY_DURATION) / DUSK_DURATION;
  return (cycleTime - DAY_DURATION - DUSK_DURATION) / NIGHT_DURATION;
}

function setRoomAlert(room: RoomState, msg: string, dur = 2.6): void {
  room.alert = msg;
  room.alertTimer = dur;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function damageServerPlayer(room: RoomState, p: ServerPlayer, amount: number, reason: string): void {
  if (!p.alive) return;
  p.hp = Math.max(0, p.hp - amount);
  if (amount >= 4) {
    p.hurtAt = Date.now();
    p.lastDmg = Math.round(amount);
  }
  if (p.hp <= 0) {
    p.alive = false;
    p.deathReason = reason;
    setRoomAlert(room, `${p.name} fell: ${reason}`, 3.5);
  }
}

function tickRoom(room: RoomState): void {
  const now = Date.now();
  const dt = Math.min(0.1, (now - room.lastTickMs) / 1000);
  room.lastTickMs = now;

  if (room.players.size === 0) return;

  if (room.alertTimer > 0) {
    room.alertTimer -= dt;
    if (room.alertTimer <= 0) room.alert = null;
  }

  room.cycleTime += dt;
  if (room.cycleTime >= FULL_CYCLE) {
    room.cycleTime -= FULL_CYCLE;
    if (room.night < 99) {
      room.night += 1;
      for (const t of room.trees) {
        if (!t.alive && room.night >= t.regrowNight) {
          t.alive = true;
          t.hp = t.maxHp;
        }
      }
      for (const r of room.rocks) {
        if (!r.alive && room.night >= r.regrowNight) {
          r.alive = true;
          r.hp = 50;
        }
      }
      for (const c of room.chests) {
        if (c.opened && room.night >= c.regrowNight) c.opened = false;
      }
      for (const b of room.bushes) {
        if (!b.ready && room.night >= b.regrowNight) b.ready = true;
      }
      for (const rb of room.rabbits) {
        if (!rb.alive && room.night >= rb.regrowNight) rb.alive = true;
      }
      setRoomAlert(room, `Night ${room.night} Dawn — Survived the darkness!`, 3.4);
    }
  }

  const phase = getPhase(room.cycleTime);
  if (phase !== room.prevPhase) {
    if (phase === 'Night') {
      room.deerActive = true;
      const a = Math.random() * Math.PI * 2;
      room.deerX = Math.cos(a) * 38;
      room.deerZ = Math.sin(a) * 38;
      setRoomAlert(room, `Night ${room.night} — The Deer is hunting!`, 3.5);

      const roaming = room.wolves.filter((w) => w.alive && w.guardKidId === null).length;
      const target = Math.min(6, 1 + Math.floor(room.night / 3));
      for (let i = roaming; i < target; i++) {
        const wa = Math.random() * Math.PI * 2;
        room.wolves.push({
          id: room.nextEntityId++,
          x: Math.cos(wa) * 34,
          z: Math.sin(wa) * 34,
          yaw: 0,
          hp: 42 + Math.floor(room.night * 1.5),
          homeX: Math.cos(wa) * 34,
          homeZ: Math.sin(wa) * 34,
          guardKidId: null,
          attackCd: 0,
          stunTimer: 0,
          alive: true,
        });
      }

      const interval = room.difficulty === 'hardcore' ? 2 : 3;
      if (room.night % interval === 0) {
        const count = Math.min(4, 1 + Math.floor(room.night / 8));
        for (let c = 0; c < count; c++) {
          const ca = Math.random() * Math.PI * 2;
          room.cultists.push({
            id: room.nextEntityId++,
            x: Math.cos(ca) * 36,
            z: Math.sin(ca) * 36,
            yaw: 0,
            hp: 55 + Math.floor(room.night * 2),
            homeX: 0,
            homeZ: 0,
            attackCd: 0,
            stunTimer: 0,
            alive: true,
          });
        }
        setRoomAlert(room, 'Forest Cultists are raiding the campfire!', 3.5);
      }
    } else if (phase === 'Day') {
      room.deerActive = false;
    }
    room.prevPhase = phase;
  }

  const hardMult = room.difficulty === 'hardcore' ? 1.35 : 1.0;
  const chloeSaved = room.kids[3]?.rescued ?? false;
  let drain = (phase === 'Night' ? 1.55 : 0.75) * hardMult;
  if (room.hasBiofuel) drain *= 0.58;
  if (chloeSaved) drain *= 0.75;
  room.campfireFuel = Math.max(0, room.campfireFuel - drain * dt);

  const mayaSaved = room.kids[0]?.rescued ?? false;
  const noahSaved = room.kids[2]?.rescued ?? false;
  const alivePlayers: ServerPlayer[] = [];

  for (const p of room.players.values()) {
    if (!p.alive) continue;
    alivePlayers.push(p);

    const distCamp = Math.hypot(p.x, p.z);
    const inSafe = distCamp <= room.safeRadius && room.campfireFuel > 0;

    p.hunger = Math.max(0, p.hunger - 0.62 * hardMult * (mayaSaved ? 0.75 : 1) * dt);
    if (p.hunger <= 0) damageServerPlayer(room, p, 3.5 * dt, 'Starved in the forest');

    if (inSafe) {
      p.warmth = Math.min(100, p.warmth + 14 * dt);
    } else if (phase === 'Night') {
      let cold = 2.6 * hardMult;
      if (p.hasLantern) cold *= 0.45;
      if (noahSaved) cold *= 0.65;
      p.warmth = Math.max(0, p.warmth - cold * dt);
      if (p.warmth <= 0) damageServerPlayer(room, p, 4.2 * dt, 'Froze in the midnight mist');
    } else {
      p.warmth = Math.min(100, p.warmth + 4 * dt);
    }

    if (p.flashlightOn) {
      p.battery = Math.max(0, p.battery - 2.6 * dt);
      if (p.battery <= 0) p.flashlightOn = false;
    } else if (phase === 'Day') {
      p.battery = Math.min(100, p.battery + 1.8 * dt);
    }
  }

  for (const rb of room.rabbits) {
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
  }

  if (room.deerActive && phase !== 'Day' && alivePlayers.length > 0) {
    if (room.deerAttackCd > 0) room.deerAttackCd -= dt;
    if (room.deerStunTimer > 0) {
      room.deerStunTimer -= dt;
    } else {
      for (const p of alivePlayers) {
        const d = Math.hypot(p.x - room.deerX, p.z - room.deerZ);
        if (p.flashlightOn && p.battery > 0 && d < 17) {
          const fx = Math.sin(p.yaw);
          const fz = Math.cos(p.yaw);
          const dx = (room.deerX - p.x) / Math.max(0.1, d);
          const dz = (room.deerZ - p.z) / Math.max(0.1, d);
          if (fx * dx + fz * dz > 0.76) {
            room.deerStunTimer = 2.4;
            p.battery = Math.max(0, p.battery - 4);
            setRoomAlert(room, `${p.name} stunned The Deer with a flashlight!`, 1.8);
            break;
          }
        }
      }

      if (room.deerStunTimer <= 0) {
        for (const t of room.traps) {
          if (t.active && Math.hypot(t.x - room.deerX, t.z - room.deerZ) < 1.5) {
            t.active = false;
            room.deerStunTimer = 4.0;
            setRoomAlert(room, 'A Bear Trap snapped on The Deer!', 2.2);
            break;
          }
        }

        let targetPlayer = alivePlayers[0];
        let bestD = Infinity;
        for (const p of alivePlayers) {
          const d = Math.hypot(p.x - room.deerX, p.z - room.deerZ);
          if (d < bestD) {
            bestD = d;
            targetPlayer = p;
          }
        }

        const targetInSafe =
          Math.hypot(targetPlayer.x, targetPlayer.z) <= room.safeRadius && room.campfireFuel > 0;
        let tx = targetPlayer.x;
        let tz = targetPlayer.z;
        if (targetInSafe) {
          room.deerOrbitAngle += dt * 0.45;
          const r = room.safeRadius + 2.2;
          tx = Math.cos(room.deerOrbitAngle) * r;
          tz = Math.sin(room.deerOrbitAngle) * r;
        }

        const dx = tx - room.deerX;
        const dz = tz - room.deerZ;
        const dist = Math.hypot(dx, dz);
        const speed = 4.8 + Math.min(2.4, room.night * 0.08);
        if (dist > 0.3) {
          room.deerX += (dx / dist) * speed * dt;
          room.deerZ += (dz / dist) * speed * dt;
          room.deerYaw = Math.atan2(targetPlayer.x - room.deerX, targetPlayer.z - room.deerZ);
        }

        const deerFireDist = Math.hypot(room.deerX, room.deerZ);
        if (room.campfireFuel > 0 && deerFireDist < room.safeRadius + 1.4) {
          const push = (room.safeRadius + 1.4) / Math.max(0.1, deerFireDist);
          room.deerX *= push;
          room.deerZ *= push;
        }

        if (!targetInSafe && bestD < 2.1 && room.deerAttackCd <= 0) {
          room.deerAttackCd = 1.9;
          damageServerPlayer(
            room,
            targetPlayer,
            room.difficulty === 'hardcore' ? 38 : 28,
            'Caught by The Deer',
          );
        }
      }
    }
  }

  const fireAlive = room.campfireFuel > 0;
  const palisadeSlow = room.wallLevel > 0 ? 0.58 : 1.0;

  for (const w of room.wolves) {
    if (!w.alive) continue;
    if (w.attackCd > 0) w.attackCd -= dt;
    if (w.stunTimer > 0) {
      w.stunTimer -= dt;
      continue;
    }

    for (const tr of room.traps) {
      if (tr.active && Math.hypot(tr.x - w.x, tr.z - w.z) < 1.2) {
        tr.active = false;
        w.hp -= 35;
        w.stunTimer = 2.2;
        if (w.hp <= 0) w.alive = false;
      }
    }
    if (!w.alive) continue;

    let nearest: ServerPlayer | null = null;
    let minDist = Infinity;
    for (const p of alivePlayers) {
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (d < minDist) {
        minDist = d;
        nearest = p;
      }
    }

    let tx = w.homeX;
    let tz = w.homeZ;
    let speed = 2.2;
    const aggro = w.guardKidId !== null ? 13 : phase === 'Night' ? 24 : 9;
    if (
      nearest &&
      minDist < aggro &&
      !(fireAlive && Math.hypot(nearest.x, nearest.z) < room.safeRadius - 0.5)
    ) {
      tx = nearest.x;
      tz = nearest.z;
      speed = 5.1 * palisadeSlow;
    }

    const dx = tx - w.x;
    const dz = tz - w.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.4) {
      w.x += (dx / dist) * speed * dt;
      w.z += (dz / dist) * speed * dt;
      w.yaw = Math.atan2(dx, dz);
    }

    const dFire = Math.hypot(w.x, w.z);
    if (fireAlive && dFire < room.safeRadius) {
      const push = room.safeRadius / Math.max(0.1, dFire);
      w.x *= push;
      w.z *= push;
    }

    if (nearest && minDist < 1.55 && w.attackCd <= 0) {
      w.attackCd = 1.4;
      damageServerPlayer(room, nearest, 14, 'Mauled by a Shadow Wolf');
    }
  }

  for (const c of room.cultists) {
    if (!c.alive) continue;
    if (c.attackCd > 0) c.attackCd -= dt;
    if (c.stunTimer > 0) {
      c.stunTimer -= dt;
      continue;
    }

    let nearest: ServerPlayer | null = null;
    let minDist = Infinity;
    for (const p of alivePlayers) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < minDist) {
        minDist = d;
        nearest = p;
      }
    }
    const isGuard = c.homeX !== 0 || c.homeZ !== 0;
    let tx = c.homeX;
    let tz = c.homeZ;
    if (nearest && (!isGuard || minDist < 14)) {
      tx = nearest.x;
      tz = nearest.z;
    }

    const dx = tx - c.x;
    const dz = tz - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.2) {
      c.x += (dx / dist) * 3.9 * palisadeSlow * dt;
      c.z += (dz / dist) * 3.9 * palisadeSlow * dt;
      c.yaw = Math.atan2(dx, dz);
    }

    const dFire = Math.hypot(c.x, c.z);
    if (room.wallLevel > 0 && dFire < 6.4 && dFire > 5.7) {
      c.x += (c.x / dFire) * dt * 2.2;
      c.z += (c.z / dFire) * dt * 2.2;
    }

    if (nearest && minDist < 1.75 && c.attackCd <= 0) {
      c.attackCd = 1.6;
      damageServerPlayer(room, nearest, 18, 'Struck down by a Forest Cultist');
    }
  }
}

function broadcastRoom(room: RoomState): void {
  const phase = getPhase(room.cycleTime);
  const phaseProgress = getPhaseProgress(room.cycleTime, phase);

  const worldPayload = {
    roomCode: room.code,
    difficulty: room.difficulty,
    night: room.night,
    phase,
    phaseProgress,
    campfireFuel: Math.round(room.campfireFuel),
    campfireMaxFuel: room.campfireMaxFuel,
    campfireLevel: room.campfireLevel,
    safeRadius: room.safeRadius,
    wallLevel: room.wallLevel,
    hasFoodProcessor: room.hasFoodProcessor,
    hasBiofuel: room.hasBiofuel,
    kidsRescued: room.kids.map((k) => k.rescued),
    treesAlive: room.trees.map((t) => t.alive),
    rocksAlive: room.rocks.map((r) => r.alive),
    chestsOpened: room.chests.map((c) => c.opened),
    bushesReady: room.bushes.map((b) => b.ready),
    rabbits: room.rabbits.map((rb) => ({
      id: rb.id,
      x: rb.x,
      z: rb.z,
      yaw: rb.yaw,
      alive: rb.alive,
    })),
    wolves: room.wolves.map((w) => ({
      id: w.id,
      x: w.x,
      z: w.z,
      yaw: w.yaw,
      alive: w.alive,
      guardKidId: w.guardKidId,
    })),
    cultists: room.cultists.map((c) => ({
      id: c.id,
      x: c.x,
      z: c.z,
      yaw: c.yaw,
      alive: c.alive,
    })),
    traps: room.traps.map((t) => ({ id: t.id, x: t.x, z: t.z, active: t.active })),
    deer: {
      active: room.deerActive,
      x: room.deerX,
      z: room.deerZ,
      yaw: room.deerYaw,
      stunned: room.deerStunTimer > 0,
    },
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      appearance: p.appearance,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      flashlightOn: p.flashlightOn,
      activeSlot: p.activeSlot,
      spearLevel: p.spearLevel,
      hasLantern: p.hasLantern,
      swingAt: p.swingAt,
      hurtAt: p.hurtAt,
      alive: p.alive,
    })),
    alert: room.alert,
  };

  for (const p of room.players.values()) {
    sendJson(p.ws, {
      type: 'state:sync',
      world: worldPayload,
      self: {
        id: p.id,
        hp: Math.round(p.hp),
        hunger: Math.round(p.hunger),
        warmth: Math.round(p.warmth),
        battery: Math.round(p.battery),
        hurtAt: p.hurtAt,
        lastDmg: p.lastDmg,
        alive: p.alive,
        deathReason: p.deathReason,
        flashlightOn: p.flashlightOn,
        activeSlot: p.activeSlot,
        sackUsed: getSackUsed(p),
        sackMax: getSackMax(p.sackLevel),
        inventory: {
          wood: p.wood,
          scrap: p.scrap,
          coal: p.coal,
          berries: p.berries,
          rawMeat: p.rawMeat,
          steak: p.steak,
          stew: p.stew,
          bearTraps: p.bearTraps,
        },
        gear: {
          axeLevel: p.axeLevel,
          spearLevel: p.spearLevel,
          sackLevel: p.sackLevel,
          hasLantern: p.hasLantern,
          wallLevel: room.wallLevel,
          hasFoodProcessor: room.hasFoodProcessor,
          hasBiofuel: room.hasBiofuel,
        },
        stats: {
          treesChopped: p.treesChopped,
          enemiesDefeated: p.enemiesDefeated,
          nightsSurvived: Math.max(0, room.night - 1),
          fuelAdded: p.fuelAdded,
        },
      },
    });
  }
}

function openChestLoot(room: RoomState, p: ServerPlayer, c: ChestNode): void {
  c.opened = true;
  c.regrowNight = room.night + (c.tier === 'gold' ? 5 : 3);
  if (c.tier === 'gold') {
    addResource(p, 'scrap', 6);
    addResource(p, 'coal', 4);
    p.stew += 2;
    p.bearTraps += 2;
    if (p.axeLevel < 2) p.axeLevel = 2;
    setRoomAlert(room, `${p.name} opened a Gold Temple Chest!`, 3.0);
  } else if (c.tier === 'iron') {
    addResource(p, 'scrap', 4);
    addResource(p, 'coal', 2);
    p.stew += 1;
    setRoomAlert(room, `${p.name} opened an Iron Chest!`, 2.2);
  } else {
    addResource(p, 'wood', 3);
    addResource(p, 'scrap', 3);
    addResource(p, 'berries', 1);
    setRoomAlert(room, `${p.name} opened a Wood Chest!`, 2.0);
  }
}

function handleClientAction(room: RoomState, p: ServerPlayer, msg: Record<string, unknown>): void {
  if (!p.alive && msg.type !== 'player:respawn') return;

  switch (msg.type) {
    case 'player:move': {
      const x = Number(msg.x);
      const z = Number(msg.z);
      const yaw = Number(msg.yaw);
      if (Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) <= WORLD_RADIUS) {
        p.x = x;
        p.z = z;
      }
      if (Number.isFinite(yaw)) p.yaw = yaw;
      if (msg.activeSlot === 1 || msg.activeSlot === 2) p.activeSlot = msg.activeSlot;
      break;
    }

    case 'player:flashlight': {
      if (!p.flashlightOn && p.battery <= 1) return;
      p.flashlightOn = !p.flashlightOn;
      break;
    }

    case 'player:swing': {
      const now = Date.now();
      if (now - p.lastSwingMs < 260) return;
      p.lastSwingMs = now;
      p.swingAt = now;

      const useSpear = p.activeSlot === 2 && p.spearLevel > 0;
      const reach = useSpear ? 3.8 : 3.2;
      const dmg = useSpear ? 28 + (p.spearLevel - 1) * 16 : 16 + (p.axeLevel - 1) * 10;
      const leoSaved = room.kids[1]?.rescued ?? false;
      const chopDmg = (15 + (p.axeLevel - 1) * 12) * (leoSaved ? 1.3 : 1);

      for (const w of room.wolves) {
        if (!w.alive) continue;
        const d = Math.hypot(w.x - p.x, w.z - p.z);
        if (d <= reach) {
          w.hp -= dmg;
          w.stunTimer = 0.35;
          if (w.hp <= 0) {
            w.alive = false;
            p.enemiesDefeated += 1;
            addResource(p, 'scrap', 2);
            addResource(p, 'rawMeat', 1);
            setRoomAlert(room, `${p.name} defeated a Shadow Wolf!`, 2.0);
          }
          return;
        }
      }

      for (const c of room.cultists) {
        if (!c.alive) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d <= reach) {
          c.hp -= dmg;
          c.stunTimer = 0.4;
          if (c.hp <= 0) {
            c.alive = false;
            p.enemiesDefeated += 1;
            addResource(p, 'coal', 1);
            addResource(p, 'scrap', 3);
            setRoomAlert(room, `${p.name} defeated a Cultist!`, 2.0);
          }
          return;
        }
      }

      for (const rb of room.rabbits) {
        if (!rb.alive) continue;
        if (Math.hypot(rb.x - p.x, rb.z - p.z) <= reach) {
          rb.alive = false;
          rb.regrowNight = room.night + 2;
          addResource(p, 'rawMeat', 1);
          setRoomAlert(room, `${p.name} hunted a Rabbit (+1 Raw Meat)`, 1.6);
          return;
        }
      }

      for (const ch of room.chests) {
        if (!ch.opened && Math.hypot(ch.x - p.x, ch.z - p.z) <= 3.0) {
          openChestLoot(room, p, ch);
          return;
        }
      }

      for (const rk of room.rocks) {
        if (rk.alive && Math.hypot(rk.x - p.x, rk.z - p.z) <= 3.1) {
          rk.hp -= chopDmg;
          if (rk.hp <= 0) {
            rk.alive = false;
            rk.regrowNight = room.night + 3;
            addResource(p, 'coal', 2);
            addResource(p, 'scrap', 2);
          }
          return;
        }
      }

      for (const t of room.trees) {
        if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) <= 3.3) {
          t.hp -= chopDmg;
          addResource(p, 'wood', 1);
          if (t.hp <= 0) {
            t.alive = false;
            t.regrowNight = room.night + 2;
            addResource(p, 'wood', 3);
            p.treesChopped += 1;
          }
          return;
        }
      }
      break;
    }

    case 'player:interact': {
      for (const k of room.kids) {
        if (!k.rescued && Math.hypot(p.x - k.x, p.z - k.z) < 3.6) {
          const guarded = room.wolves.some(
            (w) => w.alive && w.guardKidId === k.id && Math.hypot(w.x - k.x, w.z - k.z) < 12,
          );
          if (guarded) {
            setRoomAlert(room, `Defeat the Wolf guarding ${k.name} first!`, 2.0);
            return;
          }
          k.rescued = true;
          setRoomAlert(room, `${p.name} rescued ${k.name}! (${k.bonus})`, 3.4);
          return;
        }
      }

      for (const ch of room.chests) {
        if (!ch.opened && Math.hypot(ch.x - p.x, ch.z - p.z) < 3.2) {
          openChestLoot(room, p, ch);
          return;
        }
      }

      for (const b of room.bushes) {
        if (b.ready && Math.hypot(p.x - b.x, p.z - b.z) < 2.6) {
          b.ready = false;
          b.regrowNight = room.night + 1;
          addResource(p, 'berries', 2);
          return;
        }
      }

      // Food Processor at (-4.4, -2.4)
      if (room.hasFoodProcessor && Math.hypot(p.x + 4.4, p.z + 2.4) < 3.2) {
        if (p.rawMeat >= 1 && p.berries >= 2) {
          p.rawMeat -= 1;
          p.berries -= 2;
          p.stew += 1;
          setRoomAlert(room, `${p.name} processed Hearty Stew!`, 2.0);
          return;
        }
        if (p.berries >= 3) {
          p.berries -= 3;
          p.stew += 1;
          setRoomAlert(room, `${p.name} blended Berry Stew!`, 2.0);
          return;
        }
        if (p.wood >= 3) {
          p.wood -= 3;
          room.campfireFuel = Math.min(room.campfireMaxFuel, room.campfireFuel + 24);
          setRoomAlert(room, `${p.name} processed Wood into Campfire Biofuel!`, 2.0);
          return;
        }
      }

      if (Math.hypot(p.x, p.z) < 4.6) {
        if (p.rawMeat > 0) {
          p.rawMeat -= 1;
          p.steak += 1;
          setRoomAlert(room, `${p.name} cooked Raw Meat into Steak!`, 1.8);
          return;
        }
        let added = 0;
        if (p.coal > 0) {
          p.coal -= 1;
          added = 34;
        } else if (p.wood > 0) {
          const u = Math.min(3, p.wood);
          p.wood -= u;
          added = u * 11;
        }
        if (added > 0) {
          room.campfireFuel += added;
          p.fuelAdded += added;
          while (room.campfireFuel >= room.campfireMaxFuel && room.campfireLevel < 6) {
            room.campfireFuel -= room.campfireMaxFuel * 0.45;
            room.campfireLevel += 1;
            room.campfireMaxFuel = 100 + (room.campfireLevel - 1) * 25;
            room.safeRadius = 8.5 + (room.campfireLevel - 1) * 1.6;
            setRoomAlert(room, `Campfire upgraded to Level ${room.campfireLevel}!`, 3.0);
          }
          room.campfireFuel = Math.min(room.campfireMaxFuel, room.campfireFuel);
        }
      }
      break;
    }

    case 'player:eat': {
      if (p.stew > 0) {
        p.stew -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 45);
        p.hunger = Math.min(100, p.hunger + 55);
      } else if (p.steak > 0) {
        p.steak -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 30);
        p.hunger = Math.min(100, p.hunger + 45);
      } else if (p.berries > 0) {
        p.berries -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 10);
        p.hunger = Math.min(100, p.hunger + 22);
      }
      break;
    }

    case 'player:trap': {
      if (p.bearTraps > 0) {
        p.bearTraps -= 1;
        room.traps.push({ id: room.nextEntityId++, x: p.x, z: p.z, active: true });
      }
      break;
    }

    case 'player:skipDusk': {
      if (getPhase(room.cycleTime) === 'Day') {
        room.cycleTime = DAY_DURATION + 0.5;
        setRoomAlert(room, `${p.name} waited until Dusk...`, 2.2);
      }
      break;
    }

    case 'player:craft': {
      const id = String(msg.recipeId || '');
      const pay = (costs: Partial<Record<'wood' | 'scrap' | 'coal' | 'berries', number>>) => {
        for (const [k, v] of Object.entries(costs)) {
          if (p[k as 'wood' | 'scrap' | 'coal' | 'berries'] < (v ?? 0)) return false;
        }
        for (const [k, v] of Object.entries(costs)) {
          p[k as 'wood' | 'scrap' | 'coal' | 'berries'] -= v ?? 0;
        }
        return true;
      };
      if (id === 'upgrade_axe' && p.axeLevel < 3 && pay({ wood: 5, scrap: 4 })) p.axeLevel++;
      else if (id === 'craft_spear' && p.spearLevel < 2 && pay({ wood: 4, scrap: 5 })) {
        p.spearLevel++;
        p.activeSlot = 2;
      } else if (id === 'upgrade_sack' && p.sackLevel < 3 && pay({ wood: 4, scrap: 3 })) p.sackLevel++;
      else if (id === 'craft_lantern' && !p.hasLantern && pay({ scrap: 6, coal: 2 })) p.hasLantern = true;
      else if (id === 'food_processor' && !room.hasFoodProcessor && pay({ wood: 6, scrap: 6 })) {
        room.hasFoodProcessor = true;
        setRoomAlert(room, `${p.name} built the Camp Food Processor!`, 2.4);
      } else if (id === 'camp_walls' && room.wallLevel < 3 && pay({ wood: 10, scrap: 3 })) {
        room.wallLevel++;
        setRoomAlert(room, `${p.name} built Log Walls Tier ${room.wallLevel}!`, 2.4);
      } else if (id === 'biofuel_rig' && !room.hasBiofuel && pay({ scrap: 8, coal: 4, wood: 6 })) {
        room.hasBiofuel = true;
        setRoomAlert(room, `${p.name} built the Biofuel Burner!`, 2.4);
      } else if (id === 'bear_trap' && pay({ scrap: 4, wood: 2 })) p.bearTraps += 2;
      else if (id === 'berry_stew' && pay({ berries: 4, wood: 1 })) p.stew += 1;
      else if (id === 'battery_cell' && pay({ scrap: 2, coal: 1 })) p.battery = 100;
      break;
    }

    case 'player:respawn': {
      p.alive = true;
      p.hp = 80;
      p.hunger = 80;
      p.warmth = 100;
      p.x = 0;
      p.z = 4.2;
      p.deathReason = null;
      setRoomAlert(room, `${p.name} revived at the campfire!`, 2.2);
      break;
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoom: RoomState | null = null;
    let currentPlayer: ServerPlayer | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'room:create' || msg.type === 'room:join') {
        const name = sanitizeName(msg.name);
        const appearance = sanitizeAppearance(msg.appearance);
        let room: RoomState | undefined;

        if (msg.type === 'room:create') {
          const diff = msg.difficulty === 'hardcore' ? 'hardcore' : 'standard';
          room = createRoom(diff);
        } else {
          const code = sanitizeCode(msg.roomCode);
          if (!code || !rooms.has(code)) {
            sendJson(ws, { type: 'room:error', message: 'Room code not found.' });
            return;
          }
          room = rooms.get(code)!;
          if (room.players.size >= 8) {
            sendJson(ws, { type: 'room:error', message: 'Room is full (max 8 players).' });
            return;
          }
        }

        const pid = `p_${Math.random().toString(36).slice(2, 9)}`;
        const angle = (room.players.size / 8) * Math.PI * 2;
        const player: ServerPlayer = {
          id: pid,
          name,
          color: PLAYER_COLORS[room.players.size % PLAYER_COLORS.length],
          appearance,
          ws,
          x: Math.cos(angle) * 3.8,
          z: Math.sin(angle) * 3.8 + 1.2,
          yaw: Math.PI,
          hp: 100,
          maxHp: 100,
          hunger: 100,
          warmth: 100,
          battery: 100,
          flashlightOn: false,
          activeSlot: 1,
          axeLevel: 1,
          spearLevel: 0,
          sackLevel: 1,
          hasLantern: false,
          wood: 4,
          scrap: 2,
          coal: 0,
          berries: 2,
          rawMeat: 0,
          steak: 0,
          stew: 0,
          bearTraps: 0,
          swingAt: 0,
          lastSwingMs: 0,
          hurtAt: 0,
          lastDmg: 0,
          alive: true,
          deathReason: null,
          treesChopped: 0,
          enemiesDefeated: 0,
          fuelAdded: 0,
        };

        currentRoom = room;
        currentPlayer = player;
        room.players.set(pid, player);
        setRoomAlert(room, `${player.name} joined the forest!`, 2.5);
        sendJson(ws, { type: 'room:joined', roomCode: room.code, playerId: pid });
        broadcastRoom(room);
        return;
      }

      if (currentRoom && currentPlayer) {
        handleClientAction(currentRoom, currentPlayer, msg);
      }
    });

    ws.on('close', () => {
      if (currentRoom && currentPlayer) {
        currentRoom.players.delete(currentPlayer.id);
        setRoomAlert(currentRoom, `${currentPlayer.name} left the forest.`, 2.0);
        if (currentRoom.players.size === 0) {
          rooms.delete(currentRoom.code);
        }
      }
    });
  });

  setInterval(() => {
    for (const room of rooms.values()) {
      tickRoom(room);
      broadcastRoom(room);
    }
  }, 100);

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`99 Nights server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
