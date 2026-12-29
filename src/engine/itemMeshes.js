import * as THREE from 'three';

// Shared geometries & materials for minimal memory footprint (4GB RAM & mobile friendly)
const GEO = {
  sackBody: new THREE.BoxGeometry(0.56, 0.34, 0.44),
  sackTop: new THREE.CylinderGeometry(0.18, 0.24, 0.14, 7),
  crateBox: new THREE.BoxGeometry(0.56, 0.26, 0.48),
  mango: new THREE.SphereGeometry(0.11, 8, 7),
  tray: new THREE.BoxGeometry(0.54, 0.1, 0.44),
  pulpMound: new THREE.CylinderGeometry(0.21, 0.25, 0.16, 8),
  jerrycan: new THREE.BoxGeometry(0.36, 0.46, 0.26),
  jerryHandle: new THREE.BoxGeometry(0.16, 0.08, 0.08),
  cap: new THREE.CylinderGeometry(0.055, 0.055, 0.07, 8),
  bottleBody: new THREE.CylinderGeometry(0.13, 0.14, 0.36, 9),
  bottleNeck: new THREE.CylinderGeometry(0.055, 0.11, 0.14, 8),
  labelBand: new THREE.BoxGeometry(0.37, 0.15, 0.27),
  bottleLabel: new THREE.CylinderGeometry(0.136, 0.136, 0.14, 9),
};

const MAT = {
  burlap: new THREE.MeshStandardMaterial({ color: 0xc89b5e, roughness: 0.9 }),
  burlapTie: new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }),
  woodCrate: new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }),
  mangoFruit: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }),
  mangoHighlight: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  stainless: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 }),
  peanutPaste: new THREE.MeshStandardMaterial({ color: 0xd99b38, roughness: 0.55 }),
  mangoPulp: new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.35 }),
  oilGold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.08 }),
  juiceYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.05 }),
  redCap: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
  greenCap: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
  labelWhite: new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.5 }),
};

/**
 * Builds a lightweight 3D mesh group for a product at a specific stage:
 * stage 0 = raw, 1 = pulp/paste, 2 = extracted, 3 = packaged finished product.
 */
export function createProductMesh(productId, stage) {
  const group = new THREE.Group();

  if (stage === 0) {
    if (productId === 'arachide') {
      // Burlap sack of peanuts
      const body = new THREE.Mesh(GEO.sackBody, MAT.burlap);
      body.position.y = 0.17;
      body.castShadow = true;
      group.add(body);

      const top = new THREE.Mesh(GEO.sackTop, MAT.burlapTie);
      top.position.y = 0.38;
      group.add(top);
    } else {
      // Wooden crate of bright mangoes
      const crate = new THREE.Mesh(GEO.crateBox, MAT.woodCrate);
      crate.position.y = 0.13;
      crate.castShadow = true;
      group.add(crate);

      const positions = [
        [-0.14, 0.29, -0.06],
        [0.14, 0.29, -0.05],
        [0, 0.31, 0.1],
      ];
      positions.forEach(([x, y, z], idx) => {
        const fruit = new THREE.Mesh(GEO.mango, idx === 2 ? MAT.mangoHighlight : MAT.mangoFruit);
        fruit.scale.set(1.15, 0.9, 0.95);
        fruit.position.set(x, y, z);
        fruit.castShadow = true;
        group.add(fruit);
      });
    }
    return group;
  }

  if (stage === 1) {
    // Crushed paste / pulp in stainless tray
    const tray = new THREE.Mesh(GEO.tray, MAT.stainless);
    tray.position.y = 0.05;
    tray.castShadow = true;
    group.add(tray);

    const mound = new THREE.Mesh(
      GEO.pulpMound,
      productId === 'arachide' ? MAT.peanutPaste : MAT.mangoPulp
    );
    mound.position.y = 0.16;
    mound.castShadow = true;
    group.add(mound);
    return group;
  }

  if (productId === 'arachide') {
    // Stage 2 & 3: Bidon d'Huile d'Arachide
    const can = new THREE.Mesh(GEO.jerrycan, MAT.oilGold);
    can.position.y = 0.23;
    can.castShadow = true;
    group.add(can);

    const handle = new THREE.Mesh(GEO.jerryHandle, MAT.oilGold);
    handle.position.set(-0.07, 0.49, 0);
    group.add(handle);

    if (stage >= 3) {
      const cap = new THREE.Mesh(GEO.cap, MAT.redCap);
      cap.position.set(0.1, 0.49, 0);
      group.add(cap);

      const label = new THREE.Mesh(GEO.labelBand, MAT.labelWhite);
      label.position.y = 0.23;
      group.add(label);
    }
    return group;
  } else {
    // Stage 2 & 3: Bouteille de Jus de Mangue
    const body = new THREE.Mesh(GEO.bottleBody, MAT.juiceYellow);
    body.position.y = 0.18;
    body.castShadow = true;
    group.add(body);

    const neck = new THREE.Mesh(GEO.bottleNeck, MAT.juiceYellow);
    neck.position.y = 0.41;
    group.add(neck);

    if (stage >= 3) {
      const cap = new THREE.Mesh(GEO.cap, MAT.greenCap);
      cap.position.y = 0.51;
      group.add(cap);

      const label = new THREE.Mesh(GEO.bottleLabel, MAT.labelWhite);
      label.position.y = 0.19;
      group.add(label);
    }
    return group;
  }
}
