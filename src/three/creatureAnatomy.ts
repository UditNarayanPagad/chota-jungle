import * as THREE from 'three';
import { createIrisTexture } from './creatureTextures';

export interface AnatomicalEyeRig {
  group: THREE.Group;
  pupil: THREE.Mesh;
  eyelid: THREE.Mesh;
  lowerEyelid: THREE.Mesh;
  basePupilPos: THREE.Vector3;
}

export interface EyeOptions {
  radius: number;
  eyelidColor: string;
  rimColor?: string;
  outerIrisHex: string;
  midIrisHex: string;
  innerIrisHex: string;
  pupilRatio?: number;
  seed?: number;
  texturesOut: THREE.Texture[];
  /** Optional distinct orbital eye ring (e.g. narrow orange-coral ring on Rose-Ringed Parakeets) */
  eyeRingColor?: string;
  /** Horizontal almond aperture stretch (>1 = elongated almond eye) */
  almondX?: number;
  /** Vertical almond aperture squash (<1 = sleek hooded mammalian eye) */
  almondY?: number;
  /** Natural inward/outward tilt in radians */
  tiltZ?: number;
  /** Subtle muted wildlife sclera tint */
  scleraColor?: string;
  /** Angular half-span of curved iris cap (default 0.42 * PI for natural wildlife eye) */
  irisSpan?: number;
  /** Add delicate curved upper eyelashes (authentic Indian elephant detail) */
  eyelashes?: boolean;
  /** Add sculpted recessed orbital skin/brow fold around eye */
  browFold?: boolean;
}

/**
 * Generates a smooth, watertight, outward-facing tapered 3D tube along any 3D CatmullRomCurve3
 * with independent elliptical radii, optional surface ripples (e.g. elephant trunk folds),
 * and smooth rounded dome end-caps.
 */
export function createTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusXFn: (t: number) => number,
  radiusYFn?: (t: number) => number,
  options?: {
    capStart?: boolean;
    capEnd?: boolean;
    rippleAmp?: number;
    rippleFreq?: number;
    uvRepeatV?: number;
    radialDeformFn?: (t: number, theta: number, rx: number, ry: number) => [number, number];
  }
): THREE.BufferGeometry {
  const ryFn = radiusYFn ?? radiusXFn;
  const capStart = options?.capStart ?? true;
  const capEnd = options?.capEnd ?? true;
  const rippleAmp = options?.rippleAmp ?? 0;
  const rippleFreq = options?.rippleFreq ?? 18;
  const uvRepeatV = options?.uvRepeatV ?? 1;
  const deform = options?.radialDeformFn;

  const frames = curve.computeFrenetFrames(tubularSegments, false);

  interface RingSpec {
    center: THREE.Vector3;
    N: THREE.Vector3;
    B: THREE.Vector3;
    t: number;
    rx: number;
    ry: number;
  }

  const rings: RingSpec[] = [];

  if (capStart) {
    const c0 = curve.getPointAt(0);
    const T0 = frames.tangents[0];
    const N0 = frames.normals[0];
    const B0 = frames.binormals[0];
    const rx0 = Math.max(0.001, radiusXFn(0));
    const ry0 = Math.max(0.001, ryFn(0));
    const capR = (rx0 + ry0) * 0.42;
    for (let k = 3; k >= 1; k--) {
      const phi = (k / 3) * (Math.PI * 0.5);
      const scale = Math.max(0.015, Math.cos(phi));
      const offset = -Math.sin(phi) * capR;
      rings.push({
        center: c0.clone().addScaledVector(T0, offset),
        N: N0,
        B: B0,
        t: 0,
        rx: rx0 * scale,
        ry: ry0 * scale,
      });
    }
  }

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const ripple = rippleAmp !== 0 ? 1 + Math.sin(t * Math.PI * 2 * rippleFreq) * rippleAmp : 1;
    rings.push({
      center,
      N: frames.normals[i],
      B: frames.binormals[i],
      t,
      rx: Math.max(0.001, radiusXFn(t) * ripple),
      ry: Math.max(0.001, ryFn(t) * ripple),
    });
  }

  if (capEnd) {
    const c1 = curve.getPointAt(1);
    const T1 = frames.tangents[tubularSegments];
    const N1 = frames.normals[tubularSegments];
    const B1 = frames.binormals[tubularSegments];
    const rx1 = Math.max(0.001, radiusXFn(1));
    const ry1 = Math.max(0.001, ryFn(1));
    const capR = (rx1 + ry1) * 0.42;
    for (let k = 1; k <= 3; k++) {
      const phi = (k / 3) * (Math.PI * 0.5);
      const scale = Math.max(0.015, Math.cos(phi));
      const offset = Math.sin(phi) * capR;
      rings.push({
        center: c1.clone().addScaledVector(T1, offset),
        N: N1,
        B: B1,
        t: 1,
        rx: rx1 * scale,
        ry: ry1 * scale,
      });
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = radialSegments + 1;

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      let rx = r.rx;
      let ry = r.ry;
      if (deform) {
        const res = deform(r.t, theta, rx, ry);
        rx = res[0];
        ry = res[1];
      }
      const cx = Math.cos(theta) * rx;
      const cy = Math.sin(theta) * ry;
      const px = r.center.x + r.N.x * cx + r.B.x * cy;
      const py = r.center.y + r.N.y * cx + r.B.y * cy;
      const pz = r.center.z + r.N.z * cx + r.B.z * cy;
      positions.push(px, py, pz);
      uvs.push(u, r.t * uvRepeatV);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = i * stride + j + 1;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + j + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic sculpted sphere whose UV u=0.5 faces directly +Z (front of face)
 * and whose UV seam sits hidden at -Z (back of skull).
 */
export function createSculptedSphereGeometry(
  radius: number,
  widthSegs: number,
  heightSegs: number,
  deformFn: (v: THREE.Vector3, nx: number, ny: number, nz: number) => void
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, widthSegs, heightSegs, -Math.PI * 0.5, Math.PI * 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    deformFn(v, v.x / len, v.y / len, v.z / len);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a sculpted vertebrate torso along the Z axis (from rump zBack to chest zFront)
 * with independent width, top-arch height, belly-depth, and optional cross-section anatomical sculpting
 * (withers/shoulder blades, ribcage contour, dorsal spine ridge, hip crests).
 */
export function createOrganicTorsoGeometry(opts: {
  length: number;
  zOffset?: number;
  rings?: number;
  radialSegs?: number;
  profileFn: (t: number) => {
    width: number;
    topH: number;
    botH: number;
    centerY: number;
  };
  sectionFn?: (t: number, theta: number, x: number, y: number, centerY: number) => [number, number];
}): THREE.BufferGeometry {
  const rings = opts.rings ?? 28;
  const radialSegs = opts.radialSegs ?? 26;
  const zOffset = opts.zOffset ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = radialSegs + 1;

  for (let i = 0; i <= rings; i++) {
    const t = i / rings; // 0 = rear rump (-Z), 1 = front chest (+Z)
    const z = zOffset + (t - 0.5) * opts.length;
    const p = opts.profileFn(t);
    const poleFactor = Math.sin(Math.acos(THREE.MathUtils.clamp((t - 0.5) * 2, -1, 1)));
    const w = Math.max(0.002, p.width * Math.pow(poleFactor, 0.52));
    const topH = Math.max(0.002, p.topH * Math.pow(poleFactor, 0.52));
    const botH = Math.max(0.002, p.botH * Math.pow(poleFactor, 0.52));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2; // 0 = +Y dorsal spine, PI/2 = +X side, PI = -Y belly
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      let x = sinT * w;
      let y = p.centerY + (cosT >= 0 ? cosT * topH : cosT * botH);
      if (opts.sectionFn) {
        const res = opts.sectionFn(t, theta, x, y, p.centerY);
        x = res[0];
        y = res[1];
      }
      positions.push(x, y, z);
      // UV: u runs along body length; v=1 at dorsal spine (+Y), v=0 at belly (-Y)
      const vCoord = Math.abs(u - 0.5) * 2;
      uvs.push(t, vCoord);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = i * stride + j + 1;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + j + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a gently curved, cambered 3D feather card (peacock plume, wing primary, tail streamer)
 * anchored at y = 0 (quill base) extending to y = length (tip) with backward arch & subtle cup.
 */
export function createArchedFeatherGeometry(
  width: number,
  length: number,
  archBack = 0.24,
  cupDepth = 0.04,
  segW = 6,
  segL = 14
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, segW, segL);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = THREE.MathUtils.clamp(y / length, 0, 1);
    const uNorm = x / (width * 0.5);
    const zArch = Math.sin(v * Math.PI * 0.85) * archBack * 0.42 - Math.pow(v, 2.2) * archBack;
    const zCup = -(uNorm * uNorm) * cupDepth * Math.sin(v * Math.PI);
    pos.setZ(i, zArch + zCup);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic sculpted concave ear pinna shell (thick organic ear flap with inner hollow).
 */
export function createSculptedEarGeometry(opts: {
  width: number;
  height: number;
  thickness: number;
  concaveDepth: number;
  pointed?: number; // 0 = round (tiger/monkey), 1 = pointed triangular (Indian Pariah dog)
  foldTop?: number; // > 0 folds upper border forward (authentic Asian elephant ear)
  taperBottom?: number; // > 0 tapers lower ear lobe into triangular Asian elephant flap
}): THREE.BufferGeometry {
  const pointed = opts.pointed ?? 0;
  const foldTop = opts.foldTop ?? 0;
  const taperBottom = opts.taperBottom ?? 0;

  return createSculptedSphereGeometry(1, 20, 18, (v, nx, ny, nz) => {
    const tY = (ny + 1) * 0.5; // 0 bottom -> 1 top
    let widthTaper = pointed > 0
      ? 1 - pointed * Math.pow(Math.max(0, tY - 0.1), 1.32) * 0.88
      : 0.88 + Math.sin(tY * Math.PI) * 0.18;

    // Authentic Asian elephant narrower triangular-trapezoidal lower lobe
    if (taperBottom > 0 && tY < 0.58) {
      const f = (0.58 - tY) / 0.58;
      widthTaper *= 1 - taperBottom * f * f * 0.62;
    }

    const x = nx * opts.width * widthTaper;
    let y = ny * opts.height;
    let z = nz * opts.thickness;

    // Concave ear bowl hollowed inward on the front (+Z) side
    const bowl = Math.max(0, 1 - (nx * nx + ny * ny * 0.85));
    z -= bowl * opts.concaveDepth * (nz > 0 ? 1.15 : 0.65);

    // Authentic Asian elephant folded-over upper ear border
    if (foldTop > 0 && ny > 0.46) {
      const f = (ny - 0.46) / 0.54;
      z += f * f * foldTop;
      y -= f * f * foldTop * 0.36;
    }

    // Subtle backward tip curl on erect canine ears
    if (pointed > 0 && ny > 0.32) {
      z -= Math.pow((ny - 0.32) / 0.68, 2) * opts.thickness * 0.45;
    }

    v.set(x, y, z);
  });
}

/**
 * Creates a natural National Geographic / Planet Zoo lifelike wildlife eye:
 * - realistically small, deeply set orbital rim & sculpted almond lid aperture
 * - muted natural animal sclera + broad striated iris & crisp black pupil
 * - glossy physical wet cornea with restrained natural specular glint (never cartoon stickers!)
 * - optional delicate upper eyelashes (elephants) & orbital skin/brow fold
 * - articulated upper & lower eyelids for natural blinks and warm squints
 */
export function createAnatomicalEye(opts: EyeOptions): AnatomicalEyeRig {
  const r = opts.radius;
  const almondX = opts.almondX ?? 1.0;
  const almondY = opts.almondY ?? 1.0;
  const group = new THREE.Group();
  if (opts.tiltZ) group.rotation.z = opts.tiltZ;

  // 1. Subtle recessed orbital rim / avian eye-ring framing the eye naturally into the skull
  const rimThickness = opts.eyeRingColor ? r * 0.13 : r * 0.065;
  const rimMat = new THREE.MeshStandardMaterial({
    color: opts.eyeRingColor ?? opts.rimColor ?? '#1E1713',
    roughness: opts.eyeRingColor ? 0.56 : 0.84,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, rimThickness, 10, 24), rimMat);
  rim.position.z = r * 0.16;
  rim.scale.set(almondX * 1.04, almondY * 0.96, 0.52);
  group.add(rim);

  // Optional sculpted orbital skin/brow fold for deeply-set natural eyes (mammals & elephant)
  const lidMat = new THREE.MeshStandardMaterial({
    color: opts.eyelidColor,
    roughness: 0.82,
  });
  if (opts.browFold) {
    const fold = new THREE.Mesh(new THREE.TorusGeometry(r * 1.15, r * 0.14, 8, 20, Math.PI * 1.08), lidMat);
    fold.position.set(0, r * 0.08, r * 0.08);
    fold.rotation.z = -0.04;
    fold.scale.set(almondX * 1.05, almondY * 0.92, 0.72);
    group.add(fold);
  }

  // 2. Natural muted ivory-taupe sclera eyeball (real wildlife rarely flashes stark white sclera)
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: opts.scleraColor ?? '#CEC5B8',
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), scleraMat);
  group.add(sclera);

  // 3. Curved Spherical Striated Wildlife Iris Cap (flush outside sclera, zero clipping)
  const irisTex = createIrisTexture({
    outerHex: opts.outerIrisHex,
    midHex: opts.midIrisHex,
    innerHex: opts.innerIrisHex,
    pupilRatio: opts.pupilRatio ?? 0.54,
    seed: opts.seed,
  });
  opts.texturesOut.push(irisTex);

  const capR = r * 1.022;
  const capTheta = opts.irisSpan ?? Math.PI * 0.42;
  const irisGeo = new THREE.SphereGeometry(capR, 26, 12, 0, Math.PI * 2, 0, capTheta);
  irisGeo.rotateX(Math.PI * 0.5);

  const maxXY = capR * Math.sin(capTheta);
  const ipos = irisGeo.attributes.position as THREE.BufferAttribute;
  const iuv = irisGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < ipos.count; i++) {
    const ix = ipos.getX(i);
    const iy = ipos.getY(i);
    iuv.setXY(i, 0.5 + ix / (2 * maxXY), 0.5 + iy / (2 * maxXY));
  }
  iuv.needsUpdate = true;

  const pupil = new THREE.Mesh(
    irisGeo,
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  const basePupilPos = new THREE.Vector3(0, 0, 0);
  pupil.position.copy(basePupilPos);
  group.add(pupil);

  // 4. Restrained, photographic wet corneal specular highlight (naturalistic, NOT cartoon circles!)
  const catchMat = new THREE.MeshBasicMaterial({
    color: '#FFFDF8',
    transparent: true,
    opacity: 0.88,
  });
  const cR = r * 1.046;
  const catchMain = new THREE.Mesh(new THREE.SphereGeometry(r * 0.082, 8, 8), catchMat);
  catchMain.scale.set(1.1, 0.85, 0.3);
  catchMain.position.set(cR * 0.28, cR * 0.25, cR * 0.92);
  group.add(catchMain);

  const catchSub = new THREE.Mesh(new THREE.SphereGeometry(r * 0.036, 6, 6), catchMat);
  catchSub.scale.set(1.0, 1.0, 0.3);
  catchSub.position.set(-cR * 0.24, -cR * 0.2, cR * 0.95);
  group.add(catchSub);

  // 5. Transparent wet corneal dome for physical studio/sky reflections
  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.06, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.14,
      roughness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false,
    })
  );
  cornea.rotation.x = Math.PI * 0.5;
  group.add(cornea);

  // 6. Articulated upper eyelid hood with subtle dark lash line (frames natural almond aperture)
  const eyelid = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    lidMat
  );
  eyelid.scale.set(almondX, 1.0, 1.0);
  eyelid.rotation.x = -Math.PI * 0.4;
  const lashMat = new THREE.MeshStandardMaterial({ color: '#17120E', roughness: 0.72 });
  const lashRim = new THREE.Mesh(
    new THREE.TorusGeometry(r * 1.1, r * 0.034, 6, 18, Math.PI),
    lashMat
  );
  lashRim.rotation.x = Math.PI * 0.5;
  lashRim.position.y = -r * 0.185;
  eyelid.add(lashRim);

  // Optional delicate real elephant curved upper eyelashes
  if (opts.eyelashes) {
    for (let k = -2; k <= 2; k++) {
      const ang = k * 0.34;
      const lash = new THREE.Mesh(new THREE.ConeGeometry(r * 0.035, r * 0.42, 5), lashMat);
      lash.position.set(Math.sin(ang) * r * 0.92, -r * 0.14, Math.cos(ang) * r * 0.96);
      lash.rotation.set(Math.PI * 0.38, ang, -ang * 0.35);
      eyelid.add(lash);
    }
  }
  group.add(eyelid);

  // 7. Expressive lower eyelid hood
  const lowerEyelid = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
    lidMat
  );
  lowerEyelid.scale.set(almondX, 1.0, 1.0);
  lowerEyelid.rotation.x = Math.PI + 0.36;
  group.add(lowerEyelid);

  return { group, pupil, eyelid, lowerEyelid, basePupilPos };
}

/**
 * Builds a sleek, natural articulated 4-toed canine or feline paw with arched knuckles,
 * plantar pads, and optional claws, sole resting cleanly at local y = 0.
 */
export function createSculptedPaw(opts: {
  furMat: THREE.Material;
  padColor: string;
  clawColor: string;
  width: number;
  length: number;
  height: number;
  showClaws?: boolean;
}): THREE.Group {
  const paw = new THREE.Group();

  // Compact arched metacarpal cushion grounded cleanly at y = 0
  const baseGeo = createSculptedSphereGeometry(1, 14, 12, (v, nx, ny, nz) => {
    const flatBottom = ny < -0.3 ? -0.3 + (ny + 0.3) * 0.18 : ny;
    const minVal = -0.426; // value at ny = -1
    const yNorm = (flatBottom - minVal) / (1 - minVal);
    v.set(nx * opts.width * 0.46, yNorm * opts.height, nz * opts.length * 0.44);
  });
  const base = new THREE.Mesh(baseGeo, opts.furMat);
  paw.add(base);

  const clawMat = new THREE.MeshPhysicalMaterial({
    color: opts.clawColor,
    roughness: 0.32,
    clearcoat: 0.45,
  });
  const padMat = new THREE.MeshStandardMaterial({ color: opts.padColor, roughness: 0.84 });

  // 4 natural sculpted digits (center two slightly longer like real dogs & tigers)
  const toeOffsets = [-0.33, -0.11, 0.11, 0.33];
  toeOffsets.forEach((tx, idx) => {
    const isCenter = idx === 1 || idx === 2;
    const toeLen = opts.length * (isCenter ? 0.44 : 0.36);
    const toeRad = opts.width * (isCenter ? 0.145 : 0.132);
    const toeH = toeRad * 0.78;

    const toe = new THREE.Mesh(new THREE.SphereGeometry(toeRad, 10, 10), opts.furMat);
    toe.scale.set(0.92, 0.78, toeLen / toeRad);
    toe.position.set(tx * opts.width, toeH + 0.002, opts.length * (isCenter ? 0.35 : 0.25));
    paw.add(toe);

    const pad = new THREE.Mesh(new THREE.SphereGeometry(toeRad * 0.62, 8, 6), padMat);
    pad.scale.set(0.95, 0.32, 1.1);
    pad.position.set(tx * opts.width, toeRad * 0.2, opts.length * (isCenter ? 0.37 : 0.27));
    paw.add(pad);

    if (opts.showClaws) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(toeRad * 0.26, toeRad * 1.15, 7), clawMat);
      claw.rotation.x = Math.PI * 0.62;
      claw.position.set(tx * opts.width, toeRad * 0.32, opts.length * (isCenter ? 0.6 : 0.48));
      paw.add(claw);
    }
  });

  const mainPad = new THREE.Mesh(new THREE.SphereGeometry(opts.width * 0.25, 10, 8), padMat);
  mainPad.scale.set(1.05, 0.22, 0.92);
  mainPad.position.set(0, opts.width * 0.055, -opts.length * 0.04);
  paw.add(mainPad);

  return paw;
}

/**
 * Builds an authentic cushioned Asian elephant foot with wrinkled ankle skin fold and
 * 5 (front) or 4 (rear) rounded horn-ivory toenails curving across the front edge,
 * sole resting cleanly at local y = 0.
 */
export function createElephantFoot(
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  radius: number,
  nailCount = 4
): THREE.Group {
  const foot = new THREE.Group();

  const soleGeo = createSculptedSphereGeometry(1, 18, 12, (v, nx, ny, nz) => {
    const clampedY = ny < -0.35 ? -0.35 + (ny + 0.35) * 0.16 : ny;
    const minVal = -0.454;
    const yNorm = (clampedY - minVal) / (1 - minVal);
    const widen = ny < 0 ? 1 + (-ny) * 0.18 : 1;
    v.set(nx * radius * widen, yNorm * radius * 0.96, nz * radius * 1.06 * widen);
  });
  const sole = new THREE.Mesh(soleGeo, skinMat);
  foot.add(sole);

  // Subtle natural ankle skin fold cuff directly above cushioned foot pad
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.93, radius * 0.085, 10, 20), skinMat);
  cuff.rotation.x = Math.PI * 0.5;
  cuff.position.y = radius * 0.6;
  foot.add(cuff);

  // Authentic Asian elephant toenails (5 on front feet, 4 on hind feet)
  const span = nailCount >= 5 ? 0.72 : 0.56;
  for (let i = 0; i < nailCount; i++) {
    const t = nailCount === 1 ? 0.5 : i / (nailCount - 1);
    const ang = (t - 0.5) * 2 * span;
    const nail = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 10, 8), nailMat);
    nail.scale.set(0.88, 0.74, 0.48);
    nail.position.set(
      Math.sin(ang) * radius * 1.0,
      radius * 0.2,
      Math.cos(ang) * radius * 1.06
    );
    nail.rotation.y = ang;
    foot.add(nail);
  }

  return foot;
}

/**
 * Builds an agile natural Rhesus macaque hand or gripping foot with slender articulated
 * fingers/toes and an opposable thumb/hallux. Feet rest cleanly on local y = 0.
 */
export function createPrimateHandOrFoot(
  skinMat: THREE.Material,
  side: number,
  isFoot: boolean
): THREE.Group {
  const grp = new THREE.Group();
  const palmW = isFoot ? 0.056 : 0.048;
  const palmL = isFoot ? 0.115 : 0.068;
  const palmH = isFoot ? 0.026 : 0.022;

  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), skinMat);
  palm.scale.set(palmW, palmH, palmL);
  if (isFoot) {
    palm.position.set(0, palmH, 0.055);
  } else {
    palm.position.set(0, -0.025, 0.025);
  }
  grp.add(palm);

  // 4 slender grasping primate digits
  const digitOffsets = [-0.032, -0.011, 0.011, 0.032];
  digitOffsets.forEach((dx, idx) => {
    const isMid = idx === 1 || idx === 2;
    const len = (isFoot ? 0.072 : 0.078) * (isMid ? 1.14 : 0.92);
    const curve = isFoot
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(dx, 0.026, 0.12),
          new THREE.Vector3(dx * 1.08, 0.024, 0.12 + len * 0.55),
          new THREE.Vector3(dx * 1.12, 0.013, 0.12 + len),
        ])
      : new THREE.CatmullRomCurve3([
          new THREE.Vector3(dx, -0.035, 0.062),
          new THREE.Vector3(dx * 1.05, -0.045 - len * 0.45, 0.062 + len * 0.55),
          new THREE.Vector3(dx * 1.05, -0.065 - len * 0.78, 0.062 + len * 0.42),
        ]);
    const digit = new THREE.Mesh(
      createTaperedTubeGeometry(curve, 6, 7, (t) => 0.0115 * (1 - t * 0.25)),
      skinMat
    );
    grp.add(digit);
  });

  // Opposable inner thumb / big toe
  const thumbCurve = isFoot
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.038, 0.024, 0.065),
        new THREE.Vector3(-side * 0.078, 0.022, 0.105),
        new THREE.Vector3(-side * 0.095, 0.013, 0.135),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.038, -0.022, 0.032),
        new THREE.Vector3(-side * 0.068, -0.045, 0.056),
        new THREE.Vector3(-side * 0.064, -0.072, 0.072),
      ]);
  const thumb = new THREE.Mesh(
    createTaperedTubeGeometry(thumbCurve, 6, 7, (t) => 0.0125 * (1 - t * 0.25)),
    skinMat
  );
  grp.add(thumb);

  return grp;
}

/**
 * Builds an anatomical slender 4-toed avian ground foot (3 forward + 1 rear hallux) with curved claws,
 * resting cleanly on local y = 0.
 */
export function createPeacockFoot(legMat: THREE.Material, clawMat: THREE.Material): THREE.Group {
  const foot = new THREE.Group();
  const toes: { angle: number; length: number }[] = [
    { angle: -0.44, length: 0.175 },
    { angle: 0, length: 0.22 },
    { angle: 0.44, length: 0.175 },
    { angle: Math.PI, length: 0.095 },
  ];

  toes.forEach(({ angle, length }) => {
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.028, 0),
      new THREE.Vector3(dirX * length * 0.55, 0.018, dirZ * length * 0.55),
      new THREE.Vector3(dirX * length, 0.013, dirZ * length),
    ]);
    const toeMesh = new THREE.Mesh(
      createTaperedTubeGeometry(curve, 7, 8, (t) => 0.017 * (1 - t * 0.32)),
      legMat
    );
    foot.add(toeMesh);

    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.042, 6), clawMat);
    claw.position.set(dirX * (length + 0.018), 0.011, dirZ * (length + 0.018));
    claw.rotation.x = angle === Math.PI ? -Math.PI * 0.58 : Math.PI * 0.58;
    claw.rotation.z = -angle * (angle === Math.PI ? 0 : 1);
    foot.add(claw);
  });

  return foot;
}

/**
 * Builds an authentic zygodactyl parakeet gripping foot (2 toes curving forward, 2 backward)
 * that wraps snugly around a perch branch of radius ~0.098!
 */
export function createZygodactylFoot(
  footMat: THREE.Material,
  clawMat: THREE.Material,
  branchRadius = 0.098
): THREE.Group {
  const foot = new THREE.Group();

  const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.068, 10), footMat);
  ankle.position.y = 0.028;
  foot.add(ankle);

  const specs = [
    { xOff: -0.02, dir: 1, span: 1.05 },
    { xOff: 0.02, dir: 1, span: 1.14 },
    { xOff: -0.018, dir: -1, span: 0.94 },
    { xOff: 0.018, dir: -1, span: 0.88 },
  ];

  specs.forEach(({ xOff, dir, span }) => {
    const r = branchRadius + 0.014;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 5; k++) {
      const a = (k / 5) * span * 1.14;
      pts.push(
        new THREE.Vector3(
          xOff * (1 + k * 0.08),
          -branchRadius + Math.cos(a) * r,
          dir * Math.sin(a) * r
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const toe = new THREE.Mesh(
      createTaperedTubeGeometry(curve, 8, 7, (t) => 0.0135 * (1 - t * 0.28)),
      footMat
    );
    foot.add(toe);

    const tip = pts[pts.length - 1];
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.036, 6), clawMat);
    claw.position.set(tip.x, tip.y - 0.01, tip.z + dir * 0.007);
    claw.rotation.x = dir > 0 ? Math.PI * 0.82 : -Math.PI * 0.82;
    foot.add(claw);
  });

  return foot;
}

/**
 * Adds fine curved translucent animal whiskers on both cheeks/muzzle pads (Raja & Shera).
 */
export function addWhiskers(
  parent: THREE.Object3D,
  opts: {
    originX: number;
    originY: number;
    originZ: number;
    length: number;
    countPerSide: number;
    color?: string;
    opacity?: number;
  }
): void {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? '#FFFDF7',
    roughness: 0.4,
    transparent: true,
    opacity: opts.opacity ?? 0.78,
  });

  [-1, 1].forEach((side) => {
    for (let i = 0; i < opts.countPerSide; i++) {
      const row = i % 2;
      const col = Math.floor(i / 2);
      const ySpread = (row - 0.5) * 0.026 - col * 0.008;
      const zSpread = -col * 0.014;
      const len = opts.length * (0.85 + (i % 3) * 0.14);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * opts.originX, opts.originY + ySpread, opts.originZ + zSpread),
        new THREE.Vector3(
          side * (opts.originX + len * 0.55),
          opts.originY + ySpread - 0.01,
          opts.originZ + zSpread - 0.012
        ),
        new THREE.Vector3(
          side * (opts.originX + len),
          opts.originY + ySpread - 0.036 - row * 0.015,
          opts.originZ + zSpread - 0.055
        ),
      ]);
      const whisker = new THREE.Mesh(
        createTaperedTubeGeometry(curve, 6, 5, (t) => 0.0032 * (1 - t * 0.72), undefined, {
          capStart: false,
          capEnd: true,
        }),
        mat
      );
      parent.add(whisker);
    }
  });
}

/**
 * Natural mossy mango perch branch passing cleanly through (0, 1.088, 0.035) with r = 0.098,
 * matching the orchard habitat branch line millimeter-for-millimeter.
 */
export function createMossyMangoPerch(
  barkMat: THREE.Material,
  mossMat: THREE.Material,
  leafMat: THREE.Material
): THREE.Group {
  const perch = new THREE.Group();

  const branchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.82, 1.12, 0.01),
    new THREE.Vector3(-0.38, 1.092, 0.025),
    new THREE.Vector3(0.0, 1.088, 0.035),
    new THREE.Vector3(0.42, 1.098, 0.025),
    new THREE.Vector3(0.86, 1.135, -0.01),
  ]);

  const mainBranch = new THREE.Mesh(
    createTaperedTubeGeometry(
      branchCurve,
      20,
      14,
      (t) => 0.088 + t * 0.024 + Math.sin(t * Math.PI * 5) * 0.006,
      (t) => 0.084 + t * 0.022 + Math.cos(t * Math.PI * 4) * 0.005,
      { capStart: true, capEnd: true }
    ),
    barkMat
  );
  perch.add(mainBranch);

  [
    [-0.44, 1.168, 0.032, 0.11, 0.018, 0.068],
    [0.46, 1.178, 0.02, 0.125, 0.02, 0.072],
    [-0.2, 1.162, -0.015, 0.085, 0.016, 0.055],
  ].forEach(([mx, my, mz, sx, sy, sz]) => {
    const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mossMat);
    cushion.scale.set(sx, sy, sz);
    cushion.position.set(mx, my, mz);
    perch.add(cushion);
  });

  const twigCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 1.11, 0.01),
    new THREE.Vector3(-0.64, 1.21, -0.05),
    new THREE.Vector3(-0.76, 1.3, -0.02),
  ]);
  const twig = new THREE.Mesh(
    createTaperedTubeGeometry(twigCurve, 8, 7, (t) => 0.024 * (1 - t * 0.65)),
    barkMat
  );
  perch.add(twig);

  const leafGeo = createArchedFeatherGeometry(0.11, 0.34, 0.09, 0.02, 5, 8);
  const lpos = leafGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lpos.count; i++) {
    const lx = lpos.getX(i);
    const ly = lpos.getY(i);
    const v = THREE.MathUtils.clamp(ly / 0.34, 0, 1);
    const shape = Math.sin(Math.pow(v, 0.85) * Math.PI);
    lpos.setX(i, lx * shape);
  }
  lpos.needsUpdate = true;
  leafGeo.computeVertexNormals();

  const leafConfigs: { pos: [number, number, number]; rot: [number, number, number]; s: number }[] = [
    { pos: [-0.68, 1.25, -0.03], rot: [0.35, 0.4, 0.95], s: 1.05 },
    { pos: [-0.73, 1.29, -0.01], rot: [-0.2, 0.8, 1.45], s: 0.92 },
    { pos: [0.6, 1.15, 0.04], rot: [0.45, -0.5, -1.15], s: 1.0 },
    { pos: [0.66, 1.13, -0.03], rot: [-0.35, -0.8, -1.55], s: 0.88 },
  ];

  leafConfigs.forEach(({ pos, rot, s }) => {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(...pos);
    leaf.rotation.set(...rot);
    leaf.scale.setScalar(s);
    perch.add(leaf);
  });

  return perch;
}
