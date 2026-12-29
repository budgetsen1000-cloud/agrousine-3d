import React from 'react';
import { X, Box, CheckCircle2, Cpu } from 'lucide-react';
import { MACHINES, MACHINE_ORDER } from '../game/config.js';

export function ModelStatusModal({ open, modelSources, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-stone-950 border border-stone-700/80 p-5 shadow-2xl text-stone-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/30">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">Architecture 3D Hybride</h2>
              <p className="text-xs text-stone-400">Chargeur .glb automatique + Low-Poly animé</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-stone-300">
          Déposez vos modèles <code className="text-sky-300 font-semibold">.glb</code> dans{' '}
          <code className="text-amber-300">public/models/</code> :{' '}
          <code className="text-stone-200">modelLoader.js</code> les détecte, les centre et les
          redimensionne automatiquement. En leur absence, un modèle Low-Poly léger et animé est
          généré instantanément.
        </p>

        <div className="mt-4 space-y-2">
          {MACHINE_ORDER.map((id) => {
            const spec = MACHINES[id];
            const isGlb = modelSources[id] === 'glb';
            return (
              <div
                key={id}
                className="flex items-center justify-between rounded-xl bg-stone-900/90 border border-stone-800 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-stone-100">{spec.name}</div>
                  <div className="text-[11px] font-mono text-stone-400">
                    public/models/{id}.glb
                  </div>
                </div>
                <span
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    isGlb
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                  }`}
                >
                  {isGlb ? <CheckCircle2 className="h-3 w-3" /> : <Cpu className="h-3 w-3" />}
                  {isGlb ? 'GLB chargé' : 'Low-Poly Auto'}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-stone-800 hover:bg-stone-700 py-2 text-xs font-bold text-stone-100 transition cursor-pointer"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}
