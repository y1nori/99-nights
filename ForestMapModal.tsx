import React from 'react';
import { Map as MapIcon, Maximize2, X } from 'lucide-react';
import type { HudSnapshot, MapMarker } from '../game/types';

function toMapCoord(val: number, worldRadius: number, size: number): number {
  const pad = size * 0.06;
  const span = size - pad * 2;
  const norm = (val + worldRadius) / (worldRadius * 2);
  return pad + Math.max(0, Math.min(1, norm)) * span;
}

/**
 * Forward XZ direction in engine is (sin(yaw), cos(yaw)).
 * On 2D map where +X is right and -Z is up (so +Z is down),
 * clockwise angle in degrees from SVG Up (0, -1) is atan2(sin(yaw), -cos(yaw)).
 */
function playerArrowDeg(yaw: number): number {
  const rad = Math.atan2(Math.sin(yaw), -Math.cos(yaw));
  return (rad * 180) / Math.PI;
}

const MapSvgCanvas: React.FC<{
  hud: HudSnapshot;
  size: number;
  compact?: boolean;
}> = ({ hud, size, compact = false }) => {
  const r = hud.worldRadius || 56;
  const px = toMapCoord(hud.playerX, r, size);
  const pz = toMapCoord(hud.playerZ, r, size);
  const arrowAngle = playerArrowDeg(hud.playerYaw);
  const cx = toMapCoord(0, r, size);
  const cz = toMapCoord(0, r, size);
  const safePxRadius = (hud.safeRadius / (r * 2)) * (size * 0.88);
  const forestPxRadius = (size * 0.88) / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="block select-none rounded-lg bg-[#09120e]"
    >
      {/* Forest outer boundary */}
      <circle
        cx={cx}
        cy={cz}
        r={forestPxRadius}
        fill="#0f1d16"
        stroke="#274032"
        strokeWidth={1.5}
      />

      {/* Subtle grid crosshairs */}
      <line x1={cx} y1={size * 0.06} x2={cx} y2={size * 0.94} stroke="#1d3226" strokeDasharray="3 3" strokeWidth={1} />
      <line x1={size * 0.06} y1={cz} x2={size * 0.94} y2={cz} stroke="#1d3226" strokeDasharray="3 3" strokeWidth={1} />

      {/* Campfire Safe Zone ring */}
      <circle
        cx={cx}
        cy={cz}
        r={safePxRadius}
        fill="rgba(249, 115, 22, 0.14)"
        stroke="#f59e0b"
        strokeWidth={1.2}
        strokeDasharray="4 2"
      />

      {/* World Landmarks, Chests, Temples, Kids, Deer */}
      {hud.mapMarkers.map((m, idx) => (
        <MarkerShape key={`${m.kind}-${idx}`} marker={m} worldRadius={r} size={size} compact={compact} />
      ))}

      {/* Campfire Center Icon */}
      <circle cx={cx} cy={cz} r={compact ? 3.5 : 5.5} fill="#fb923c" stroke="#fef08a" strokeWidth={1.2} />

      {/* Remote Multiplayer Teammates */}
      {hud.peers
        .filter((p) => p.alive)
        .map((peer) => {
          const tx = toMapCoord(peer.x, r, size);
          const tz = toMapCoord(peer.z, r, size);
          const hex = peer.appearance?.shirtColor ?? `#${peer.color.toString(16).padStart(6, '0')}`;
          return (
            <g key={peer.id}>
              <circle cx={tx} cy={tz} r={compact ? 3.5 : 5} fill={hex} stroke="#ffffff" strokeWidth={1.4} />
              {!compact && (
                <text
                  x={tx}
                  y={tz - 8}
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="10"
                  fontWeight="600"
                >
                  {peer.name}
                </text>
              )}
            </g>
          );
        })}

      {/* Local Player Moving & Rotating Legend Arrow */}
      <g transform={`translate(${px}, ${pz}) rotate(${arrowAngle})`}>
        <circle r={compact ? 6.5 : 9} fill="rgba(56, 189, 248, 0.24)" />
        <polygon
          points={compact ? '0,-6 4.5,5 0,2.5 -4.5,5' : '0,-9 6.5,7 0,3.5 -6.5,7'}
          fill="#38bdf8"
          stroke="#ffffff"
          strokeWidth={compact ? 1 : 1.5}
        />
      </g>
    </svg>
  );
};

const MarkerShape: React.FC<{
  marker: MapMarker;
  worldRadius: number;
  size: number;
  compact: boolean;
}> = ({ marker, worldRadius, size, compact }) => {
  const x = toMapCoord(marker.x, worldRadius, size);
  const y = toMapCoord(marker.z, worldRadius, size);

  switch (marker.kind) {
    case 'temple':
      return (
        <g>
          <polygon
            points={
              compact
                ? `${x},${y - 4.5} ${x + 4.5},${y + 3.5} ${x - 4.5},${y + 3.5}`
                : `${x},${y - 7} ${x + 7},${y + 5.5} ${x - 7},${y + 5.5}`
            }
            fill="#a78bfa"
            stroke="#ede9fe"
            strokeWidth={1}
          />
          {!compact && (
            <text x={x} y={y + 16} textAnchor="middle" fill="#ddd6fe" fontSize="9.5" fontWeight="600">
              Temple
            </text>
          )}
        </g>
      );
    case 'cabin':
      return (
        <g>
          <rect
            x={x - (compact ? 2.8 : 4.5)}
            y={y - (compact ? 2.8 : 4.5)}
            width={compact ? 5.6 : 9}
            height={compact ? 5.6 : 9}
            rx={1}
            fill="#a16207"
            stroke="#fde68a"
            strokeWidth={0.9}
          />
          {!compact && (
            <text x={x} y={y + 15} textAnchor="middle" fill="#fde68a" fontSize="9">
              Cabin
            </text>
          )}
        </g>
      );
    case 'chest': {
      const fill =
        marker.tier === 'gold' ? '#facc15' : marker.tier === 'iron' ? '#94a3b8' : '#d97706';
      return (
        <rect
          x={x - (compact ? 1.8 : 3)}
          y={y - (compact ? 1.5 : 2.5)}
          width={compact ? 3.6 : 6}
          height={compact ? 3 : 5}
          rx={0.8}
          fill={fill}
          stroke="#0f172a"
          strokeWidth={0.7}
        />
      );
    }
    case 'kid':
      return (
        <g>
          <circle
            cx={x}
            cy={y}
            r={compact ? 3.2 : 5.2}
            fill="#22d3ee"
            stroke="#083344"
            strokeWidth={1.2}
          />
          {!compact && marker.label && (
            <text x={x} y={y - 8} textAnchor="middle" fill="#67e8f9" fontSize="9.5" fontWeight="700">
              {marker.label}
            </text>
          )}
        </g>
      );
    case 'deer':
      return (
        <g>
          <circle cx={x} cy={y} r={compact ? 4 : 6.5} fill="#ef4444" stroke="#fee2e2" strokeWidth={1.2} />
          {!compact && (
            <text x={x} y={y - 9} textAnchor="middle" fill="#fca5a5" fontSize="10" fontWeight="700">
              DEER
            </text>
          )}
        </g>
      );
    case 'workbench':
      if (compact) return null;
      return <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="#cbd5e1" stroke="#0f172a" strokeWidth={0.9} />;
    case 'processor':
      if (compact) return null;
      return <circle cx={x} cy={y} r={4} fill="#34d399" stroke="#064e3b" strokeWidth={1} />;
    default:
      return null;
  }
};

export const MiniMapWidget: React.FC<{
  hud: HudSnapshot;
  onExpand: () => void;
}> = ({ hud, onExpand }) => {
  return (
    <button
      type="button"
      onClick={onExpand}
      title="Open Full Forest Map [M]"
      className="group pointer-events-auto relative rounded-xl border border-white/14 bg-[#0b1014]/90 p-2 text-left shadow-xl transition-colors hover:border-amber-400/50"
    >
      <div className="mb-1.5 flex items-center justify-between px-0.5 text-[10px] font-semibold text-slate-300">
        <span className="flex items-center gap-1">
          <MapIcon className="h-3 w-3 text-amber-400" />
          Forest Map
        </span>
        <span className="flex items-center gap-1 font-mono-num text-slate-400 group-hover:text-amber-300">
          [M] <Maximize2 className="h-2.5 w-2.5" />
        </span>
      </div>
      <MapSvgCanvas hud={hud} size={138} compact />
      <div className="mt-1 flex items-center justify-between px-0.5 font-mono-num text-[10px] text-slate-400">
        <span>
          X:{Math.round(hud.playerX)} Z:{Math.round(hud.playerZ)}
        </span>
        <span className="text-sky-300">You ▲</span>
      </div>
    </button>
  );
};

export const ForestMapModal: React.FC<{
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
}> = ({ open, hud, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080b]/82 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-white/14 bg-[#0d1117] p-5 text-[#f1f5f9] shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Forest Map &amp; Legend
              </h2>
              <p className="font-mono-num text-[11px] text-slate-400">
                Live Position: ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)}) · Campfire Safe Zone: {Math.round(hud.safeRadius)}m
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#171d26] text-slate-300 hover:bg-[#222a36] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="shrink-0 rounded-xl border border-white/10 bg-[#080d0b] p-2">
            <MapSvgCanvas hud={hud} size={360} />
          </div>

          <div className="flex-1 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-200">Map Legend</div>
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-sky-400 ring-2 ring-white/80" />} label="You (Moving & Facing Arrow)" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-orange-400 ring-1 ring-amber-200" />} label="Campfire & Safe Zone" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rotate-45 bg-violet-400" />} label="Ancient Temple (Gold Chest + Cultists)" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-sm bg-yellow-400" />} label="Gold / Iron / Wood Chests" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-sm bg-amber-700" />} label="Ranger Cabin" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-cyan-400" />} label="Lost Kid Camp" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-emerald-400" />} label="Food Processor (when built)" />
            <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-red-500" />} label="The Deer (Night Stalker)" />
            {hud.mode === 'multiplayer' && (
              <LegendItem swatch={<span className="inline-block h-3 w-3 rounded-full bg-white" />} label="Co-op Teammates" />
            )}
            <p className="pt-2 text-[11px] leading-relaxed text-slate-400">
              Press <span className="font-semibold text-slate-200">[M]</span> anytime to toggle this full map, or check the corner radar while exploring.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const LegendItem: React.FC<{ swatch: React.ReactNode; label: string }> = ({ swatch, label }) => (
  <div className="flex items-center gap-2.5 text-slate-300">
    <span className="flex h-4 w-4 shrink-0 items-center justify-center">{swatch}</span>
    <span>{label}</span>
  </div>
);
