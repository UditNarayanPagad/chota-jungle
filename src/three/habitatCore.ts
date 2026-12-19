import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Random + noise
// ---------------------------------------------------------------------------
export type Rng = () => number;

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

export function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1);
    n += a;
    f *= 2;
    a *= 0.5;
  }
  return s / n;
}

function wrapI(i: number, p: number): number {
  return ((i % p) + p) % p;
}

/** Tileable value noise with integer lattice period p. */
export function tnoise(x: number, y: number, p: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const x0 = wrapI(ix, p);
  const x1 = wrapI(ix + 1, p);
  const y0 = wrapI(iy, p);
  const y1 = wrapI(iy + 1, p);
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function tfbm(u: number, v: number, freq: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = freq;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * tnoise(u * f, v * f, f);
    n += a;
    f *= 2;
    a *= 0.5;
  }
  return s / n;
}

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------------------
// Resource tracker
// ---------------------------------------------------------------------------
export class Tracker {
  items: { dispose(): void }[] = [];
  add<T extends { dispose(): void }>(o: T): T {
    this.items.push(o);
    return o;
  }
  disposeAll(): void {
    this.items.forEach((i) => i.dispose());
    this.items = [];
  }
}

// ---------------------------------------------------------------------------
// Wind
// ---------------------------------------------------------------------------
export interface WindUniforms {
  uTime: { value: number };
  uWind: { value: number };
}

export function makeWind(): WindUniforms {
  return { uTime: { value: 0 }, uWind: { value: 1 } };
}

export type WindMode = 'grass' | 'foliage' | 'frond' | 'none';

/** Adds vertex-shader wind sway + soft up-biased lighting for foliage cards. */
export function patchFoliage(
  mat: THREE.Material,
  wind: WindUniforms,
  mode: WindMode,
  amp: number,
  softNormal = 0.55
): void {
  mat.customProgramCacheKey = () => `fol-${mode}-${amp}-${softNormal}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 wip = instanceMatrix[3].xyz;
#else
  vec3 wip = vec3(0.0);
#endif
  float wph = wip.x * 0.7 + wip.z * 0.55 + position.x * 0.35 + position.z * 0.25;
  float wgust = sin(uTime * 1.3 + wph) + 0.5 * sin(uTime * 2.9 + wph * 1.7) + 0.35 * sin(uTime * 0.45 + wip.x * 0.2);
  ${
    mode === 'grass'
      ? `float wb = position.y * position.y; transformed.x += wgust * ${amp.toFixed(3)} * uWind * wb; transformed.z += cos(uTime * 1.1 + wph) * ${(amp * 0.6).toFixed(3)} * uWind * wb;`
      : mode === 'foliage'
        ? `transformed.x += wgust * ${amp.toFixed(3)} * uWind; transformed.y += sin(uTime * 2.1 + wph * 1.3) * ${(amp * 0.4).toFixed(3)} * uWind; transformed.z += cos(uTime * 1.7 + wph) * ${(amp * 0.7).toFixed(3)} * uWind;`
        : mode === 'frond'
          ? `float wf = clamp(length(position.xz) / 2.4, 0.0, 1.5); transformed.y += wgust * ${amp.toFixed(3)} * uWind * wf * wf; transformed.x += wgust * ${(amp * 0.4).toFixed(3)} * uWind * wf;`
          : ''
  }`
      );
    if (softNormal > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
  {
    vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    normal = normalize(mix(normal, upV, ${softNormal.toFixed(2)}));
  }`
      );
    }
  };
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
const _tmpObj = new THREE.Object3D();

export interface TRS {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
  tint?: THREE.ColorRepresentation;
}

export function trsMatrix(t: TRS, out = new THREE.Matrix4()): THREE.Matrix4 {
  _tmpObj.position.set(...(t.p ?? [0, 0, 0]));
  _tmpObj.rotation.set(...(t.r ?? [0, 0, 0]));
  if (typeof t.s === 'number') _tmpObj.scale.setScalar(t.s);
  else _tmpObj.scale.set(...(t.s ?? [1, 1, 1]));
  _tmpObj.updateMatrix();
  return out.copy(_tmpObj.matrix);
}

/** Tapered tube along a curve. radiusFn(t) gives radius at t in [0,1]. */
export function taperedTube(
  pts: THREE.Vector3[],
  radiusFn: (t: number) => number,
  radial = 7,
  segs = 12,
  uvRepeat = 1,
  tint: THREE.ColorRepresentation = 0xffffff,
  capEnd = false
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color(tint);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p);
    const r = radiusFn(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      n.set(N.x * cs + B.x * sn, N.y * cs + B.y * sn, N.z * cs + B.z * sn);
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, t * uvRepeat);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  if (capEnd) {
    const base = pos.length / 3;
    curve.getPointAt(1, p);
    pos.push(p.x, p.y, p.z);
    const tan = curve.getTangentAt(1);
    nor.push(tan.x, tan.y, tan.z);
    uv.push(0.5, uvRepeat);
    col.push(c.r, c.g, c.b);
    for (let j = 0; j < radial; j++) {
      idx.push(segs * (radial + 1) + j, base, segs * (radial + 1) + j + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Curved tapered grass blade, height 1, with base->tip vertex colour gradient. */
export function bladeGeometry(base: string, tip: string, width = 0.05, curl = 0.35, rows = 4): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const cb = new THREE.Color(base);
  const ct = new THREE.Color(tip);
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = t;
    const z = curl * t * t;
    const w = width * (1 - t) * (1 - t * 0.15) + (i === rows ? 0 : 0);
    c.copy(cb).lerp(ct, Math.pow(t, 0.8));
    if (i === rows) {
      pos.push(0, y, z);
      nor.push(0, 0.8, 0.6);
      col.push(c.r, c.g, c.b);
      uv.push(0.5, t);
    } else {
      pos.push(-w, y, z, w, y, z);
      nor.push(0, 0.8, 0.6, 0, 0.8, 0.6);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      uv.push(0, t, 1, t);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const a = (rows - 1) * 2;
  idx.push(a, a + 1, rows * 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Slightly bent card (plane) anchored at its bottom centre (anchor 'bottom') or centred. */
export function cardGeometry(
  w: number,
  h: number,
  bend = 0.12,
  anchor: 'bottom' | 'center' = 'center',
  segs = 2
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 1, segs);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = y / h + 0.5;
    p.setZ(i, bend * h * t * t);
    if (anchor === 'bottom') p.setY(i, y + h / 2);
  }
  g.computeVertexNormals();
  return g;
}

/** Lumpy rock with vertex colours (strata + moss on top). */
export function rockGeometry(
  rng: Rng,
  radius: number,
  colorA: string,
  colorB: string,
  moss: string | null = null,
  rough = 0.28,
  flatten = 0.7,
  detail = 3
): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const seed = rng() * 100;
  const ca = new THREE.Color(colorA);
  const cb = new THREE.Color(colorB);
  const cm = moss ? new THREE.Color(moss) : null;
  const col = new Float32Array(p.count * 3);
  const tmp = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n1 = fbm(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3, 3);
    const n2 = fbm(v.x * 4 + seed, v.z * 4 + v.y * 3, 3);
    const d = 1 + (n1 - 0.5) * 2 * rough + (n2 - 0.5) * rough * 0.5;
    v.multiplyScalar(d * radius);
    v.y *= flatten;
    if (v.y < -radius * 0.25 * flatten) v.y = -radius * 0.25 * flatten;
    p.setXYZ(i, v.x, v.y, v.z);
    const strata = 0.5 + 0.5 * Math.sin(v.y * 9 / radius + n2 * 4);
    tmp.copy(ca).lerp(cb, clamp01(n2 * 0.7 + strata * 0.3));
    if (cm) {
      const up = clamp01((v.y / (radius * flatten) - 0.1) * 1.5) * sstep(0.35, 0.7, n1);
      tmp.lerp(cm, up * 0.85);
    }
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const uvs = new Float32Array(p.count * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

export function jitterCol(base: THREE.Color, rng: Rng, h = 0.03, s = 0.1, l = 0.1, out = new THREE.Color()): THREE.Color {
  out.copy(base);
  const hsl = { h: 0, s: 0, l: 0 };
  out.getHSL(hsl);
  out.setHSL(
    (hsl.h + (rng() - 0.5) * h + 1) % 1,
    clamp01(hsl.s + (rng() - 0.5) * s),
    clamp01(hsl.l + (rng() - 0.5) * l)
  );
  return out;
}

// ---------------------------------------------------------------------------
// Static batching: merge many placed geometries sharing a material
// ---------------------------------------------------------------------------
interface BatchEntry {
  mat: THREE.Material;
  geos: THREE.BufferGeometry[];
  cast: boolean;
  receive: boolean;
  vcolor: boolean;
}

export class Batch {
  private entries = new Map<string, BatchEntry>();
  private tr: Tracker;
  constructor(tr: Tracker) {
    this.tr = tr;
  }

  define(key: string, mat: THREE.Material, opts: { cast?: boolean; receive?: boolean; vcolor?: boolean } = {}): void {
    this.tr.add(mat);
    this.entries.set(key, {
      mat,
      geos: [],
      cast: opts.cast ?? true,
      receive: opts.receive ?? true,
      vcolor: opts.vcolor ?? false,
    });
  }

  has(key: string): boolean {
    return this.entries.has(key);
  }

  add(key: string, geo: THREE.BufferGeometry, t: TRS = {}): void {
    const e = this.entries.get(key);
    if (!e) throw new Error(`Batch key missing: ${key}`);
    let g = geo.clone();
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name);
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (e.vcolor) {
      const n = g.attributes.position.count;
      if (!g.attributes.color) {
        const arr = new Float32Array(n * 3);
        const c = new THREE.Color(t.tint ?? 0xffffff);
        for (let i = 0; i < n; i++) {
          arr[i * 3] = c.r;
          arr[i * 3 + 1] = c.g;
          arr[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      } else if (t.tint !== undefined) {
        const c = new THREE.Color(t.tint);
        const ca = g.attributes.color as THREE.BufferAttribute;
        for (let i = 0; i < n; i++) ca.setXYZ(i, ca.getX(i) * c.r, ca.getY(i) * c.g, ca.getZ(i) * c.b);
      }
    } else {
      g.deleteAttribute('color');
    }
    g.applyMatrix4(trsMatrix(t));
    e.geos.push(g);
  }

  addMatrix(key: string, geo: THREE.BufferGeometry, m: THREE.Matrix4, tint?: THREE.ColorRepresentation): void {
    const e = this.entries.get(key);
    if (!e) throw new Error(`Batch key missing: ${key}`);
    this.add(key, geo, { tint });
    const last = e.geos[e.geos.length - 1];
    last.applyMatrix4(m);
  }

  flush(parent: THREE.Object3D): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.entries.forEach((e) => {
      if (!e.geos.length) return;
      const merged = mergeGeometries(e.geos, false);
      e.geos.forEach((g) => g.dispose());
      e.geos = [];
      if (!merged) return;
      this.tr.add(merged);
      const mesh = new THREE.Mesh(merged, e.mat);
      mesh.castShadow = e.cast;
      mesh.receiveShadow = e.receive;
      parent.add(mesh);
      out.push(mesh);
    });
    return out;
  }
}

// ---------------------------------------------------------------------------
// Instance bank: collects matrices + colours and builds an InstancedMesh
// ---------------------------------------------------------------------------
export class InstBank {
  n = 0;
  cap: number;
  m: Float32Array;
  c: Float32Array;
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    this.geo = geo;
    this.mat = mat;
    this.cap = cap;
    this.m = new Float32Array(cap * 16);
    this.c = new Float32Array(cap * 3);
  }
  get full(): boolean {
    return this.n >= this.cap;
  }
  push(mx: THREE.Matrix4, col?: THREE.Color): void {
    if (this.n >= this.cap) return;
    mx.toArray(this.m, this.n * 16);
    if (col) {
      this.c[this.n * 3] = col.r;
      this.c[this.n * 3 + 1] = col.g;
      this.c[this.n * 3 + 2] = col.b;
    } else {
      this.c[this.n * 3] = this.c[this.n * 3 + 1] = this.c[this.n * 3 + 2] = 1;
    }
    this.n++;
  }
  build(
    parent: THREE.Object3D,
    opts: { cast?: boolean; receive?: boolean } = {},
    tr?: Tracker
  ): THREE.InstancedMesh | null {
    if (this.n === 0) return null;
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, this.n);
    (mesh.instanceMatrix.array as Float32Array).set(this.m.subarray(0, this.n * 16));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(this.c.slice(0, this.n * 3), 3);
    mesh.castShadow = opts.cast ?? false;
    mesh.receiveShadow = opts.receive ?? true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    if (tr) tr.add(mesh);
    return mesh;
  }
}

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
export function composeMatrix(
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  sx: number,
  sy = sx,
  sz = sx
): THREE.Matrix4 {
  _p.set(x, y, z);
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _s.set(sx, sy, sz);
  return _m4.compose(_p, _q, _s);
}

/** Multi-blade curved grass tuft rooted at y = 0 for lush 60fps instanced meadows. */
export function tuftGeometry(
  base: string,
  tip: string,
  blades = 4,
  width = 0.055,
  curl = 0.36,
  spread = 0.09
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2 + (i % 2) * 0.35;
    const hScale = 0.78 + ((i * 37) % 10) * 0.04;
    const b = bladeGeometry(base, tip, width, curl * (0.85 + (i % 3) * 0.18), 4);
    const mat = composeMatrix(
      Math.cos(angle) * spread * 0.45,
      0,
      Math.sin(angle) * spread * 0.45,
      0.08 + (i % 2) * 0.1,
      angle,
      (i % 2 === 0 ? 1 : -1) * 0.06,
      1,
      hScale,
      1
    );
    b.applyMatrix4(mat);
    parts.push(b);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged!;
}

/** Volumetric crossed-card foliage cluster so tree/shrub canopies look rich from all orbit angles. */
export function crossCardGeometry(w: number, h: number, bend = 0.14): THREE.BufferGeometry {
  const c1 = cardGeometry(w, h, bend, 'center', 2);
  const c2 = cardGeometry(w * 0.94, h * 0.96, bend, 'center', 2);
  c2.rotateY(Math.PI / 3);
  c2.rotateZ(0.14);
  const c3 = cardGeometry(w * 0.9, h * 0.92, bend * 0.8, 'center', 2);
  c3.rotateY((Math.PI * 2) / 3);
  c3.rotateX(-0.16);
  const merged = mergeGeometries([c1, c2, c3], false);
  c1.dispose();
  c2.dispose();
  c3.dispose();
  return merged!;
}

/**
 * Sculpted circular terrain mesh with denser foreground rings and seamless outer skirt.
 * World-space planar UVs avoid polar pinching at the origin.
 */
export function buildTerrainGeometry(
  radius: number,
  radialRings: number,
  angularSegs: number,
  heightFn: (x: number, z: number, r: number) => number,
  colorFn: (x: number, z: number, r: number, y: number, out: THREE.Color) => void,
  uvScale = 0.22
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();

  // Center vertex (0, y0, 0)
  const y0 = heightFn(0, 0, 0);
  colorFn(0, 0, 0, y0, c);
  pos.push(0, y0, 0);
  uv.push(0, 0);
  col.push(c.r, c.g, c.b);

  for (let ri = 1; ri <= radialRings; ri++) {
    const t = ri / radialRings;
    // Non-linear distribution: fine detail in central clearing/midground, expansive horizon
    const r = radius * Math.pow(t, 1.48);
    for (let ai = 0; ai < angularSegs; ai++) {
      const a = (ai / angularSegs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = heightFn(x, z, r);
      colorFn(x, z, r, y, c);
      pos.push(x, y, z);
      uv.push(x * uvScale, z * uvScale);
      col.push(c.r, c.g, c.b);
    }
  }

  // Center fan
  for (let ai = 0; ai < angularSegs; ai++) {
    const next = (ai + 1) % angularSegs;
    idx.push(0, 1 + next, 1 + ai);
  }

  // Concentric rings
  for (let ri = 1; ri < radialRings; ri++) {
    const ringA = 1 + (ri - 1) * angularSegs;
    const ringB = 1 + ri * angularSegs;
    for (let ai = 0; ai < angularSegs; ai++) {
      const next = (ai + 1) % angularSegs;
      const a0 = ringA + ai;
      const a1 = ringA + next;
      const b0 = ringB + ai;
      const b1 = ringB + next;
      idx.push(a0, a1, b0, a1, b1, b0);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * 360-degree undulating distant hill/mountain ridge band for seamless Indian horizons.
 */
export function buildHorizonRidgeGeometry(
  radius: number,
  baseY: number,
  segs: number,
  crestHeightFn: (angle: number) => number,
  baseColor: string,
  crestColor: string,
  radialJitter = 1.6
): THREE.BufferGeometry {
  const rows = 4;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const cb = new THREE.Color(baseColor);
  const ct = new THREE.Color(crestColor);
  const c = new THREE.Color();

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      const crest = crestHeightFn(a);
      const radOffset = (1 - v) * radialJitter * 1.4 - v * radialJitter * 0.5;
      const rr = radius + radOffset;
      const y = lerp(baseY, crest, Math.pow(v, 0.85));
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      uv.push(u * 6, v);
      c.copy(cb).lerp(ct, Math.pow(v, 0.9));
      col.push(c.r, c.g, c.b);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * stride + i;
      const b = a + stride;
      // Face inward toward the origin (camera is inside the ring)
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

