import * as THREE from 'three';
import type { CreatureId, GraphicsQuality, WeatherMode } from '../data/creatures';
import {
  Batch,
  buildHorizonRidgeGeometry,
  buildTerrainGeometry,
  clamp01,
  composeMatrix,
  fbm,
  jitterCol,
  lerp,
  patchFoliage,
  sstep,
  taperedTube,
  type InstBank,
  type Rng,
  type Tracker,
  type WindUniforms,
} from './habitatCore';
import { createGroundTextures, createLotusPadTexture, createPalmFrondTexture } from './habitatTextures';

// ---------------------------------------------------------------------------
// 1. Sculpted Per-Biome Terrain + Seamless Distant Indian Horizon
// ---------------------------------------------------------------------------
export interface TerrainSystem {
  heightAt: (x: number, z: number) => number;
  riverShoreZ?: (x: number) => number;
  streamCenterZ?: (x: number) => number;
  pondCenter?: [number, number, number]; // x, z, radius
  horizonMat: THREE.MeshStandardMaterial;
}

export function buildHabitatTerrain(
  creatureId: CreatureId,
  quality: GraphicsQuality,
  group: THREE.Group,
  tr: Tracker,
  rng: Rng
): TerrainSystem {
  const riverShoreZ = (x: number) => -2.85 + Math.sin(x * 0.24) * 0.42 + Math.cos(x * 0.11) * 0.22;
  const streamCenterZ = (x: number) => -4.45 + Math.sin(x * 0.22 + 0.5) * 0.72;
  const pondCenter: [number, number, number] = [-2.55, -3.55, 1.95];

  const heightAt = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    // Strict flat clearing around creature origin so feet always rest cleanly on y = 0
    if (r <= 2.45) return 0;
    const clearBlend = sstep(2.45, 4.9, r);
    const outerBlend = sstep(7.5, 22, r);
    const n1 = fbm(x * 0.08 + 11.3, z * 0.08 - 5.7, 3) - 0.5;
    const n2 = fbm(x * 0.21 - 3.1, z * 0.21 + 8.4, 2) - 0.5;

    if (creatureId === 'shera') {
      // Flat village courtyard extending to walls, gently rising into sunlit farmland berms
      const yardFlat = sstep(4.6, 8.8, r);
      const backRise = sstep(-5.5, -18, z) * 1.45;
      return yardFlat * (0.45 + n1 * 1.15 + n2 * 0.25) + backRise * (0.65 + n1 * 0.5) + outerBlend * 0.9;
    }

    if (creatureId === 'gaju') {
      // River channel behind the clearing (z < shoreZ) + rising far bank & bamboo embankments
      const shore = riverShoreZ(x);
      const farBank = -13.2 + Math.sin(x * 0.14 + 1.2) * 1.1;
      let riverDip = 0;
      if (z < shore && z > farBank) {
        const intoNear = sstep(shore, shore - 1.45, z);
        const intoFar = sstep(farBank, farBank + 2.4, z);
        riverDip = -0.44 * intoNear * intoFar;
      }
      const farRise = sstep(farBank + 0.4, farBank - 10, z) * (2.2 + n1 * 1.6);
      const sideBank = sstep(3.2, 8.5, Math.abs(x)) * sstep(-2.4, 2.5, z) * (0.55 + n1 * 0.7);
      const bankRipples = clearBlend * (n1 * 0.35 + n2 * 0.14);
      // Keep river dip strictly outside r = 2.45
      return riverDip * sstep(2.45, 3.0, r) + farRise + sideBank + (riverDip < -0.05 ? 0 : bankRipples);
    }

    if (creatureId === 'raja') {
      // Dappled Sal forest clearing with babbling stream meandering through background
      const sc = streamCenterZ(x);
      const distStream = Math.abs(z - sc);
      const streamDip = -0.32 * (1 - sstep(0.65, 1.85, distStream)) * sstep(2.45, 3.3, r);
      const forestHummocks = clearBlend * (0.35 + n1 * 0.95 + n2 * 0.25) + outerBlend * (1.8 + n1 * 1.4);
      const hummockMask = sstep(1.1, 2.3, distStream);
      return streamDip + forestHummocks * hummockMask;
    }

    if (creatureId === 'mayur') {
      // Manicured royal garden lawn with carved lotus pond basin at (-2.55, -3.55)
      const pd = Math.hypot(x - pondCenter[0], z - pondCenter[1]);
      const pondDip = -0.38 * (1 - sstep(pondCenter[2] * 0.65, pondCenter[2] + 0.38, pd)) * sstep(2.45, 2.85, r);
      const gardenRise = sstep(5.5, 14, r) * (0.5 + n1 * 0.9 + n2 * 0.2) + outerBlend * 1.25;
      const pondMask = sstep(pondCenter[2] - 0.1, pondCenter[2] + 0.9, pd);
      return pondDip + gardenRise * pondMask;
    }

    if (creatureId === 'mitthu') {
      // Sun-drenched rolling mango & guava orchard slopes
      const orchardRoll = clearBlend * (0.25 + n1 * 0.95 + n2 * 0.24) + outerBlend * (1.9 + n1 * 1.5);
      const backSlope = sstep(-4.5, -19, z) * 1.35;
      return orchardRoll + backSlope;
    }

    // Chintu: Flat Hampi stone forecourt rising into rocky Karnataka hills & temple knolls
    const stepZone = z < -3.0 && z > -7.2 && Math.abs(x) < 4.5;
    const rockyRise = clearBlend * (0.32 + n1 * 1.15 + Math.abs(n2) * 0.45) + outerBlend * (2.3 + n1 * 1.9);
    return stepZone ? sstep(-3.0, -7.2, z) * 0.95 : rockyRise;
  };

  // Biome-specific vertex tinting for natural sunlight/shadow/moisture transitions
  const cCenter = new THREE.Color();
  const cOuter = new THREE.Color();
  const cWet = new THREE.Color();
  const cAccent = new THREE.Color();

  if (creatureId === 'shera') {
    cCenter.set('#FFF6E8');
    cOuter.set('#C7B882');
    cWet.set('#A87B50');
    cAccent.set('#8EAA64');
  } else if (creatureId === 'gaju') {
    cCenter.set('#F2FCE8');
    cOuter.set('#A8C994');
    cWet.set('#6D5E44');
    cAccent.set('#80B866');
  } else if (creatureId === 'raja') {
    cCenter.set('#FFF6DD');
    cOuter.set('#96AE7A');
    cWet.set('#6B5A42');
    cAccent.set('#C2A46C');
  } else if (creatureId === 'mayur') {
    cCenter.set('#F4FDE8');
    cOuter.set('#9CC28E');
    cWet.set('#5C7052');
    cAccent.set('#B4D494');
  } else if (creatureId === 'mitthu') {
    cCenter.set('#FFF3E2');
    cOuter.set('#B8C686');
    cWet.set('#A6784B');
    cAccent.set('#C9B472');
  } else {
    cCenter.set('#FFF4E4');
    cOuter.set('#C9A87E');
    cWet.set('#9C7E5C');
    cAccent.set('#B59A74');
  }

  const colorFn = (x: number, z: number, r: number, y: number, out: THREE.Color) => {
    const n = fbm(x * 0.16 + 4.1, z * 0.16 - 2.3, 3);
    out.copy(cCenter).lerp(cOuter, sstep(3.2, 16, r));
    out.lerp(cAccent, clamp01((n - 0.35) * 1.1) * sstep(2.6, 8.5, r) * 0.55);
    // Darken wet river/stream/pond beds & damp shorelines
    if (y < -0.02) {
      out.lerp(cWet, sstep(-0.01, -0.25, y) * 0.85);
    }
    // Subtle sun-dappled brightening in clearing center
    if (r < 2.8) {
      out.lerp(new THREE.Color('#FFFFFF'), (1 - r / 2.8) * 0.12);
    }
  };

  const groundTex = createGroundTextures(creatureId, tr);
  const rings = quality === 'high' ? 42 : quality === 'balanced' ? 32 : 24;
  const segs = quality === 'high' ? 64 : quality === 'balanced' ? 48 : 36;
  const terrainGeo = tr.add(buildTerrainGeometry(35, rings, segs, heightAt, colorFn, 0.24));
  const terrainMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: creatureId === 'chintu' ? 0.065 : 0.045,
      roughness: creatureId === 'gaju' ? 0.86 : 0.93,
      metalness: 0.0,
      vertexColors: true,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --- Seamless Layered Distant Indian Hills & Mountain Ridges (360°) ---
  const ridgeConfigs: Record<
    CreatureId,
    { nearBase: string; nearTop: string; farBase: string; farTop: string; ampNear: number; ampFar: number; jagged: number }
  > = {
    shera: { nearBase: '#4E7D44', nearTop: '#7BA66A', farBase: '#6C9878', farTop: '#9EC2A8', ampNear: 2.8, ampFar: 4.8, jagged: 0.3 },
    gaju: { nearBase: '#2F6C56', nearTop: '#56947C', farBase: '#4A827A', farTop: '#88B4B0', ampNear: 4.2, ampFar: 7.4, jagged: 0.55 },
    raja: { nearBase: '#2A5B36', nearTop: '#4A8254', farBase: '#3E7058', farTop: '#7CA392', ampNear: 4.5, ampFar: 7.8, jagged: 0.6 },
    mayur: { nearBase: '#377346', nearTop: '#649D6C', farBase: '#648F7A', farTop: '#9DBAA8', ampNear: 3.4, ampFar: 5.8, jagged: 0.4 },
    mitthu: { nearBase: '#4A8446', nearTop: '#7CAE6E', farBase: '#6A9796', farTop: '#A2C4C4', ampNear: 3.3, ampFar: 6.0, jagged: 0.35 },
    chintu: { nearBase: '#946E4B', nearTop: '#C49A6C', farBase: '#B08C6A', farTop: '#D9BC96', ampNear: 4.4, ampFar: 7.6, jagged: 0.85 },
  };
  const rc = ridgeConfigs[creatureId];

  const nearRidgeGeo = tr.add(
    buildHorizonRidgeGeometry(
      24.5,
      -1.2,
      72,
      (a) => {
        const wave =
          Math.sin(a * 3 + 0.6) * 0.45 +
          Math.sin(a * 7 - 1.1) * 0.3 +
          Math.cos(a * 11 + 2.3) * 0.25 * rc.jagged;
        const backBoost = Math.sin(a) < 0 ? 1.18 : 0.78;
        return Math.max(0.8, (1.45 + wave * 1.45) * rc.ampNear * 0.55 * backBoost);
      },
      rc.nearBase,
      rc.nearTop,
      1.8
    )
  );
  const farRidgeGeo = tr.add(
    buildHorizonRidgeGeometry(
      32.5,
      -1.4,
      72,
      (a) => {
        const wave =
          Math.cos(a * 4 + 1.8) * 0.5 +
          Math.sin(a * 9 + 0.4) * 0.32 +
          Math.sin(a * 15 - 0.7) * 0.22 * rc.jagged;
        return Math.max(1.8, (1.65 + wave * 1.35) * rc.ampFar * 0.55);
      },
      rc.farBase,
      rc.farTop,
      2.2
    )
  );

  const horizonMat = tr.add(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const nearRidge = new THREE.Mesh(nearRidgeGeo, horizonMat);
  const farRidge = new THREE.Mesh(farRidgeGeo, horizonMat);
  group.add(nearRidge, farRidge);

  // Instanced distant silhouetted treeline ring (r = 14.5..21.5) to soften horizon seamlessly
  const treeLineCount = quality === 'high' ? 46 : quality === 'balanced' ? 30 : 18;
  const crownGeo = tr.add(new THREE.IcosahedronGeometry(1.15, 1));
  const crownPos = crownGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < crownPos.count; i++) {
    const vx = crownPos.getX(i);
    const vy = crownPos.getY(i);
    const vz = crownPos.getZ(i);
    const bump = 0.84 + fbm(vx * 1.9 + 2, vy * 1.9 + vz * 1.5, 2) * 0.36;
    crownPos.setXYZ(i, vx * bump * 1.15, vy * bump * 0.85, vz * bump * 1.15);
  }
  crownGeo.computeVertexNormals();
  const crownMat = tr.add(new THREE.MeshStandardMaterial({ roughness: 0.94 }));
  const distTrees = new THREE.InstancedMesh(crownGeo, crownMat, treeLineCount);
  const baseCrownCol = new THREE.Color(
    creatureId === 'chintu'
      ? '#667E46'
      : creatureId === 'gaju'
        ? '#2B6E44'
        : creatureId === 'raja'
          ? '#245830'
          : '#387A40'
  );
  const tmpCol = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < treeLineCount; i++) {
    const a = (i / treeLineCount) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    // Leave subtle river opening in Gaju so water reflects open sky
    const r = 15.2 + rng() * 5.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = heightAt(x, z);
    const s = 1.15 + rng() * 1.35;
    const mx = composeMatrix(x, y + s * 0.72, z, 0, rng() * Math.PI * 2, 0, s, s * (0.85 + rng() * 0.45), s);
    distTrees.setMatrixAt(placed, mx);
    jitterCol(baseCrownCol, rng, 0.04, 0.12, 0.14, tmpCol);
    distTrees.setColorAt(placed, tmpCol);
    placed++;
  }
  distTrees.instanceMatrix.needsUpdate = true;
  if (distTrees.instanceColor) distTrees.instanceColor.needsUpdate = true;
  distTrees.frustumCulled = false;
  group.add(distTrees);
  tr.add(distTrees);

  return {
    heightAt,
    riverShoreZ: creatureId === 'gaju' ? riverShoreZ : undefined,
    streamCenterZ: creatureId === 'raja' ? streamCenterZ : undefined,
    pondCenter: creatureId === 'mayur' ? pondCenter : undefined,
    horizonMat,
  };
}

// ---------------------------------------------------------------------------
// 2. Animated Custom-Shader Water (Ripples, Fresnel Sky Glint, Monsoon Rain Rings)
// ---------------------------------------------------------------------------
export interface AnimatedWaterController {
  mesh: THREE.Mesh;
  update: (elapsed: number, weather: WeatherMode) => void;
}

export function buildAnimatedWater(
  geo: THREE.BufferGeometry,
  opts: {
    shallowHex: string;
    deepHex: string;
    flowSpeed?: [number, number];
    isCircularPond?: boolean;
    opacity?: number;
  },
  tr: Tracker
): AnimatedWaterController {
  tr.add(geo);
  const shallowCol = new THREE.Color(opts.shallowHex);
  const deepCol = new THREE.Color(opts.deepHex);

  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uShallow: { value: shallowCol.clone() },
      uDeep: { value: deepCol.clone() },
      uSkyTint: { value: new THREE.Color('#B8ECFF') },
      uSunSpec: { value: new THREE.Color('#FFF8D8') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.45).normalize() },
      uFlow: { value: new THREE.Vector2(...(opts.flowSpeed ?? [0.22, 0.04])) },
      uRain: { value: 0 },
      uOpacity: { value: opts.opacity ?? 0.88 },
      uIsPond: { value: opts.isCircularPond ? 1.0 : 0.0 },
    },
  ]);

  const mat = tr.add(
    new THREE.ShaderMaterial({
      uniforms,
      fog: true,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uFlow;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vWave;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv;
          vec3 pos = position;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          float w = sin(wp.x * 1.45 + uTime * 2.1) * 0.016
                  + cos(wp.z * 1.9 - uTime * 1.7) * 0.014
                  + sin((wp.x + wp.z) * 2.6 + uTime * 2.8) * 0.008;
          pos.z += w;
          vWave = w;
          vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
          vWorldPos = worldPosition.xyz;
          vec4 mvPosition = viewMatrix * worldPosition;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        uniform vec3 uSkyTint;
        uniform vec3 uSunSpec;
        uniform vec3 uSunDir;
        uniform vec2 uFlow;
        uniform float uRain;
        uniform float uOpacity;
        uniform float uIsPond;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vWave;
        #include <fog_pars_fragment>

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float rainRipples(vec2 p, float t) {
          float acc = 0.0;
          for (int i = 0; i < 2; i++) {
            vec2 g = p * (1.25 + float(i) * 0.55);
            vec2 id = floor(g);
            vec2 f = fract(g) - 0.5;
            float rnd = hash21(id + float(i) * 19.3);
            float cyc = fract(t * (0.75 + rnd * 0.45) + rnd);
            float d = length(f - (vec2(rnd, fract(rnd * 7.1)) - 0.5) * 0.45);
            float ring = smoothstep(0.05, 0.0, abs(d - cyc * 0.46)) * (1.0 - cyc);
            acc += ring;
          }
          return acc;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          vec2 flowP = p + uFlow * uTime;

          // Multi-layered flowing water ripples
          float r1 = sin(flowP.x * 3.1 + sin(flowP.y * 2.4 + uTime * 1.4)) * 0.5;
          float r2 = cos(flowP.y * 3.9 - uTime * 1.9 + cos(flowP.x * 2.1)) * 0.5;
          float r3 = sin((flowP.x - flowP.y) * 5.2 + uTime * 2.6) * 0.35;
          float ripple = (r1 + r2 + r3) * 0.32;

          // Synthetic normal perturbation for specular glint
          vec3 N = normalize(vec3(
            cos(flowP.x * 3.1 + uTime * 1.5) * 0.13 + sin(flowP.y * 4.7 - uTime * 2.1) * 0.07,
            1.0,
            sin(flowP.y * 3.9 - uTime * 1.9) * 0.13 + cos(flowP.x * 4.2 + uTime * 2.4) * 0.07
          ));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);

          // Depth & shoreline softness
          float edgeDist;
          if (uIsPond > 0.5) {
            edgeDist = 1.0 - clamp(length((vUv - 0.5) * 2.0), 0.0, 1.0);
          } else {
            float edgeY = min(vUv.y, 1.0 - vUv.y) * 2.0;
            float edgeX = min(vUv.x, 1.0 - vUv.x) * 4.5;
            edgeDist = clamp(min(edgeY, edgeX), 0.0, 1.0);
          }

          vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.55, edgeDist));
          col = mix(col, uSkyTint, clamp(fresnel * 0.62 + 0.08, 0.0, 0.72));

          // Sun/moon glinting ripples
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0);
          float microGlint = smoothstep(0.45, 0.9, ripple + 0.5) * 0.18;
          col += uSunSpec * (spec * 0.95 + microGlint * 0.45);

          // Soft shimmering shoreline foam
          float foamBand = smoothstep(0.2, 0.02, edgeDist);
          float foamNoise = smoothstep(0.15, 0.65, sin(p.x * 4.5 + uTime * 2.0) * 0.5 + 0.5 + ripple * 0.5);
          col = mix(col, vec3(0.94, 0.98, 1.0), foamBand * foamNoise * 0.45);

          // Monsoon raindrop concentric rings
          if (uRain > 0.02) {
            float rr = rainRipples(p, uTime);
            col += vec3(0.85, 0.94, 1.0) * rr * uRain * 0.42;
          }

          float alpha = uOpacity * smoothstep(0.0, 0.12, edgeDist);
          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }
      `,
    })
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;

  const targetSky = new THREE.Color('#B8ECFF');
  const targetSpec = new THREE.Color('#FFF8D8');
  const targetSunDir = new THREE.Vector3(0.45, 0.75, 0.45);

  const update = (elapsed: number, weather: WeatherMode) => {
    uniforms.uTime.value = elapsed;
    const rainTarget = weather === 'monsoon' ? 1.0 : 0.0;
    uniforms.uRain.value = lerp(uniforms.uRain.value, rainTarget, 0.08);

    if (weather === 'sunny') {
      targetSky.set('#B8ECFF');
      targetSpec.set('#FFF8D8');
      targetSunDir.set(0.45, 0.75, 0.45).normalize();
    } else if (weather === 'sunset') {
      targetSky.set('#FDBA74');
      targetSpec.set('#FFAE52');
      targetSunDir.set(-0.6, 0.42, 0.45).normalize();
    } else if (weather === 'monsoon') {
      targetSky.set('#8FAFC4');
      targetSpec.set('#D8EEFF');
      targetSunDir.set(0.25, 0.85, 0.35).normalize();
    } else {
      targetSky.set('#284078');
      targetSpec.set('#DCE8FF');
      targetSunDir.set(-0.4, 0.72, -0.5).normalize();
    }
    (uniforms.uSkyTint.value as THREE.Color).lerp(targetSky, 0.06);
    (uniforms.uSunSpec.value as THREE.Color).lerp(targetSpec, 0.06);
    (uniforms.uSunDir.value as THREE.Vector3).lerp(targetSunDir, 0.06).normalize();
  };

  return { mesh, update };
}

// ---------------------------------------------------------------------------
// 3. Organic Multi-Branched Indian Trees (Neem, Sal, Banyan, Mango/Guava)
// ---------------------------------------------------------------------------
export interface OrganicTreeOpts {
  x: number;
  z: number;
  baseY: number;
  height: number;
  trunkRadius: number;
  canopySpread: number;
  boughCount: number;
  leafCount: number;
  leafScale: number;
  leafBaseColor: string;
  barkKey: string;
  aerialRoots?: number;
  fruits?: { batchKey: string; geo: THREE.BufferGeometry; count: number; scale: number }[];
  heightAt: (x: number, z: number) => number;
  batch: Batch;
  leafBank: InstBank;
  rng: Rng;
}

export function addOrganicTree(opts: OrganicTreeOpts): void {
  const {
    x,
    z,
    baseY,
    height,
    trunkRadius,
    canopySpread,
    boughCount,
    leafCount,
    leafScale,
    barkKey,
    batch,
    leafBank,
    rng,
  } = opts;

  const leanX = (rng() - 0.5) * 0.42;
  const leanZ = (rng() - 0.5) * 0.42;
  const forkY = baseY + height * 0.64;

  // Main gently curved organic trunk with flared root base
  const trunkPts = [
    new THREE.Vector3(x, baseY - 0.2, z),
    new THREE.Vector3(x + leanX * 0.25, baseY + height * 0.24, z + leanZ * 0.25),
    new THREE.Vector3(x + leanX * 0.65, baseY + height * 0.48, z + leanZ * 0.65),
    new THREE.Vector3(x + leanX, forkY, z + leanZ),
  ];
  const trunkGeo = taperedTube(
    trunkPts,
    (t) => trunkRadius * (t < 0.2 ? lerp(1.55, 1.0, t / 0.2) : lerp(1.0, 0.56, (t - 0.2) / 0.8)),
    8,
    10,
    2.4,
    0xffffff,
    false
  );
  batch.add(barkKey, trunkGeo);
  trunkGeo.dispose();

  // Flared surface root buttresses grounding the trunk naturally into soil
  const rootCount = opts.aerialRoots ? 5 : 3;
  for (let r = 0; r < rootCount; r++) {
    const ra = (r / rootCount) * Math.PI * 2 + rng() * 0.5;
    const rLen = trunkRadius * (2.2 + rng() * 1.4);
    const rx = x + Math.cos(ra) * rLen;
    const rz = z + Math.sin(ra) * rLen;
    const rGeo = taperedTube(
      [
        new THREE.Vector3(x + Math.cos(ra) * trunkRadius * 0.35, baseY + trunkRadius * 1.45, z + Math.sin(ra) * trunkRadius * 0.35),
        new THREE.Vector3(x + Math.cos(ra) * rLen * 0.58, baseY + trunkRadius * 0.42, z + Math.sin(ra) * rLen * 0.58),
        new THREE.Vector3(rx, opts.heightAt(rx, rz) - 0.12, rz),
      ],
      (t) => trunkRadius * lerp(0.52, 0.14, t),
      5,
      6,
      1.0,
      0xffffff,
      true
    );
    batch.add(barkKey, rGeo);
    rGeo.dispose();
  }

  // Primary spreading boughs + secondary forks
  const tipPositions: THREE.Vector3[] = [];
  const crownOrigin = new THREE.Vector3(x + leanX, forkY, z + leanZ);

  for (let b = 0; b < boughCount; b++) {
    const ba = (b / boughCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const reach = canopySpread * (0.72 + rng() * 0.38);
    const rise = height * (0.28 + rng() * 0.2);
    const midX = crownOrigin.x + Math.cos(ba) * reach * 0.52;
    const midY = crownOrigin.y + rise * 0.65;
    const midZ = crownOrigin.z + Math.sin(ba) * reach * 0.52;
    const endX = crownOrigin.x + Math.cos(ba) * reach;
    const endY = crownOrigin.y + rise;
    const endZ = crownOrigin.z + Math.sin(ba) * reach;

    const boughGeo = taperedTube(
      [
        crownOrigin.clone().add(new THREE.Vector3(0, -0.15, 0)),
        new THREE.Vector3(midX, midY, midZ),
        new THREE.Vector3(endX, endY, endZ),
      ],
      (t) => trunkRadius * lerp(0.46, 0.12, t),
      6,
      7,
      1.6,
      0xffffff,
      true
    );
    batch.add(barkKey, boughGeo);
    boughGeo.dispose();

    tipPositions.push(new THREE.Vector3(endX, endY, endZ));
    tipPositions.push(new THREE.Vector3(midX, midY + 0.35, midZ));

    // Secondary twig fork
    const subA = ba + (b % 2 === 0 ? 0.62 : -0.62);
    const subEnd = new THREE.Vector3(
      midX + Math.cos(subA) * reach * 0.46,
      midY + rise * 0.55,
      midZ + Math.sin(subA) * reach * 0.46
    );
    const subGeo = taperedTube(
      [new THREE.Vector3(midX, midY, midZ), subEnd],
      (t) => trunkRadius * lerp(0.22, 0.07, t),
      5,
      4,
      1.0,
      0xffffff,
      true
    );
    batch.add(barkKey, subGeo);
    subGeo.dispose();
    tipPositions.push(subEnd);
  }

  // Central crown apex bough
  const apex = new THREE.Vector3(
    crownOrigin.x + (rng() - 0.5) * 0.45,
    baseY + height * 1.05,
    crownOrigin.z + (rng() - 0.5) * 0.45
  );
  const apexGeo = taperedTube(
    [crownOrigin.clone(), apex],
    (t) => trunkRadius * lerp(0.42, 0.11, t),
    6,
    5,
    1.2,
    0xffffff,
    true
  );
  batch.add(barkKey, apexGeo);
  apexGeo.dispose();
  tipPositions.push(apex);

  // Hanging Banyan aerial prop roots reaching gracefully down to the soil!
  if (opts.aerialRoots && opts.aerialRoots > 0) {
    for (let i = 0; i < opts.aerialRoots; i++) {
      const anchor = tipPositions[i % tipPositions.length];
      const rx = anchor.x + (rng() - 0.5) * 0.55;
      const rz = anchor.z + (rng() - 0.5) * 0.55;
      const groundY = opts.heightAt(rx, rz);
      const topY = anchor.y - 0.15;
      const reachesGround = i % 3 !== 2;
      const botY = reachesGround ? groundY - 0.08 : lerp(groundY + 0.45, topY - 0.8, rng() * 0.55);
      const swayX = (rng() - 0.5) * 0.24;
      const swayZ = (rng() - 0.5) * 0.24;
      const vineGeo = taperedTube(
        [
          new THREE.Vector3(rx, topY, rz),
          new THREE.Vector3(rx + swayX, lerp(topY, botY, 0.5), rz + swayZ),
          new THREE.Vector3(rx + swayX * 0.4, botY, rz + swayZ * 0.4),
        ],
        (t) => lerp(0.042, reachesGround ? 0.055 : 0.018, t),
        5,
        8,
        2.5,
        0xffffff,
        !reachesGround
      );
      batch.add(barkKey, vineGeo);
      vineGeo.dispose();
    }
  }

  // Layered organic volumetric foliage cards clustered around branch tips (NO dodecahedrons!)
  const baseCol = new THREE.Color(opts.leafBaseColor);
  const sunTint = new THREE.Color('#E8F5B5');
  const shadeTint = new THREE.Color('#27542A');
  const col = new THREE.Color();

  for (let i = 0; i < leafCount; i++) {
    const anchor = tipPositions[i % tipPositions.length];
    const jitterR = leafScale * (0.28 + rng() * 0.58);
    const ja = rng() * Math.PI * 2;
    const jy = (rng() - 0.32) * leafScale * 0.65;
    const lx = anchor.x + Math.cos(ja) * jitterR;
    const ly = anchor.y + jy;
    const lz = anchor.z + Math.sin(ja) * jitterR;
    const s = leafScale * (0.76 + rng() * 0.5);

    const mx = composeMatrix(
      lx,
      ly,
      lz,
      (rng() - 0.5) * 0.55,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.55,
      s,
      s * (0.85 + rng() * 0.3),
      s
    );
    jitterCol(baseCol, rng, 0.035, 0.1, 0.12, col);
    // Brighten sunlit upper canopy & deepen shaded undersides
    const hNorm = clamp01((ly - forkY) / (height * 0.55));
    if (hNorm > 0.5) col.lerp(sunTint, (hNorm - 0.5) * 0.35);
    else col.lerp(shadeTint, (0.5 - hNorm) * 0.32);
    leafBank.push(mx, col);
  }

  // Optional hanging orchard fruits (mangoes / guavas) tucked beneath canopy boughs
  if (opts.fruits) {
    for (const f of opts.fruits) {
      for (let i = 0; i < f.count; i++) {
        const anchor = tipPositions[(i * 2 + 1) % tipPositions.length];
        const fx = anchor.x + (rng() - 0.5) * 0.85;
        const fy = anchor.y - 0.28 - rng() * 0.32;
        const fz = anchor.z + (rng() - 0.5) * 0.85;
        batch.add(f.batchKey, f.geo, {
          p: [fx, fy, fz],
          r: [(rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25],
          s: f.scale * (0.85 + rng() * 0.3),
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Graceful Curved Coconut Palm (Kerala / Kaziranga / Village Horizon)
// ---------------------------------------------------------------------------
export function buildPalmFrondGeometry(length = 2.45, width = 0.92): THREE.BufferGeometry {
  const segsY = 7;
  const segsX = 2;
  const g = new THREE.PlaneGeometry(width, length, segsX, segsY);
  // Shift so stem starts at z = 0, extends along +Z, and arches gracefully up then droops down
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const t = (py + length / 2) / length; // 0 at base, 1 at tip
    const z = t * length;
    const archY = Math.sin(t * Math.PI * 0.72) * 0.62 - t * t * 0.68;
    // V-fold along center rachis for crisp 3D palm frond volume
    const vFold = -Math.abs(px) * 0.22 * (0.4 + t * 0.6);
    pos.setXYZ(i, px, archY + vFold, z);
  }
  g.computeVertexNormals();
  return g;
}

export function createPalmFrondMaterial(wind: WindUniforms, tr: Tracker): THREE.MeshStandardMaterial {
  const tex = createPalmFrondTexture(tr);
  const mat = tr.add(
    new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.72,
    })
  );
  patchFoliage(mat, wind, 'frond', 0.16, 0.45);
  return mat;
}

export function addCoconutPalm(opts: {
  x: number;
  z: number;
  baseY: number;
  height: number;
  curveX: number;
  curveZ: number;
  barkKey: string;
  coconutKey: string;
  coconutGeo: THREE.BufferGeometry;
  batch: Batch;
  frondBank: InstBank;
  rng: Rng;
}): void {
  const { x, z, baseY, height, curveX, curveZ, barkKey, coconutKey, coconutGeo, batch, frondBank, rng } = opts;

  const p0 = new THREE.Vector3(x, baseY - 0.18, z);
  const p1 = new THREE.Vector3(x + curveX * 0.28, baseY + height * 0.36, z + curveZ * 0.28);
  const p2 = new THREE.Vector3(x + curveX * 0.74, baseY + height * 0.72, z + curveZ * 0.74);
  const p3 = new THREE.Vector3(x + curveX, baseY + height, z + curveZ);

  const trunkGeo = taperedTube(
    [p0, p1, p2, p3],
    (t) => lerp(0.24, 0.1, t) * (t < 0.15 ? lerp(1.38, 1.0, t / 0.15) : 1),
    8,
    12,
    4.5,
    0xffffff,
    true
  );
  batch.add(barkKey, trunkGeo);
  trunkGeo.dispose();

  // Green coconut cluster nestled under the fronds
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + rng() * 0.5;
    batch.add(coconutKey, coconutGeo, {
      p: [p3.x + Math.cos(ca) * 0.18, p3.y - 0.18, p3.z + Math.sin(ca) * 0.18],
      r: [rng() * 0.4, ca, rng() * 0.4],
      s: 0.9 + rng() * 0.22,
    });
  }

  // 10 arching feathery palm fronds in two staggered tiers
  const baseFrondCol = new THREE.Color('#FFFFFF');
  const frondCol = new THREE.Color();
  for (let i = 0; i < 10; i++) {
    const upper = i >= 6;
    const angle = (i / (upper ? 4 : 6)) * Math.PI * 2 + (upper ? 0.5 : 0) + (rng() - 0.5) * 0.22;
    const pitch = upper ? -0.34 : 0.08 + rng() * 0.18;
    const scale = upper ? 0.82 : 0.96 + rng() * 0.22;
    const mx = composeMatrix(
      p3.x,
      p3.y + (upper ? 0.08 : -0.04),
      p3.z,
      pitch,
      angle,
      (rng() - 0.5) * 0.15,
      scale,
      scale,
      scale
    );
    jitterCol(baseFrondCol, rng, 0.02, 0.06, 0.1, frondCol);
    frondBank.push(mx, frondCol);
  }
}

// ---------------------------------------------------------------------------
// 5. Multi-Culm Swaying Bamboo Groves (Gaju / Kerala / Assam Riverbank)
// ---------------------------------------------------------------------------
export function addBambooGrove(opts: {
  x: number;
  z: number;
  culms: number;
  heightRange: [number, number];
  bambooKey: string;
  heightAt: (x: number, z: number) => number;
  batch: Batch;
  leafBank: InstBank;
  rng: Rng;
}): void {
  const { x, z, culms, heightRange, bambooKey, heightAt, batch, leafBank, rng } = opts;
  const baseLeafCol = new THREE.Color('#DDF5C4');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < culms; i++) {
    const a = (i / culms) * Math.PI * 2 + rng() * 0.6;
    const dist = 0.18 + rng() * 0.68;
    const cx = x + Math.cos(a) * dist;
    const cz = z + Math.sin(a) * dist;
    const cy = heightAt(cx, cz);
    const h = lerp(heightRange[0], heightRange[1], rng());
    const bendDir = a + (rng() - 0.5) * 0.5;
    const bend = 0.35 + rng() * 0.72;
    const r0 = 0.055 + rng() * 0.028;

    const pts = [
      new THREE.Vector3(cx, cy - 0.12, cz),
      new THREE.Vector3(cx + Math.cos(bendDir) * bend * 0.22, cy + h * 0.42, cz + Math.sin(bendDir) * bend * 0.22),
      new THREE.Vector3(cx + Math.cos(bendDir) * bend * 0.68, cy + h * 0.78, cz + Math.sin(bendDir) * bend * 0.68),
      new THREE.Vector3(cx + Math.cos(bendDir) * bend, cy + h, cz + Math.sin(bendDir) * bend),
    ];
    const culmGeo = taperedTube(pts, (t) => lerp(r0, r0 * 0.45, t), 6, 9, h * 0.65, 0xffffff, true);
    batch.add(bambooKey, culmGeo);
    culmGeo.dispose();

    // Airy radiating bamboo leaf clusters along upper half of each stalk
    for (let k = 0; k < 4; k++) {
      const kt = 0.55 + (k / 3.2) * 0.45;
      const lx = lerp(pts[1].x, pts[3].x, (kt - 0.42) / 0.58) + (rng() - 0.5) * 0.25;
      const ly = cy + h * kt;
      const lz = lerp(pts[1].z, pts[3].z, (kt - 0.42) / 0.58) + (rng() - 0.5) * 0.25;
      const s = 0.85 + rng() * 0.48;
      jitterCol(baseLeafCol, rng, 0.03, 0.08, 0.12, tmpCol);
      leafBank.push(composeMatrix(lx, ly, lz, (rng() - 0.5) * 0.4, rng() * Math.PI * 2, (rng() - 0.5) * 0.4, s), tmpCol);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Floating Lotus Pads & Multi-Petal Blooming Indian Lotuses
// ---------------------------------------------------------------------------
export interface FloatingLotusItem {
  obj: THREE.Object3D;
  baseY: number;
  phase: number;
}

export function buildLotusCluster(
  positions: [number, number, boolean][], // [x, z, hasFlower]
  waterY: number,
  group: THREE.Group,
  tr: Tracker,
  rng: Rng
): FloatingLotusItem[] {
  const padTex = createLotusPadTexture(tr);
  const padGeo = tr.add(new THREE.PlaneGeometry(0.76, 0.76));
  padGeo.rotateX(-Math.PI / 2);
  const padMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: padTex,
      alphaTest: 0.45,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  // Build a single merged vertex-colored sculpted lotus bloom geometry (15x fewer draw calls!)
  const petalBase = new THREE.SphereGeometry(0.11, 8, 8);
  petalBase.scale(0.55, 1.35, 0.28);
  petalBase.translate(0, 0.1, 0);
  const centerBase = new THREE.SphereGeometry(0.065, 10, 8);

  const flowerBatch = new Batch(tr);
  const flowerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
  flowerBatch.define('lotus', flowerMat, { cast: false, receive: true, vcolor: true });
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const m = composeMatrix(Math.sin(a) * 0.04, 0, Math.cos(a) * 0.04, 0, a, 0, 1)
      .clone()
      .multiply(composeMatrix(0, 0, 0, 0.92, 0, 0, 1));
    flowerBatch.addMatrix('lotus', petalBase, m, '#F472B6');
  }
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2 + 0.3;
    const m = composeMatrix(Math.sin(a) * 0.02, 0.01, Math.cos(a) * 0.02, 0, a, 0, 0.78)
      .clone()
      .multiply(composeMatrix(0, 0, 0, 0.45, 0, 0, 1));
    flowerBatch.addMatrix('lotus', petalBase, m, '#FBCFE8');
  }
  flowerBatch.add('lotus', centerBase, { p: [0, 0.07, 0], tint: '#FACC15' });
  petalBase.dispose();
  centerBase.dispose();

  const tempHolder = new THREE.Group();
  const [mergedFlowerMesh] = flowerBatch.flush(tempHolder);
  const mergedFlowerGeo = mergedFlowerMesh ? mergedFlowerMesh.geometry : null;

  const floaters: FloatingLotusItem[] = [];

  for (const [lx, lz, hasFlower] of positions) {
    const item = new THREE.Group();
    const scale = 0.78 + rng() * 0.42;
    item.position.set(lx, waterY + 0.02, lz);
    item.rotation.y = rng() * Math.PI * 2;

    const pad = new THREE.Mesh(padGeo, padMat);
    pad.scale.setScalar(scale);
    pad.receiveShadow = true;
    item.add(pad);

    if (hasFlower && mergedFlowerGeo) {
      const flower = new THREE.Mesh(mergedFlowerGeo, flowerMat);
      flower.position.y = 0.025;
      flower.scale.setScalar(0.85 + rng() * 0.25);
      item.add(flower);
    }

    group.add(item);
    floaters.push({ obj: item, baseY: waterY + 0.02, phase: rng() * Math.PI * 2 });
  }

  return floaters;
}

// ---------------------------------------------------------------------------
// 7. Fern Rosette & Butterfly & Warm Glowing Indian Diya Helpers
// ---------------------------------------------------------------------------
export function addFernRosette(
  x: number,
  y: number,
  z: number,
  scale: number,
  fronds: number,
  fernBank: InstBank,
  rng: Rng
): void {
  const baseCol = new THREE.Color('#E8F8DC');
  const col = new THREE.Color();
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const tilt = 0.48 + rng() * 0.35;
    const s = scale * (0.78 + rng() * 0.4);
    jitterCol(baseCol, rng, 0.03, 0.1, 0.12, col);
    fernBank.push(composeMatrix(x, y - 0.03, z, tilt, a, 0, s, s, s), col);
  }
}

export interface AnimatedButterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

export function createDetailedButterfly(
  wingTex: THREE.CanvasTexture,
  tr: Tracker
): AnimatedButterfly {
  const group = new THREE.Group();
  const bodyMat = tr.add(new THREE.MeshStandardMaterial({ color: '#1F1B18', roughness: 0.6 }));
  const bodyGeo = tr.add(new THREE.CapsuleGeometry(0.016, 0.11, 4, 6));
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  const wingGeo = tr.add(new THREE.PlaneGeometry(0.18, 0.18));
  wingGeo.translate(0.09, 0, 0);
  const wingMat = tr.add(
    new THREE.MeshStandardMaterial({
      map: wingTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      emissive: '#F59E0B',
      emissiveIntensity: 0.25,
      roughness: 0.45,
    })
  );

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.rotation.x = -Math.PI / 2;
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.rotation.x = -Math.PI / 2;
  leftWing.scale.x = -1;

  group.add(leftWing, rightWing);
  return { group, leftWing, rightWing };
}

export interface DiyaLamp {
  group: THREE.Group;
  flame: THREE.Mesh;
  glow: THREE.Sprite;
  phase: number;
}

export function createDiyaLamp(
  x: number,
  y: number,
  z: number,
  glowTex: THREE.CanvasTexture,
  tr: Tracker,
  phase = 0
): DiyaLamp {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const clayGeo = tr.add(new THREE.CylinderGeometry(0.11, 0.065, 0.06, 12));
  const clayMat = tr.add(new THREE.MeshStandardMaterial({ color: '#B4532A', roughness: 0.78 }));
  const dish = new THREE.Mesh(clayGeo, clayMat);
  dish.position.y = 0.03;
  dish.castShadow = true;
  group.add(dish);

  const oilGeo = tr.add(new THREE.CircleGeometry(0.088, 10));
  oilGeo.rotateX(-Math.PI / 2);
  const oilMat = tr.add(new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.25 }));
  const oil = new THREE.Mesh(oilGeo, oilMat);
  oil.position.y = 0.058;
  group.add(oil);

  const flameGeo = tr.add(new THREE.ConeGeometry(0.03, 0.1, 8));
  flameGeo.translate(0, 0.045, 0);
  const flameMat = tr.add(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(0, 0.055, 0.045);
  group.add(flame);

  const glowMat = tr.add(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FFB833',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const glow = new THREE.Sprite(glowMat);
  glow.position.set(0, 0.12, 0.045);
  glow.scale.set(0.68, 0.68, 1);
  group.add(glow);

  return { group, flame, glow, phase };
}
