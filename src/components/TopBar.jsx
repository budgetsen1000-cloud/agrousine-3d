import React from 'react';
import {
  Camera,
  Coins,
  Zap,
  Volume2,
  VolumeX,
  FastForward,
  Box,
  RotateCcw,
  Factory,
  Droplets,
  Citrus,
} from 'lucide-react';
import { formatFCFA } from '../game/config.js';

export function TopBar({
  money,
  power,
  soldArachide,
  soldMangue,
  simSpeed,
  soundEnabled,
  onResetCamera,
  onToggleSpeed,
  onToggleSound,
  onOpenModels,
  onResetSave,
}) {
  const powerColor = power.overloaded
    ? 'text-red-400 border-red-500/40 bg-red-950/60'
    : power.nearLimit
    ? 'text-amber-300 border-amber-500/40 bg-amber-950/50'
    : 'text-emerald-300 border-emerald-500/30 bg-stone-900/80';

  return (
    <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 p-3 sm:p-4 flex flex-wrap items-start justify-between gap-2.5">
      {/* Brand + Core KPIs */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2.5 rounded-2xl bg-stone-950/82 backdrop-blur-md border border-stone-700/60 px-3.5 py-2 shadow-lg">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-inner">
            <Factory className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-stone-50">
              AgroUsine 3D
            </h1>
            <p className="text-[11px] text-stone-400 hidden sm:block">
              Transformation Agricole
            </p>
          </div>
        </div>

        {/* Treasury */}
        <div
          id="hud-money"
          className="flex items-center gap-2 rounded-2xl bg-stone-950/82 backdrop-blur-md border border-amber-500/35 px-3.5 py-2 shadow-lg"
        >
          <Coins className="h-4 w-4 text-amber-400 shrink-0" />
          <span className="font-display text-sm sm:text-base font-bold text-amber-300 tabular-nums">
            {formatFCFA(money)}
          </span>
        </div>

        {/* Power Gauge */}
        <div
          id="hud-power"
          className={`flex items-center gap-1.5 rounded-2xl backdrop-blur-md border px-3 py-2 shadow-lg text-xs sm:text-sm font-semibold tabular-nums transition-colors ${powerColor}`}
          title={
            power.overloaded
              ? 'Surcharge électrique ! Améliorez le Générateur.'
              : 'Puissance électrique utilisée / disponible'
          }
        >
          <Zap className="h-4 w-4 shrink-0" />
          <span>
            {power.demand}/{power.capacity} kW
          </span>
          {power.overloaded && (
            <span className="ml-1 rounded-md bg-red-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-200">
              Surcharge
            </span>
          )}
        </div>

        {/* Production Counters */}
        <div className="hidden md:flex items-center gap-3 rounded-2xl bg-stone-950/78 backdrop-blur-md border border-stone-700/60 px-3.5 py-2 shadow-lg text-xs font-medium text-stone-200">
          <span className="flex items-center gap-1.5" title="Bidons d'huile d'arachide vendus">
            <Droplets className="h-3.5 w-3.5 text-amber-400" />
            <strong className="tabular-nums">{soldArachide}</strong>
            <span className="text-stone-400">Huile</span>
          </span>
          <span className="h-3.5 w-px bg-stone-700" />
          <span className="flex items-center gap-1.5" title="Bouteilles de jus de mangue vendues">
            <Citrus className="h-3.5 w-3.5 text-orange-400" />
            <strong className="tabular-nums">{soldMangue}</strong>
            <span className="text-stone-400">Jus</span>
          </span>
        </div>
      </div>

      {/* Camera & Utility Controls */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          id="btn-reset-camera"
          type="button"
          onClick={onResetCamera}
          className="flex items-center gap-1.5 rounded-xl bg-stone-950/82 hover:bg-stone-800/90 active:scale-95 backdrop-blur-md border border-stone-700/60 px-3 py-2 text-xs font-semibold text-stone-200 shadow-lg transition cursor-pointer"
          title="Réinitialiser la vue 3D"
        >
          <Camera className="h-4 w-4 text-emerald-400" />
          <span className="hidden sm:inline">Vue</span>
        </button>

        <button
          id="btn-sim-speed"
          type="button"
          onClick={onToggleSpeed}
          className={`flex items-center gap-1 rounded-xl backdrop-blur-md border px-3 py-2 text-xs font-bold shadow-lg transition active:scale-95 cursor-pointer ${
            simSpeed > 1
              ? 'bg-emerald-600/90 border-emerald-400/50 text-white'
              : 'bg-stone-950/82 hover:bg-stone-800/90 border-stone-700/60 text-stone-200'
          }`}
          title="Changer la vitesse de simulation"
        >
          <FastForward className="h-4 w-4" />
          <span>{simSpeed}x</span>
        </button>

        <button
          id="btn-toggle-sound"
          type="button"
          onClick={onToggleSound}
          className="flex items-center justify-center rounded-xl bg-stone-950/82 hover:bg-stone-800/90 active:scale-95 backdrop-blur-md border border-stone-700/60 p-2 text-stone-200 shadow-lg transition cursor-pointer"
          title={soundEnabled ? 'Couper le son' : 'Activer le son'}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-stone-500" />}
        </button>

        <button
          id="btn-models-info"
          type="button"
          onClick={onOpenModels}
          className="flex items-center gap-1.5 rounded-xl bg-stone-950/82 hover:bg-stone-800/90 active:scale-95 backdrop-blur-md border border-stone-700/60 px-3 py-2 text-xs font-semibold text-stone-200 shadow-lg transition cursor-pointer"
          title="Architecture 3D hybride (.glb / Low-Poly)"
        >
          <Box className="h-4 w-4 text-sky-400" />
          <span className="hidden sm:inline">3D .glb</span>
        </button>

        <button
          id="btn-reset-save"
          type="button"
          onClick={onResetSave}
          className="flex items-center justify-center rounded-xl bg-stone-950/82 hover:bg-red-950/80 hover:border-red-500/40 active:scale-95 backdrop-blur-md border border-stone-700/60 p-2 text-stone-400 hover:text-red-300 shadow-lg transition cursor-pointer"
          title="Réinitialiser la sauvegarde"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
