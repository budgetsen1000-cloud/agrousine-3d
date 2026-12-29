import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MACHINES } from '../game/config.js';

const gltfLoader = new GLTFLoader();

const LED_COLORS = {
  ok: 0x22c55e,      // Vert
  busy: 0xf59e0b,    // Orange
  warning: 0xf97316, // Orange vif
  error: 0xef4444,   // Rouge
};

// Shared lightweight materials for low-poly procedural machines (saves RAM & draw-state switches)
const MAT = {
  steelDark: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.55 }),
  steelMid: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.6 }),
  steelLight: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.65 }),
  beltRubber: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.08 }),
  beltSlat: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.2 }),
  broyeurBody: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.3 }),
  presseBody: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.35 }),
  emballageBody: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.3 }),
  generateurBody: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.3 }),
  hazardYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.15 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xc26d38, roughness: 0.35, metalness: 0.7 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
  }),
};

/**
 * Creates a small industrial status LED beacon (green / orange / red).
 */
function createStatusBeacon(x, y, z) {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 8), MAT.steelDark);
  post.position.y = 0.12;
  holder.add(post);

  const ledMat = new THREE.MeshStandardMaterial({
    color: LED_COLORS.ok,
    emissive: LED_COLORS.ok,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), ledMat);
  bulb.position.y = 0.28;
  holder.add(bulb);

  const setStatus = (status) => {
    const hex = LED_COLORS[status] ?? LED_COLORS.ok;
    ledMat.color.setHex(hex);
    ledMat.emissive.setHex(hex);
    ledMat.emissiveIntensity = status === 'error' ? 1.55 : status === 'busy' || status === 'warning' ? 1.3 : 1.05;
  };

  return { holder, setStatus, ledMat };
}

/**
 * Checks if a .glb asset actually exists (guards against Vite/SPA HTML fallbacks).
 */
async function checkGlbExists(url) {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    if (!response.ok) return false;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Auto-centers X/Z, rests bottom on y=0, aligns orientation, and scales a loaded GLB to targetSize.
 */
function normalizeLoadedGlb(root, machineId, targetSize) {
  const wrapper = new THREE.Group();
  const pivot = new THREE.Group();
  wrapper.add(pivot);

  // Tune shadows & PBR materials once on root so any modular clones share them
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const hasVertexColors = Boolean(obj.geometry?.attributes?.color);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const tuned = mats.map((origMat) => {
          const m = hasVertexColors && !origMat.map ? origMat.clone() : origMat;
          if (m.isMeshStandardMaterial) {
            if (hasVertexColors && !m.map) {
              m.vertexColors = true;
              m.metalness = 0.18;
              m.roughness = 0.48;
            }
            m.envMapIntensity = 0.9;
            m.needsUpdate = true;
          }
          return m;
        });
        obj.material = Array.isArray(obj.material) ? tuned : tuned[0];
      }
    }
  });

  // Measure raw bounds
  let box = new THREE.Box3().setFromObject(root);
  const rawSize = new THREE.Vector3();
  box.getSize(rawSize);

  // Align longest horizontal axis along X for conveyor and generator
  if ((machineId === 'convoyeur' || machineId === 'generateur') && rawSize.z > rawSize.x * 1.15) {
    root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
    box.getSize(rawSize);
  }

  const center = new THREE.Vector3();
  box.getCenter(center);

  if (machineId === 'convoyeur') {
    const scaleY = targetSize[1] / Math.max(rawSize.y, 0.001);
    const scaleZ = targetSize[2] / Math.max(rawSize.z, 0.001);
    const uniformYZ = Math.min(scaleY, scaleZ);
    const naturalSegLen = rawSize.x * uniformYZ;
    const segCount = Math.max(1, Math.round(targetSize[0] / Math.max(naturalSegLen, 0.5)));
    const segLen = targetSize[0] / segCount;
    const scaleX = segLen / Math.max(rawSize.x, 0.001);

    root.scale.set(scaleX, uniformYZ, uniformYZ);
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
    box.getCenter(center);
    root.position.set(-center.x, -box.min.y, -center.z);

    for (let i = 0; i < segCount; i++) {
      const seg = i === 0 ? root : root.clone(true);
      const offsetX = -targetSize[0] / 2 + segLen * (i + 0.5);
      const holder = new THREE.Group();
      holder.position.x = offsetX;
      holder.add(seg);
      pivot.add(holder);
    }
  } else {
    pivot.add(root);
    const scale = Math.min(
      targetSize[0] / Math.max(rawSize.x, 0.001),
      targetSize[1] / Math.max(rawSize.y, 0.001),
      targetSize[2] / Math.max(rawSize.z, 0.001)
    );
    root.scale.multiplyScalar(scale);
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
    box.getCenter(center);
    root.position.set(-center.x, -box.min.y, -center.z);
  }

  const finalBox = new THREE.Box3().setFromObject(pivot);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);

  return { wrapper, pivot, finalSize };
}

/* ============================================================================
   PROCEDURAL LOW-POLY ANIMATED FALLBACKS
   ============================================================================ */

function buildProceduralConvoyeur() {
  const group = new THREE.Group();
  const length = 13.8;
  const beltY = 0.85;

  // Main frame rails
  const railGeo = new THREE.BoxGeometry(length, 0.16, 0.1);
  const frontRail = new THREE.Mesh(railGeo, MAT.steelDark);
  frontRail.position.set(0, beltY - 0.05, 0.68);
  frontRail.castShadow = true;
  frontRail.receiveShadow = true;
  group.add(frontRail);

  const backRail = frontRail.clone();
  backRail.position.z = -0.68;
  group.add(backRail);

  // Side hazard trim stripes
  const trimGeo = new THREE.BoxGeometry(length - 0.2, 0.05, 0.03);
  const frontTrim = new THREE.Mesh(trimGeo, MAT.hazardYellow);
  frontTrim.position.set(0, beltY + 0.02, 0.74);
  group.add(frontTrim);

  // Support legs
  const legGeo = new THREE.BoxGeometry(0.14, beltY - 0.08, 0.14);
  const legXs = [-6.2, -3.1, 0, 3.1, 6.2];
  for (const x of legXs) {
    for (const z of [-0.62, 0.62]) {
      const leg = new THREE.Mesh(legGeo, MAT.steelMid);
      leg.position.set(x, (beltY - 0.08) / 2, z);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Belt surface
  const beltSurface = new THREE.Mesh(new THREE.BoxGeometry(length - 0.2, 0.1, 1.24), MAT.beltRubber);
  beltSurface.position.set(0, beltY, 0);
  beltSurface.receiveShadow = true;
  group.add(beltSurface);

  // Animated scrolling belt slats
  const slatCount = 22;
  const slatSpacing = (length - 0.6) / slatCount;
  const slats = [];
  const slatGeo = new THREE.BoxGeometry(0.08, 0.03, 1.18);
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(slatGeo, MAT.beltSlat);
    slat.position.set(-(length - 0.6) / 2 + i * slatSpacing, beltY + 0.06, 0);
    group.add(slat);
    slats.push(slat);
  }

  // Rotating end rollers
  const rollers = [];
  const rollerGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.32, 10);
  rollerGeo.rotateX(Math.PI / 2);
  for (const x of [-length / 2 + 0.05, length / 2 - 0.05]) {
    const roller = new THREE.Mesh(rollerGeo, MAT.steelLight);
    roller.position.set(x, beltY, 0);
    roller.castShadow = true;
    group.add(roller);
    rollers.push(roller);
  }

  const beacon = createStatusBeacon(-6.5, beltY + 0.05, 0.72);
  group.add(beacon.holder);

  const halfSpan = (length - 0.6) / 2;

  return {
    group,
    setStatus: beacon.setStatus,
    animate: (dt, { speed = 1, active = true }) => {
      if (!active) return;
      const move = dt * 1.85 * speed;
      for (const slat of slats) {
        slat.position.x += move;
        if (slat.position.x > halfSpan) {
          slat.position.x -= halfSpan * 2;
        }
      }
      for (const roller of rollers) {
        roller.rotation.z -= move * 5.2;
      }
    },
  };
}

function buildProceduralBroyeur() {
  const group = new THREE.Group();

  // Base pillars straddling the conveyor belt
  const pillarGeo = new THREE.BoxGeometry(1.7, 1.15, 0.42);
  const frontPillar = new THREE.Mesh(pillarGeo, MAT.steelDark);
  frontPillar.position.set(0, 0.575, 0.92);
  frontPillar.castShadow = true;
  frontPillar.receiveShadow = true;
  group.add(frontPillar);

  const backPillar = frontPillar.clone();
  backPillar.position.z = -0.92;
  group.add(backPillar);

  // Main upper crushing housing (leaves tunnel open for conveyor at y=0.85..1.55)
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.85, 2.2), MAT.broyeurBody);
  housing.position.set(0, 1.85, 0);
  housing.castShadow = true;
  housing.receiveShadow = true;
  group.add(housing);

  // Hopper funnel on top
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.42, 0.62, 6), MAT.steelLight);
  hopper.position.set(0, 2.55, 0);
  hopper.castShadow = true;
  group.add(hopper);

  // Counter-rotating toothed grinding rollers visible in the tunnel & side gear
  const rollerGroupA = new THREE.Group();
  const rollerGroupB = new THREE.Group();
  const coreGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.4, 8);
  coreGeo.rotateX(Math.PI / 2);

  const coreA = new THREE.Mesh(coreGeo, MAT.steelLight);
  const coreB = new THREE.Mesh(coreGeo, MAT.steelLight);
  rollerGroupA.add(coreA);
  rollerGroupB.add(coreB);

  const toothGeo = new THREE.BoxGeometry(0.1, 0.1, 1.32);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const tA = new THREE.Mesh(toothGeo, MAT.hazardYellow);
    tA.position.set(Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0);
    tA.rotation.z = angle;
    rollerGroupA.add(tA);

    const tB = new THREE.Mesh(toothGeo, MAT.hazardYellow);
    tB.position.set(Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0);
    tB.rotation.z = angle;
    rollerGroupB.add(tB);
  }

  rollerGroupA.position.set(-0.34, 1.46, 0);
  rollerGroupB.position.set(0.34, 1.46, 0);
  group.add(rollerGroupA, rollerGroupB);

  // Side external flywheel gear
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 10), MAT.copper);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0, 1.85, 1.16);
  group.add(wheel);

  const beacon = createStatusBeacon(0.75, 2.28, 0.85);
  group.add(beacon.holder);

  let phase = 0;

  return {
    group,
    setStatus: beacon.setStatus,
    animate: (dt, { active = false, speed = 1 }) => {
      const spin = active ? dt * 6.5 * speed : dt * 0.8;
      rollerGroupA.rotation.z -= spin;
      rollerGroupB.rotation.z += spin;
      wheel.rotation.y += spin * 0.8;
      if (active) {
        phase += dt * 32;
        housing.position.y = 1.85 + Math.sin(phase) * 0.025;
      } else {
        housing.position.y = 1.85;
      }
    },
  };
}

function buildProceduralPresse() {
  const group = new THREE.Group();

  // Four heavy vertical hydraulic columns
  const colGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.65, 8);
  for (const x of [-0.82, 0.82]) {
    for (const z of [-0.88, 0.88]) {
      const col = new THREE.Mesh(colGeo, MAT.steelDark);
      col.position.set(x, 1.325, z);
      col.castShadow = true;
      group.add(col);
    }
  }

  // Heavy top gantry head
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.56, 2.15), MAT.presseBody);
  head.position.set(0, 2.68, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);

  // Hydraulic cylinder housing on top
  const cylTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.65, 10), MAT.steelMid);
  cylTop.position.set(0, 3.25, 0);
  cylTop.castShadow = true;
  group.add(cylTop);

  // Reciprocating piston assembly
  const pistonGroup = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 10), MAT.steelLight);
  rod.position.y = 0.5;
  pistonGroup.add(rod);

  const pressPlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 1.15), MAT.hazardYellow);
  pressPlate.position.y = 0;
  pressPlate.castShadow = true;
  pistonGroup.add(pressPlate);

  pistonGroup.position.set(0, 1.95, 0);
  group.add(pistonGroup);

  // Side extraction tank with glass gauge
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.25, 10), MAT.steelMid);
  tank.position.set(0, 0.72, -1.35);
  tank.castShadow = true;
  group.add(tank);

  const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 10), MAT.glass);
  sightGlass.position.set(0, 1.55, -1.35);
  group.add(sightGlass);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 8), MAT.copper);
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0, 1.5, -0.9);
  group.add(pipe);

  const beacon = createStatusBeacon(0.82, 2.96, 0.85);
  group.add(beacon.holder);

  let phase = 0;

  return {
    group,
    setStatus: beacon.setStatus,
    animate: (dt, { active = false, speed = 1 }) => {
      if (active) {
        phase += dt * 5.2 * speed;
        // Downward hydraulic press stroke between y=1.35 and y=2.05
        pistonGroup.position.y = 1.7 + Math.sin(phase) * 0.34;
      } else {
        pistonGroup.position.y += (2.02 - pistonGroup.position.y) * Math.min(1, dt * 6);
      }
    },
  };
}

function buildProceduralEmballage() {
  const group = new THREE.Group();

  // Arch frame straddling the conveyor
  const sideGeo = new THREE.BoxGeometry(1.75, 2.15, 0.36);
  const frontSide = new THREE.Mesh(sideGeo, MAT.emballageBody);
  frontSide.position.set(0, 1.075, 0.94);
  frontSide.castShadow = true;
  frontSide.receiveShadow = true;
  group.add(frontSide);

  const backSide = frontSide.clone();
  backSide.position.z = -0.94;
  group.add(backSide);

  // Top bridge canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 2.25), MAT.steelDark);
  canopy.position.set(0, 2.22, 0);
  canopy.castShadow = true;
  group.add(canopy);

  // Transparent safety window panel on front
  const windowPane = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.06), MAT.glass);
  windowPane.position.set(0, 1.48, 0.96);
  group.add(windowPane);

  // Dual robotic sealing arms
  const armGeo = new THREE.BoxGeometry(0.18, 0.55, 0.24);
  const leftArm = new THREE.Mesh(armGeo, MAT.steelLight);
  leftArm.position.set(-0.42, 1.65, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, MAT.steelLight);
  rightArm.position.set(0.42, 1.65, 0);
  group.add(rightArm);

  // Label dispenser roll on top
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.38, 12), MAT.hazardYellow);
  roll.rotation.x = Math.PI / 2;
  roll.position.set(0, 2.7, 0);
  roll.castShadow = true;
  group.add(roll);

  const beacon = createStatusBeacon(0.75, 2.45, 0.85);
  group.add(beacon.holder);

  let phase = 0;

  return {
    group,
    setStatus: beacon.setStatus,
    animate: (dt, { active = false, speed = 1 }) => {
      if (active) {
        phase += dt * 7.2 * speed;
        const clamp = Math.sin(phase) * 0.16;
        leftArm.position.x = -0.38 + clamp;
        rightArm.position.x = 0.38 - clamp;
        roll.rotation.y += dt * 4.5 * speed;
      } else {
        leftArm.position.x += (-0.48 - leftArm.position.x) * Math.min(1, dt * 6);
        rightArm.position.x += (0.48 - rightArm.position.x) * Math.min(1, dt * 6);
      }
    },
  };
}

function buildProceduralGenerateur() {
  const group = new THREE.Group();

  // Heavy concrete skid base
  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.24, 1.75), MAT.steelDark);
  skid.position.set(0, 0.12, 0);
  skid.receiveShadow = true;
  skid.castShadow = true;
  group.add(skid);

  // Main yellow industrial enclosure
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.38, 1.45), MAT.generateurBody);
  body.position.set(0, 0.93, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark accent roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.16, 1.52), MAT.steelDark);
  roof.position.set(0, 1.68, 0);
  roof.castShadow = true;
  group.add(roof);

  // Exhaust chimney
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8), MAT.steelMid);
  exhaust.position.set(-0.85, 2.08, -0.35);
  exhaust.castShadow = true;
  group.add(exhaust);

  // Spinning cooling fan on right side
  const fanGroup = new THREE.Group();
  fanGroup.position.set(1.24, 0.96, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8), MAT.steelDark);
  hub.rotation.z = Math.PI / 2;
  fanGroup.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.05, 0.78, 0.14);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, MAT.steelLight);
    blade.rotation.x = (i / 3) * Math.PI;
    fanGroup.add(blade);
  }
  group.add(fanGroup);

  // Glowing power status bar on front face
  const barMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.9,
  });
  const powerBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.06), barMat);
  powerBar.position.set(0, 1.25, 0.73);
  group.add(powerBar);

  const beacon = createStatusBeacon(0.95, 1.76, 0.55);
  group.add(beacon.holder);

  let pulse = 0;

  return {
    group,
    setStatus: (status) => {
      beacon.setStatus(status);
      const hex = LED_COLORS[status] ?? LED_COLORS.ok;
      barMat.color.setHex(hex);
      barMat.emissive.setHex(hex);
    },
    animate: (dt, { speed = 1, overloaded = false }) => {
      fanGroup.rotation.x += dt * (overloaded ? 14 : 7.5) * speed;
      pulse += dt * (overloaded ? 18 : 6);
      body.position.y = 0.93 + Math.sin(pulse) * (overloaded ? 0.018 : 0.005);
    },
  };
}

const PROCEDURAL_BUILDERS = {
  convoyeur: buildProceduralConvoyeur,
  broyeur: buildProceduralBroyeur,
  presse: buildProceduralPresse,
  emballage: buildProceduralEmballage,
  generateur: buildProceduralGenerateur,
};

/**
 * Loads a machine 3D model from public/models/<id>.glb if present,
 * or falls back seamlessly to an animated Low-Poly Three.js procedural model.
 */
export async function loadMachineModel(machineId) {
  const spec = MACHINES[machineId];
  if (!spec) {
    throw new Error(`Unknown machine id: ${machineId}`);
  }

  const exists = await checkGlbExists(spec.modelPath);

  if (exists) {
    try {
      const gltf = await gltfLoader.loadAsync(spec.modelPath);
      const { wrapper, pivot, finalSize } = normalizeLoadedGlb(
        gltf.scene,
        machineId,
        spec.targetSize
      );
      const beacon = createStatusBeacon(
        machineId === 'convoyeur' ? -finalSize.x * 0.45 : finalSize.x * 0.36,
        finalSize.y + 0.04,
        finalSize.z * 0.36
      );
      wrapper.add(beacon.holder);

      const mixer = gltf.animations?.length ? new THREE.AnimationMixer(gltf.scene) : null;
      if (mixer) {
        gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
      }

      let phase = 0;
      wrapper.userData.machineId = machineId;
      return {
        machineId,
        group: wrapper,
        source: 'glb',
        setStatus: beacon.setStatus,
        animate: (dt, { active = false, speed = 1, overloaded = false }) => {
          if (mixer) mixer.update(dt * speed);
          if (machineId === 'generateur') {
            phase += dt * (overloaded ? 22 : 8) * speed;
            pivot.position.y = Math.sin(phase) * (overloaded ? 0.02 : 0.006);
          } else if (active && machineId !== 'convoyeur') {
            phase += dt * 16 * speed;
            const vib = machineId === 'broyeur' ? 0.022 : 0.015;
            pivot.position.y = Math.abs(Math.sin(phase)) * vib;
            pivot.scale.y = 1 + Math.sin(phase * 0.5) * 0.018;
          } else {
            pivot.position.y += (0 - pivot.position.y) * Math.min(1, dt * 8);
            pivot.scale.y += (1 - pivot.scale.y) * Math.min(1, dt * 8);
          }
        },
      };
    } catch (err) {
      console.warn(`[modelLoader] Échec chargement ${spec.modelPath}, fallback Low-Poly :`, err);
    }
  }

  const builder = PROCEDURAL_BUILDERS[machineId];
  const built = builder();
  built.group.userData.machineId = machineId;

  return {
    machineId,
    group: built.group,
    source: 'procedural',
    setStatus: built.setStatus,
    animate: built.animate,
  };
}
