import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FactoryScene } from './engine/FactoryScene.js';
import {
  INITIAL_STATE,
  MACHINES,
  PRODUCTS,
  STORAGE_KEY,
  formatFCFA,
  getEffectiveSellPrice,
  getPowerStats,
  getUpgradeCost,
} from './game/config.js';
import { soundEngine } from './game/sound.js';
import { TopBar } from './components/TopBar.jsx';
import { ControlDock } from './components/ControlDock.jsx';
import { MachinePanel } from './components/MachinePanel.jsx';
import { ModelStatusModal } from './components/ModelStatusModal.jsx';

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_STATE,
      ...parsed,
      levels: { ...INITIAL_STATE.levels, ...(parsed.levels || {}) },
      autoSupply: { ...INITIAL_STATE.autoSupply, ...(parsed.autoSupply || {}) },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export default function App() {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const mixToggleRef = useRef(false);
  const popupIdRef = useRef(1);

  const [game, setGame] = useState(loadSavedState);
  const gameRef = useRef(game);
  gameRef.current = game;

  const [simSpeed, setSimSpeed] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [modelSources, setModelSources] = useState({});
  const [modelsModalOpen, setModelsModalOpen] = useState(false);
  const [popups, setPopups] = useState([]);
  const [toast, setToast] = useState(null);

  const power = useMemo(() => getPowerStats(game.levels), [game.levels]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist game state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch {
      // Ignore storage quota errors
    }
  }, [game]);

  // Mount Three.js FactoryScene once
  useEffect(() => {
    if (!containerRef.current) return;

    const factory = new FactoryScene(containerRef.current, {
      onSelectMachine: (id) => setSelectedMachineId(id),
      onModelsReady: (sources) => setModelSources(sources),
      onProductSold: (productId, screenPos) => {
        const currentLevels = gameRef.current.levels;
        const revenue = getEffectiveSellPrice(productId, currentLevels);
        const product = PRODUCTS[productId];

        soundEngine.playSell();

        setGame((prev) => ({
          ...prev,
          money: prev.money + revenue,
          totalRevenue: prev.totalRevenue + revenue,
          soldArachide: prev.soldArachide + (productId === 'arachide' ? 1 : 0),
          soldMangue: prev.soldMangue + (productId === 'mangue' ? 1 : 0),
        }));

        const id = popupIdRef.current++;
        setPopups((prev) => [
          ...prev.slice(-8),
          {
            id,
            x: Math.min(Math.max(screenPos.x, 80), window.innerWidth - 80),
            y: Math.min(Math.max(screenPos.y, 90), window.innerHeight - 140),
            label: `+${formatFCFA(revenue)}`,
            sublabel: product.outputName,
          },
        ]);
        setTimeout(() => {
          setPopups((prev) => prev.filter((p) => p.id !== id));
        }, 1400);
      },
    });

    sceneRef.current = factory;
    factory.updateConfig({ levels: gameRef.current.levels, simSpeed: 1 });

    // Launch a complimentary starter batch so the factory line is immediately alive
    const starterTimer = setTimeout(() => {
      factory.spawnProduct('arachide');
    }, 650);

    return () => {
      clearTimeout(starterTimer);
      factory.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync levels & simulation speed into Three.js engine
  useEffect(() => {
    sceneRef.current?.updateConfig({ levels: game.levels, simSpeed });
  }, [game.levels, simSpeed]);

  const handleBuyProduct = useCallback(
    (productId, silent = false) => {
      const prod = PRODUCTS[productId];
      if (!prod || !sceneRef.current) return false;

      if (gameRef.current.money < prod.buyPrice) {
        if (!silent) {
          soundEngine.playError();
          showToast(`Fonds insuffisants (${formatFCFA(prod.buyPrice)} requis)`, 'warn');
        }
        return false;
      }

      const spawned = sceneRef.current.spawnProduct(productId);
      if (!spawned) {
        if (!silent) {
          showToast("Zone d'entrée saturée — patientez un instant.", 'warn');
        }
        return false;
      }

      if (!silent) soundEngine.playBuy();
      setGame((prev) => ({
        ...prev,
        money: prev.money - prod.buyPrice,
        totalSpent: prev.totalSpent + prod.buyPrice,
      }));
      return true;
    },
    [showToast]
  );

  // Auto-supply loop
  useEffect(() => {
    if (!game.autoSupply.enabled) return;
    const interval = setInterval(() => {
      const scene = sceneRef.current;
      if (!scene || scene.getActiveItemCount() >= 8) return;
      let target = gameRef.current.autoSupply.product;
      if (target === 'mix') {
        mixToggleRef.current = !mixToggleRef.current;
        target = mixToggleRef.current ? 'arachide' : 'mangue';
      }
      handleBuyProduct(target, true);
    }, Math.round(1350 / simSpeed));

    return () => clearInterval(interval);
  }, [game.autoSupply.enabled, game.autoSupply.product, simSpeed, handleBuyProduct]);

  // Keyboard shortcuts (1: Arachide, 2: Mangue, R: Reset Camera)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === '1') handleBuyProduct('arachide');
      else if (e.key === '2') handleBuyProduct('mangue');
      else if (e.key.toLowerCase() === 'r') sceneRef.current?.resetCamera();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBuyProduct]);

  const handleSelectMachine = useCallback((id) => {
    setSelectedMachineId(id);
    sceneRef.current?.selectMachine(id);
  }, []);

  const handleUpgradeMachine = useCallback(
    (machineId) => {
      const currentLevel = gameRef.current.levels[machineId];
      const cost = getUpgradeCost(machineId, currentLevel);
      if (cost === null) return;
      if (gameRef.current.money < cost) {
        soundEngine.playError();
        showToast(`Il manque ${formatFCFA(cost - gameRef.current.money)}`, 'warn');
        return;
      }

      soundEngine.playUpgrade();
      setGame((prev) => ({
        ...prev,
        money: prev.money - cost,
        totalSpent: prev.totalSpent + cost,
        levels: {
          ...prev.levels,
          [machineId]: prev.levels[machineId] + 1,
        },
      }));
      showToast(`${MACHINES[machineId].name} amélioré au niveau ${currentLevel + 1} !`, 'success');
    },
    [showToast]
  );

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.enabled = next;
      return next;
    });
  }, []);

  const handleToggleSpeed = useCallback(() => {
    setSimSpeed((prev) => (prev === 1 ? 2 : 1));
  }, []);

  const handleResetSave = useCallback(() => {
    if (!window.confirm('Réinitialiser votre usine et repartir à 3 000 FCFA ?')) return;
    localStorage.removeItem(STORAGE_KEY);
    setGame(INITIAL_STATE);
    setSelectedMachineId(null);
    sceneRef.current?.selectMachine(null);
    showToast('Nouvelle partie démarrée !', 'info');
  }, [showToast]);

  return (
    <main className="relative h-full w-full overflow-hidden">
      {/* Full-screen Three.js Canvas */}
      <div
        ref={containerRef}
        id="factory-canvas-container"
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Top HUD */}
      <TopBar
        money={game.money}
        power={power}
        soldArachide={game.soldArachide}
        soldMangue={game.soldMangue}
        simSpeed={simSpeed}
        soundEnabled={soundEnabled}
        onResetCamera={() => sceneRef.current?.resetCamera()}
        onToggleSpeed={handleToggleSpeed}
        onToggleSound={handleToggleSound}
        onOpenModels={() => setModelsModalOpen(true)}
        onResetSave={handleResetSave}
      />

      {/* Selected Machine Inspector & Upgrade Panel */}
      <MachinePanel
        machineId={selectedMachineId}
        levels={game.levels}
        money={game.money}
        modelSources={modelSources}
        onUpgrade={handleUpgradeMachine}
        onClose={() => handleSelectMachine(null)}
      />

      {/* Bottom Action & Machine Dock */}
      <ControlDock
        money={game.money}
        levels={game.levels}
        selectedMachineId={selectedMachineId}
        autoSupply={game.autoSupply}
        onBuyProduct={handleBuyProduct}
        onSelectMachine={handleSelectMachine}
        onToggleAutoSupply={() =>
          setGame((prev) => ({
            ...prev,
            autoSupply: { ...prev.autoSupply, enabled: !prev.autoSupply.enabled },
          }))
        }
        onChangeAutoProduct={(product) =>
          setGame((prev) => ({
            ...prev,
            autoSupply: { ...prev.autoSupply, product },
          }))
        }
      />

      {/* Floating 3D-projected Sale Profit Popups */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {popups.map((p) => (
          <div
            key={p.id}
            style={{ left: p.x, top: p.y }}
            className="animate-float-profit absolute flex flex-col items-center whitespace-nowrap"
          >
            <span className="rounded-full bg-emerald-600/95 px-2.5 py-0.5 font-display text-xs sm:text-sm font-extrabold text-white shadow-lg border border-emerald-300/50">
              {p.label}
            </span>
            <span className="mt-0.5 text-[10px] font-bold text-stone-900 bg-white/85 px-1.5 rounded">
              {p.sublabel}
            </span>
          </div>
        ))}
      </div>

      {/* Transient Toast Banner */}
      {toast && (
        <div
          key={toast.id}
          className={`pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-30 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold shadow-xl backdrop-blur-md border ${
            toast.tone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              : toast.tone === 'warn'
              ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
              : 'bg-stone-950/90 border-stone-700 text-stone-100'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Hybrid 3D Models Status Modal */}
      <ModelStatusModal
        open={modelsModalOpen}
        modelSources={modelSources}
        onClose={() => setModelsModalOpen(false)}
      />
    </main>
  );
}
