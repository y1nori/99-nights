import React, { useState } from 'react';
import { Hammer, X } from 'lucide-react';
import { CRAFT_RECIPES, type GearState, type InventoryState } from '../game/types';

interface CraftingModalProps {
  open: boolean;
  inventory: InventoryState;
  gear: GearState;
  onCraft: (recipeId: string) => void;
  onClose: () => void;
}

const COST_LABELS: Record<keyof InventoryState, string> = {
  wood: 'Wood',
  scrap: 'Scrap',
  coal: 'Coal',
  berries: 'Berries',
  rawMeat: 'Raw Meat',
  steak: 'Steak',
  stew: 'Stew',
  bearTraps: 'Traps',
};

export const CraftingModal: React.FC<CraftingModalProps> = ({
  open,
  inventory,
  gear,
  onCraft,
  onClose,
}) => {
  const [category, setCategory] = useState<'All' | 'Tools' | 'Camp' | 'Supplies'>('All');

  if (!open) return null;

  const filtered =
    category === 'All'
      ? CRAFT_RECIPES
      : CRAFT_RECIPES.filter((r) => r.category === category);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080b]/80 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-white/12 bg-[#11151b] text-[#f1f5f9] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Hammer className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-wide">
              Camp Workbench
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workbench"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#191f28] text-slate-300 transition-colors hover:bg-[#232b36] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d1015] px-6 py-3 text-xs">
          <div className="flex items-center gap-3 text-slate-300 font-mono-num">
            <span>Wood: {inventory.wood}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Scrap: {inventory.scrap}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Coal: {inventory.coal}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Berries: {inventory.berries}</span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#171c24] p-1">
            {(['All', 'Tools', 'Camp', 'Supplies'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCategory(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === tab
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2">
          {filtered.map((recipe) => {
            const isMaxed = recipe.maxed ? recipe.maxed(gear, inventory) : false;
            const canAfford = Object.entries(recipe.cost).every(([k, v]) => {
              const key = k as keyof InventoryState;
              return (inventory[key] ?? 0) >= (v ?? 0);
            });
            const levelText = recipe.levelLabel ? recipe.levelLabel(gear) : null;

            return (
              <div
                key={recipe.id}
                className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#161b22] p-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">{recipe.name}</h3>
                    {levelText && (
                      <span className="font-mono-num text-xs text-amber-400">
                        {levelText}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {recipe.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                    {Object.entries(recipe.cost).map(([k, v]) => {
                      const key = k as keyof InventoryState;
                      const owned = inventory[key] ?? 0;
                      const enough = owned >= (v ?? 0);
                      return (
                        <span
                          key={k}
                          className={enough ? 'text-slate-200' : 'text-red-400'}
                        >
                          {v} {COST_LABELS[key]}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={isMaxed || !canAfford}
                    onClick={() => onCraft(recipe.id)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isMaxed
                        ? 'bg-[#212730] text-slate-500 cursor-default'
                        : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-[#212730] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMaxed ? 'Maxed' : 'Craft'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
