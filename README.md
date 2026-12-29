# AgroUsine 3D

Simulateur 3D fluide et moderne d'usine de transformation agricole dans le navigateur (**React + Vite + Tailwind CSS + Three.js**).

Transformez des **Arachides** (500 FCFA) en **Bidons d'Huile d'Arachide** (1 500 FCFA+) et des **Mangues** (800 FCFA) en **Bouteilles de Jus de Mangue** (2 400 FCFA+) le long d'une chaîne industrielle complète.

## Architecture 3D Hybride (`.glb` + Low-Poly animé)

Le module [`src/engine/modelLoader.js`](src/engine/modelLoader.js) détecte automatiquement les modèles `.glb` déposés dans `public/models/` :

- `public/models/convoyeur.glb`
- `public/models/broyeur.glb`
- `public/models/presse.glb`
- `public/models/emballage.glb`
- `public/models/generateur.glb`

Si un fichier `.glb` est présent, il est chargé via `GLTFLoader`, centré et redimensionné automatiquement. S'il est absent, un **modèle 3D Low-Poly animé** est généré instantanément (rouleaux rotatifs, piston hydraulique, tapis défilant, ventilateur, voyants LED vert/orange/rouge).

## Optimisations performances

- `devicePixelRatio` plafonné à `1.5` (fluide sur PC 4 Go RAM & mobile)
- Géométries et matériaux partagés
- Éclairage léger (`AmbientLight` + `DirectionalLight`)
- Caméra orbitale fluide (`OrbitControls`) avec réinitialisation de vue

## Lancer en local

```bash
npm install
npm run dev
```

## Build production

```bash
npm run build
```
