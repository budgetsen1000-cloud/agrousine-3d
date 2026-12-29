export const PRODUCTS = {
  arachide: {
    id: 'arachide',
    name: 'Arachides',
    shortName: 'Arachide',
    outputName: "Bidon d'Huile",
    buyPrice: 500,
    sellPrice: 1500,
    rawColor: 0xc89b5e,
    pulpColor: 0xd99b38,
    finishedColor: 0xf59e0b,
    accentColor: 0xdc2626,
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  },
  mangue: {
    id: 'mangue',
    name: 'Mangues',
    shortName: 'Mangue',
    outputName: 'Bouteille de Jus',
    buyPrice: 800,
    sellPrice: 2400,
    rawColor: 0xf97316,
    pulpColor: 0xfb923c,
    finishedColor: 0xfacc15,
    accentColor: 0x16a34a,
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  },
};

export const MACHINES = {
  convoyeur: {
    id: 'convoyeur',
    name: 'Tapis Roulant',
    role: 'Transport continu de la ligne',
    modelPath: './models/convoyeur.glb',
    maxLevel: 5,
    baseUpgradeCost: 1200,
    powerUsage: [6, 8, 10, 12, 14], // kW
    speedMultiplier: [1.0, 1.3, 1.65, 2.0, 2.45],
    position: [0, 0, 0],
    targetSize: [14.0, 1.15, 1.7],
    description: 'Achemine automatiquement les matières premières et produits semi-finis d’une machine à l’autre.',
  },
  broyeur: {
    id: 'broyeur',
    name: 'Broyeur',
    role: 'Broyage en pâte / pulpe',
    modelPath: './models/broyeur.glb',
    maxLevel: 5,
    baseUpgradeCost: 1500,
    powerUsage: [12, 15, 18, 22, 26],
    processDuration: [1.65, 1.3, 1.0, 0.78, 0.58], // seconds
    position: [-3.4, 0, 0],
    targetSize: [2.2, 2.6, 2.4],
    description: 'Transforme les sacs d’arachides en pâte et les caisses de mangues en pulpe fraîche.',
  },
  presse: {
    id: 'presse',
    name: 'Presse / Extracteur',
    role: 'Extraction huile & jus',
    modelPath: './models/presse.glb',
    maxLevel: 5,
    baseUpgradeCost: 2000,
    powerUsage: [16, 20, 24, 28, 32],
    processDuration: [1.9, 1.5, 1.18, 0.9, 0.65],
    yieldBonus: [1.0, 1.08, 1.18, 1.28, 1.4], // extra value multiplier
    position: [0.4, 0, 0],
    targetSize: [2.3, 3.1, 2.5],
    description: 'Extrait l’huile d’arachide et le jus de mangue par pression hydraulique à froid.',
  },
  emballage: {
    id: 'emballage',
    name: "Station d'Emballage",
    role: 'Conditionnement & vente',
    modelPath: './models/emballage.glb',
    maxLevel: 5,
    baseUpgradeCost: 1800,
    powerUsage: [10, 12, 15, 18, 22],
    processDuration: [1.4, 1.1, 0.85, 0.65, 0.48],
    valueBonus: [1.0, 1.08, 1.16, 1.26, 1.38],
    position: [4.2, 0, 0],
    targetSize: [2.3, 2.6, 2.4],
    description: 'Met en bidon ou en bouteille, scelle les bouchons et expédie directement vers les clients.',
  },
  generateur: {
    id: 'generateur',
    name: 'Générateur Électrique',
    role: 'Alimentation de toute l’usine',
    modelPath: './models/generateur.glb',
    maxLevel: 5,
    baseUpgradeCost: 1400,
    powerCapacity: [55, 75, 100, 130, 165], // kW supplied
    position: [-1.5, 0, -4.4],
    targetSize: [2.9, 2.1, 1.8],
    description: 'Fournit l’énergie électrique à la chaîne. Évitez la surcharge pour maintenir un rendement à 100 %.',
  },
};

export const MACHINE_ORDER = ['convoyeur', 'broyeur', 'presse', 'emballage', 'generateur'];

export const INITIAL_STATE = {
  money: 3000,
  totalRevenue: 0,
  totalSpent: 0,
  soldArachide: 0,
  soldMangue: 0,
  levels: {
    convoyeur: 1,
    broyeur: 1,
    presse: 1,
    emballage: 1,
    generateur: 1,
  },
  autoSupply: {
    enabled: false,
    product: 'arachide', // 'arachide' | 'mangue' | 'mix'
  },
};

export const STORAGE_KEY = 'agrousine_3d_save_v1';

export function getUpgradeCost(machineId, currentLevel) {
  const spec = MACHINES[machineId];
  if (!spec || currentLevel >= spec.maxLevel) return null;
  return Math.round(spec.baseUpgradeCost * Math.pow(1.72, currentLevel - 1) / 50) * 50;
}

export function getPowerStats(levels) {
  const demand =
    MACHINES.convoyeur.powerUsage[levels.convoyeur - 1] +
    MACHINES.broyeur.powerUsage[levels.broyeur - 1] +
    MACHINES.presse.powerUsage[levels.presse - 1] +
    MACHINES.emballage.powerUsage[levels.emballage - 1];
  const capacity = MACHINES.generateur.powerCapacity[levels.generateur - 1];
  const ratio = capacity >= demand ? 1 : Math.max(0.45, capacity / demand);
  const overloaded = demand > capacity;
  const nearLimit = !overloaded && demand / capacity >= 0.85;
  return { demand, capacity, ratio, overloaded, nearLimit };
}

export function getEffectiveSellPrice(productId, levels) {
  const product = PRODUCTS[productId];
  const pressBonus = MACHINES.presse.yieldBonus[levels.presse - 1];
  const packBonus = MACHINES.emballage.valueBonus[levels.emballage - 1];
  return Math.round((product.sellPrice * pressBonus * packBonus) / 25) * 25;
}

export function formatFCFA(amount) {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}
