import React from 'react';
import { X, ArrowUpCircle, Zap, Gauge, Box, CheckCircle2 } from 'lucide-react';
import { MACHINES, formatFCFA, getUpgradeCost } from '../game/config.js';

export function MachinePanel({
  machineId,
  levels,
  money,
  modelSources,
  onUpgrade,
  onClose,
}) {
  if (!machineId || !MACHINES[machineId]) return null;

  const spec = MACHINES[machineId];
  const level = levels[machineId];
  const upgradeCost = getUpgradeCost(machineId, level);
  const isMax = level >= spec.maxLevel;
  const canAfford = upgradeCost !== null && money >= upgradeCost;
  const source = modelSources[machineId] || 'procedural';

  const currentPower =
    machineId === 'generateur'
      ? `+${spec.powerCapacity[level - 1]} kW`
      : `-${spec.powerUsage[level - 1]} kW`;

  const nextPower =
    !isMax &&
    (machineId === 'generateur'
      ? `+${spec.powerCapacity[level]} kW`
      : `-${spec.powerUsage[level]} kW`);

  let statLabel = 'Performance';
  let currentStat = '';
  let nextStat = '';

  if (machineId === 'convoyeur') {
    statLabel = 'Vitesse du tapis';
    currentStat = `${spec.speedMultiplier[level - 1].toFixed(2)}x`;
    if (!isMax) nextStat = `${spec.speedMultiplier[level].toFixed(2)}x`;
  } else if (machineId === 'generateur') {
    statLabel = 'Capacité électrique';
    currentStat = `${spec.powerCapacity[level - 1]} kW`;
    if (!isMax) nextStat = `${spec.powerCapacity[level]} kW`;
  } else {
    statLabel = 'Temps de traitement';
    currentStat = `${spec.processDuration[level - 1].toFixed(2)} s`;
    if (!isMax) nextStat = `${spec.processDuration[level].toFixed(2)} s`;
  }

  let bonusText = null;
  if (machineId === 'presse') {
    const pct = Math.round((spec.yieldBonus[level - 1] - 1) * 100);
    const nextPct = !isMax ? Math.round((spec.yieldBonus[level] - 1) * 100) : null;
    bonusText = `Bonus rendement : +${pct}%${nextPct !== null ? ` → +${nextPct}%` : ''}`;
  } else if (machineId === 'emballage') {
    const pct = Math.round((spec.valueBonus[level - 1] - 1) * 100);
    const nextPct = !isMax ? Math.round((spec.valueBonus[level] - 1) * 100) : null;
    bonusText = `Bonus prix vente : +${pct}%${nextPct !== null ? ` → +${nextPct}%` : ''}`;
  }

  return (
    <aside
      id="machine-panel"
      className="pointer-events-auto fixed right-3 sm:right-4 top-20 sm:top-20 z-30 w-[calc(100vw-1.5rem)] max-w-xs rounded-2xl bg-stone-950/90 backdrop-blur-lg border border-stone-700/70 p-4 shadow-2xl text-stone-100"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-stone-50">{spec.name}</h2>
            <span className="rounded-lg bg-emerald-500/20 border border-emerald-500/35 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
              Nv. {level}/{spec.maxLevel}
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">{spec.role}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-stone-100 transition cursor-pointer"
          aria-label="Fermer le panneau"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-stone-300">{spec.description}</p>

      {/* Metrics */}
      <div className="mt-3 space-y-2 rounded-xl bg-stone-900/80 border border-stone-800 p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-stone-400">
            <Gauge className="h-3.5 w-3.5 text-emerald-400" />
            {statLabel}
          </span>
          <span className="font-semibold text-stone-100 tabular-nums">
            {currentStat}
            {nextStat && <span className="text-emerald-400"> → {nextStat}</span>}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-stone-400">
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            Énergie
          </span>
          <span className="font-semibold text-stone-100 tabular-nums">
            {currentPower}
            {nextPower && <span className="text-amber-300"> → {nextPower}</span>}
          </span>
        </div>

        {bonusText && (
          <div className="pt-1 border-t border-stone-800 text-[11px] font-medium text-amber-300">
            {bonusText}
          </div>
        )}

        <div className="pt-1 border-t border-stone-800 flex items-center justify-between text-[11px] text-stone-400">
          <span className="flex items-center gap-1">
            <Box className="h-3 w-3 text-sky-400" />
            Modèle 3D
          </span>
          <span className="font-semibold text-sky-300">
            {source === 'glb' ? 'Fichier .glb' : 'Low-Poly Auto'}
          </span>
        </div>
      </div>

      {/* Upgrade Action */}
      <div className="mt-3.5">
        {isMax ? (
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/35 py-2.5 text-xs font-bold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Niveau maximum atteint
          </div>
        ) : (
          <button
            id="btn-upgrade-machine"
            type="button"
            onClick={() => onUpgrade(machineId)}
            disabled={!canAfford}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-800 disabled:text-stone-500 py-2.5 px-3 text-xs sm:text-sm font-bold text-white transition active:scale-95 cursor-pointer disabled:cursor-not-allowed shadow-lg"
          >
            <ArrowUpCircle className="h-4 w-4" />
            <span>Améliorer · {formatFCFA(upgradeCost)}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
