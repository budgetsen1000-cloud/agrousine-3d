import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MACHINES, MACHINE_ORDER, PRODUCTS, getPowerStats } from '../game/config.js';
import { loadMachineModel } from './modelLoader.js';
import { createProductMesh } from './itemMeshes.js';

const BELT_Y = 0.91;
const SPAWN_X = -6.35;
const EXIT_X = 6.55;
const ITEM_MIN_GAP = 1.05;

const STATIONS = [
  { id: 'broyeur', x: MACHINES.broyeur.position[0], inputStage: 0, outputStage: 1 },
  { id: 'presse', x: MACHINES.presse.position[0], inputStage: 1, outputStage: 2 },
  { id: 'emballage', x: MACHINES.emballage.position[0], inputStage: 2, outputStage: 3 },
];

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.8, 9.6, 13.4);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0.9, -0.5);

export class FactoryScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.levels = {
      convoyeur: 1,
      broyeur: 1,
      presse: 1,
      emballage: 1,
      generateur: 1,
    };
    this.simSpeed = 1;
    this.selectedMachineId = null;

    this.machines = {};
    this.modelSources = {};
    this.items = [];
    this.particles = [];
    this.nextItemId = 1;
    this.disposed = false;
    this.cameraResetLerp = 0;

    // Shared particle geometry
    this.particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);

    this.initRenderer();
    this.initScene();
    this.initControls();
    this.initEnvironment();
    this.initSelectionRing();
    this.initEvents();
    this.loadAllMachines();

    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Explicitly capped at 1.5 for 4GB RAM PCs & mobile smoothness
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.container.appendChild(this.renderer.domElement);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdce7ef);
    this.scene.fog = new THREE.Fog(0xdce7ef, 26, 54);

    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 100);
    this.camera.position.copy(DEFAULT_CAMERA_POS);

    // Lightweight PBR environment lighting (RoomEnvironment baked once via PMREM)
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.72;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch (err) {
      console.warn('[FactoryScene] RoomEnvironment fallback:', err);
    }

    // Lightweight lighting: AmbientLight + DirectionalLight
    const ambient = new THREE.AmbientLight(0xfff7ed, 0.65);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    dirLight.position.set(10, 16, 11);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 42;
    const d = 12;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0008;
    this.scene.add(dirLight);
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_CAMERA_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2.15;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 26;
    this.controls.panSpeed = 0.7;
    this.controls.update();
  }

  initEnvironment() {
    const envGroup = new THREE.Group();

    // Warm outer Sahel/savanna ground
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0xc2b299, roughness: 0.96 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.14;
    outerGround.receiveShadow = true;
    envGroup.add(outerGround);

    // Main factory concrete slab
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(18.5, 0.28, 12.6),
      new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 })
    );
    slab.position.set(0, -0.14, -1.0);
    slab.receiveShadow = true;
    envGroup.add(slab);

    // Dark floor border trim
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(18.9, 0.14, 13.0),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 })
    );
    curb.position.set(0, -0.21, -1.0);
    curb.receiveShadow = true;
    envGroup.add(curb);

    // Painted floor lane under conveyor
    const lane = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 2.5),
      new THREE.MeshStandardMaterial({ color: 0xb8b5b0, roughness: 0.9 })
    );
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(0, 0.008, 0);
    lane.receiveShadow = true;
    envGroup.add(lane);

    // Input dock pad (left) & Shipping dock pad (right)
    const inputPad = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.06, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    inputPad.position.set(-7.15, 0.03, 0);
    inputPad.receiveShadow = true;
    envGroup.add(inputPad);

    const outputPad = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.06, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 })
    );
    outputPad.position.set(7.15, 0.03, 0);
    outputPad.receiveShadow = true;
    envGroup.add(outputPad);

    // Power cable conduit from Générateur to the main line
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 4.0), cableMat);
    cable.position.set(-1.5, 0.03, -2.3);
    envGroup.add(cable);

    // Open back industrial wall (low-poly diorama framing)
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(18.5, 3.6, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 })
    );
    backWall.position.set(0, 1.8, -7.2);
    backWall.receiveShadow = true;
    envGroup.add(backWall);

    // Terracotta accent stripe on back wall
    const wallStripe = new THREE.Mesh(
      new THREE.BoxGeometry(18.52, 0.42, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 })
    );
    wallStripe.position.set(0, 0.7, -7.2);
    envGroup.add(wallStripe);

    // Decorative low-poly storage silos in the back-right corner
    const siloMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.35 });
    const siloRoofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 });
    for (const sx of [5.4, 7.1]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.8, 12), siloMat);
      silo.position.set(sx, 1.4, -4.9);
      silo.castShadow = true;
      silo.receiveShadow = true;
      envGroup.add(silo);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.65, 12), siloRoofMat);
      cone.position.set(sx, 3.12, -4.9);
      cone.castShadow = true;
      envGroup.add(cone);
    }

    // Two low-poly trees outside the slab for agro-industrial warmth
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    for (const [tx, tz] of [[-11.2, -5.5], [11.4, -4.2], [-10.8, 4.2]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.4, 6), trunkMat);
      trunk.position.set(tx, 0.56, tz);
      trunk.castShadow = true;
      envGroup.add(trunk);

      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMat);
      crown.position.set(tx, 1.75, tz);
      crown.castShadow = true;
      envGroup.add(crown);
    }

    this.scene.add(envGroup);
  }

  initSelectionRing() {
    const ringGeo = new THREE.RingGeometry(1.15, 1.38, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.selectionRing.position.y = 0.04;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);
  }

  initEvents() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this.onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this.onPointerUp = (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drags

      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const targets = Object.values(this.machines).map((m) => m.group);
      const hits = this.raycaster.intersectObjects(targets, true);

      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && !obj.userData.machineId) {
          obj = obj.parent;
        }
        if (obj?.userData?.machineId) {
          this.selectMachine(obj.userData.machineId);
          this.callbacks.onSelectMachine?.(obj.userData.machineId);
          return;
        }
      }
      this.selectMachine(null);
      this.callbacks.onSelectMachine?.(null);
    };

    this.onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  async loadAllMachines() {
    const loaded = await Promise.all(
      MACHINE_ORDER.map(async (id) => {
        const machine = await loadMachineModel(id);
        return machine;
      })
    );
    if (this.disposed) return;

    for (const machine of loaded) {
      const [x, y, z] = MACHINES[machine.machineId].position;
      machine.group.position.set(x, y, z);
      this.scene.add(machine.group);
      this.machines[machine.machineId] = machine;
      this.modelSources[machine.machineId] = machine.source;
    }

    this.callbacks.onModelsReady?.({ ...this.modelSources });
  }

  selectMachine(machineId) {
    this.selectedMachineId = machineId;
    if (!machineId || !MACHINES[machineId]) {
      this.selectionRing.visible = false;
      return;
    }
    const [x, , z] = MACHINES[machineId].position;
    this.selectionRing.position.set(x, 0.04, z);
    const scale = machineId === 'convoyeur' ? 1.35 : machineId === 'generateur' ? 1.25 : 1.05;
    this.selectionRing.scale.set(scale, 1, scale);
    this.selectionRing.visible = true;
  }

  resetCamera() {
    this.cameraResetLerp = 1;
  }

  updateConfig({ levels, simSpeed }) {
    if (levels) this.levels = { ...levels };
    if (typeof simSpeed === 'number') this.simSpeed = simSpeed;
  }

  /**
   * Spawns a new raw material batch on the left side of the conveyor belt.
   * Returns false if the entry zone is currently too crowded.
   */
  spawnProduct(productId) {
    if (!PRODUCTS[productId]) return false;
    // Prevent overlapping at entry zone
    const blocked = this.items.some((item) => item.x < SPAWN_X + 0.95);
    if (blocked) return false;

    const mesh = createProductMesh(productId, 0);
    mesh.position.set(SPAWN_X, BELT_Y, 0);
    this.scene.add(mesh);

    this.items.push({
      id: this.nextItemId++,
      productId,
      stage: 0,
      x: SPAWN_X,
      processingStation: null,
      processTimer: 0,
      mesh,
    });

    this.emitParticles(SPAWN_X, BELT_Y + 0.35, 0, PRODUCTS[productId].rawColor, 4);
    return true;
  }

  getActiveItemCount() {
    return this.items.length;
  }

  emitParticles(x, y, z, colorHex, count = 6) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(this.particleGeo, mat);
      p.position.set(
        x + (Math.random() - 0.5) * 0.5,
        y + Math.random() * 0.3,
        z + (Math.random() - 0.5) * 0.4
      );
      this.scene.add(p);
      this.particles.push({
        mesh: p,
        mat,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1.4 + Math.random() * 1.8,
        vz: (Math.random() - 0.5) * 1.6,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: ((v.x + 1) / 2) * w,
      y: ((-v.y + 1) / 2) * h,
    };
  }

  replaceItemMesh(item, newStage) {
    this.scene.remove(item.mesh);
    const nextMesh = createProductMesh(item.productId, newStage);
    nextMesh.position.set(item.x, BELT_Y, 0);
    this.scene.add(nextMesh);
    item.mesh = nextMesh;
    item.stage = newStage;
  }

  stepSimulation(dt) {
    const power = getPowerStats(this.levels);
    const effectiveDt = dt * this.simSpeed;
    const beltSpeed = 1.85 * MACHINES.convoyeur.speedMultiplier[this.levels.convoyeur - 1] * power.ratio;

    const busyStations = { broyeur: false, presse: false, emballage: false };

    // Sort items front-to-back (highest x first) so queuing works cleanly
    this.items.sort((a, b) => b.x - a.x);

    const toRemove = [];

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];

      if (item.processingStation) {
        const st = STATIONS.find((s) => s.id === item.processingStation);
        busyStations[st.id] = true;
        item.processTimer -= effectiveDt * power.ratio;

        // Subtle processing shake/bounce
        item.mesh.position.y = BELT_Y + Math.abs(Math.sin(performance.now() * 0.018)) * 0.05;

        if (item.processTimer <= 0) {
          this.replaceItemMesh(item, st.outputStage);
          item.processingStation = null;

          const prod = PRODUCTS[item.productId];
          const burstColor =
            st.outputStage === 1
              ? prod.pulpColor
              : st.outputStage === 2
              ? prod.finishedColor
              : 0x22c55e;
          this.emitParticles(st.x, BELT_Y + 0.55, 0, burstColor, 6);
        }
        continue;
      }

      // Compute max forward position respecting the item ahead on the belt
      let maxX = EXIT_X + 0.5;
      if (i > 0) {
        maxX = Math.min(maxX, this.items[i - 1].x - ITEM_MIN_GAP);
      }

      const nextX = Math.min(maxX, item.x + beltSpeed * effectiveDt);

      // Check if we reached the next processing station for this item's current stage
      const nextStation = STATIONS.find((s) => s.inputStage === item.stage);
      if (nextStation && item.x <= nextStation.x && nextX >= nextStation.x) {
        item.x = nextStation.x;
        item.mesh.position.set(item.x, BELT_Y, 0);
        item.processingStation = nextStation.id;
        const lv = this.levels[nextStation.id] - 1;
        item.processTimer = MACHINES[nextStation.id].processDuration[lv];
        busyStations[nextStation.id] = true;
      } else {
        item.x = nextX;
        item.mesh.position.set(item.x, BELT_Y, 0);
      }

      // Sold at shipping dock!
      if (item.x >= EXIT_X) {
        const screenPos = this.projectToScreen(new THREE.Vector3(EXIT_X, BELT_Y + 0.9, 0));
        this.emitParticles(EXIT_X, BELT_Y + 0.5, 0, 0x22c55e, 9);
        this.callbacks.onProductSold?.(item.productId, screenPos);
        toRemove.push(item);
      }
    }

    if (toRemove.length > 0) {
      for (const item of toRemove) {
        this.scene.remove(item.mesh);
      }
      this.items = this.items.filter((it) => !toRemove.includes(it));
    }

    // Animate machines & update their LED indicators (green / orange / red)
    const convSpeed = MACHINES.convoyeur.speedMultiplier[this.levels.convoyeur - 1] * power.ratio * this.simSpeed;
    if (this.machines.convoyeur) {
      this.machines.convoyeur.animate(dt, { speed: convSpeed, active: true });
      this.machines.convoyeur.setStatus(power.overloaded ? 'error' : this.items.length > 0 ? 'ok' : 'ok');
    }

    for (const id of ['broyeur', 'presse', 'emballage']) {
      const m = this.machines[id];
      if (!m) continue;
      const isBusy = busyStations[id];
      m.animate(dt, { active: isBusy, speed: this.simSpeed * power.ratio });
      if (power.overloaded) {
        m.setStatus('error');
      } else if (isBusy) {
        m.setStatus('busy');
      } else {
        m.setStatus('ok');
      }
    }

    if (this.machines.generateur) {
      this.machines.generateur.animate(dt, { speed: this.simSpeed, overloaded: power.overloaded });
      this.machines.generateur.setStatus(
        power.overloaded ? 'error' : power.nearLimit ? 'warning' : 'ok'
      );
    }

    // Update lightweight particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= 5.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 4;
        p.mesh.rotation.y += dt * 4;
        const s = Math.max(0.01, p.life * 1.4);
        p.mesh.scale.setScalar(s);
      }
    }

    // Selection ring subtle pulse
    if (this.selectionRing.visible) {
      this.selectionRing.rotation.y += dt * 0.6;
    }

    // Smooth camera reset animation
    if (this.cameraResetLerp > 0) {
      const alpha = Math.min(1, dt * 6.5);
      this.camera.position.lerp(DEFAULT_CAMERA_POS, alpha);
      this.controls.target.lerp(DEFAULT_CAMERA_TARGET, alpha);
      if (
        this.camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.05 &&
        this.controls.target.distanceTo(DEFAULT_CAMERA_TARGET) < 0.05
      ) {
        this.camera.position.copy(DEFAULT_CAMERA_POS);
        this.controls.target.copy(DEFAULT_CAMERA_TARGET);
        this.cameraResetLerp = 0;
      }
    }
  }

  loop(now) {
    if (this.disposed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.stepSimulation(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    this.rafId = requestAnimationFrame(this.loop);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
