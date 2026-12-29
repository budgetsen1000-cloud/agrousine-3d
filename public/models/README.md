# Modèles 3D personnalisés (.glb)

Placez vos modèles `.glb` (glTF binaire) ici pour remplacer automatiquement les modèles Low-Poly procéduraux générés par `src/engine/modelLoader.js` :

- `convoyeur.glb` — Tapis roulant / Convoyeur
- `broyeur.glb` — Broyeur industriel
- `presse.glb` — Presse / Extracteur hydraulique
- `emballage.glb` — Station d'emballage & conditionnement
- `generateur.glb` — Générateur électrique

Au chargement, `modelLoader.js` vérifie automatiquement l'existence de chaque fichier `.glb`. S'il est présent, il est chargé, centré et redimensionné aux dimensions cibles de la machine. S'il est absent, un modèle Low-Poly léger et animé est généré automatiquement.
