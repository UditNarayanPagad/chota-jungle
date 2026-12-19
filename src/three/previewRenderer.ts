import * as THREE from 'three';
import { CREATURES, type CreatureId } from '../data/creatures';
import { createMossyMangoPerch } from './creatureAnatomy';
import { defaultCreatureAdapter } from './creatureBuilder';
import { createMossyBarkPBR } from './creatureTextures';

const portraitCache: Partial<Record<CreatureId, string>> = {};

/**
 * Creates a natural daylight studio softbox environment texture via PMREMGenerator so
 * physical materials (iridescent peacock plumage, wet noses, corneal reflections,
 * glossy parakeet beak, natural fur sheen) render lifelike in card portraits.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#DCEBFA');

  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: '#FFF7E0', side: THREE.DoubleSide })
  );
  topBox.position.set(0, 8, 2);
  topBox.rotation.x = Math.PI * 0.5;
  envScene.add(topBox);

  const rightBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: '#FFE8B8', side: THREE.DoubleSide })
  );
  rightBox.position.set(8, 3, 4);
  rightBox.lookAt(0, 0, 0);
  envScene.add(rightBox);

  const leftBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: '#CBEBFF', side: THREE.DoubleSide })
  );
  leftBox.position.set(-8, 3, 2);
  leftBox.lookAt(0, 0, 0);
  envScene.add(leftBox);

  const groundBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: '#C69D6B', side: THREE.DoubleSide })
  );
  groundBounce.position.set(0, -6, 0);
  groundBounce.rotation.x = -Math.PI * 0.5;
  envScene.add(groundBounce);

  const envRT = pmrem.fromScene(envScene, 0.04);

  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
  pmrem.dispose();
  return envRT;
}

function disposeObjectTree(obj: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const list = Array.isArray(m.material) ? m.material : [m.material];
      list.forEach((mat) => {
        if (!mat) return;
        mats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) texs.add(std.map);
        if (std.bumpMap) texs.add(std.bumpMap);
        if (std.roughnessMap) texs.add(std.roughnessMap);
      });
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
}

/**
 * Flattering 3/4 natural wildlife studio portrait angles for all 6 species so full athletic
 * quadruped silhouettes, tails, hocks, trunks, crests, and plumage read immediately on cards.
 */
const PORTRAIT_FRAMING: Record<
  CreatureId,
  { rotY: number; lookX: number; lookY: number; camX: number; camYOffset: number; dist: number }
> = {
  shera: { rotY: 0.52, lookX: 0.04, lookY: 0.68, camX: -0.26, camYOffset: 0.22, dist: 3.05 },
  gaju: { rotY: 0.5, lookX: 0.08, lookY: 0.98, camX: -0.34, camYOffset: 0.26, dist: 4.15 },
  raja: { rotY: 0.52, lookX: -0.06, lookY: 0.6, camX: -0.34, camYOffset: 0.24, dist: 3.55 },
  mayur: { rotY: 0.22, lookX: -0.14, lookY: 1.44, camX: -0.24, camYOffset: 0.18, dist: 5.75 },
  mitthu: { rotY: 0.42, lookX: 0.02, lookY: 1.18, camX: -0.2, camYOffset: 0.16, dist: 2.95 },
  chintu: { rotY: 0.48, lookX: -0.04, lookY: 0.58, camX: -0.24, camYOffset: 0.18, dist: 2.68 },
};

/**
 * Renders crisp studio-lit 420x420 transparent 3D portraits of all 6 natural Indian wildlife models
 * using a single shared offscreen WebGLRenderer.
 */
export async function renderCreaturePortraits(): Promise<Record<CreatureId, string>> {
  const missing = CREATURES.filter((c) => !portraitCache[c.id]);
  if (missing.length === 0) {
    return portraitCache as Record<CreatureId, string>;
  }

  const size = 420;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(size, size);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const envRT = createStudioEnvironment(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);

  // 4-Point Natural Wildlife Studio Lighting
  const hemi = new THREE.HemisphereLight('#FFFBEB', '#C9A477', 1.1);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFF5DA', 2.2);
  keyLight.position.set(3.4, 5.2, 4.4);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#DFF2FF', 0.68);
  fillLight.position.set(-4.0, 2.2, 3.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#FFE49B', 1.38);
  rimLight.position.set(-3.4, 3.4, -3.6);
  scene.add(rimLight);

  for (const config of missing) {
    const creature = await defaultCreatureAdapter.createCreature(config);
    const frame = PORTRAIT_FRAMING[config.id];
    const poseState = config.id === 'mayur' ? 'dance' : 'idle';
    creature.root.rotation.y = frame.rotY;
    scene.add(creature.root);

    // For Mitthu's standalone card portrait (no habitat present), add the matching mossy mango perch!
    let portraitPerch: THREE.Group | null = null;
    if (config.id === 'mitthu') {
      const barkPBR = createMossyBarkPBR();
      const barkMat = new THREE.MeshStandardMaterial({
        map: barkPBR.map,
        bumpMap: barkPBR.bumpMap,
        bumpScale: 0.03,
        roughnessMap: barkPBR.roughnessMap,
        roughness: 0.92,
      });
      const mossMat = new THREE.MeshStandardMaterial({ color: '#4E7D28', roughness: 0.92 });
      const leafMat = new THREE.MeshPhysicalMaterial({
        color: '#2F7D2E',
        roughness: 0.36,
        clearcoat: 0.45,
        side: THREE.DoubleSide,
      });
      portraitPerch = createMossyMangoPerch(barkMat, mossMat, leafMat);
      portraitPerch.rotation.y = frame.rotY;
      scene.add(portraitPerch);
    }

    // Aim gaze toward the portrait camera so every animal engages naturally from a 3/4 stance
    const eyeTarget = new THREE.Vector3(frame.camX, frame.lookY + frame.camYOffset, frame.dist);

    // Settle lerped joints cleanly (extra steps for Mayur so the full 190° train wheel expands cleanly!)
    const steps = config.id === 'mayur' ? 38 : 12;
    for (let i = 0; i < steps; i++) {
      creature.update(
        0.05,
        1.15 + i * 0.03,
        poseState,
        0.0,
        eyeTarget,
        1.0,
        config.id === 'mayur'
      );
    }

    camera.position.set(frame.camX, frame.lookY + frame.camYOffset, frame.dist);
    camera.lookAt(frame.lookX, frame.lookY, 0);

    renderer.render(scene, camera);
    portraitCache[config.id] = renderer.domElement.toDataURL('image/png');

    scene.remove(creature.root);
    creature.dispose();
    if (portraitPerch) {
      scene.remove(portraitPerch);
      disposeObjectTree(portraitPerch);
    }
  }

  envRT.dispose();
  renderer.dispose();
  return portraitCache as Record<CreatureId, string>;
}
