import * as THREE from 'three';
import type { CreatureId, GraphicsQuality, WeatherMode } from '../data/creatures';
import {
  Batch,
  InstBank,
  cardGeometry,
  composeMatrix,
  crossCardGeometry,
  jitterCol,
  lerp,
  patchFoliage,
  rockGeometry,
  taperedTube,
  tuftGeometry,
  type Rng,
  type Tracker,
  type WindUniforms,
} from './habitatCore';
import {
  addBambooGrove,
  addCoconutPalm,
  addFernRosette,
  addOrganicTree,
  buildAnimatedWater,
  buildLotusCluster,
  buildPalmFrondGeometry,
  createDetailedButterfly,
  createDiyaLamp,
  createPalmFrondMaterial,
  type AnimatedButterfly,
  type AnimatedWaterController,
  type DiyaLamp,
  type FloatingLotusItem,
  type TerrainSystem,
} from './habitatFlora';
import {
  createBarkTextures,
  createButterflyWingTexture,
  createCarvedStoneTexture,
  createCharpaiWeaveTexture,
  createFoliageCardTexture,
  createKhaprailTileTexture,
  createMudWallTexture,
  createRangoliTexture,
  createSoftGlowTexture,
  type FoliageCardKind,
} from './habitatTextures';

export interface SceneBuildContext {
  creatureId: CreatureId;
  quality: GraphicsQuality;
  density: number;
  group: THREE.Group;
  wind: WindUniforms;
  terrain: TerrainSystem;
  tr: Tracker;
  rng: Rng;
}

export interface SceneBuildResult {
  waters: AnimatedWaterController[];
  diyas: DiyaLamp[];
  updateScene: (dt: number, elapsed: number, weather: WeatherMode) => void;
  triggerActivity: (durationSec: number) => void;
  updateActivity: (dt: number, elapsed: number) => void;
}

// ---------------------------------------------------------------------------
// Shared helper: instanced grass meadow + foliage card banks
// ---------------------------------------------------------------------------
function makeFoliageBank(
  kind: FoliageCardKind,
  cap: number,
  wind: WindUniforms,
  tr: Tracker,
  opts: { w?: number; h?: number; crossed?: boolean; windMode?: 'foliage' | 'grass'; amp?: number } = {}
): InstBank {
  const tex = createFoliageCardTexture(kind, tr);
  const geo = tr.add(
    opts.crossed
      ? crossCardGeometry(opts.w ?? 1.4, opts.h ?? 1.4, 0.14)
      : cardGeometry(opts.w ?? 0.95, opts.h ?? 0.95, 0.16, 'bottom', 3)
  );
  const mat = tr.add(
    new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.78,
    })
  );
  patchFoliage(mat, wind, opts.windMode ?? 'foliage', opts.amp ?? 0.075, 0.52);
  return new InstBank(geo, mat, cap);
}

function scatterGrassField(opts: {
  count: number;
  baseHex: string;
  tipHex: string;
  minR: number;
  maxR: number;
  scaleRange: [number, number];
  heightScale?: number;
  blades?: number;
  width?: number;
  curl?: number;
  exclude?: (x: number, z: number, y: number) => boolean;
  heightAt: (x: number, z: number) => number;
  wind: WindUniforms;
  group: THREE.Group;
  tr: Tracker;
  rng: Rng;
}): void {
  const { count, baseHex, tipHex, minR, maxR, scaleRange, heightAt, wind, group, tr, rng } = opts;
  if (count <= 0) return;
  const geo = tr.add(
    tuftGeometry(baseHex, tipHex, opts.blades ?? 4, opts.width ?? 0.055, opts.curl ?? 0.36, 0.09)
  );
  const mat = tr.add(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      side: THREE.DoubleSide,
    })
  );
  patchFoliage(mat, wind, 'grass', 0.11, 0.45);
  const bank = new InstBank(geo, mat, count);
  const baseCol = new THREE.Color('#FFFFFF');
  const col = new THREE.Color();
  const hScale = opts.heightScale ?? 1.0;

  let attempts = 0;
  while (bank.n < count && attempts < count * 4) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const r = lerp(minR, maxR, Math.pow(rng(), 0.78));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Keep foreground camera sightline tidy (only short low grass right in front)
    if (z > 2.3 && Math.abs(x) < 2.2 && rng() < 0.72) continue;
    const y = heightAt(x, z);
    if (opts.exclude && opts.exclude(x, z, y)) continue;
    const s = lerp(scaleRange[0], scaleRange[1], rng());
    const frontShrink = z > 2.2 && Math.abs(x) < 3.4 ? 0.55 : 1.0;
    jitterCol(baseCol, rng, 0.03, 0.1, 0.14, col);
    bank.push(
      composeMatrix(x, y - 0.02, z, (rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14, s, s * hScale * frontShrink, s),
      col
    );
  }
  bank.build(group, { cast: false, receive: true }, tr);
}

/** Sculpted Indian mango geometry (plump curved kidney-oval with golden-to-crimson blush). */
function createMangoGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.14, 12, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const cTop = new THREE.Color('#DC2626');
  const cMid = new THREE.Color('#F59E0B');
  const cBot = new THREE.Color('#FACC15');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const yn = y / 0.14; // -1..1
    const pinch = yn < 0 ? 1 + yn * 0.25 : 1 - yn * 0.12;
    x = x * 0.85 * pinch + Math.sin(yn * 1.4) * 0.022;
    y = y * 1.32;
    z = z * 0.78 * pinch;
    p.setXYZ(i, x, y, z);
    if (yn > 0.15) c.copy(cMid).lerp(cTop, (yn - 0.15) / 0.85);
    else c.copy(cBot).lerp(cMid, (yn + 1) / 1.15);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ===========================================================================
// 1. SHERA — SUNLIT INDIAN VILLAGE COURTYARD (Gaon ka Aangan)
// ===========================================================================
function buildSheraHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt } = terrain;
  const batch = new Batch(tr);
  const diyas: DiyaLamp[] = [];
  const glowTex = createSoftGlowTexture(tr);

  // Materials
  const neemBark = createBarkTextures('neem', tr);
  const palmBark = createBarkTextures('palm', tr);
  const mudWallTex = createMudWallTexture(tr);
  const tileTex = createKhaprailTileTexture(tr);
  const weaveTex = createCharpaiWeaveTexture(tr);

  batch.define('neemBark', new THREE.MeshStandardMaterial({ map: neemBark.map, bumpMap: neemBark.bumpMap, bumpScale: 0.06, roughness: 0.9 }));
  batch.define('palmBark', new THREE.MeshStandardMaterial({ map: palmBark.map, bumpMap: palmBark.bumpMap, bumpScale: 0.05, roughness: 0.88 }));
  batch.define('mudWall', new THREE.MeshStandardMaterial({ map: mudWallTex.map, bumpMap: mudWallTex.bumpMap, bumpScale: 0.04, roughness: 0.92 }));
  batch.define('khaprail', new THREE.MeshStandardMaterial({ map: tileTex.map, bumpMap: tileTex.bumpMap, bumpScale: 0.07, roughness: 0.82 }));
  batch.define('wood', new THREE.MeshStandardMaterial({ color: '#6E3C1E', roughness: 0.82 }));
  batch.define('bambooFence', new THREE.MeshStandardMaterial({ color: '#B49154', roughness: 0.84 }));
  batch.define('clay', new THREE.MeshStandardMaterial({ color: '#BC5A2F', roughness: 0.72 }));
  batch.define('brass', new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.24, metalness: 0.82 }));
  batch.define('coconut', new THREE.MeshStandardMaterial({ color: '#4D7C2B', roughness: 0.65 }));
  batch.define('marigoldBall', new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true }), { vcolor: true });
  batch.define('fabric', new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.86 }));

  // Subtle welcoming chalk Rangoli medallion on the swept mud courtyard
  const rangoliTex = createRangoliTexture(tr);
  const rangoliGeo = tr.add(new THREE.PlaneGeometry(3.6, 3.6));
  rangoliGeo.rotateX(-Math.PI / 2);
  const rangoliMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: rangoliTex,
      transparent: true,
      opacity: 0.58,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const rangoli = new THREE.Mesh(rangoliGeo, rangoliMat);
  rangoli.position.set(0, 0.012, -0.4);
  rangoli.receiveShadow = true;
  group.add(rangoli);

  // Curved / 3-segment Indian Village Mud Compound Wall with Khaprail Terracotta Roof Tiles
  const wallSegments: { x: number; z: number; len: number; rotY: number }[] = [
    { x: -3.2, z: -4.85, len: 3.6, rotY: 0.24 },
    { x: 0.4, z: -5.3, len: 4.4, rotY: 0.0 },
    { x: 4.0, z: -4.75, len: 3.4, rotY: -0.26 },
  ];
  for (const seg of wallSegments) {
    const wy = heightAt(seg.x, seg.z);
    const wallM = composeMatrix(seg.x, wy, seg.z, 0, seg.rotY, 0, 1).clone();
    const wGeo = new THREE.BoxGeometry(seg.len, 2.05, 0.52);
    batch.addMatrix('mudWall', wGeo, wallM.clone().multiply(composeMatrix(0, 1.0, 0, 0, 0, 0, 1)));
    wGeo.dispose();

    // Sloped overhanging terracotta khaprail roof coping aligned flush with each wall segment
    const roofFront = new THREE.BoxGeometry(seg.len + 0.18, 0.12, 0.66);
    batch.addMatrix('khaprail', roofFront, wallM.clone().multiply(composeMatrix(0, 2.1, 0.24, 0.34, 0, 0, 1)));
    const roofBack = new THREE.BoxGeometry(seg.len + 0.18, 0.12, 0.66);
    batch.addMatrix('khaprail', roofBack, wallM.clone().multiply(composeMatrix(0, 2.1, -0.24, -0.34, 0, 0, 1)));
    const ridge = new THREE.CylinderGeometry(0.1, 0.1, seg.len + 0.2, 8);
    ridge.rotateZ(Math.PI / 2);
    batch.addMatrix('khaprail', ridge, wallM.clone().multiply(composeMatrix(0, 2.24, 0, 0, 0, 0, 1)));
    roofFront.dispose();
    roofBack.dispose();
    ridge.dispose();
  }

  // Mud wall gate pillars with clay tops + warm earthen Diyas
  for (const [px, pz] of [[-4.85, -4.35], [5.55, -4.25]]) {
    const py = heightAt(px, pz);
    const pil = new THREE.BoxGeometry(0.62, 2.28, 0.62);
    batch.add('mudWall', pil, { p: [px, py + 1.12, pz] });
    const cap = new THREE.ConeGeometry(0.48, 0.32, 4);
    batch.add('khaprail', cap, { p: [px, py + 2.4, pz], r: [0, Math.PI / 4, 0] });
    pil.dispose();
    cap.dispose();
  }

  // Recessed dark arched wall niche (aala) holding a glowing earthen diya
  const nicheGeo = new THREE.BoxGeometry(0.46, 0.56, 0.12);
  batch.add('wood', nicheGeo, { p: [0.4, 1.15, -5.02] });
  nicheGeo.dispose();
  const diya1 = createDiyaLamp(0.4, 0.92, -4.92, glowTex, tr, 0.4);
  const diya2 = createDiyaLamp(-4.85, heightAt(-4.85, -4.35) + 2.26, -4.15, glowTex, tr, 2.1);
  const diya3 = createDiyaLamp(5.55, heightAt(5.55, -4.25) + 2.26, -4.05, glowTex, tr, 3.7);
  group.add(diya1.group, diya2.group, diya3.group);
  diyas.push(diya1, diya2, diya3);

  // Festive Marigold & Mango-Leaf Toran Garland draped along center wall eaves!
  const beadGeo = new THREE.IcosahedronGeometry(0.085, 1);
  const swagCount = 3;
  for (let s = 0; s < swagCount; s++) {
    const x0 = -1.7 + s * 1.4;
    const x1 = x0 + 1.4;
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      const gx = lerp(x0, x1, t);
      const dip = Math.sin(t * Math.PI) * 0.36;
      const col = k % 3 === 0 ? '#16A34A' : k % 2 === 0 ? '#F97316' : '#FACC15';
      batch.add('marigoldBall', beadGeo, { p: [gx, 1.98 - dip, -4.96], s: k % 3 === 0 ? 0.8 : 1.0, tint: col });
    }
  }
  beadGeo.dispose();

  // Woven Bamboo Village Fence extending gently left & right
  const postGeo = new THREE.CylinderGeometry(0.055, 0.068, 1.48, 7);
  const railGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.38, 6);
  railGeo.rotateZ(Math.PI / 2);
  const fenceRuns: [number, number, number][] = [
    [-6.1, -3.7, 0.42], [-7.2, -3.1, 0.5], [-8.3, -2.4, 0.56],
    [6.7, -3.5, -0.45], [7.8, -2.8, -0.54], [8.8, -2.0, -0.62],
  ];
  for (const [fx, fz, rot] of fenceRuns) {
    const fy = heightAt(fx, fz);
    batch.add('bambooFence', postGeo, { p: [fx, fy + 0.72, fz] });
    for (const ry of [0.38, 0.82, 1.24]) {
      batch.add('bambooFence', railGeo, { p: [fx + Math.cos(rot) * 0.55, fy + ry, fz - Math.sin(rot) * 0.55], r: [0, rot, 0] });
    }
  }
  postGeo.dispose();
  railGeo.dispose();

  // Detailed Wooden Charpai (Woven Cot) with carved turned legs, woven baan rope & bolster pillow
  const charpaiGroup = new THREE.Group();
  charpaiGroup.position.set(3.25, heightAt(3.25, -2.75), -2.75);
  charpaiGroup.rotation.y = -0.42;

  const legProfile = [
    new THREE.Vector2(0.04, 0),
    new THREE.Vector2(0.055, 0.14),
    new THREE.Vector2(0.042, 0.24),
    new THREE.Vector2(0.064, 0.34),
    new THREE.Vector2(0.048, 0.44),
    new THREE.Vector2(0.062, 0.56),
    new THREE.Vector2(0.052, 0.64),
  ];
  const legGeo = tr.add(new THREE.LatheGeometry(legProfile, 10));
  const woodMat = tr.add(new THREE.MeshStandardMaterial({ color: '#6E3C1E', roughness: 0.8 }));
  [[-0.96, -0.5], [0.96, -0.5], [-0.96, 0.5], [0.96, 0.5]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    charpaiGroup.add(leg);
  });

  // Side wooden beams (patti)
  const longRail = tr.add(new THREE.CylinderGeometry(0.05, 0.05, 2.02, 8));
  longRail.rotateZ(Math.PI / 2);
  const shortRail = tr.add(new THREE.CylinderGeometry(0.05, 0.05, 1.08, 8));
  shortRail.rotateX(Math.PI / 2);
  for (const lz of [-0.5, 0.5]) {
    const r = new THREE.Mesh(longRail, woodMat);
    r.position.set(0, 0.53, lz);
    r.castShadow = true;
    charpaiGroup.add(r);
  }
  for (const lx of [-0.96, 0.96]) {
    const r = new THREE.Mesh(shortRail, woodMat);
    r.position.set(lx, 0.53, 0);
    r.castShadow = true;
    charpaiGroup.add(r);
  }

  // Woven jute rope (baan) bed surface
  const weaveGeo = tr.add(new THREE.BoxGeometry(1.88, 0.065, 0.96));
  const weaveMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: weaveTex.map,
      bumpMap: weaveTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
    })
  );
  const bed = new THREE.Mesh(weaveGeo, weaveMat);
  bed.position.y = 0.54;
  bed.castShadow = true;
  bed.receiveShadow = true;
  charpaiGroup.add(bed);

  // Cozy crimson bolster pillow (masnad)
  const pillowGeo = tr.add(new THREE.CapsuleGeometry(0.14, 0.54, 8, 12));
  pillowGeo.rotateX(Math.PI / 2);
  const pillowMat = tr.add(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.85 }));
  const pillow = new THREE.Mesh(pillowGeo, pillowMat);
  pillow.position.set(0.68, 0.68, 0);
  pillow.castShadow = true;
  charpaiGroup.add(pillow);
  group.add(charpaiGroup);

  // Authentic Earthen Matka Water Pot on Wooden Stand + Gleaming Brass Lota
  const mx = -2.55;
  const mz = -2.55;
  const my = heightAt(mx, mz);
  // Wooden ring stand (ghinochi)
  const standRing = new THREE.TorusGeometry(0.24, 0.032, 8, 16);
  standRing.rotateX(Math.PI / 2);
  batch.add('wood', standRing, { p: [mx, my + 0.18, mz] });
  const standLeg = new THREE.CylinderGeometry(0.025, 0.032, 0.22, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    batch.add('wood', standLeg, { p: [mx + Math.cos(a) * 0.22, my + 0.1, mz + Math.sin(a) * 0.22], r: [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16] });
  }
  standRing.dispose();
  standLeg.dispose();

  // Lathe-sculpted rounded terracotta clay Matka pot
  const matkaPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.18, 0.04),
    new THREE.Vector2(0.36, 0.2),
    new THREE.Vector2(0.41, 0.4),
    new THREE.Vector2(0.33, 0.6),
    new THREE.Vector2(0.17, 0.72),
    new THREE.Vector2(0.22, 0.8),
    new THREE.Vector2(0.19, 0.82),
  ];
  const matkaGeo = new THREE.LatheGeometry(matkaPts, 18);
  batch.add('clay', matkaGeo, { p: [mx, my + 0.14, mz] });
  // Companion smaller clay pitcher
  batch.add('clay', matkaGeo, { p: [mx - 0.56, my, mz - 0.18], s: 0.65 });
  matkaGeo.dispose();

  // Clay saucer lid & shiny brass Lota tumbler
  const lidGeo = new THREE.CylinderGeometry(0.21, 0.14, 0.045, 14);
  batch.add('clay', lidGeo, { p: [mx + 0.02, my + 0.96, mz], r: [0.06, 0, -0.05] });
  lidGeo.dispose();

  const lotaPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.1, 0.03),
    new THREE.Vector2(0.13, 0.11),
    new THREE.Vector2(0.08, 0.19),
    new THREE.Vector2(0.11, 0.25),
  ];
  const lotaGeo = new THREE.LatheGeometry(lotaPts, 14);
  batch.add('brass', lotaGeo, { p: [mx + 0.46, my, mz + 0.2] });
  lotaGeo.dispose();

  // Grand Neem Tree (Left Courtyard) + Companion Village Trees & Distant Coconut Palms
  const neemLeaves = makeFoliageBank('neem', Math.round(90 * density) + 25, wind, tr, {
    w: 1.55,
    h: 1.55,
    crossed: true,
    amp: 0.08,
  });
  addOrganicTree({
    x: -4.3,
    z: -3.2,
    baseY: heightAt(-4.3, -3.2),
    height: 4.9,
    trunkRadius: 0.34,
    canopySpread: 3.1,
    boughCount: 6,
    leafCount: Math.round(38 * density) + 12,
    leafScale: 1.15,
    leafBaseColor: '#DDF5CA',
    barkKey: 'neemBark',
    heightAt,
    batch,
    leafBank: neemLeaves,
    rng,
  });
  addOrganicTree({
    x: 6.4,
    z: -6.2,
    baseY: heightAt(6.4, -6.2),
    height: 5.4,
    trunkRadius: 0.32,
    canopySpread: 2.9,
    boughCount: 5,
    leafCount: Math.round(28 * density) + 10,
    leafScale: 1.1,
    leafBaseColor: '#D4EFC2',
    barkKey: 'neemBark',
    heightAt,
    batch,
    leafBank: neemLeaves,
    rng,
  });
  neemLeaves.build(group, { cast: false, receive: true }, tr);

  // Distant village coconut palms peeking over the mud compound wall
  const frondGeo = tr.add(buildPalmFrondGeometry(2.3, 0.86));
  const frondMat = createPalmFrondMaterial(wind, tr);
  const frondBank = new InstBank(frondGeo, frondMat, 36);
  const coconutGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (const [px, pz, h, cx, cz] of [
    [-7.8, -8.5, 6.8, 0.9, 0.5],
    [1.8, -9.8, 7.2, -0.8, 0.6],
    [8.2, -8.8, 6.6, -1.0, 0.4],
  ] as [number, number, number, number, number][]) {
    addCoconutPalm({
      x: px,
      z: pz,
      baseY: heightAt(px, pz),
      height: h,
      curveX: cx,
      curveZ: cz,
      barkKey: 'palmBark',
      coconutKey: 'coconut',
      coconutGeo,
      batch,
      frondBank,
      rng,
    });
  }
  coconutGeo.dispose();
  frondBank.build(group, { cast: false, receive: true }, tr);

  // Blooming Marigold (Genda) Planters & Flower Borders
  const potGeo = new THREE.CylinderGeometry(0.24, 0.16, 0.32, 12);
  const marigoldBank = makeFoliageBank('marigold', 56, wind, tr, {
    w: 0.85,
    h: 0.85,
    crossed: false,
    windMode: 'grass',
    amp: 0.08,
  });
  const potSpots: [number, number][] = [
    [-3.7, -3.9], [-1.5, -4.65], [1.9, -4.7], [4.55, -3.95], [2.25, -3.5],
  ];
  const mCol = new THREE.Color('#FFFFFF');
  for (const [px, pz] of potSpots) {
    const py = heightAt(px, pz);
    batch.add('clay', potGeo, { p: [px, py + 0.16, pz] });
    for (let k = 0; k < 3; k++) {
      marigoldBank.push(composeMatrix(px, py + 0.24, pz, 0, (k / 3) * Math.PI + rng() * 0.4, 0, 0.85), mCol);
    }
  }
  potGeo.dispose();

  // Marigold beds along wall base
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const bx = lerp(-4.2, 4.6, t) + (rng() - 0.5) * 0.25;
    const bz = -4.55 + Math.abs(bx) * 0.08 + (rng() - 0.5) * 0.25;
    const by = heightAt(bx, bz);
    const s = 0.72 + rng() * 0.35;
    marigoldBank.push(composeMatrix(bx, by, bz, 0, rng() * Math.PI, 0, s), mCol);
    marigoldBank.push(composeMatrix(bx, by, bz, 0, rng() * Math.PI + 1.5, 0, s * 0.92), mCol);
  }
  marigoldBank.build(group, { cast: false, receive: true }, tr);

  // Outer courtyard meadow grass tufts (clear courtyard inside r = 3.2!)
  scatterGrassField({
    count: Math.round(280 * density),
    baseHex: '#4E7A34',
    tipHex: '#A8B852',
    minR: 3.3,
    maxR: 13.5,
    scaleRange: [0.35, 0.72],
    exclude: (x, z) => (z < -4.2 && z > -5.9 && Math.abs(x) < 5.6) || (Math.hypot(x - 3.25, z + 2.75) < 1.5),
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Glossy Colorful Bouncy Rubber Ball for Fetch & Spin!
  const ballGroup = new THREE.Group();
  const ballGeo = tr.add(new THREE.SphereGeometry(0.24, 20, 18));
  const ballMat = tr.add(new THREE.MeshPhysicalMaterial({ color: '#EF4444', roughness: 0.2, clearcoat: 0.9 }));
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.castShadow = true;

  const stripe1Geo = tr.add(new THREE.TorusGeometry(0.242, 0.032, 8, 24));
  const stripe1Mat = tr.add(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25 }));
  const stripe2Mat = tr.add(new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.25 }));
  const s1 = new THREE.Mesh(stripe1Geo, stripe1Mat);
  const s2 = new THREE.Mesh(stripe1Geo, stripe2Mat);
  s2.rotation.y = Math.PI / 2;
  ballMesh.add(s1, s2);
  ballGroup.add(ballMesh);

  // Bounce shadow / dust impact ring
  const dustRingGeo = tr.add(new THREE.RingGeometry(0.12, 0.26, 18));
  dustRingGeo.rotateX(-Math.PI / 2);
  const dustRingMat = tr.add(
    new THREE.MeshBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0, depthWrite: false })
  );
  const dustRing = new THREE.Mesh(dustRingGeo, dustRingMat);
  dustRing.position.y = 0.02;
  group.add(dustRing);

  ballGroup.visible = false;
  group.add(ballGroup);

  let actTimer = 0;
  let actDuration = 2.6;

  return {
    waters: [],
    diyas,
    updateScene: () => {},
    triggerActivity: (dur) => {
      actDuration = dur;
      actTimer = dur;
      ballGroup.visible = true;
    },
    updateActivity: (dt) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      const t = actDuration - actTimer;
      const bouncePhase = Math.abs(Math.sin(t * 6.8));
      const bx = Math.sin(t * 3.1) * 1.15;
      const bz = 1.38 + Math.cos(t * 3.1) * 0.42;
      const by = 0.24 + bouncePhase * 1.12;
      ballGroup.position.set(bx, by, bz);
      ballMesh.rotation.x += dt * 7.5;
      ballMesh.rotation.z -= dt * 4.2;

      // Playful squash on ground contact, stretch in mid-air
      const squash = bouncePhase < 0.14 ? lerp(0.76, 1.0, bouncePhase / 0.14) : 1.0 + bouncePhase * 0.08;
      ballMesh.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));

      dustRing.position.set(bx, 0.02, bz);
      dustRing.scale.setScalar(1.0 + (1 - bouncePhase) * 1.1);
      dustRingMat.opacity = bouncePhase < 0.2 ? (1 - bouncePhase / 0.2) * 0.65 : 0;

      if (actTimer <= 0) {
        ballGroup.visible = false;
        dustRingMat.opacity = 0;
      }
    },
  };
}

// ===========================================================================
// 2. GAJU — KERALA / KAZIRANGA RIVERBANK (Nadi Kinara)
// ===========================================================================
function buildGajuHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt, riverShoreZ } = terrain;
  const batch = new Batch(tr);
  const glowTex = createSoftGlowTexture(tr);

  const bambooTex = createBarkTextures('bamboo', tr);
  const palmTex = createBarkTextures('palm', tr);

  batch.define('bamboo', new THREE.MeshStandardMaterial({ map: bambooTex.map, bumpMap: bambooTex.bumpMap, bumpScale: 0.04, roughness: 0.48 }));
  batch.define('palm', new THREE.MeshStandardMaterial({ map: palmTex.map, bumpMap: palmTex.bumpMap, bumpScale: 0.055, roughness: 0.88 }));
  batch.define('coconut', new THREE.MeshStandardMaterial({ color: '#4D7C2B', roughness: 0.62 }));
  batch.define('rock', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { vcolor: true });

  // Animated Reflective Shimmering River
  const riverGeo = new THREE.PlaneGeometry(42, 13.5, 44, 16);
  const water = buildAnimatedWater(
    riverGeo,
    { shallowHex: '#24B4CC', deepHex: '#0C6D88', flowSpeed: [0.34, 0.04], opacity: 0.88 },
    tr
  );
  water.mesh.position.set(0, 0.04, -8.55);
  group.add(water.mesh);

  // Floating Water Lilies & Blooming Pink Lotuses on the river
  const lotuses: FloatingLotusItem[] = buildLotusCluster(
    [
      [-3.1, -4.1, true],
      [-2.3, -4.5, false],
      [2.2, -3.9, true],
      [2.9, -4.4, false],
      [4.7, -5.2, true],
      [-0.8, -5.4, true],
      [-4.9, -5.5, false],
      [0.8, -6.2, false],
      [3.8, -6.6, true],
      [-3.5, -6.9, true],
    ],
    0.04,
    group,
    tr,
    rng
  );

  // Graceful Coconut Palms leaning over the riverbank & far shore
  const frondGeo = tr.add(buildPalmFrondGeometry(2.55, 0.96));
  const frondMat = createPalmFrondMaterial(wind, tr);
  const frondBank = new InstBank(frondGeo, frondMat, 70);
  const coconutGeo = new THREE.SphereGeometry(0.115, 8, 8);
  const palmSpecs: [number, number, number, number, number][] = [
    [-4.9, -2.1, 5.9, 1.35, -1.25],
    [4.8, -2.0, 6.2, -1.25, -1.15],
    [-8.0, -13.6, 7.2, 1.1, 0.9],
    [-1.4, -14.5, 6.8, 0.8, 1.0],
    [6.6, -13.8, 7.4, -1.2, 0.85],
  ];
  for (const [px, pz, h, cx, cz] of palmSpecs) {
    addCoconutPalm({
      x: px,
      z: pz,
      baseY: heightAt(px, pz),
      height: h,
      curveX: cx,
      curveZ: cz,
      barkKey: 'palm',
      coconutKey: 'coconut',
      coconutGeo,
      batch,
      frondBank,
      rng,
    });
  }
  coconutGeo.dispose();
  frondBank.build(group, { cast: false, receive: true }, tr);

  // Multi-Culm Swaying Bamboo Groves flanking both sides
  const bambooLeaves = makeFoliageBank('bamboo', Math.round(180 * density) + 40, wind, tr, {
    w: 1.35,
    h: 1.35,
    crossed: true,
    amp: 0.11,
  });
  const groveCenters: [number, number, number][] = [
    [-4.1, -1.5, Math.round(7 * density) + 3],
    [-6.1, -2.8, Math.round(6 * density) + 3],
    [4.2, -1.4, Math.round(7 * density) + 3],
    [6.2, -2.9, Math.round(6 * density) + 3],
    [-4.5, -13.4, Math.round(5 * density) + 2],
    [3.8, -13.6, Math.round(5 * density) + 2],
  ];
  for (const [gx, gz, culms] of groveCenters) {
    addBambooGrove({
      x: gx,
      z: gz,
      culms,
      heightRange: [4.2, 6.5],
      bambooKey: 'bamboo',
      heightAt,
      batch,
      leafBank: bambooLeaves,
      rng,
    });
  }
  bambooLeaves.build(group, { cast: false, receive: true }, tr);

  // Mossy River Boulders embedded naturally along the curving shoreline
  const boulderSpots: [number, number, number][] = [
    [-2.75, -2.55, 0.56],
    [-3.55, -2.2, 0.42],
    [2.7, -2.45, 0.54],
    [3.45, -1.85, 0.38],
    [0.5, -2.9, 0.32],
    [-5.2, -3.05, 0.65],
    [5.6, -2.95, 0.62],
  ];
  for (const [rx, rz, rs] of boulderSpots) {
    const rGeo = rockGeometry(rng, rs, '#78716C', '#57534E', '#4D8B3A', 0.24, 0.58, 2);
    batch.add('rock', rGeo, { p: [rx, heightAt(rx, rz) + rs * 0.14, rz], r: [0, rng() * Math.PI * 2, 0] });
    rGeo.dispose();
  }

  // Lush Riverbank Fern Rosettes
  const fernBank = makeFoliageBank('fern', Math.round(90 * density) + 20, wind, tr, {
    w: 0.85,
    h: 1.05,
    crossed: false,
    windMode: 'grass',
    amp: 0.09,
  });
  for (const [fx, fz, sc] of [
    [-3.2, -1.6, 0.95], [-4.8, -0.5, 1.05], [3.3, -1.4, 0.9], [4.9, -0.4, 1.05],
    [-2.4, -2.1, 0.72], [2.4, -2.0, 0.76], [-5.4, 1.4, 0.9], [5.4, 1.2, 0.9],
  ] as [number, number, number][]) {
    addFernRosette(fx, heightAt(fx, fz), fz, sc, 6, fernBank, rng);
  }
  fernBank.build(group, { cast: false, receive: true }, tr);

  // Lush Riverbank Meadow Grass + Tall Shoreline Reeds
  const isInRiver = (x: number, z: number, y: number) =>
    y < -0.04 || (riverShoreZ ? z < riverShoreZ(x) + 0.15 && z > -13.2 : false);

  scatterGrassField({
    count: Math.round(480 * density),
    baseHex: '#2F6F36',
    tipHex: '#84C44C',
    minR: 2.65,
    maxR: 13.2,
    scaleRange: [0.42, 0.86],
    exclude: isInRiver,
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  // Tall shoreline elephant reeds along water's edge
  scatterGrassField({
    count: Math.round(140 * density),
    baseHex: '#356E32',
    tipHex: '#A6C856',
    minR: 2.8,
    maxR: 9.5,
    scaleRange: [0.85, 1.45],
    heightScale: 1.45,
    width: 0.065,
    exclude: (x, z, y) => {
      if (!riverShoreZ) return true;
      const distShore = Math.abs(z - riverShoreZ(x));
      return distShore > 1.15 || y < -0.18 || Math.abs(x) < 1.6;
    },
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Shimmering 3D Rainbow Water-Mist Spray Arc!
  const sprayGroup = new THREE.Group();
  const rainbowArcs: THREE.Mesh[] = [];
  const rainbowColors = ['#F43F5E', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#A855F7'];
  rainbowColors.forEach((col, i) => {
    const arcGeo = tr.add(new THREE.TorusGeometry(1.85 - i * 0.11, 0.048, 8, 32, Math.PI));
    const arcMat = tr.add(
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.position.set(0, 1.45, 0.72);
    sprayGroup.add(arc);
    rainbowArcs.push(arc);
  });

  // Animated sparkling water-mist fountain droplets
  const mistDrops: { sprite: THREE.Sprite; angle: number; phase: number; spreadZ: number }[] = [];
  for (let i = 0; i < 32; i++) {
    const sm = tr.add(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 3 === 0 ? '#E0F7FF' : '#7DD3FC',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    sp.scale.set(0.24, 0.24, 1);
    sprayGroup.add(sp);
    mistDrops.push({
      sprite: sp,
      angle: (i / 32) * Math.PI,
      phase: rng(),
      spreadZ: (rng() - 0.5) * 0.55,
    });
  }
  sprayGroup.visible = false;
  group.add(sprayGroup);

  let actTimer = 0;
  let actDuration = 2.8;

  return {
    waters: [water],
    diyas: [],
    updateScene: (_dt, elapsed) => {
      for (const fl of lotuses) {
        fl.obj.position.y = fl.baseY + Math.sin(elapsed * 1.9 + fl.phase) * 0.016;
        fl.obj.rotation.z = Math.sin(elapsed * 1.3 + fl.phase) * 0.04;
      }
    },
    triggerActivity: (dur) => {
      actDuration = dur;
      actTimer = dur;
      sprayGroup.visible = false;
    },
    updateActivity: (dt, elapsed) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      const t = actDuration - actTimer;
      // Sync with Gaju's trunk dip (t < 0.72) -> lift & spray!
      if (t > 0.72) {
        sprayGroup.visible = true;
        const grow = Math.min(1, (t - 0.72) * 2.4);
        const fade = Math.min(1, actTimer * 2.5);
        const vis = grow * fade;
        sprayGroup.scale.setScalar(0.35 + grow * 0.65);

        rainbowArcs.forEach((arc, idx) => {
          const mat = arc.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.65 * vis * (0.88 + Math.sin(elapsed * 4 + idx) * 0.12);
        });

        for (const d of mistDrops) {
          const u = (d.phase + t * 0.95) % 1;
          const a = u * Math.PI;
          const rad = 1.45 + Math.sin(d.angle * 3) * 0.28;
          d.sprite.position.set(
            Math.cos(a) * rad,
            1.42 + Math.sin(a) * rad * 0.95,
            0.85 + d.spreadZ + Math.sin(a) * 0.35
          );
          const sz = (0.16 + Math.sin(u * Math.PI) * 0.2) * vis;
          d.sprite.scale.set(sz, sz, 1);
          d.sprite.material.opacity = Math.sin(u * Math.PI) * 0.9 * vis;
        }
      }
      if (actTimer <= 0) {
        sprayGroup.visible = false;
      }
    },
  };
}

// ===========================================================================
// 3. RAJA — JIM CORBETT / SUNDARBANS SAL FOREST CLEARING (Sal Van)
// ===========================================================================
function buildRajaHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt, streamCenterZ } = terrain;
  const batch = new Batch(tr);
  const glowTex = createSoftGlowTexture(tr);

  const salBark = createBarkTextures('sal', tr);
  batch.define('salBark', new THREE.MeshStandardMaterial({ map: salBark.map, bumpMap: salBark.bumpMap, bumpScale: 0.075, roughness: 0.92 }));
  batch.define('rock', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { vcolor: true });
  batch.define('fungi', new THREE.MeshStandardMaterial({ color: '#E8C588', roughness: 0.78 }));

  // Winding Clear Babbling Forest Stream following streamCenterZ(x)
  const streamGeo = new THREE.PlaneGeometry(28, 2.75, 42, 8);
  const sPos = streamGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const px = sPos.getX(i);
    const py = sPos.getY(i); // maps to -Z after rotateX(-PI/2)
    const offsetZ = streamCenterZ ? streamCenterZ(px) + 4.45 : 0;
    sPos.setY(i, py - offsetZ);
  }
  streamGeo.computeVertexNormals();
  const water = buildAnimatedWater(
    streamGeo,
    { shallowHex: '#4ECDC4', deepHex: '#1C8A9E', flowSpeed: [0.65, 0.05], opacity: 0.84 },
    tr
  );
  water.mesh.position.set(0, 0.035, -4.45);
  group.add(water.mesh);

  // Tall Majestic Straight Sal Trees framing the sunlit forest glade
  const salLeaves = makeFoliageBank('sal', Math.round(240 * density) + 55, wind, tr, {
    w: 1.75,
    h: 1.75,
    crossed: true,
    amp: 0.07,
  });
  const salTrees: [number, number, number, number][] = [
    [-4.7, -3.1, 6.2, 0.34],
    [-2.7, -6.5, 6.8, 0.38],
    [2.8, -6.2, 6.5, 0.36],
    [4.9, -2.9, 6.0, 0.34],
    [-7.6, -5.9, 7.2, 0.4],
    [7.4, -5.6, 7.0, 0.38],
    [0.1, -9.2, 7.5, 0.42],
  ];
  for (const [tx, tz, h, rad] of salTrees) {
    addOrganicTree({
      x: tx,
      z: tz,
      baseY: heightAt(tx, tz),
      height: h,
      trunkRadius: rad,
      canopySpread: 2.75,
      boughCount: 5,
      leafCount: Math.round(30 * density) + 8,
      leafScale: 1.12,
      leafBaseColor: '#D6F2BE',
      barkKey: 'salBark',
      heightAt,
      batch,
      leafBank: salLeaves,
      rng,
    });
  }
  salLeaves.build(group, { cast: false, receive: true }, tr);

  // Mossy Forest Boulders & Stream Pebbles
  const boulders: [number, number, number][] = [
    [-2.95, -2.0, 0.66],
    [3.15, -2.25, 0.62],
    [-1.4, -3.65, 0.38],
    [1.75, -3.45, 0.44],
    [4.6, -4.3, 0.72],
    [-4.9, -5.2, 0.75],
  ];
  for (const [rx, rz, rs] of boulders) {
    const rGeo = rockGeometry(rng, rs, '#67615A', '#4B4742', '#4F822E', 0.3, 0.68, 2);
    batch.add('rock', rGeo, { p: [rx, heightAt(rx, rz) + rs * 0.22, rz], r: [0, rng() * Math.PI * 2, 0] });
    rGeo.dispose();
  }
  // Small stream shoreline pebbles
  for (let i = 0; i < 18; i++) {
    const px = lerp(-6.5, 6.5, i / 17) + (rng() - 0.5) * 0.6;
    const sc = streamCenterZ ? streamCenterZ(px) : -4.45;
    const pz = sc + (i % 2 === 0 ? 1 : -1) * (0.85 + rng() * 0.45);
    const pr = 0.14 + rng() * 0.14;
    const pGeo = rockGeometry(rng, pr, '#857F76', '#5F5B54', '#5A8434', 0.2, 0.52, 1);
    batch.add('rock', pGeo, { p: [px, heightAt(px, pz) + pr * 0.2, pz], r: [0, rng() * 6, 0] });
    pGeo.dispose();
  }

  // Weathered Fallen Mossy Log with Charming Shelf Mushrooms
  const logY0 = heightAt(-3.6, -1.6);
  const logY1 = heightAt(-2.6, -2.85);
  const logGeo = taperedTube(
    [
      new THREE.Vector3(-3.85, logY0 + 0.18, -1.35),
      new THREE.Vector3(-3.25, lerp(logY0, logY1, 0.5) + 0.22, -2.1),
      new THREE.Vector3(-2.65, logY1 + 0.15, -2.85),
    ],
    (t) => lerp(0.24, 0.16, t),
    8,
    9,
    2.2,
    0xffffff,
    true
  );
  batch.add('salBark', logGeo);
  logGeo.dispose();

  const shelfGeo = new THREE.CylinderGeometry(0.11, 0.06, 0.035, 10, 1, false, 0, Math.PI);
  for (const [fx, fy, fz, sc] of [
    [-3.45, logY0 + 0.34, -1.72, 1.0],
    [-3.25, logY0 + 0.3, -1.96, 0.78],
    [-3.05, logY0 + 0.36, -2.22, 0.88],
  ] as [number, number, number, number][]) {
    batch.add('fungi', shelfGeo, { p: [fx, fy, fz], r: [0, 0.8, 0], s: sc });
  }
  shelfGeo.dispose();

  // Lush Forest Fern Rosettes
  const fernBank = makeFoliageBank('fern', Math.round(120 * density) + 28, wind, tr, {
    w: 0.9,
    h: 1.15,
    crossed: false,
    windMode: 'grass',
    amp: 0.09,
  });
  for (const [fx, fz, sc] of [
    [-3.6, -2.6, 1.05], [-4.4, -1.2, 0.95], [3.6, -1.6, 1.0], [4.5, -2.6, 1.1],
    [-2.2, -3.2, 0.85], [2.4, -3.0, 0.88], [-5.2, 0.6, 0.95], [5.2, 0.8, 0.92],
    [-1.2, -5.8, 1.05], [1.4, -5.7, 1.0],
  ] as [number, number, number][]) {
    addFernRosette(fx, heightAt(fx, fz), fz, sc, 6, fernBank, rng);
  }
  fernBank.build(group, { cast: false, receive: true }, tr);

  // Dense Swaying Tall Golden Elephant Grass (Iconic Corbett Bengal Tiger habitat!)
  const inStream = (x: number, z: number, y: number) =>
    y < -0.05 || (streamCenterZ ? Math.abs(z - streamCenterZ(x)) < 1.15 : false);

  scatterGrassField({
    count: Math.round(360 * density),
    baseHex: '#4E6E2A',
    tipHex: '#D8B852',
    minR: 2.9,
    maxR: 12.8,
    scaleRange: [0.85, 1.45],
    heightScale: 1.38,
    blades: 5,
    width: 0.058,
    curl: 0.44,
    exclude: (x, z, y) => inStream(x, z, y) || (z > 1.8 && Math.abs(x) < 3.0),
    heightAt,
    wind,
    group,
    tr,
    rng,
  });
  // Shorter soft green forest floor grass tufts near clearing edge
  scatterGrassField({
    count: Math.round(240 * density),
    baseHex: '#35662B',
    tipHex: '#84A842',
    minR: 2.55,
    maxR: 10.5,
    scaleRange: [0.35, 0.68],
    exclude: inStream,
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Glowing Indian Monarch Butterflies fluttering in loops in front of Raja!
  const bfGroup = new THREE.Group();
  const bfOrange = createButterflyWingTexture('#FB923C', tr);
  const bfGold = createButterflyWingTexture('#FACC15', tr);
  const monarchs: { bf: AnimatedButterfly; glow: THREE.Sprite; idx: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const bf = createDetailedButterfly(i % 2 === 0 ? bfOrange : bfGold, tr);
    bf.group.scale.setScalar(1.38);
    const gm = tr.add(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 2 === 0 ? '#FDBA74' : '#FEF08A',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const glow = new THREE.Sprite(gm);
    glow.scale.set(0.48, 0.48, 1);
    bf.group.add(glow);
    bfGroup.add(bf.group);
    monarchs.push({ bf, glow, idx: i });
  }
  bfGroup.visible = false;
  group.add(bfGroup);

  let actTimer = 0;

  return {
    waters: [water],
    diyas: [],
    updateScene: () => {},
    triggerActivity: (dur) => {
      actTimer = dur;
      bfGroup.visible = true;
    },
    updateActivity: (dt, elapsed) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      for (const m of monarchs) {
        const ph = m.idx * 1.25;
        const t = elapsed * 2.5 + ph;
        const nx = Math.sin(t) * 1.35;
        const ny = 1.4 + Math.cos(t * 1.45) * 0.45 + (m.idx % 2) * 0.22;
        const nz = 1.05 + Math.sin(t * 2) * 0.42;
        const dx = nx - m.bf.group.position.x;
        const dz = nz - m.bf.group.position.z;
        if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
          m.bf.group.rotation.y = Math.atan2(dx, dz);
        }
        m.bf.group.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * 22 + ph) * 0.86;
        m.bf.leftWing.rotation.y = flap;
        m.bf.rightWing.rotation.y = -flap;
        const pulse = 0.45 + Math.sin(elapsed * 8 + ph) * 0.2;
        m.glow.material.opacity = pulse;
      }
      if (actTimer <= 0) bfGroup.visible = false;
    },
  };
}

// ===========================================================================
// 4. MAYUR — ROYAL MONSOON BANYAN GARDEN (Rajbagh)
// ===========================================================================
function buildMayurHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt, pondCenter } = terrain;
  const batch = new Batch(tr);
  const diyas: DiyaLamp[] = [];
  const glowTex = createSoftGlowTexture(tr);

  const banyanBark = createBarkTextures('banyan', tr);
  const sandstoneTex = createCarvedStoneTexture('sandstone', tr);

  batch.define('banyanBark', new THREE.MeshStandardMaterial({ map: banyanBark.map, bumpMap: banyanBark.bumpMap, bumpScale: 0.065, roughness: 0.9 }));
  batch.define('sandstone', new THREE.MeshStandardMaterial({ map: sandstoneTex.map, bumpMap: sandstoneTex.bumpMap, bumpScale: 0.06, roughness: 0.82 }));
  batch.define('darkStone', new THREE.MeshStandardMaterial({ color: '#B47244', bumpMap: sandstoneTex.bumpMap, bumpScale: 0.05, roughness: 0.84 }));
  batch.define('brass', new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.24, metalness: 0.85 }));

  // Subtle Carved Sandstone Royal Garden Courtyard Medallion & Path leading toward the Arch
  const pathMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: sandstoneTex.map,
      bumpMap: sandstoneTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const medallionGeo = tr.add(new THREE.RingGeometry(1.75, 2.25, 32));
  medallionGeo.rotateX(-Math.PI / 2);
  const medallion = new THREE.Mesh(medallionGeo, pathMat);
  medallion.position.set(0, 0.012, 0);
  medallion.receiveShadow = true;
  group.add(medallion);

  const stepStoneGeo = tr.add(new THREE.CylinderGeometry(0.42, 0.45, 0.03, 12));
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const sx = lerp(0.95, 2.35, t);
    const sz = lerp(-1.55, -3.5, t);
    const st = new THREE.Mesh(stepStoneGeo, pathMat);
    st.position.set(sx, heightAt(sx, sz) + 0.012, sz);
    st.receiveShadow = true;
    group.add(st);
  }

  // Majestic Ancient Banyan Tree with Wide Sweeping Canopy & Hanging Aerial Prop Roots!
  const banyanLeaves = makeFoliageBank('banyan', Math.round(135 * density) + 38, wind, tr, {
    w: 1.75,
    h: 1.75,
    crossed: true,
    amp: 0.075,
  });
  addOrganicTree({
    x: -4.75,
    z: -3.55,
    baseY: heightAt(-4.75, -3.55),
    height: 5.4,
    trunkRadius: 0.46,
    canopySpread: 3.7,
    boughCount: 7,
    leafCount: Math.round(52 * density) + 16,
    leafScale: 1.24,
    leafBaseColor: '#D6F5C4',
    barkKey: 'banyanBark',
    aerialRoots: Math.round(12 * density) + 5,
    heightAt,
    batch,
    leafBank: banyanLeaves,
    rng,
  });
  // Companion heritage tree behind the right garden wall
  addOrganicTree({
    x: 6.5,
    z: -6.2,
    baseY: heightAt(6.5, -6.2),
    height: 5.2,
    trunkRadius: 0.34,
    canopySpread: 2.8,
    boughCount: 5,
    leafCount: Math.round(28 * density) + 10,
    leafScale: 1.12,
    leafBaseColor: '#CEEEBE',
    barkKey: 'banyanBark',
    aerialRoots: 4,
    heightAt,
    batch,
    leafBank: banyanLeaves,
    rng,
  });
  banyanLeaves.build(group, { cast: false, receive: true }, tr);

  // Carved Rajasthani / Mughal Sandstone Garden Arch Pavilion (Chhatri / Jharokha)
  const archOrigin = new THREE.Vector3(3.0, heightAt(3.0, -4.45), -4.45);
  const archRot = -0.4;
  const archMat4 = composeMatrix(archOrigin.x, archOrigin.y, archOrigin.z, 0, archRot, 0, 1).clone();
  const addArchPart = (key: string, geo: THREE.BufferGeometry, lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0) => {
    const localM = composeMatrix(lx, ly, lz, rx, ry, rz, 1).clone();
    const worldM = archMat4.clone().multiply(localM);
    batch.addMatrix(key, geo, worldM);
  };

  // Two-tier carved plinth
  const plinth1 = new THREE.BoxGeometry(3.8, 0.24, 1.45);
  const plinth2 = new THREE.BoxGeometry(3.35, 0.2, 1.15);
  addArchPart('darkStone', plinth1, 0, 0.12, 0);
  addArchPart('sandstone', plinth2, 0, 0.34, 0);
  plinth1.dispose();
  plinth2.dispose();

  // Fluted sandstone pillars + carved lotus bases & Rajasthani bracket capitals (madalas)
  const baseGeo = new THREE.BoxGeometry(0.56, 0.3, 0.56);
  const shaftGeo = new THREE.CylinderGeometry(0.2, 0.23, 2.55, 8);
  const capGeo = new THREE.CylinderGeometry(0.36, 0.22, 0.28, 8);
  const bracketGeo = new THREE.BoxGeometry(0.86, 0.2, 0.36);
  for (const px of [-1.22, 1.22]) {
    addArchPart('darkStone', baseGeo, px, 0.59, 0);
    addArchPart('sandstone', shaftGeo, px, 2.02, 0);
    addArchPart('darkStone', capGeo, px, 3.36, 0);
    addArchPart('sandstone', bracketGeo, px, 3.55, 0);
  }
  baseGeo.dispose();
  shaftGeo.dispose();
  capGeo.dispose();
  bracketGeo.dispose();

  // Decorative scalloped Mughal arch spandrels + carved lintel + overhanging chhajja eaves
  const lintelGeo = new THREE.BoxGeometry(3.45, 0.34, 0.62);
  addArchPart('sandstone', lintelGeo, 0, 3.76, 0);
  lintelGeo.dispose();

  // Scalloped arch cusp accents under the lintel
  const cuspGeo = new THREE.TorusGeometry(0.24, 0.055, 6, 12, Math.PI);
  for (let c = -2; c <= 2; c++) {
    addArchPart('darkStone', cuspGeo, c * 0.42, 3.44 - Math.abs(c) * 0.14, 0, 0, 0, Math.PI);
  }
  cuspGeo.dispose();

  // Sloped Rajasthani overhanging eaves (chhajja)
  const eaveGeo = new THREE.BoxGeometry(3.75, 0.1, 0.52);
  addArchPart('darkStone', eaveGeo, 0, 3.92, 0.42, 0.36);
  addArchPart('darkStone', eaveGeo, 0, 3.92, -0.42, -0.36);
  eaveGeo.dispose();

  // Ribbed Lotus Chhatri Dome + Brass Kalash Finial
  const drumGeo = new THREE.CylinderGeometry(0.76, 0.82, 0.26, 16);
  addArchPart('sandstone', drumGeo, 0, 4.08, 0);
  const domeGeo = new THREE.SphereGeometry(0.78, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  addArchPart('sandstone', domeGeo, 0, 4.18, 0);
  const finialGeo = new THREE.ConeGeometry(0.11, 0.38, 10);
  addArchPart('brass', finialGeo, 0, 5.12, 0);
  const finialOrb = new THREE.SphereGeometry(0.095, 10, 8);
  addArchPart('brass', finialOrb, 0, 4.96, 0);
  drumGeo.dispose();
  domeGeo.dispose();
  finialGeo.dispose();
  finialOrb.dispose();

  // Warm glowing Earthen Diyas on the Royal Arch Plinth Steps
  for (const [lx, lz, ph] of [[-1.35, 0.52, 0.3], [1.35, 0.52, 2.2]] as [number, number, number][]) {
    const wp = new THREE.Vector3(lx, 0.24, lz).applyMatrix4(archMat4);
    const diya = createDiyaLamp(wp.x, wp.y, wp.z, glowTex, tr, ph);
    group.add(diya.group);
    diyas.push(diya);
  }

  // Serene Stone-Edged Lotus Pond at pondCenter (-2.55, -3.55, r = 1.95)
  const [pcx, pcz, pcr] = pondCenter ?? [-2.55, -3.55, 1.95];
  const pondGeo = new THREE.CircleGeometry(pcr, 32);
  const water = buildAnimatedWater(
    pondGeo,
    { shallowHex: '#28C9B8', deepHex: '#0F6F6D', flowSpeed: [0.06, 0.04], isCircularPond: true, opacity: 0.88 },
    tr
  );
  water.mesh.position.set(pcx, 0.04, pcz);
  group.add(water.mesh);

  // Dressed Sandstone Coping Stones ringing the Lotus Pond
  const copingGeo = new THREE.BoxGeometry(0.56, 0.16, 0.28);
  const copingCount = 22;
  for (let i = 0; i < copingCount; i++) {
    const a = (i / copingCount) * Math.PI * 2;
    const cx = pcx + Math.cos(a) * (pcr + 0.06);
    const cz = pcz + Math.sin(a) * (pcr + 0.06);
    batch.add(i % 2 === 0 ? 'sandstone' : 'darkStone', copingGeo, {
      p: [cx, Math.max(0.02, heightAt(cx, cz)) + 0.05, cz],
      r: [0, -a + Math.PI / 2, 0],
    });
  }
  copingGeo.dispose();

  // Blooming Pink Lotuses & Notched Pads floating on the Pond
  const lotuses: FloatingLotusItem[] = buildLotusCluster(
    [
      [pcx - 0.55, pcz + 0.45, true],
      [pcx + 0.65, pcz + 0.25, true],
      [pcx - 0.15, pcz - 0.55, true],
      [pcx + 0.35, pcz - 0.72, false],
      [pcx - 0.92, pcz - 0.28, false],
      [pcx + 0.85, pcz + 0.78, false],
    ],
    0.04,
    group,
    tr,
    rng
  );

  // Flowering Coral-Red & Pink Hibiscus Shrubs + Lush Garden Ferns
  const hibiscusBank = makeFoliageBank('hibiscus', 72, wind, tr, {
    w: 1.05,
    h: 1.05,
    crossed: true,
    amp: 0.08,
  });
  const shrubCenters: [number, number][] = [
    [4.6, -2.5], [5.1, -3.8], [0.9, -5.2], [-4.8, -1.3], [4.4, -0.8], [-0.4, -5.6],
  ];
  const hCol = new THREE.Color('#FFFFFF');
  for (const [sx, sz] of shrubCenters) {
    const sy = heightAt(sx, sz);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rng();
      hibiscusBank.push(
        composeMatrix(sx + Math.cos(a) * 0.34, sy + 0.52 + rng() * 0.22, sz + Math.sin(a) * 0.34, 0, rng() * 6, 0, 0.82 + rng() * 0.25),
        hCol
      );
    }
  }
  hibiscusBank.build(group, { cast: false, receive: true }, tr);

  const fernBank = makeFoliageBank('fern', Math.round(70 * density) + 18, wind, tr, {
    w: 0.82,
    h: 1.0,
    crossed: false,
    windMode: 'grass',
    amp: 0.08,
  });
  for (const [fx, fz, sc] of [
    [-4.3, -2.3, 0.9], [-3.8, -5.1, 0.95], [1.4, -4.6, 0.85], [4.2, -3.5, 0.95], [-1.0, -5.0, 0.85],
  ] as [number, number, number][]) {
    addFernRosette(fx, heightAt(fx, fz), fz, sc, 5, fernBank, rng);
  }
  fernBank.build(group, { cast: false, receive: true }, tr);

  // Lush Manicured Monsoon Garden Lawn Tufts (outside central stage & pond)
  scatterGrassField({
    count: Math.round(420 * density),
    baseHex: '#236B38',
    tipHex: '#6BC45E',
    minR: 2.65,
    maxR: 13.0,
    scaleRange: [0.34, 0.66],
    exclude: (x, z, y) => y < -0.02 || Math.hypot(x - pcx, z - pcz) < pcr + 0.35 || Math.hypot(x - 3.0, z + 4.45) < 2.2,
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Magical Sparkling Monsoon Mist & Iridescent Petal/Raindrop Shimmer!
  const danceFxGroup = new THREE.Group();
  const cloudMat = tr.add(new THREE.MeshStandardMaterial({ color: '#E0F4FF', roughness: 0.65, transparent: true, opacity: 0.88 }));
  const puffGeo = tr.add(new THREE.SphereGeometry(1, 14, 12));
  [[-0.55, 3.65, 0, 0.52], [0.08, 3.85, 0.08, 0.68], [0.65, 3.62, -0.05, 0.5]].forEach(([cx, cy, cz, cr]) => {
    const p = new THREE.Mesh(puffGeo, cloudMat);
    p.position.set(cx, cy, cz);
    p.scale.set(cr * 1.25, cr * 0.82, cr);
    danceFxGroup.add(p);
  });

  // Shimmering iridescent raindrops & drifting peacock-teal/gold/rose mist sparkles
  const shimmerDrops: { sprite: THREE.Sprite; angle: number; radius: number; phase: number; speed: number }[] = [];
  const iridCols = ['#38BDF8', '#2DD4BF', '#F472B6', '#FDE047', '#BAE6FD'];
  for (let i = 0; i < 34; i++) {
    const sm = tr.add(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: iridCols[i % iridCols.length],
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    danceFxGroup.add(sp);
    shimmerDrops.push({
      sprite: sp,
      angle: (i / 34) * Math.PI * 2,
      radius: 0.65 + rng() * 1.15,
      phase: rng(),
      speed: 0.55 + rng() * 0.55,
    });
  }
  danceFxGroup.visible = false;
  group.add(danceFxGroup);

  let actTimer = 0;

  return {
    waters: [water],
    diyas,
    updateScene: (_dt, elapsed) => {
      for (const fl of lotuses) {
        fl.obj.position.y = fl.baseY + Math.sin(elapsed * 1.6 + fl.phase) * 0.014;
      }
    },
    triggerActivity: (dur) => {
      actTimer = dur;
      danceFxGroup.visible = true;
    },
    updateActivity: (dt, elapsed) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      const fade = Math.min(1, actTimer * 2.2);
      danceFxGroup.position.x = Math.sin(elapsed * 1.5) * 0.28;
      for (const d of shimmerDrops) {
        const u = (d.phase + elapsed * d.speed) % 1;
        const a = d.angle + elapsed * 1.3;
        d.sprite.position.set(
          Math.cos(a) * d.radius,
          lerp(3.5, 0.35, u),
          Math.sin(a) * d.radius * 0.85
        );
        const sz = (0.16 + Math.sin(u * Math.PI) * 0.18) * fade;
        d.sprite.scale.set(sz, sz * 1.35, 1);
        d.sprite.material.opacity = Math.sin(u * Math.PI) * 0.92 * fade;
      }
      if (actTimer <= 0) danceFxGroup.visible = false;
    },
  };
}

// ===========================================================================
// 5. MITTHU — SUN-DRENCHED MANGO & GUAVA ORCHARD (Aam ka Bagh)
// ===========================================================================
function buildMitthuHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt } = terrain;
  const batch = new Batch(tr);
  const glowTex = createSoftGlowTexture(tr);

  const mangoBark = createBarkTextures('mango', tr);
  batch.define('mangoBark', new THREE.MeshStandardMaterial({ map: mangoBark.map, bumpMap: mangoBark.bumpMap, bumpScale: 0.065, roughness: 0.88 }));
  batch.define('fenceWood', new THREE.MeshStandardMaterial({ color: '#8C6239', roughness: 0.88 }));
  batch.define('mangoFruit', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34 }), { vcolor: true });
  batch.define('guavaFruit', new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.44 }));
  batch.define('blossom', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), { vcolor: true });

  const mangoGeo = createMangoGeometry();
  const guavaGeo = new THREE.SphereGeometry(0.125, 10, 10);
  const stemGeo = new THREE.CylinderGeometry(0.01, 0.012, 0.14, 5);

  const mangoLeaves = makeFoliageBank('mango', Math.round(210 * density) + 55, wind, tr, {
    w: 1.55,
    h: 1.55,
    crossed: true,
    amp: 0.08,
  });

  // -------------------------------------------------------------------------
  // SIGNATURE PERCH BRANCH — PRECISION FIT FOR MITTHU'S FEET!
  // Mitthu's gripping feet sit at (±0.14, 1.18, 0.04).
  // Branch passes smoothly through (0, 1.088, 0.035) with r = 0.096 (top y = 1.184)
  // so Mitthu's claws hug the organic gnarled bough naturally with zero clipping!
  // -------------------------------------------------------------------------
  const perchTrunkX = 2.75;
  const perchTrunkZ = -0.45;
  const perchTrunkGeo = taperedTube(
    [
      new THREE.Vector3(perchTrunkX, heightAt(perchTrunkX, perchTrunkZ) - 0.18, perchTrunkZ),
      new THREE.Vector3(perchTrunkX - 0.14, 1.35, perchTrunkZ + 0.05),
      new THREE.Vector3(perchTrunkX + 0.15, 2.75, perchTrunkZ - 0.2),
      new THREE.Vector3(perchTrunkX + 0.65, 4.05, perchTrunkZ - 0.55),
    ],
    (t) => lerp(0.38, 0.16, t),
    9,
    10,
    2.6,
    0xffffff,
    true
  );
  batch.add('mangoBark', perchTrunkGeo);
  perchTrunkGeo.dispose();

  // Organic gnarled horizontal perch bough extending from right trunk past Mitthu
  const perchPts = [
    new THREE.Vector3(2.6, 1.42, -0.34),
    new THREE.Vector3(1.45, 1.19, -0.06),
    new THREE.Vector3(0.45, 1.1, 0.025),
    new THREE.Vector3(0.0, 1.088, 0.035),
    new THREE.Vector3(-0.48, 1.085, 0.02),
    new THREE.Vector3(-1.38, 1.2, -0.12),
    new THREE.Vector3(-2.12, 1.44, -0.28),
  ];
  const perchGeo = taperedTube(
    perchPts,
    (t) => lerp(0.178, 0.034, Math.pow(t, 0.85)),
    10,
    18,
    3.2,
    0xffffff,
    true
  );
  batch.add('mangoBark', perchGeo);
  perchGeo.dispose();

  // Small decorative leafy side twigs ONLY on far ends (x < -1.1 or x > 1.2) — keeps Mitthu's flight zone wide open!
  const leftTwig = taperedTube(
    [new THREE.Vector3(-1.32, 1.2, -0.1), new THREE.Vector3(-1.75, 1.56, -0.28), new THREE.Vector3(-2.18, 1.82, -0.32)],
    (t) => lerp(0.055, 0.018, t),
    6,
    6,
    1.2,
    0xffffff,
    true
  );
  const rightTwig = taperedTube(
    [new THREE.Vector3(1.42, 1.2, -0.06), new THREE.Vector3(1.88, 1.58, 0.16), new THREE.Vector3(2.25, 1.85, 0.22)],
    (t) => lerp(0.06, 0.02, t),
    6,
    6,
    1.2,
    0xffffff,
    true
  );
  batch.add('mangoBark', leftTwig);
  batch.add('mangoBark', rightTwig);
  leftTwig.dispose();
  rightTwig.dispose();

  // Leaf sprays & juicy hanging mangoes/guavas right on the perch ends!
  const leafCol = new THREE.Color('#DCF5C4');
  for (const [lx, ly, lz, sc] of [
    [-2.05, 1.62, -0.28, 0.72],
    [-1.78, 1.72, -0.32, 0.65],
    [2.18, 1.85, 0.2, 0.76],
    [3.0, 3.9, -0.75, 1.25],
    [3.55, 4.25, -1.0, 1.2],
    [2.6, 4.35, -1.15, 1.15],
  ] as [number, number, number, number][]) {
    mangoLeaves.push(composeMatrix(lx, ly, lz, (rng() - 0.5) * 0.4, rng() * 6, (rng() - 0.5) * 0.4, sc), leafCol);
  }
  // Ripe hanging golden mangoes & green guava on perch branch ends
  for (const [fx, fy, fz, isMango] of [
    [-1.42, 0.96, -0.1, true],
    [-1.78, 1.12, -0.22, false],
    [1.46, 0.96, -0.02, true],
    [1.82, 1.16, 0.1, true],
  ] as [number, number, number, boolean][]) {
    batch.add('mangoBark', stemGeo, { p: [fx, fy + 0.16, fz] });
    batch.add(isMango ? 'mangoFruit' : 'guavaFruit', isMango ? mangoGeo : guavaGeo, {
      p: [fx, fy, fz],
      r: [0.1, rng() * 6, 0.08],
      s: isMango ? 1.05 : 1.0,
    });
  }

  // Soft pink & ivory orchard blossom florets on the perch twigs
  const budGeo = new THREE.IcosahedronGeometry(0.055, 0);
  for (const [bx, by, bz] of [
    [-1.65, 1.48, -0.22], [-1.92, 1.66, -0.3], [-1.52, 1.4, -0.18],
    [1.76, 1.5, 0.12], [2.05, 1.72, 0.2], [1.92, 1.62, 0.16],
  ]) {
    batch.add('blossom', budGeo, { p: [bx, by, bz], tint: rng() > 0.45 ? '#FDA4AF' : '#FFFBEB' });
  }
  budGeo.dispose();

  // Lush Sun-Drenched Mango & Guava Orchard Trees framing the sunlit meadow!
  const orchardTrees: [number, number, number, boolean][] = [
    [-4.1, -3.5, 4.7, true],
    [4.0, -3.9, 5.0, true],
    [-6.6, -6.9, 5.3, false],
    [0.3, -7.8, 5.2, true],
    [6.8, -6.6, 5.1, false],
  ];
  for (const [tx, tz, h, isMangoTree] of orchardTrees) {
    addOrganicTree({
      x: tx,
      z: tz,
      baseY: heightAt(tx, tz),
      height: h,
      trunkRadius: 0.32,
      canopySpread: 2.85,
      boughCount: 6,
      leafCount: Math.round(32 * density) + 10,
      leafScale: 1.15,
      leafBaseColor: isMangoTree ? '#D8F2BC' : '#CBEBB2',
      barkKey: 'mangoBark',
      fruits: [
        {
          batchKey: isMangoTree ? 'mangoFruit' : 'guavaFruit',
          geo: isMangoTree ? mangoGeo : guavaGeo,
          count: Math.round(7 * density) + 3,
          scale: isMangoTree ? 1.18 : 1.12,
        },
      ],
      heightAt,
      batch,
      leafBank: mangoLeaves,
      rng,
    });
  }
  mangoGeo.dispose();
  guavaGeo.dispose();
  stemGeo.dispose();
  mangoLeaves.build(group, { cast: false, receive: true }, tr);

  // Sunny Rustic Wooden Orchard Fence curving behind the grove
  const fPost = new THREE.CylinderGeometry(0.065, 0.08, 1.18, 7);
  const fRail = new THREE.CylinderGeometry(0.036, 0.036, 2.05, 6);
  fRail.rotateZ(Math.PI / 2);
  for (let i = -4; i <= 4; i++) {
    const fx = i * 1.9;
    const fz = -5.4 - Math.cos(i * 0.35) * 0.75;
    const fy = heightAt(fx, fz);
    batch.add('fenceWood', fPost, { p: [fx, fy + 0.56, fz], r: [(rng() - 0.5) * 0.06, 0, (rng() - 0.5) * 0.06] });
    if (i < 4) {
      const nx = (i + 1) * 1.9;
      const nz = -5.4 - Math.cos((i + 1) * 0.35) * 0.75;
      const rot = -Math.atan2(nz - fz, nx - fx);
      const midY = (fy + heightAt(nx, nz)) * 0.5;
      batch.add('fenceWood', fRail, { p: [(fx + nx) * 0.5, midY + 0.42, (fz + nz) * 0.5], r: [0, rot, 0] });
      batch.add('fenceWood', fRail, { p: [(fx + nx) * 0.5, midY + 0.85, (fz + nz) * 0.5], r: [0, rot, 0] });
    }
  }
  fPost.dispose();
  fRail.dispose();

  // Blooming Meadow Wildflowers & Sunlit Orchard Grass
  const wfBank = makeFoliageBank('wildflower', Math.round(52 * density) + 14, wind, tr, {
    w: 0.65,
    h: 0.72,
    crossed: false,
    windMode: 'grass',
    amp: 0.1,
  });
  const wCol = new THREE.Color('#FFFFFF');
  for (let i = 0; i < Math.round(44 * density) + 12; i++) {
    const a = rng() * Math.PI * 2;
    const r = 2.7 + rng() * 7.5;
    const wx = Math.cos(a) * r;
    const wz = Math.sin(a) * r;
    if (wz > 2.2 && Math.abs(wx) < 2.6) continue;
    wfBank.push(composeMatrix(wx, heightAt(wx, wz) - 0.02, wz, 0, rng() * Math.PI, 0, 0.78 + rng() * 0.45), wCol);
  }
  wfBank.build(group, { cast: false, receive: true }, tr);

  scatterGrassField({
    count: Math.round(360 * density),
    baseHex: '#467E32',
    tipHex: '#A6CC4C',
    minR: 2.55,
    maxR: 13.0,
    scaleRange: [0.36, 0.72],
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Swirling Vortex of Pink, White & Gold Orchard Blossom Petals around Mitthu's Loop!
  const blossomGroup = new THREE.Group();
  const petalGeo = tr.add(new THREE.CircleGeometry(0.088, 6));
  const petalMats = ['#FDA4AF', '#FFFBEB', '#FEF08A', '#FBCFE8'].map((col) =>
    tr.add(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }))
  );
  const swirlItems: { mesh: THREE.Object3D; angle: number; radius: number; baseY: number; speed: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    blossomGroup.add(m);
    swirlItems.push({
      mesh: m,
      angle: (i / 30) * Math.PI * 2,
      radius: 0.85 + (i % 5) * 0.24,
      baseY: 1.25 + (i % 6) * 0.34,
      speed: 2.2 + (i % 4) * 0.45,
    });
  }
  // Golden nectar sparkle sprites mixed in
  for (let i = 0; i < 10; i++) {
    const sm = tr.add(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#FEF08A',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    sp.scale.set(0.24, 0.24, 1);
    blossomGroup.add(sp);
    swirlItems.push({
      mesh: sp,
      angle: (i / 10) * Math.PI * 2,
      radius: 1.15 + rng() * 0.5,
      baseY: 1.55 + rng() * 1.4,
      speed: 2.8,
    });
  }
  blossomGroup.visible = false;
  group.add(blossomGroup);

  let actTimer = 0;
  let actDuration = 2.8;

  return {
    waters: [],
    diyas: [],
    updateScene: () => {},
    triggerActivity: (dur) => {
      actDuration = dur;
      actTimer = dur;
      blossomGroup.visible = true;
    },
    updateActivity: (dt, elapsed) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      const t = actDuration - actTimer;
      const lift = Math.sin(Math.min(1, t / actDuration) * Math.PI) * 0.85;
      for (const item of swirlItems) {
        const a = item.angle + t * item.speed;
        item.mesh.position.set(
          Math.cos(a) * item.radius,
          item.baseY + lift + Math.sin(elapsed * 3.5 + item.angle) * 0.22,
          Math.sin(a) * item.radius * 0.85
        );
        item.mesh.rotation.x += dt * 3.2;
        item.mesh.rotation.y += dt * 2.5;
      }
      if (actTimer <= 0) blossomGroup.visible = false;
    },
  };
}

// ===========================================================================
// 6. CHINTU — HERITAGE HAMPI / TEMPLE BANYAN STEPS (Hampi Mandir)
// ===========================================================================
function buildChintuHabitat(ctx: SceneBuildContext): SceneBuildResult {
  const { group, wind, terrain, tr, rng, density } = ctx;
  const { heightAt } = terrain;
  const batch = new Batch(tr);
  const diyas: DiyaLamp[] = [];
  const glowTex = createSoftGlowTexture(tr);

  const graniteTex = createCarvedStoneTexture('granite', tr);
  const banyanBark = createBarkTextures('banyan', tr);

  batch.define('granite', new THREE.MeshStandardMaterial({ map: graniteTex.map, bumpMap: graniteTex.bumpMap, bumpScale: 0.07, roughness: 0.88 }));
  batch.define('darkGranite', new THREE.MeshStandardMaterial({ color: '#9E7B56', bumpMap: graniteTex.bumpMap, bumpScale: 0.06, roughness: 0.9 }));
  batch.define('banyanBark', new THREE.MeshStandardMaterial({ map: banyanBark.map, bumpMap: banyanBark.bumpMap, bumpScale: 0.065, roughness: 0.9 }));
  batch.define('boulder', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { vcolor: true });
  batch.define('brass', new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.25, metalness: 0.86 }));

  // 4 Broad Weathered Carved Hampi Granite Temple Steps
  for (let s = 0; s < 4; s++) {
    const width = 8.4 - s * 0.35;
    const stepGeo = new THREE.BoxGeometry(width, 0.32, 1.18);
    batch.add(s % 2 === 0 ? 'granite' : 'darkGranite', stepGeo, { p: [0, 0.16 + s * 0.3, -3.55 - s * 0.95] });
    stepGeo.dispose();
  }
  // Low weathered broken temple flank walls
  const flankWall = new THREE.BoxGeometry(2.6, 1.05, 0.56);
  batch.add('granite', flankWall, { p: [-5.1, heightAt(-5.1, -3.4) + 0.5, -3.4], r: [0, 0.28, 0] });
  batch.add('granite', flankWall, { p: [5.1, heightAt(5.1, -3.4) + 0.5, -3.4], r: [0, -0.28, 0] });
  flankWall.dispose();

  // Sculpted Vijayanagara / Hampi Mandapa Stone Pillars with Fluted Octagonal Shafts & Lotus Capitals!
  const addMandapaPillar = (px: number, py: number, pz: number, hScale = 1.0) => {
    const hB1 = 0.34;
    const hB2 = 0.66 * hScale;
    const hShaft = 1.4 * hScale;
    const hUp = 0.46 * hScale;
    const hCap = 0.28;
    const hCorbel = 0.26;

    const base1 = new THREE.BoxGeometry(0.86, hB1, 0.86);
    const base2 = new THREE.BoxGeometry(0.66, hB2, 0.66);
    const shaft = new THREE.CylinderGeometry(0.27, 0.3, hShaft, 8);
    const upperSq = new THREE.BoxGeometry(0.62, hUp, 0.62);
    const lotusCap = new THREE.CylinderGeometry(0.56, 0.3, hCap, 8);
    const corbel = new THREE.BoxGeometry(1.18, hCorbel, 0.62);

    let y = py;
    batch.add('darkGranite', base1, { p: [px, y + hB1 * 0.5, pz] });
    y += hB1;
    batch.add('granite', base2, { p: [px, y + hB2 * 0.5, pz] });
    y += hB2;
    batch.add('granite', shaft, { p: [px, y + hShaft * 0.5, pz] });
    y += hShaft;
    batch.add('granite', upperSq, { p: [px, y + hUp * 0.5, pz] });
    y += hUp;
    batch.add('darkGranite', lotusCap, { p: [px, y + hCap * 0.5, pz] });
    y += hCap;
    batch.add('darkGranite', corbel, { p: [px, y + hCorbel * 0.5, pz] });

    base1.dispose();
    base2.dispose();
    shaft.dispose();
    upperSq.dispose();
    lotusCap.dispose();
    corbel.dispose();
  };

  addMandapaPillar(-3.15, 0.32, -3.7, 1.0);
  addMandapaPillar(3.15, 0.32, -3.7, 1.0);
  addMandapaPillar(-5.35, heightAt(-5.35, -5.3), -5.3, 0.88);
  addMandapaPillar(5.35, heightAt(5.35, -5.3), -5.3, 0.88);

  // Heavy Carved Stone Lintel Beam (Uttira) & Cornice spanning the main mandapa
  const beamGeo = new THREE.BoxGeometry(7.7, 0.44, 0.76);
  const corniceGeo = new THREE.BoxGeometry(8.1, 0.18, 1.06);
  batch.add('granite', beamGeo, { p: [0, 3.94, -3.7] });
  batch.add('darkGranite', corniceGeo, { p: [0, 4.25, -3.7] });
  beamGeo.dispose();
  corniceGeo.dispose();

  // Gently Swaying Hanging Brass Temple Bells beneath the Mandapa Lintel!
  const bells: { pivot: THREE.Group; phase: number }[] = [];
  const chainGeo = tr.add(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 5));
  const bellGeo = tr.add(new THREE.LatheGeometry([
    new THREE.Vector2(0.02, 0.24),
    new THREE.Vector2(0.07, 0.2),
    new THREE.Vector2(0.11, 0.1),
    new THREE.Vector2(0.15, 0.0),
    new THREE.Vector2(0.12, 0.0),
  ], 12));
  const brassMat = tr.add(new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.24, metalness: 0.88 }));
  for (const [bx, ph] of [[-1.55, 0.4], [1.55, 2.2]] as [number, number][]) {
    const pivot = new THREE.Group();
    pivot.position.set(bx, 3.7, -3.55);
    const chain = new THREE.Mesh(chainGeo, brassMat);
    chain.position.y = -0.28;
    const bell = new THREE.Mesh(bellGeo, brassMat);
    bell.position.y = -0.72;
    bell.castShadow = true;
    pivot.add(chain, bell);
    group.add(pivot);
    bells.push({ pivot, phase: ph });
  }

  // Warm Glowing Earthen Diyas on the Hampi Temple Steps
  for (const [dx, dy, dz, ph] of [
    [-2.4, 0.32, -3.15, 0.2],
    [2.4, 0.32, -3.15, 1.9],
    [0, 0.62, -4.05, 3.4],
  ] as [number, number, number, number][]) {
    const diya = createDiyaLamp(dx, dy, dz, glowTex, tr, ph);
    group.add(diya.group);
    diyas.push(diya);
  }

  // Sweeping Ancient Temple Banyan Tree arching overhead with Hanging Jungle Vines!
  const banyanLeaves = makeFoliageBank('banyan', Math.round(115 * density) + 32, wind, tr, {
    w: 1.65,
    h: 1.65,
    crossed: true,
    amp: 0.08,
  });
  addOrganicTree({
    x: -5.2,
    z: -4.6,
    baseY: heightAt(-5.2, -4.6),
    height: 5.5,
    trunkRadius: 0.42,
    canopySpread: 3.6,
    boughCount: 6,
    leafCount: Math.round(45 * density) + 14,
    leafScale: 1.18,
    leafBaseColor: '#D4F0BC',
    barkKey: 'banyanBark',
    aerialRoots: Math.round(9 * density) + 4,
    heightAt,
    batch,
    leafBank: banyanLeaves,
    rng,
  });

  // Sweeping overhanging banyan bough arching across the mandapa & clearing top
  const overBough = taperedTube(
    [
      new THREE.Vector3(-4.5, 4.1, -4.2),
      new THREE.Vector3(-2.1, 4.85, -2.2),
      new THREE.Vector3(0.2, 4.95, -0.35),
      new THREE.Vector3(2.8, 4.65, -2.4),
    ],
    (t) => lerp(0.22, 0.075, t),
    7,
    12,
    3.0,
    0xffffff,
    true
  );
  batch.add('banyanBark', overBough);
  overBough.dispose();
  // Ambient draped background jungle vines hanging from temple arch & bough
  for (const [vx, topY, vz, len] of [
    [-2.2, 4.15, -3.35, 1.95],
    [-1.1, 4.18, -3.4, 1.35],
    [1.4, 4.15, -3.35, 1.65],
    [2.5, 4.12, -3.4, 2.05],
  ]) {
    const vGeo = taperedTube(
      [
        new THREE.Vector3(vx, topY, vz),
        new THREE.Vector3(vx + 0.14, topY - len * 0.5, vz + 0.12),
        new THREE.Vector3(vx - 0.05, topY - len, vz + 0.05),
      ],
      (t) => lerp(0.036, 0.015, t),
      5,
      7,
      2.0,
      0xffffff,
      true
    );
    batch.add('banyanBark', vGeo);
    vGeo.dispose();
  }
  banyanLeaves.build(group, { cast: false, receive: true }, tr);

  // Vibrant Cascading Magenta Bougainvillea spilling over Temple Pillars, Lintel & Stone Walls!
  const bougBank = makeFoliageBank('bougainvillea', Math.round(68 * density) + 22, wind, tr, {
    w: 1.25,
    h: 1.25,
    crossed: true,
    amp: 0.09,
  });
  const bougSpots: [number, number, number, number][] = [
    [-3.15, 3.85, -3.25, 1.05], [-2.55, 4.25, -3.3, 0.95], [-3.4, 3.0, -3.22, 0.85], [-2.95, 2.35, -3.28, 0.72],
    [3.15, 3.88, -3.25, 1.05], [2.45, 4.25, -3.3, 0.92], [3.4, 3.05, -3.22, 0.88], [2.88, 2.45, -3.25, 0.72],
    [-4.8, 1.35, -3.15, 0.95], [4.95, 1.4, -3.12, 0.98], [5.4, 1.1, -2.95, 0.82],
    [0.15, 4.35, -3.35, 0.88], [-0.95, 4.3, -3.32, 0.82],
  ];
  const bCol = new THREE.Color('#FFFFFF');
  for (const [bx, by, bz, bs] of bougSpots) {
    bougBank.push(composeMatrix(bx, by, bz, (rng() - 0.5) * 0.4, rng() * 6, (rng() - 0.5) * 0.4, bs), bCol);
    bougBank.push(
      composeMatrix(bx + (rng() - 0.5) * 0.42, by - 0.25, bz + 0.14, (rng() - 0.5) * 0.4, rng() * 6, 0, bs * 0.78),
      bCol
    );
  }
  bougBank.build(group, { cast: false, receive: true }, tr);

  // Iconic Balanced Hampi Granite Boulders in warm ochre-tan granite!
  const boulderStacks: [number, number, number, boolean][] = [
    [-6.6, -7.2, 1.85, true],
    [6.4, -6.9, 1.75, true],
    [-7.8, -2.6, 1.35, true],
    [7.5, -2.8, 1.42, false],
    [-3.9, -1.6, 0.62, false],
    [4.1, -1.7, 0.58, false],
    [-1.4, -8.5, 1.65, true],
    [2.6, -8.8, 1.5, false],
  ];
  for (const [bx, bz, br, balancedTop] of boulderStacks) {
    const by = heightAt(bx, bz);
    const b1 = rockGeometry(rng, br, '#C29A6D', '#8C6B49', '#8A9858', 0.22, 0.74, 2);
    batch.add('boulder', b1, { p: [bx, by + br * 0.48, bz], r: [0, rng() * 6, 0] });
    b1.dispose();
    if (balancedTop) {
      const b2 = rockGeometry(rng, br * 0.58, '#CEAA7E', '#987551', null, 0.2, 0.78, 2);
      batch.add('boulder', b2, {
        p: [bx + (rng() - 0.5) * 0.35, by + br * 1.38, bz + (rng() - 0.5) * 0.25],
        r: [(rng() - 0.5) * 0.2, rng() * 6, (rng() - 0.5) * 0.2],
      });
      b2.dispose();
    }
  }

  // Sun-baked Golden Hampi Grass & Stone-Crevice Ferns
  const fernBank = makeFoliageBank('fern', Math.round(50 * density) + 12, wind, tr, {
    w: 0.76,
    h: 0.9,
    crossed: false,
    windMode: 'grass',
    amp: 0.08,
  });
  for (const [fx, fz, sc] of [
    [-3.8, -2.9, 0.82], [3.8, -2.9, 0.82], [-4.5, -1.6, 0.85], [4.6, -1.8, 0.8],
  ] as [number, number, number][]) {
    addFernRosette(fx, heightAt(fx, fz), fz, sc, 5, fernBank, rng);
  }
  fernBank.build(group, { cast: false, receive: true }, tr);

  scatterGrassField({
    count: Math.round(280 * density),
    baseHex: '#7A723A',
    tipHex: '#D2AE5C',
    minR: 2.75,
    maxR: 13.0,
    scaleRange: [0.36, 0.74],
    exclude: (x, z) => z < -3.0 && z > -7.2 && Math.abs(x) < 4.4,
    heightAt,
    wind,
    group,
    tr,
    rng,
  });

  batch.flush(group);

  // Activity Prop: Swinging Leafy Banyan Vine arcing across the clearing!
  const vinePivot = new THREE.Group();
  vinePivot.position.set(0, 4.85, 0.06);

  const vineCurveGeo = tr.add(
    taperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.06, -1.25, 0.03),
        new THREE.Vector3(-0.04, -2.55, 0.02),
        new THREE.Vector3(0.02, -3.72, 0),
      ],
      (t) => lerp(0.062, 0.042, t),
      7,
      12,
      3.5,
      0xffffff,
      true
    )
  );
  const vineMat = tr.add(new THREE.MeshStandardMaterial({ color: '#4B6B24', roughness: 0.82 }));
  const vineMesh = new THREE.Mesh(vineCurveGeo, vineMat);
  vineMesh.castShadow = true;
  vinePivot.add(vineMesh);

  // Lush vine leaves wrapped along the swinging vine
  const vLeafGeo = tr.add(cardGeometry(0.32, 0.42, 0.12, 'bottom', 2));
  const vLeafMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: createFoliageCardTexture('banyan', tr),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.72,
    })
  );
  for (let i = 0; i < 8; i++) {
    const lf = new THREE.Mesh(vLeafGeo, vLeafMat);
    lf.position.set(0, -0.45 - i * 0.42, 0);
    lf.rotation.set(0.4, (i * 1.9) % (Math.PI * 2), 0.3);
    vinePivot.add(lf);
  }
  vinePivot.visible = false;
  group.add(vinePivot);

  let actTimer = 0;
  let actDuration = 2.6;

  return {
    waters: [],
    diyas,
    updateScene: (_dt, elapsed, weather) => {
      const windAmp = weather === 'monsoon' ? 0.16 : 0.045;
      for (const b of bells) {
        b.pivot.rotation.z = Math.sin(elapsed * 2.4 + b.phase) * windAmp;
        b.pivot.rotation.x = Math.cos(elapsed * 1.9 + b.phase) * windAmp * 0.5;
      }
    },
    triggerActivity: (dur) => {
      actDuration = dur;
      actTimer = dur;
      vinePivot.visible = true;
    },
    updateActivity: (dt) => {
      if (actTimer <= 0) return;
      actTimer = Math.max(0, actTimer - dt);
      const t = actDuration - actTimer;
      // Sync pendulum arc with Chintu's vine swing (t < 1.3), then gentle free-damped swing during backflip!
      const damp = t < 1.3 ? 1.0 : Math.exp(-(t - 1.3) * 1.8);
      vinePivot.rotation.z = Math.sin(t * 4.5) * 0.38 * damp;
      if (actTimer <= 0) vinePivot.visible = false;
    },
  };
}

// ===========================================================================
// Dispatcher
// ===========================================================================
export function buildHabitatScene(ctx: SceneBuildContext): SceneBuildResult {
  switch (ctx.creatureId) {
    case 'shera':
      return buildSheraHabitat(ctx);
    case 'gaju':
      return buildGajuHabitat(ctx);
    case 'raja':
      return buildRajaHabitat(ctx);
    case 'mayur':
      return buildMayurHabitat(ctx);
    case 'mitthu':
      return buildMitthuHabitat(ctx);
    case 'chintu':
      return buildChintuHabitat(ctx);
  }
}
