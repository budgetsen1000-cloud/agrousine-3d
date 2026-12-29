import React from 'react';
import { PackagePlus, RefreshCw, Wrench } from 'lucide-react';
import {
  MACHINES,
  MACHINE_ORDER,
  PRODUCTS,
  formatFCFA,
  getEffectiveSellPrice,
} from '../game/config.js';

export function ControlDock({
  money,
  levels,
  selectedMachineId,
  autoSupply,
  onBuyProduct,
  onSelectMachine,
  onToggleAutoSupply,
  onChangeAutoProduct,
}) {
  const arachideSell = getEffectiveSellPrice('arachide', levels);
  const mangueSell = getEffectiveSellPrice('mangue', levels);

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 p-3 sm:p-4 flex flex-col items-center gap-2">
      {/* Quick machine selector pills */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-full">
        {MACHINE_ORDER.map((id) => {
          const m = MACHINES[id];
          const lv = levels[id];
          const isSelected = selectedMachineId === id;
          return (
            <button
              key={id}
              id={`btn-machine-${id}`}
              type="button"
              onClick={() => onSelectMachine(isSelected ? null : id)}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold backdrop-blur-md border transition active:scale-95 cursor-pointer shadow ${
                isSelected
                  ? 'bg-emerald-600/95 border-emerald-300/60 text-white'
                  : 'bg-stone-950/80 hover:bg-stone-800/90 border-stone-700/60 text-stone-200'
              }`}
            >
              <Wrench className="h-3 w-3 opacity-80" />
              <span>{m.name.split(' ')[0]}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-stone-800 text-emerald-300'
                }`}
              >
                Nv.{lv}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Buy + Auto-supply bar */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-stone-950/85 backdrop-blur-md border border-stone-700/65 p-2 shadow-2xl">
        {/* Buy Arachides */}
        <button
          id="btn-buy-arachide"
          type="button"
          onClick={() => onBuyProduct('arachide')}
          disabled={money < PRODUCTS.arachide.buyPrice}
          className="group flex items-center gap-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold px-3.5 py-2.5 text-left transition active:scale-95 cursor-pointer disabled:cursor-not-allowed shadow-md"
        >
          <PackagePlus className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div className="text-xs sm:text-sm font-extrabold">
              Arachides · {formatFCFA(PRODUCTS.arachide.buyPrice)}
            </div>
            <div className="text-[11px] opacity-85 font-semibold">
              → Huile ({formatFCFA(arachideSell)})
            </div>
          </div>
        </button>

        {/* Buy Mangues */}
        <button
          id="btn-buy-mangue"
          type="button"
          onClick={() => onBuyProduct('mangue')}
          disabled={money < PRODUCTS.mangue.buyPrice}
          className="group flex items-center gap-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold px-3.5 py-2.5 text-left transition active:scale-95 cursor-pointer disabled:cursor-not-allowed shadow-md"
        >
          <PackagePlus className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div className="text-xs sm:text-sm font-extrabold">
              Mangues · {formatFCFA(PRODUCTS.mangue.buyPrice)}
            </div>
            <div className="text-[11px] opacity-85 font-semibold">
              → Jus ({formatFCFA(mangueSell)})
            </div>
          </div>
        </button>

        {/* Auto-Supply Controls */}
        <div className="flex items-center gap-1.5 rounded-xl bg-stone-900/90 border border-stone-700/60 px-2.5 py-1.5">
          <button
            id="btn-auto-supply"
            type="button"
            onClick={onToggleAutoSupply}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              autoSupply.enabled
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
            title="Achat automatique de matière première sur le tapis"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${autoSupply.enabled ? 'animate-spin' : ''}`} />
            <span>Auto</span>
          </button>

          <select
            id="select-auto-product"
            aria-label="Produit d'approvisionnement automatique"
            value={autoSupply.product}
            onChange={(e) => onChangeAutoProduct(e.target.value)}
            className="rounded-lg bg-stone-800 border border-stone-700 px-2 py-1.5 text-xs font-medium text-stone-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="arachide">Arachides</option>
            <option value="mangue">Mangues</option>
            <option value="mix">Mixte</option>
          </select>
        </div>
      </div>
    </div>
  );
}
