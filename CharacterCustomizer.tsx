import React, { useState } from 'react';
import { Check, Palette, Shuffle, Shirt, Smile, User } from 'lucide-react';
import {
  CHARACTER_PRESETS,
  type CharacterAppearance,
  type FaceDetailStyle,
  type FaceEyeStyle,
  type FaceMouthStyle,
  type HairStyle,
  type ShirtStyle,
} from '../game/types';

interface CharacterCustomizerProps {
  appearance: CharacterAppearance;
  onChange: (next: CharacterAppearance) => void;
  onClose: () => void;
}

const SKIN_SWATCHES = ['#f5d7c2', '#e6be9e', '#d7a17c', '#c68642', '#8d5524', '#5c3818'];
const HAIR_SWATCHES = ['#171717', '#3b2618', '#7c2d12', '#a16207', '#eab308', '#d4d4d8', '#dc2626', '#2563eb'];
const EYE_SWATCHES = ['#111827', '#3f2a1d', '#0f766e', '#1d4ed8', '#6d28d9', '#991b1b'];
const CLOTH_SWATCHES = [
  '#b4532a',
  '#991b1b',
  '#1f4d3a',
  '#2563eb',
  '#7c3aed',
  '#b45309',
  '#334155',
  '#1e293b',
  '#2a313c',
  '#4b5c3e',
  '#111317',
  '#5c4033',
];

const HAIR_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'beanie', label: 'Beanie' },
  { id: 'ranger', label: 'Ranger Hat' },
  { id: 'crop', label: 'Short Crop' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'long', label: 'Long' },
  { id: 'ponytail', label: 'Ponytail' },
];

const EYE_OPTIONS: Array<{ id: FaceEyeStyle; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'determined', label: 'Focused' },
  { id: 'calm', label: 'Calm' },
  { id: 'scar', label: 'Scarred' },
];

const MOUTH_OPTIONS: Array<{ id: FaceMouthStyle; label: string }> = [
  { id: 'smile', label: 'Smile' },
  { id: 'serious', label: 'Serious' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'open', label: 'Gasp' },
];

const DETAIL_OPTIONS: Array<{ id: FaceDetailStyle; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'freckles', label: 'Freckles' },
  { id: 'bandage', label: 'Bandage' },
  { id: 'warpaint', label: 'Warpaint' },
  { id: 'beard', label: 'Beard' },
];

const SHIRT_OPTIONS: Array<{ id: ShirtStyle; label: string }> = [
  { id: 'flannel', label: 'Flannel' },
  { id: 'vest', label: 'Scout Vest' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'parka', label: 'Winter Parka' },
];

export const CharacterCustomizer: React.FC<CharacterCustomizerProps> = ({
  appearance,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'presets' | 'face' | 'hair' | 'outfit'>('presets');

  const update = (patch: Partial<CharacterAppearance>) => {
    onChange({ ...appearance, ...patch, presetName: patch.presetName ?? 'Custom' });
  };

  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    onChange({
      presetName: 'Custom',
      skinColor: pick(SKIN_SWATCHES),
      hairStyle: pick(HAIR_OPTIONS).id,
      hairColor: pick(HAIR_SWATCHES),
      eyeStyle: pick(EYE_OPTIONS).id,
      eyeColor: pick(EYE_SWATCHES),
      mouthStyle: pick(MOUTH_OPTIONS).id,
      faceDetail: pick(DETAIL_OPTIONS).id,
      shirtStyle: pick(SHIRT_OPTIONS).id,
      shirtColor: pick(CLOTH_SWATCHES),
      pantsColor: pick(CLOTH_SWATCHES.slice(6)),
      bootsColor: pick(['#1b1512', '#2d1c12', '#111317', '#292524']),
      packColor: pick(CLOTH_SWATCHES),
    });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-end p-4 sm:p-6">
      {/* Subtle right-side gradient scrim so left 3D explorer preview stays crystal clear */}
      <div className="pointer-events-auto flex max-h-[90vh] w-full max-w-md flex-col rounded-xl border border-white/14 bg-[#0d1117]/95 text-[#f1f5f9] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
              Character Studio
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Customize Survivor
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={randomize}
              title="Randomize look"
              className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#161c26] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#202836]"
            >
              <Shuffle className="h-3.5 w-3.5 text-amber-400" />
              Random
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Check className="h-3.5 w-3.5" />
              Done
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#0a0d12] p-2">
          <TabButton
            active={tab === 'presets'}
            onClick={() => setTab('presets')}
            icon={<User className="h-3.5 w-3.5" />}
            label="Presets"
          />
          <TabButton
            active={tab === 'face'}
            onClick={() => setTab('face')}
            icon={<Smile className="h-3.5 w-3.5" />}
            label="Face & Skin"
          />
          <TabButton
            active={tab === 'hair'}
            onClick={() => setTab('hair')}
            icon={<Palette className="h-3.5 w-3.5" />}
            label="Hair & Hat"
          />
          <TabButton
            active={tab === 'outfit'}
            onClick={() => setTab('outfit')}
            icon={<Shirt className="h-3.5 w-3.5" />}
            label="Clothes"
          />
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {tab === 'presets' && (
            <div className="space-y-3">
              <p className="text-slate-400">
                Choose a survivor archetype, then fine-tune every detail in the other tabs.
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {CHARACTER_PRESETS.map((preset) => {
                  const selected = appearance.presetName === preset.presetName;
                  return (
                    <button
                      key={preset.presetName}
                      type="button"
                      onClick={() => onChange({ ...preset })}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-[#141922] text-slate-200 hover:bg-[#1b222e]'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-sm">{preset.presetName}</div>
                        <div className="mt-0.5 text-[11px] capitalize text-slate-400">
                          {preset.hairStyle} · {preset.shirtStyle} · {preset.faceDetail}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-5 w-5 rounded border border-white/20"
                          style={{ backgroundColor: preset.skinColor }}
                        />
                        <span
                          className="h-5 w-5 rounded border border-white/20"
                          style={{ backgroundColor: preset.shirtColor }}
                        />
                        <span
                          className="h-5 w-5 rounded border border-white/20"
                          style={{ backgroundColor: preset.packColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'face' && (
            <>
              <SwatchRow
                label="Skin Tone"
                swatches={SKIN_SWATCHES}
                value={appearance.skinColor}
                onSelect={(skinColor) => update({ skinColor })}
              />

              <OptionGrid
                label="Eye Expression"
                options={EYE_OPTIONS}
                value={appearance.eyeStyle}
                onSelect={(eyeStyle) => update({ eyeStyle })}
              />

              <SwatchRow
                label="Eye Color"
                swatches={EYE_SWATCHES}
                value={appearance.eyeColor}
                onSelect={(eyeColor) => update({ eyeColor })}
              />

              <OptionGrid
                label="Mouth"
                options={MOUTH_OPTIONS}
                value={appearance.mouthStyle}
                onSelect={(mouthStyle) => update({ mouthStyle })}
              />

              <OptionGrid
                label="Face Detail"
                options={DETAIL_OPTIONS}
                value={appearance.faceDetail}
                onSelect={(faceDetail) => update({ faceDetail })}
              />
            </>
          )}

          {tab === 'hair' && (
            <>
              <OptionGrid
                label="Hair & Headgear"
                options={HAIR_OPTIONS}
                value={appearance.hairStyle}
                onSelect={(hairStyle) => update({ hairStyle })}
              />
              <SwatchRow
                label="Hair / Hat Color"
                swatches={HAIR_SWATCHES}
                value={appearance.hairColor}
                onSelect={(hairColor) => update({ hairColor })}
              />
            </>
          )}

          {tab === 'outfit' && (
            <>
              <OptionGrid
                label="Shirt / Jacket Style"
                options={SHIRT_OPTIONS}
                value={appearance.shirtStyle}
                onSelect={(shirtStyle) => update({ shirtStyle })}
              />
              <SwatchRow
                label="Shirt Color"
                swatches={CLOTH_SWATCHES}
                value={appearance.shirtColor}
                onSelect={(shirtColor) => update({ shirtColor })}
              />
              <SwatchRow
                label="Pants Color"
                swatches={CLOTH_SWATCHES}
                value={appearance.pantsColor}
                onSelect={(pantsColor) => update({ pantsColor })}
              />
              <SwatchRow
                label="Boots Color"
                swatches={['#1b1512', '#2d1c12', '#111317', '#292524', '#4a2c1a', '#334155']}
                value={appearance.bootsColor}
                onSelect={(bootsColor) => update({ bootsColor })}
              />
              <SwatchRow
                label="Backpack Color"
                swatches={CLOTH_SWATCHES}
                value={appearance.packColor}
                onSelect={(packColor) => update({ packColor })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const TabButton: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({ active, icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
      active ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-[#161c26] hover:text-white'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

function OptionGrid<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onSelect: (val: T) => void;
}) {
  return (
    <div>
      <div className="mb-2 font-semibold text-slate-300">{label}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`rounded-md border px-2.5 py-2 text-[11px] font-medium transition-colors ${
              value === opt.id
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-[#141922] text-slate-300 hover:bg-[#1d2430]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const SwatchRow: React.FC<{
  label: string;
  swatches: string[];
  value: string;
  onSelect: (hex: string) => void;
}> = ({ label, swatches, value, onSelect }) => (
  <div>
    <div className="mb-2 font-semibold text-slate-300">{label}</div>
    <div className="flex flex-wrap gap-2">
      {swatches.map((hex) => {
        const active = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            onClick={() => onSelect(hex)}
            aria-label={`Color ${hex}`}
            className={`h-7 w-7 rounded-md border transition-transform ${
              active
                ? 'scale-110 border-amber-400 ring-2 ring-amber-400/50'
                : 'border-white/20 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
          />
        );
      })}
    </div>
  </div>
);
