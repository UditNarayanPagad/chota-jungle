import * as THREE from 'three';
import type { CreatureId, GraphicsQuality, WeatherMode } from '../data/creatures';
import { composeMatrix, lerp, type Rng, type Tracker, type WindUniforms } from './habitatCore';
import { createDetailedButterfly, type AnimatedButterfly, type DiyaLamp } from './habitatFlora';
import {
  createButterflyWingTexture,
  createSoftGlowTexture,
  createSunbeamTexture,
} from './habitatTextures';

export interface WeatherSystem {
  setWeather: (weather: WeatherMode) => void;
  update: (dt: number, elapsed: number, weather: WeatherMode) => void;
}

interface CloudCluster {
  group: THREE.Group;
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
}

interface RainDropState {
  x: number;
  y: number;
  z: number;
  speed: number;
  len: number;
}

interface RippleRingState {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  puddleX: number;
  puddleZ: number;
  puddleY: number;
  phase: number;
  speed: number;
  maxScale: number;
}

interface FireflyState {
  sprite: THREE.Sprite;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  rad: number;
}

interface AmbientFlier {
  kind: 'butterfly' | 'petal' | 'mote';
  obj: THREE.Object3D;
  butterfly?: AnimatedButterfly;
  basePos: THREE.Vector3;
  speed: number;
  radius: number;
  phase: number;
}

function createCrescentMoonTexture(tr: Tracker): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft moonlight aura
  const halo = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  halo.addColorStop(0, 'rgba(255,250,210,0.62)');
  halo.addColorStop(0.42, 'rgba(230,238,255,0.22)');
  halo.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing crescent drawn on an offscreen layer so cutout never erases halo
  const moonC = document.createElement('canvas');
  moonC.width = size;
  moonC.height = size;
  const mctx = moonC.getContext('2d')!;
  const mgrad = mctx.createRadialGradient(112, 118, 10, 128, 128, 66);
  mgrad.addColorStop(0, '#FFFDF0');
  mgrad.addColorStop(0.7, '#FEF3B8');
  mgrad.addColorStop(1, '#FDE68A');
  mctx.fillStyle = mgrad;
  mctx.beginPath();
  mctx.arc(128, 128, 56, 0, Math.PI * 2);
  mctx.fill();

  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(154, 114, 48, 0, Math.PI * 2);
  mctx.fill();

  ctx.drawImage(moonC, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tr.add(tex);
}

export function buildWeatherSystem(opts: {
  creatureId: CreatureId;
  quality: GraphicsQuality;
  group: THREE.Group;
  wind: WindUniforms;
  heightAt: (x: number, z: number) => number;
  diyas: DiyaLamp[];
  tr: Tracker;
  rng: Rng;
}): WeatherSystem {
  const { creatureId, quality, group, wind, heightAt, diyas, tr, rng } = opts;
  const density = quality === 'high' ? 1 : quality === 'balanced' ? 0.65 : 0.38;
  const glowTex = createSoftGlowTexture(tr);

  // =========================================================================
  // 1. Soft Drifting 3D Clouds (adapts color across Sunny / Sunset / Monsoon)
  // =========================================================================
  const cloudGroup = new THREE.Group();
  const cloudMat = tr.add(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0.9,
      fog: true,
    })
  );
  const puffGeo = tr.add(new THREE.SphereGeometry(1, 12, 10));
  const clouds: CloudCluster[] = [];
  const cloudCount = quality === 'eco' ? 5 : 9;

  for (let i = 0; i < cloudCount; i++) {
    const cg = new THREE.Group();
    const puffs = 4 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const px = (p - (puffs - 1) * 0.5) * 1.15;
      const py = Math.sin((p / (puffs - 1 || 1)) * Math.PI) * 0.45 + (rng() - 0.5) * 0.25;
      const pz = (rng() - 0.5) * 0.65;
      const r = 0.85 + Math.sin((p / (puffs - 1 || 1)) * Math.PI) * 0.55 + rng() * 0.25;
      m.position.set(px, py, pz);
      m.scale.set(r * 1.35, r * 0.68, r * 0.95);
      cg.add(m);
    }
    const angle = (i / cloudCount) * Math.PI * 2 + rng() * 0.4;
    const radius = 15 + rng() * 9;
    const baseY = 8.4 + rng() * 3.8;
    cg.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    cg.lookAt(0, baseY, 0);
    cloudGroup.add(cg);
    clouds.push({ group: cg, angle, radius, baseY, speed: 0.012 + rng() * 0.014 });
  }
  group.add(cloudGroup);

  // =========================================================================
  // 2. Volumetric-Style Sunlight Shafts (Sunny & Sunset — dramatic in Raja!)
  // =========================================================================
  const sunbeamGroup = new THREE.Group();
  const beamTex = createSunbeamTexture(tr);
  const beamMat = tr.add(
    new THREE.MeshBasicMaterial({
      map: beamTex,
      color: '#FFF4C2',
      transparent: true,
      opacity: creatureId === 'raja' ? 0.28 : 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beamSpecs: [number, number, number, number, number][] =
    creatureId === 'raja'
      ? [
          [-2.2, 4.4, -2.5, 1.85, 9.6],
          [0.3, 4.7, -3.4, 2.2, 10.2],
          [2.4, 4.3, -2.2, 1.75, 9.4],
          [-0.9, 4.1, -0.8, 1.45, 8.6],
        ]
      : [
          [-2.0, 4.6, -2.8, 1.9, 9.4],
          [1.8, 4.6, -3.2, 2.1, 9.8],
        ];
  for (const [bx, by, bz, br, bh] of beamSpecs) {
    const geo = tr.add(new THREE.CylinderGeometry(br * 0.38, br, bh, 14, 1, true));
    const mesh = new THREE.Mesh(geo, beamMat);
    mesh.position.set(bx, by, bz);
    mesh.rotation.z = -0.28;
    mesh.rotation.x = 0.12;
    sunbeamGroup.add(mesh);
  }
  group.add(sunbeamGroup);

  // =========================================================================
  // 3. Sunset Low Golden Sun Disc + Rose-Amber Horizon Glow
  // =========================================================================
  const sunsetGroup = new THREE.Group();
  const sunDiscGeo = tr.add(new THREE.CircleGeometry(2.1, 28));
  const sunDiscMat = tr.add(
    new THREE.MeshBasicMaterial({
      color: '#FFE08A',
      fog: false,
      transparent: true,
      opacity: 0.96,
    })
  );
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  sunDisc.position.set(-9.5, 5.2, -23.5);
  sunDisc.lookAt(0, 1.5, 0);
  sunsetGroup.add(sunDisc);

  const sunHaloMat = tr.add(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FF9848',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const sunHalo = new THREE.Sprite(sunHaloMat);
  sunHalo.position.set(-9.4, 5.1, -23.2);
  sunHalo.scale.set(14.5, 14.5, 1);
  sunsetGroup.add(sunHalo);

  // Warm rose-amber horizon glow wash
  const horizonGlowMat = tr.add(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#F97362',
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  for (const [hx, hy, hz, sx] of [
    [-6, 2.2, -22, 22],
    [4, 2.0, -23, 20],
  ]) {
    const hs = new THREE.Sprite(horizonGlowMat);
    hs.position.set(hx, hy, hz);
    hs.scale.set(sx, 7.5, 1);
    sunsetGroup.add(hs);
  }
  sunsetGroup.visible = false;
  group.add(sunsetGroup);

  // =========================================================================
  // 4. Monsoon Rain Streaks (InstancedMesh) + Glistening Rippling Puddles
  // =========================================================================
  const monsoonGroup = new THREE.Group();
  const rainCount = Math.round(280 * density);
  const rainGeo = tr.add(new THREE.PlaneGeometry(0.018, 0.72));
  const rainMat = tr.add(
    new THREE.MeshBasicMaterial({
      color: '#CFEFFF',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainInst.frustumCulled = false;
  monsoonGroup.add(rainInst);
  tr.add(rainInst);

  const rainDrops: RainDropState[] = [];
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({
      x: (rng() - 0.5) * 16,
      y: rng() * 9.5,
      z: (rng() - 0.5) * 14 - 1.5,
      speed: 12.5 + rng() * 4.5,
      len: 0.78 + rng() * 0.55,
    });
  }

  // Glistening monsoon ground puddles with expanding concentric ripple rings
  const puddleMat = tr.add(
    new THREE.MeshPhysicalMaterial({
      color: '#88C8E8',
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  const puddleSpots: [number, number, number][] = [
    [-1.85, 1.35, 0.72],
    [2.05, 0.95, 0.64],
    [0.45, 2.2, 0.58],
    [-2.4, -0.95, 0.6],
  ];
  const rippleRings: RippleRingState[] = [];
  const ringGeo = tr.add(new THREE.RingGeometry(0.14, 0.18, 22));
  ringGeo.rotateX(-Math.PI / 2);

  for (const [px, pz, pr] of puddleSpots) {
    const py = heightAt(px, pz);
    if (py < -0.05) continue;
    const pGeo = tr.add(new THREE.CircleGeometry(pr, 22));
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = new THREE.Mesh(pGeo, puddleMat);
    pMesh.position.set(px, py + 0.018, pz);
    pMesh.scale.set(1.22, 1, 0.85);
    pMesh.rotation.y = rng() * Math.PI;
    monsoonGroup.add(pMesh);

    // 2 staggered expanding ripple rings per puddle
    for (let r = 0; r < 2; r++) {
      const rMat = tr.add(
        new THREE.MeshBasicMaterial({
          color: '#E0F6FF',
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
        })
      );
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      rMesh.position.set(px + (rng() - 0.5) * pr * 0.45, py + 0.025, pz + (rng() - 0.5) * pr * 0.45);
      monsoonGroup.add(rMesh);
      rippleRings.push({
        mesh: rMesh,
        mat: rMat,
        puddleX: px,
        puddleZ: pz,
        puddleY: py,
        phase: rng(),
        speed: 0.75 + rng() * 0.45,
        maxScale: pr * 2.4,
      });
    }
  }
  monsoonGroup.visible = false;
  group.add(monsoonGroup);

  // =========================================================================
  // 5. Starry Night Layer: Crescent Moon, Twinkling Starfield & Glowing Fireflies
  // =========================================================================
  const nightGroup = new THREE.Group();

  // Crisp glowing Crescent Moon
  const moonTex = createCrescentMoonTexture(tr);
  const moonMat = tr.add(
    new THREE.SpriteMaterial({
      map: moonTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      fog: false,
    })
  );
  const moonSprite = new THREE.Sprite(moonMat);
  moonSprite.position.set(-7.6, 8.8, -21.5);
  moonSprite.scale.set(5.2, 5.2, 1);
  nightGroup.add(moonSprite);

  // Starfield sky dome (THREE.Points with warm/cool celestial tinting)
  const starCount = quality === 'eco' ? 120 : 240;
  const starPos = new Float32Array(starCount * 3);
  const starCols = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color('#FFFBEB'),
    new THREE.Color('#E0F2FE'),
    new THREE.Color('#FEF08A'),
    new THREE.Color('#F5D0FE'),
  ];
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.14 + rng() * 0.92; // upper hemisphere above horizon ridges
    const r = 30 + rng() * 8;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 1.5;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    const sc = starPalette[i % starPalette.length];
    starCols[i * 3] = sc.r;
    starCols[i * 3 + 1] = sc.g;
    starCols[i * 3 + 2] = sc.b;
  }
  const starGeo = tr.add(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
  const starMat = tr.add(
    new THREE.PointsMaterial({
      map: glowTex,
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  nightGroup.add(stars);

  // Warm organically bobbing Fireflies (billboard glow sprites)
  const fireflyCount = Math.round(36 * density);
  const fireflies: FireflyState[] = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fMat = tr.add(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 3 === 0 ? '#D9F99D' : '#FDE047',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(fMat);
    const a = rng() * Math.PI * 2;
    const dist = 1.6 + rng() * 7.8;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist - 1.2;
    const by = Math.max(0.45, heightAt(bx, bz) + 0.55 + rng() * 2.8);
    sp.position.set(bx, by, bz);
    sp.scale.set(0.32, 0.32, 1);
    nightGroup.add(sp);
    fireflies.push({
      sprite: sp,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      phase: rng() * Math.PI * 2,
      speed: 0.65 + rng() * 0.85,
      rad: 0.35 + rng() * 0.65,
    });
  }

  // Optional warm cozy PointLight for habitats with earthen diyas (Shera, Mayur, Chintu)
  let diyaLight: THREE.PointLight | null = null;
  if (diyas.length > 0 && quality !== 'eco') {
    diyaLight = tr.add(new THREE.PointLight('#FFAA44', 0, 7.5, 1.8));
    const first = diyas[0].group.position;
    diyaLight.position.set(first.x, first.y + 0.35, first.z + 0.35);
    group.add(diyaLight);
  }

  nightGroup.visible = false;
  group.add(nightGroup);

  // =========================================================================
  // 6. Floating Ambient Butterflies, Blossoms & Warm Golden Dust Motes
  // =========================================================================
  const ambientFliers: AmbientFlier[] = [];
  const bfOrangeTex = createButterflyWingTexture('#FB923C', tr);
  const bfYellowTex = createButterflyWingTexture('#FACC15', tr);
  const bfBlueTex = createButterflyWingTexture('#38BDF8', tr);
  const bfTexPool = [bfOrangeTex, bfYellowTex, bfBlueTex];

  const butterflyCount = Math.max(2, Math.round(5 * density));
  for (let i = 0; i < butterflyCount; i++) {
    const bf = createDetailedButterfly(bfTexPool[i % bfTexPool.length], tr);
    const s = 0.85 + rng() * 0.45;
    bf.group.scale.setScalar(s);
    const basePos = new THREE.Vector3(
      (rng() - 0.5) * 6.8,
      1.15 + rng() * 2.1,
      (rng() - 0.5) * 4.5 - 1.2
    );
    bf.group.position.copy(basePos);
    group.add(bf.group);
    ambientFliers.push({
      kind: 'butterfly',
      obj: bf.group,
      butterfly: bf,
      basePos,
      speed: 0.55 + rng() * 0.75,
      radius: 0.75 + rng() * 1.15,
      phase: rng() * Math.PI * 2,
    });
  }

  // Drifting petals / warm sunlight dust motes
  const petalPalette: Record<CreatureId, string[]> = {
    shera: ['#F97316', '#FACC15', '#FDE68A'],
    gaju: ['#FBCFE8', '#FEF08A', '#BBF7D0'],
    raja: ['#FEF08A', '#FDBA74', '#D9F99D'],
    mayur: ['#F472B6', '#FDA4AF', '#A7F3D0'],
    mitthu: ['#FDA4AF', '#FFFBEB', '#FEF08A'],
    chintu: ['#EC4899', '#F472B6', '#FDE68A'],
  };
  const pCols = petalPalette[creatureId];
  const petalGeo = tr.add(new THREE.CircleGeometry(0.055, 6));
  const moteCount = Math.round(14 * density);
  for (let i = 0; i < moteCount; i++) {
    const isPetal = i < Math.ceil(moteCount * 0.55);
    let obj: THREE.Object3D;
    if (isPetal) {
      const pm = tr.add(
        new THREE.MeshBasicMaterial({
          color: pCols[i % pCols.length],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
        })
      );
      obj = new THREE.Mesh(petalGeo, pm);
    } else {
      const sm = tr.add(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: '#FEF3C7',
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const sp = new THREE.Sprite(sm);
      sp.scale.set(0.16, 0.16, 1);
      obj = sp;
    }
    const basePos = new THREE.Vector3(
      (rng() - 0.5) * 8.5,
      0.8 + rng() * 3.4,
      (rng() - 0.5) * 6.5 - 1.0
    );
    obj.position.copy(basePos);
    group.add(obj);
    ambientFliers.push({
      kind: isPetal ? 'petal' : 'mote',
      obj,
      basePos,
      speed: 0.35 + rng() * 0.55,
      radius: 0.4 + rng() * 0.7,
      phase: rng() * Math.PI * 2,
    });
  }

  // =========================================================================
  // Weather State & Smooth Animation Update
  // =========================================================================
  let currentWeather: WeatherMode = 'sunny';
  const targetCloudColor = new THREE.Color('#FFFFFF');
  const targetBeamColor = new THREE.Color('#FFF4C2');

  const setWeather = (weather: WeatherMode) => {
    currentWeather = weather;
    monsoonGroup.visible = weather === 'monsoon';
    nightGroup.visible = weather === 'night';
    sunsetGroup.visible = weather === 'sunset';
    cloudGroup.visible = weather !== 'night';
    sunbeamGroup.visible = weather === 'sunny' || weather === 'sunset';

    if (weather === 'sunny') {
      targetCloudColor.set('#FFFFFF');
      targetBeamColor.set('#FFF6CC');
      cloudMat.opacity = 0.88;
      beamMat.opacity = creatureId === 'raja' ? 0.28 : 0.14;
    } else if (weather === 'sunset') {
      targetCloudColor.set('#FDBA8C');
      targetBeamColor.set('#FFB463');
      cloudMat.opacity = 0.84;
      beamMat.opacity = creatureId === 'raja' ? 0.24 : 0.13;
    } else if (weather === 'monsoon') {
      targetCloudColor.set('#6E8296');
      cloudMat.opacity = 0.94;
    }

    // Diyas glow warmly during Sunset and Night!
    const lit = weather === 'night' || weather === 'sunset';
    for (const d of diyas) {
      d.flame.visible = lit;
      d.glow.visible = lit;
    }
  };

  setWeather('sunny');

  const update = (dt: number, elapsed: number, weather: WeatherMode) => {
    if (weather !== currentWeather) setWeather(weather);

    // Smooth wind speed modulation (strong gusty breeze in Monsoon!)
    const targetWind =
      weather === 'monsoon' ? 2.25 : weather === 'sunny' ? 1.0 : weather === 'sunset' ? 0.8 : 0.55;
    wind.uTime.value = elapsed;
    wind.uWind.value = lerp(wind.uWind.value, targetWind, Math.min(1, dt * 3.0));

    // Smooth cloud color & drift
    if (cloudGroup.visible) {
      cloudMat.color.lerp(targetCloudColor, Math.min(1, dt * 3.0));
      const speedMult = weather === 'monsoon' ? 2.4 : 1.0;
      const yOffset = weather === 'monsoon' ? -1.4 : 0;
      for (const cl of clouds) {
        cl.angle += cl.speed * speedMult * dt;
        cl.group.position.set(
          Math.cos(cl.angle) * cl.radius,
          cl.baseY + yOffset + Math.sin(elapsed * 0.4 + cl.angle) * 0.2,
          Math.sin(cl.angle) * cl.radius
        );
        cl.group.lookAt(0, cl.group.position.y, 0);
      }
    }

    // Sunlight shafts gentle shimmer
    if (sunbeamGroup.visible) {
      beamMat.color.lerp(targetBeamColor, Math.min(1, dt * 3.0));
      const baseOp = creatureId === 'raja' ? (weather === 'sunny' ? 0.27 : 0.23) : 0.13;
      beamMat.opacity = baseOp * (0.9 + Math.sin(elapsed * 0.85) * 0.1);
    }

    // Sunset glow pulse
    if (sunsetGroup.visible) {
      const s = 14.2 + Math.sin(elapsed * 1.1) * 0.6;
      sunHalo.scale.set(s, s, 1);
    }

    // Monsoon slanted falling rain + expanding puddle ripples
    if (monsoonGroup.visible) {
      for (let i = 0; i < rainCount; i++) {
        const d = rainDrops[i];
        d.y -= d.speed * dt;
        d.x -= d.speed * 0.16 * dt; // Wind slant
        if (d.y < 0) {
          d.y = 8.5 + rng() * 2.0;
          d.x = (rng() - 0.5) * 16 + 1.2;
        }
        const mx = composeMatrix(d.x, d.y, d.z, 0, 0.2, -0.16, 1, d.len, 1);
        rainInst.setMatrixAt(i, mx);
      }
      rainInst.instanceMatrix.needsUpdate = true;

      for (const rr of rippleRings) {
        rr.phase = (rr.phase + dt * rr.speed) % 1;
        const sc = 0.25 + rr.phase * rr.maxScale;
        rr.mesh.scale.setScalar(sc);
        rr.mat.opacity = (1 - rr.phase) * 0.65;
        if (rr.phase < dt * rr.speed * 1.2) {
          rr.mesh.position.set(
            rr.puddleX + (rng() - 0.5) * 0.48,
            rr.puddleY + 0.025,
            rr.puddleZ + (rng() - 0.5) * 0.42
          );
        }
      }
    }

    // Night twinkling stars & organic glowing firefly dance
    if (nightGroup.visible) {
      starMat.opacity = 0.82 + Math.sin(elapsed * 1.8) * 0.14;
      stars.rotation.y = elapsed * 0.004;
      for (const f of fireflies) {
        f.sprite.position.set(
          f.baseX + Math.sin(elapsed * f.speed + f.phase) * f.rad,
          f.baseY + Math.cos(elapsed * f.speed * 1.35 + f.phase * 1.7) * 0.34,
          f.baseZ + Math.sin(elapsed * f.speed * 0.82 + f.phase * 2.1) * f.rad
        );
        const pulse = 0.4 + Math.max(0, Math.sin(elapsed * 2.8 + f.phase * 3.1)) * 0.72;
        const sz = 0.22 + pulse * 0.24;
        f.sprite.scale.set(sz, sz, 1);
        f.sprite.material.opacity = pulse;
      }
    }

    // Flickering warm Indian earthen diyas (Sunset & Night)
    const diyaIntensityTarget = weather === 'night' ? 1.85 : weather === 'sunset' ? 0.9 : 0;
    for (const d of diyas) {
      if (!d.flame.visible) continue;
      const flick = 0.88 + Math.sin(elapsed * 14 + d.phase) * 0.12 + Math.sin(elapsed * 23 + d.phase * 2) * 0.06;
      d.flame.scale.set(1, flick, 1);
      const gs = (weather === 'night' ? 0.72 : 0.48) * flick;
      d.glow.scale.set(gs, gs, 1);
      d.glow.material.opacity = (weather === 'night' ? 0.88 : 0.55) * flick;
    }
    if (diyaLight) {
      const flick = 0.92 + Math.sin(elapsed * 13) * 0.08;
      diyaLight.intensity = lerp(diyaLight.intensity, diyaIntensityTarget * flick, Math.min(1, dt * 4));
    }

    // Ambient butterflies, blossoms & sunlit golden dust motes
    for (const item of ambientFliers) {
      if (item.kind === 'butterfly' && item.butterfly) {
        const show = weather === 'sunny' || weather === 'sunset';
        item.obj.visible = show;
        if (!show) continue;
        const t = elapsed * item.speed + item.phase;
        const nx = item.basePos.x + Math.sin(t) * item.radius;
        const ny = item.basePos.y + Math.sin(t * 2.3) * 0.28;
        const nz = item.basePos.z + Math.cos(t * 0.85) * item.radius * 0.85;
        // Orient butterfly smoothly along flight heading
        const dx = nx - item.obj.position.x;
        const dz = nz - item.obj.position.z;
        if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
          item.obj.rotation.y = Math.atan2(dx, dz);
        }
        item.obj.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * 16 + item.phase) * 0.82;
        item.butterfly.leftWing.rotation.y = flap;
        item.butterfly.rightWing.rotation.y = -flap;
      } else if (item.kind === 'petal') {
        item.obj.visible = weather !== 'night';
        if (!item.obj.visible) continue;
        const windDrift = weather === 'monsoon' ? 1.45 : 0.35;
        item.obj.position.y -= dt * (0.34 + item.speed * 0.22);
        item.obj.position.x += (Math.sin(elapsed * 1.7 + item.phase) * 0.45 - windDrift * 0.35) * dt;
        item.obj.rotation.x += dt * 1.4;
        item.obj.rotation.z += dt * 1.8;
        if (item.obj.position.y < 0.08) {
          item.obj.position.set(
            item.basePos.x + (rng() - 0.5) * 2.5,
            3.8 + rng() * 1.4,
            item.basePos.z + (rng() - 0.5) * 2.0
          );
        }
      } else {
        // Warm golden floating pollen / sunset dust motes
        item.obj.visible = weather === 'sunny' || weather === 'sunset';
        if (!item.obj.visible) continue;
        const t = elapsed * item.speed + item.phase;
        item.obj.position.set(
          item.basePos.x + Math.sin(t) * item.radius,
          item.basePos.y + Math.sin(t * 0.75 + 1.2) * 0.32,
          item.basePos.z + Math.cos(t * 0.9) * item.radius
        );
      }
    }
  };

  return { setWeather, update };
}
