import * as THREE from 'three';
import type { CreatureId } from '../data/creatures';
import { clamp01, lerp, makeRng, tfbm, type Tracker } from './habitatCore';

export interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export type BarkKind = 'sal' | 'banyan' | 'neem' | 'mango' | 'palm' | 'bamboo';
export type FoliageCardKind =
  | 'neem'
  | 'sal'
  | 'banyan'
  | 'mango'
  | 'bamboo'
  | 'fern'
  | 'marigold'
  | 'hibiscus'
  | 'bougainvillea'
  | 'wildflower';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  tr: Tracker,
  opts: { srgb?: boolean; repeat?: [number, number]; clamp?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tr.add(tex);
}

/** Paint a tileable low-frequency noise canvas at `grid` resolution and scale cleanly to target. */
function paintNoiseField(
  diffCtx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  size: number,
  colA: [number, number, number],
  colB: [number, number, number],
  colC: [number, number, number],
  freq = 4,
  seedOffset = 0
): void {
  const grid = 128;
  const [nc, nctx] = makeCanvas(grid, grid);
  const [bc, bctx] = makeCanvas(grid, grid);
  const dImg = nctx.createImageData(grid, grid);
  const bImg = bctx.createImageData(grid, grid);
  const dd = dImg.data;
  const bd = bImg.data;

  for (let y = 0; y < grid; y++) {
    const v = y / grid;
    for (let x = 0; x < grid; x++) {
      const u = x / grid;
      const n1 = tfbm(u + seedOffset, v + seedOffset * 0.7, freq, 4);
      const n2 = tfbm(u + 0.37 + seedOffset, v + 0.61, freq * 2, 3);
      const r = lerp(lerp(colA[0], colB[0], n1), colC[0], n2 * 0.45);
      const g = lerp(lerp(colA[1], colB[1], n1), colC[1], n2 * 0.45);
      const b = lerp(lerp(colA[2], colB[2], n1), colC[2], n2 * 0.45);
      const idx = (y * grid + x) * 4;
      dd[idx] = clamp01(r / 255) * 255;
      dd[idx + 1] = clamp01(g / 255) * 255;
      dd[idx + 2] = clamp01(b / 255) * 255;
      dd[idx + 3] = 255;

      const h = clamp01(n1 * 0.65 + n2 * 0.35) * 255;
      bd[idx] = h;
      bd[idx + 1] = h;
      bd[idx + 2] = h;
      bd[idx + 3] = 255;
    }
  }
  nctx.putImageData(dImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  diffCtx.imageSmoothingEnabled = true;
  diffCtx.drawImage(nc, 0, 0, size, size);
  bumpCtx.imageSmoothingEnabled = true;
  bumpCtx.drawImage(bc, 0, 0, size, size);
}

/** Helper to wrap-draw strokes across canvas borders so 512x512 tiling stays seamless. */
function drawWrapped(size: number, x: number, y: number, fn: (ox: number, oy: number) => void): void {
  for (let dx = -1; dx <= 1; dx++) {
    const ox = x + dx * size;
    if (ox < -48 || ox > size + 48) continue;
    for (let dy = -1; dy <= 1; dy++) {
      const oy = y + dy * size;
      if (oy < -48 || oy > size + 48) continue;
      fn(ox, oy);
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Per-Biome Ground PBR Textures (512x512 Diffuse + Bump)
// ---------------------------------------------------------------------------
export function createGroundTextures(creatureId: CreatureId, tr: Tracker): TexturePair {
  const size = 512;
  const [dc, dctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const rng = makeRng(creatureId.charCodeAt(0) * 997 + creatureId.length * 131);

  if (creatureId === 'shera') {
    // Warm swept terracotta/ochre mud courtyard (gaon ka aangan)
    paintNoiseField(dctx, bctx, size, [202, 146, 94], [225, 178, 122], [184, 122, 74], 4, 0.1);
    // Subtle curved broom-sweep grooves (jhadu strokes)
    dctx.lineWidth = 1.6;
    bctx.lineWidth = 1.8;
    for (let i = 0; i < 190; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 34 + rng() * 58;
      const ang = (rng() - 0.5) * 0.45 + 0.15;
      const bright = rng() > 0.5;
      dctx.strokeStyle = bright ? 'rgba(245,212,165,0.16)' : 'rgba(138,85,46,0.14)';
      bctx.strokeStyle = bright ? 'rgba(220,220,220,0.18)' : 'rgba(70,70,70,0.18)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.moveTo(ox, oy);
        dctx.quadraticCurveTo(ox + len * 0.5, oy + Math.sin(ang) * 14, ox + len, oy + Math.sin(ang) * 8);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(ox, oy);
        bctx.quadraticCurveTo(ox + len * 0.5, oy + Math.sin(ang) * 14, ox + len, oy + Math.sin(ang) * 8);
        bctx.stroke();
      });
    }
    // Fine terracotta grit & small sun-baked pebbles
    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1 + rng() * 3.2;
      dctx.fillStyle = rng() > 0.45 ? 'rgba(138,88,52,0.28)' : 'rgba(244,218,180,0.32)';
      bctx.fillStyle = rng() > 0.5 ? 'rgba(235,235,235,0.3)' : 'rgba(90,90,90,0.28)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.arc(ox, oy, r, 0, Math.PI * 2);
        dctx.fill();
        bctx.beginPath();
        bctx.arc(ox, oy, r, 0, Math.PI * 2);
        bctx.fill();
      });
    }
  } else if (creatureId === 'gaju') {
    // Moist alluvial Kaziranga/Kerala riverbank silt + mossy grass + pebbles
    paintNoiseField(dctx, bctx, size, [72, 126, 66], [98, 152, 74], [104, 88, 58], 4, 0.25);
    // Soft mossy tufts and damp soil mottling
    for (let i = 0; i < 360; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 5 + rng() * 14;
      const ry = 3 + rng() * 9;
      const rot = rng() * Math.PI;
      const pick = rng();
      dctx.fillStyle =
        pick < 0.55
          ? 'rgba(54,116,52,0.26)'
          : pick < 0.85
            ? 'rgba(128,176,72,0.24)'
            : 'rgba(116,96,70,0.25)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.save();
        dctx.translate(ox, oy);
        dctx.rotate(rot);
        dctx.beginPath();
        dctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        dctx.fill();
        dctx.restore();
      });
    }
    // Smooth damp river pebbles
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1.6 + rng() * 3.8;
      dctx.fillStyle = rng() > 0.5 ? 'rgba(135,130,118,0.34)' : 'rgba(92,86,78,0.32)';
      bctx.fillStyle = 'rgba(235,235,235,0.34)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.ellipse(ox, oy, r * 1.25, r * 0.85, rng() * Math.PI, 0, Math.PI * 2);
        dctx.fill();
        bctx.beginPath();
        bctx.arc(ox, oy, r, 0, Math.PI * 2);
        bctx.fill();
      });
    }
  } else if (creatureId === 'raja') {
    // Dappled Jim Corbett Sal forest floor with fallen dry Sal leaves & moss
    paintNoiseField(dctx, bctx, size, [78, 108, 52], [108, 96, 56], [64, 88, 44], 4, 0.42);
    // Rich mossy flecks
    for (let i = 0; i < 240; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 4 + rng() * 12;
      dctx.fillStyle = rng() > 0.4 ? 'rgba(68,112,42,0.24)' : 'rgba(126,144,54,0.22)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.arc(ox, oy, r, 0, Math.PI * 2);
        dctx.fill();
      });
    }
    // Crisp fallen dry russet, golden & amber Sal leaves
    const leafCols = ['#A96B36', '#C28A42', '#8B5428', '#B89B4A', '#754621'];
    for (let i = 0; i < 290; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const l = 5 + rng() * 8;
      const w = l * 0.52;
      const ang = rng() * Math.PI * 2;
      dctx.fillStyle = leafCols[Math.floor(rng() * leafCols.length)];
      dctx.globalAlpha = 0.55 + rng() * 0.3;
      bctx.fillStyle = 'rgba(225,225,225,0.34)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.save();
        dctx.translate(ox, oy);
        dctx.rotate(ang);
        dctx.beginPath();
        dctx.ellipse(0, 0, l, w, 0, 0, Math.PI * 2);
        dctx.fill();
        dctx.restore();
        bctx.save();
        bctx.translate(ox, oy);
        bctx.rotate(ang);
        bctx.beginPath();
        bctx.ellipse(0, 0, l, w, 0, 0, Math.PI * 2);
        bctx.fill();
        bctx.restore();
      });
    }
    dctx.globalAlpha = 1;
  } else if (creatureId === 'mayur') {
    // Lush royal monsoon garden lawn with fine grass strokes & clover
    paintNoiseField(dctx, bctx, size, [54, 132, 66], [76, 156, 78], [42, 108, 56], 5, 0.55);
    for (let i = 0; i < 750; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 5 + rng() * 10;
      const ang = (rng() - 0.5) * 1.4;
      dctx.strokeStyle =
        rng() > 0.45 ? 'rgba(116,192,92,0.32)' : 'rgba(32,90,46,0.3)';
      dctx.lineWidth = 1.4;
      bctx.strokeStyle = 'rgba(215,215,215,0.24)';
      bctx.lineWidth = 1.2;
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.moveTo(ox, oy);
        dctx.lineTo(ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(ox, oy);
        bctx.lineTo(ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
        bctx.stroke();
      });
    }
    // Delicate fallen garden petals
    for (let i = 0; i < 45; i++) {
      const x = rng() * size;
      const y = rng() * size;
      dctx.fillStyle = rng() > 0.5 ? 'rgba(244,114,182,0.45)' : 'rgba(254,240,138,0.45)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.arc(ox, oy, 2.2 + rng() * 1.8, 0, Math.PI * 2);
        dctx.fill();
      });
    }
  } else if (creatureId === 'mitthu') {
    // Sun-drenched red-ochre orchard soil dappled with orchard grass & fallen blossoms
    paintNoiseField(dctx, bctx, size, [176, 118, 72], [112, 148, 66], [198, 138, 84], 4, 0.72);
    // Grassy orchard patches
    for (let i = 0; i < 380; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 5 + rng() * 11;
      const ang = rng() * Math.PI;
      dctx.strokeStyle = rng() > 0.5 ? 'rgba(104,162,64,0.32)' : 'rgba(154,102,58,0.28)';
      dctx.lineWidth = 1.6;
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.moveTo(ox, oy);
        dctx.lineTo(ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
        dctx.stroke();
      });
    }
    // Fallen creamy-white & blush-pink mango/guava blossoms
    for (let i = 0; i < 130; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 2 + rng() * 2.8;
      dctx.fillStyle =
        rng() > 0.45 ? 'rgba(255,244,214,0.68)' : 'rgba(253,186,196,0.62)';
      bctx.fillStyle = 'rgba(230,230,230,0.3)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.arc(ox, oy, r, 0, Math.PI * 2);
        dctx.fill();
        bctx.beginPath();
        bctx.arc(ox, oy, r, 0, Math.PI * 2);
        bctx.fill();
      });
    }
  } else {
    // Chintu: Weathered Hampi granite flagstones & warm ochre earth
    paintNoiseField(dctx, bctx, size, [196, 152, 102], [174, 132, 88], [216, 178, 128], 4, 0.88);
    // Irregular ancient temple flagstone slabs with sandy ochre mortar joints
    const cols = 4;
    const rows = 4;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const xOff = (r % 2) * (cw * 0.5);
      for (let c = 0; c < cols; c++) {
        const sx = (c * cw + xOff) % size;
        const sy = r * ch;
        const shade = Math.floor((rng() - 0.5) * 28);
        const cr = 192 + shade;
        const cg = 152 + Math.floor(shade * 0.85);
        const cb = 108 + Math.floor(shade * 0.7);
        const pad = 5;
        drawWrapped(size, sx, sy, (ox, oy) => {
          dctx.fillStyle = `rgba(${cr},${cg},${cb},0.55)`;
          dctx.fillRect(ox + pad, oy + pad, cw - pad * 2, ch - pad * 2);
          dctx.strokeStyle = 'rgba(116,84,52,0.42)';
          dctx.lineWidth = 3.2;
          dctx.strokeRect(ox + pad, oy + pad, cw - pad * 2, ch - pad * 2);

          bctx.fillStyle = 'rgba(195,195,195,0.45)';
          bctx.fillRect(ox + pad, oy + pad, cw - pad * 2, ch - pad * 2);
          bctx.strokeStyle = 'rgba(42,42,42,0.65)';
          bctx.lineWidth = 4;
          bctx.strokeRect(ox + pad, oy + pad, cw - pad * 2, ch - pad * 2);
        });
      }
    }
    // Granite mineral speckles & tiny pale olive moss tufts in crevices
    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1 + rng() * 2.5;
      dctx.fillStyle =
        rng() < 0.7
          ? rng() > 0.5
            ? 'rgba(110,82,56,0.3)'
            : 'rgba(240,214,175,0.32)'
          : 'rgba(118,136,72,0.28)';
      drawWrapped(size, x, y, (ox, oy) => {
        dctx.beginPath();
        dctx.arc(ox, oy, r, 0, Math.PI * 2);
        dctx.fill();
      });
    }
  }

  return {
    map: finalizeTex(dc, tr, { srgb: true }),
    bumpMap: finalizeTex(bc, tr, { srgb: false }),
  };
}

// ---------------------------------------------------------------------------
// 2. Bark & Architectural Material Textures
// ---------------------------------------------------------------------------
export function createBarkTextures(kind: BarkKind, tr: Tracker): TexturePair {
  const size = 256;
  const [dc, dctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const rng = makeRng(kind.charCodeAt(0) * 521 + kind.length * 47);

  if (kind === 'bamboo') {
    // Glossy green bamboo culm with pale creamy horizontal nodes
    const grad = dctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#4E8226');
    grad.addColorStop(0.35, '#76AB32');
    grad.addColorStop(0.65, '#8BC13E');
    grad.addColorStop(1, '#4E8226');
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Fine vertical culm fibers
    for (let i = 0; i < 90; i++) {
      const x = rng() * size;
      dctx.strokeStyle = rng() > 0.5 ? 'rgba(195,232,120,0.18)' : 'rgba(38,68,18,0.2)';
      dctx.lineWidth = 1 + rng() * 1.5;
      dctx.beginPath();
      dctx.moveTo(x, 0);
      dctx.lineTo(x, size);
      dctx.stroke();
    }
    // Iconic horizontal bamboo node rings
    const nodes = [32, 96, 160, 224];
    for (const ny of nodes) {
      dctx.fillStyle = 'rgba(42,68,20,0.58)';
      dctx.fillRect(0, ny - 4, size, 3);
      dctx.fillStyle = 'rgba(232,240,180,0.72)';
      dctx.fillRect(0, ny - 1, size, 3.5);
      dctx.fillStyle = 'rgba(54,84,24,0.45)';
      dctx.fillRect(0, ny + 3, size, 2.5);

      bctx.fillStyle = '#EAEAEA';
      bctx.fillRect(0, ny - 2, size, 5);
      bctx.fillStyle = '#383838';
      bctx.fillRect(0, ny - 5, size, 2.5);
    }
  } else if (kind === 'palm') {
    // Ringed coconut palm trunk
    paintNoiseField(dctx, bctx, size, [118, 92, 68], [142, 114, 86], [92, 70, 52], 4, 0.3);
    for (let y = 12; y < size; y += 22) {
      dctx.strokeStyle = 'rgba(58,40,26,0.52)';
      dctx.lineWidth = 4;
      dctx.beginPath();
      dctx.moveTo(0, y);
      dctx.bezierCurveTo(size * 0.33, y + 4, size * 0.66, y - 4, size, y);
      dctx.stroke();

      dctx.strokeStyle = 'rgba(182,154,122,0.34)';
      dctx.lineWidth = 2.5;
      dctx.beginPath();
      dctx.moveTo(0, y + 4);
      dctx.bezierCurveTo(size * 0.33, y + 8, size * 0.66, y, size, y + 4);
      dctx.stroke();

      bctx.strokeStyle = '#363636';
      bctx.lineWidth = 5;
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(size, y);
      bctx.stroke();
      bctx.strokeStyle = '#DCDCDC';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(0, y + 4);
      bctx.lineTo(size, y + 4);
      bctx.stroke();
    }
  } else {
    const palettes: Record<Exclude<BarkKind, 'bamboo' | 'palm'>, [[number, number, number], [number, number, number], [number, number, number]]> = {
      sal: [[74, 56, 44], [98, 76, 58], [52, 42, 34]],
      banyan: [[124, 108, 94], [146, 130, 114], [94, 84, 70]],
      neem: [[102, 78, 60], [126, 98, 74], [76, 58, 44]],
      mango: [[88, 62, 44], [116, 82, 56], [66, 46, 32]],
    };
    const [a, b, c] = palettes[kind];
    paintNoiseField(dctx, bctx, size, a, b, c, 4, rng());

    // Deep vertical bark furrows & ridges
    const furrowCount = kind === 'sal' ? 140 : kind === 'banyan' ? 85 : 115;
    for (let i = 0; i < furrowCount; i++) {
      const x = rng() * size;
      const dark = rng() > 0.38;
      dctx.strokeStyle = dark ? 'rgba(34,22,14,0.42)' : 'rgba(182,158,132,0.22)';
      bctx.strokeStyle = dark ? 'rgba(38,38,38,0.55)' : 'rgba(225,225,225,0.45)';
      dctx.lineWidth = 1.5 + rng() * 3.5;
      bctx.lineWidth = dctx.lineWidth + 0.8;
      const sway = (rng() - 0.5) * 14;
      dctx.beginPath();
      dctx.moveTo(x, 0);
      dctx.bezierCurveTo(x + sway, size * 0.35, x - sway, size * 0.7, x, size);
      dctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.bezierCurveTo(x + sway, size * 0.35, x - sway, size * 0.7, x, size);
      bctx.stroke();
    }
    // Subtle greenish moss/lichen streaks on banyan & sal
    if (kind === 'banyan' || kind === 'sal') {
      for (let i = 0; i < 24; i++) {
        const x = rng() * size;
        const y = rng() * size;
        dctx.fillStyle = kind === 'banyan' ? 'rgba(116,136,88,0.24)' : 'rgba(84,116,56,0.22)';
        dctx.beginPath();
        dctx.ellipse(x, y, 5 + rng() * 10, 8 + rng() * 14, 0, 0, Math.PI * 2);
        dctx.fill();
      }
    }
  }

  return {
    map: finalizeTex(dc, tr, { srgb: true }),
    bumpMap: finalizeTex(bc, tr, { srgb: false }),
  };
}

/** Sun-warmed village mud wall with geru terracotta dado, lime-wash upper & folk Warli/Mandana border. */
export function createMudWallTexture(tr: Tracker): TexturePair {
  const w = 512;
  const h = 256;
  const [dc, dctx] = makeCanvas(w, h);
  const [bc, bctx] = makeCanvas(w, h);
  const rng = makeRng(4409);

  // Cream-ochre hand-plastered lime-wash upper wall
  dctx.fillStyle = '#EBD2A8';
  dctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, w, h);

  // Warm terracotta geru lower band
  const dadoGrad = dctx.createLinearGradient(0, h * 0.56, 0, h);
  dadoGrad.addColorStop(0, '#C8673D');
  dadoGrad.addColorStop(1, '#A64D2A');
  dctx.fillStyle = dadoGrad;
  dctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Hand-plastered mud undulations
  for (let i = 0; i < 360; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 8 + rng() * 24;
    const light = rng() > 0.5;
    dctx.fillStyle = light ? 'rgba(255,244,220,0.09)' : 'rgba(120,66,34,0.09)';
    bctx.fillStyle = light ? 'rgba(215,215,215,0.16)' : 'rgba(70,70,70,0.16)';
    dctx.beginPath();
    dctx.ellipse(x, y, r * 1.4, r * 0.65, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
    dctx.fill();
    bctx.beginPath();
    bctx.ellipse(x, y, r * 1.4, r * 0.65, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  // Traditional white chalk folk border (Mandana triangles & dots) between lime-wash & geru
  const borderY = Math.round(h * 0.58);
  dctx.strokeStyle = 'rgba(255,250,236,0.88)';
  dctx.fillStyle = 'rgba(255,250,236,0.88)';
  dctx.lineWidth = 3;
  dctx.beginPath();
  dctx.moveTo(0, borderY - 18);
  dctx.lineTo(w, borderY - 18);
  dctx.moveTo(0, borderY + 2);
  dctx.lineTo(w, borderY + 2);
  dctx.stroke();

  const step = 32;
  for (let x = 0; x < w; x += step) {
    // Upward chalk diamond/triangle motif
    dctx.beginPath();
    dctx.moveTo(x + 4, borderY - 2);
    dctx.lineTo(x + step * 0.5, borderY - 15);
    dctx.lineTo(x + step - 4, borderY - 2);
    dctx.stroke();
    // Accent dot
    dctx.beginPath();
    dctx.arc(x + step * 0.5, borderY - 6, 2.5, 0, Math.PI * 2);
    dctx.fill();
    // Lower scalloped dots
    dctx.beginPath();
    dctx.arc(x + step * 0.5, borderY + 11, 2.4, 0, Math.PI * 2);
    dctx.fill();
  }

  // Upper terracotta accent line under eaves
  dctx.fillStyle = 'rgba(186,84,44,0.68)';
  dctx.fillRect(0, 14, w, 9);

  return {
    map: finalizeTex(dc, tr, { srgb: true, repeat: [2, 1] }),
    bumpMap: finalizeTex(bc, tr, { srgb: false, repeat: [2, 1] }),
  };
}

/** Ribbed terracotta barrel roof tiles (khaprail) for Shera's village wall. */
export function createKhaprailTileTexture(tr: Tracker): TexturePair {
  const size = 256;
  const [dc, dctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const rng = makeRng(7123);

  dctx.fillStyle = '#9C4224';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 4;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw;
      const y = r * th;
      const tone = (rng() - 0.5) * 26;
      const grad = dctx.createLinearGradient(x, 0, x + tw, 0);
      grad.addColorStop(0, `rgb(${135 + tone},${56 + tone * 0.4},${32 + tone * 0.3})`);
      grad.addColorStop(0.45, `rgb(${198 + tone},${94 + tone * 0.5},${54 + tone * 0.3})`);
      grad.addColorStop(1, `rgb(${120 + tone},${48 + tone * 0.4},${28 + tone * 0.3})`);
      dctx.fillStyle = grad;
      dctx.fillRect(x + 1, y + 1, tw - 2, th - 2);

      // Overlap shadow at bottom edge of each tile course
      dctx.fillStyle = 'rgba(55,20,10,0.45)';
      dctx.fillRect(x, y + th - 5, tw, 5);

      const bgrad = bctx.createLinearGradient(x, 0, x + tw, 0);
      bgrad.addColorStop(0, '#444444');
      bgrad.addColorStop(0.5, '#EBEBEB');
      bgrad.addColorStop(1, '#383838');
      bctx.fillStyle = bgrad;
      bctx.fillRect(x + 1, y + 1, tw - 2, th - 4);
    }
  }

  return {
    map: finalizeTex(dc, tr, { srgb: true, repeat: [4, 1] }),
    bumpMap: finalizeTex(bc, tr, { srgb: false, repeat: [4, 1] }),
  };
}

/** Authentic diagonal diamond criss-cross woven jute cord (baan) texture for Charpai cot. */
export function createCharpaiWeaveTexture(tr: Tracker): TexturePair {
  const size = 256;
  const [dc, dctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  dctx.fillStyle = '#B88948';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, size, size);

  const step = 16;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      const isAccentBand = (x >= 48 && x < 64) || (x >= 192 && x < 208);
      const colMain = isAccentBand ? '#D95338' : '#E2BA74';
      const colSub = isAccentBand ? '#9E321E' : '#C6964F';

      if (alt) {
        dctx.fillStyle = colMain;
        dctx.fillRect(x + 1, y + 2, step - 2, step - 4);
        dctx.strokeStyle = 'rgba(92,58,24,0.45)';
        dctx.lineWidth = 1.5;
        dctx.beginPath();
        dctx.moveTo(x, y + step * 0.5);
        dctx.lineTo(x + step, y + step * 0.5);
        dctx.stroke();

        bctx.fillStyle = '#D8D8D8';
        bctx.fillRect(x + 1, y + 2, step - 2, step - 4);
      } else {
        dctx.fillStyle = colSub;
        dctx.fillRect(x + 2, y + 1, step - 4, step - 2);
        dctx.strokeStyle = 'rgba(92,58,24,0.45)';
        dctx.lineWidth = 1.5;
        dctx.beginPath();
        dctx.moveTo(x + step * 0.5, y);
        dctx.lineTo(x + step * 0.5, y + step);
        dctx.stroke();

        bctx.fillStyle = '#B0B0B0';
        bctx.fillRect(x + 2, y + 1, step - 4, step - 2);
      }
    }
  }

  return {
    map: finalizeTex(dc, tr, { srgb: true, repeat: [2, 1.2] }),
    bumpMap: finalizeTex(bc, tr, { srgb: false, repeat: [2, 1.2] }),
  };
}

/** Carved warm Rajasthani/Mughal sandstone or Hampi weathered granite blocks. */
export function createCarvedStoneTexture(variant: 'sandstone' | 'granite', tr: Tracker): TexturePair {
  const size = 256;
  const [dc, dctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const rng = makeRng(variant === 'sandstone' ? 3001 : 8821);

  if (variant === 'sandstone') {
    paintNoiseField(dctx, bctx, size, [216, 152, 102], [194, 128, 82], [232, 174, 126], 4, 0.2);
  } else {
    paintNoiseField(dctx, bctx, size, [188, 148, 106], [158, 122, 86], [208, 172, 132], 4, 0.65);
  }

  // Dressed ashlar masonry courses
  const rows = 4;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    dctx.strokeStyle = variant === 'sandstone' ? 'rgba(128,74,42,0.45)' : 'rgba(84,62,42,0.52)';
    dctx.lineWidth = 2.5;
    dctx.beginPath();
    dctx.moveTo(0, y);
    dctx.lineTo(size, y);
    dctx.stroke();

    bctx.strokeStyle = '#323232';
    bctx.lineWidth = 3.5;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();

    const offset = (r % 2) * 64;
    for (let x = offset; x < size; x += 128) {
      dctx.beginPath();
      dctx.moveTo(x, y);
      dctx.lineTo(x, y + rh);
      dctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + rh);
      bctx.stroke();
    }
  }

  // Subtle carved lotus/diamond frieze band
  dctx.strokeStyle = variant === 'sandstone' ? 'rgba(138,76,40,0.28)' : 'rgba(90,68,44,0.24)';
  dctx.lineWidth = 1.6;
  for (let x = 16; x < size; x += 32) {
    dctx.beginPath();
    dctx.arc(x, 32, 10, 0, Math.PI * 2);
    dctx.stroke();
    bctx.strokeStyle = '#505050';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.arc(x, 32, 10, 0, Math.PI * 2);
    bctx.stroke();
  }

  // Subtle warm mineral grain & lichen
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    dctx.fillStyle =
      variant === 'granite' && rng() < 0.2
        ? 'rgba(128,144,88,0.25)'
        : rng() > 0.5
          ? 'rgba(248,224,190,0.2)'
          : 'rgba(95,64,38,0.2)';
    dctx.beginPath();
    dctx.arc(x, y, 1 + rng() * 2.6, 0, Math.PI * 2);
    dctx.fill();
  }

  return {
    map: finalizeTex(dc, tr, { srgb: true }),
    bumpMap: finalizeTex(bc, tr, { srgb: false }),
  };
}

/** Delicate white chalk & marigold-ochre Indian rangoli medallion for Shera's courtyard. */
export function createRangoliTexture(tr: Tracker): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle translucent terracotta chalk ring base
  ctx.strokeStyle = 'rgba(255,248,232,0.58)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,248,232,0.42)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 8-petal traditional chalk lotus
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);

    // Outer lotus petal outline
    ctx.fillStyle = i % 2 === 0 ? 'rgba(252,235,198,0.24)' : 'rgba(248,182,112,0.22)';
    ctx.strokeStyle = 'rgba(255,250,238,0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.quadraticCurveTo(46, -104, 0, -168);
    ctx.quadraticCurveTo(-46, -104, 0, -48);
    ctx.fill();
    ctx.stroke();

    // Inner chalk dot
    ctx.fillStyle = 'rgba(255,248,230,0.78)';
    ctx.beginPath();
    ctx.arc(0, -112, 7, 0, Math.PI * 2);
    ctx.fill();

    // Outer decorative dot between petals
    ctx.rotate(Math.PI / petals);
    ctx.beginPath();
    ctx.arc(0, -148, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -208, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Central marigold-gold chalk rosette
  ctx.fillStyle = 'rgba(250,200,104,0.38)';
  ctx.strokeStyle = 'rgba(255,250,238,0.78)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,248,232,0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

// ---------------------------------------------------------------------------
// 3. Alpha-Cutout Botanical Foliage & Wildlife Sprite Cards
// ---------------------------------------------------------------------------
function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
  vein: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.42, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.42, wid, 0, 0);
  ctx.fill();

  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(1, wid * 0.14);
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.lineTo(len * 0.88, 0);
  ctx.stroke();
  ctx.restore();
}

export function createFoliageCardTexture(kind: FoliageCardKind, tr: Tracker): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const rng = makeRng(kind.charCodeAt(0) * 613 + kind.length * 89);
  ctx.clearRect(0, 0, size, size);

  if (kind === 'neem') {
    // Feathery drooping compound pinnate neem sprays
    const greens = ['#2C6E31', '#38853A', '#499E44', '#245B2A', '#5BB24F'];
    for (let s = 0; s < 7; s++) {
      const ang = -Math.PI * 0.82 + (s / 6) * Math.PI * 0.64 + (rng() - 0.5) * 0.14;
      const sx = 128 + (rng() - 0.5) * 26;
      const sy = 152 + (rng() - 0.5) * 24;
      const stemLen = 92 + rng() * 34;
      const ex = sx + Math.cos(ang) * stemLen;
      const ey = sy + Math.sin(ang) * stemLen;
      ctx.strokeStyle = '#3B6329';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      for (let l = 1; l <= 7; l++) {
        const t = l / 7.5;
        const lx = lerp(sx, ex, t);
        const ly = lerp(sy, ey, t);
        const llen = (1 - Math.abs(t - 0.55) * 0.7) * 32;
        const col = greens[Math.floor(rng() * greens.length)];
        drawLeaf(ctx, lx, ly, llen, 6.2, ang + 0.65, col, 'rgba(170,226,120,0.45)');
        drawLeaf(ctx, lx, ly, llen, 6.2, ang - 0.65, col, 'rgba(170,226,120,0.45)');
      }
      drawLeaf(ctx, ex, ey, 24, 5.5, ang, '#4EA648', 'rgba(180,235,130,0.45)');
    }
  } else if (kind === 'sal' || kind === 'banyan') {
    // Broad glossy layered Sal or Banyan oval leaf clusters
    const greens =
      kind === 'sal'
        ? ['#24622B', '#2F7A33', '#3E913D', '#52A848', '#68B84E']
        : ['#1F5D2B', '#2B7334', '#398A3F', '#499F4A', '#266830'];
    const veinCol = kind === 'banyan' ? 'rgba(220,242,175,0.65)' : 'rgba(166,220,118,0.48)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const dist = 16 + rng() * 48;
      const lx = 128 + Math.cos(a) * dist;
      const ly = 128 + Math.sin(a) * dist;
      const len = (kind === 'banyan' ? 54 : 60) + rng() * 24;
      const wid = (kind === 'banyan' ? 24 : 21) + rng() * 8;
      const col = greens[Math.floor(rng() * greens.length)];
      drawLeaf(ctx, lx, ly, len, wid, a + (rng() - 0.5) * 0.45, col, veinCol);
    }
  } else if (kind === 'mango') {
    // Long drooping lance-shaped mango leaves with warm copper-lime new shoots
    const greens = ['#1E642C', '#2B7B34', '#39913C', '#4EA544', '#8FA436'];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const dist = 10 + rng() * 34;
      const lx = 128 + Math.cos(a) * dist;
      const ly = 128 + Math.sin(a) * dist;
      const len = 68 + rng() * 26;
      const wid = 13 + rng() * 5;
      const isNewShoot = i > 18;
      const col = isNewShoot ? '#A59E3A' : greens[Math.floor(rng() * greens.length)];
      drawLeaf(ctx, lx, ly, len, wid, a, col, 'rgba(195,232,126,0.52)');
    }
  } else if (kind === 'bamboo') {
    // Airy lance-like radiating bamboo leaf sprays
    const greens = ['#3C852D', '#52A138', '#68B844', '#2F6E25'];
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI * 0.92 + (i / 19) * Math.PI * 0.84 + (rng() - 0.5) * 0.22;
      const lx = 128 + (rng() - 0.5) * 44;
      const ly = 158 + (rng() - 0.5) * 32;
      const len = 66 + rng() * 38;
      const wid = 7.5 + rng() * 3.5;
      drawLeaf(ctx, lx, ly, len, wid, a, greens[i % greens.length], 'rgba(196,238,142,0.5)');
    }
  } else if (kind === 'fern') {
    // Arched tropical bipinnate forest fern frond anchored at bottom center
    ctx.strokeStyle = '#366927';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 246);
    ctx.quadraticCurveTo(124, 130, 128, 16);
    ctx.stroke();

    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const y = lerp(228, 24, t);
      const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92);
      const len = 18 + envelope * 78;
      const col = i % 2 === 0 ? '#2E7D32' : '#439A42';
      drawLeaf(ctx, 128, y, len, 7.5 + envelope * 4.5, -0.25 - t * 0.28, col, 'rgba(164,225,112,0.45)');
      drawLeaf(ctx, 128, y, len, 7.5 + envelope * 4.5, Math.PI + 0.25 + t * 0.28, col, 'rgba(164,225,112,0.45)');
    }
    drawLeaf(ctx, 128, 22, 22, 6, -Math.PI / 2, '#57B34D', 'rgba(180,240,130,0.45)');
  } else if (kind === 'marigold') {
    // Lush green foliage spray topped with vibrant saffron-orange & gold genda blooms
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      drawLeaf(ctx, 128 + Math.cos(a) * 18, 142 + Math.sin(a) * 16, 62, 13, a, i % 2 === 0 ? '#246B2E' : '#328238', 'rgba(140,210,100,0.35)');
    }
    const blooms: [number, number, number, string, string][] = [
      [128, 92, 32, '#F97316', '#FACC15'],
      [84, 122, 26, '#FB923C', '#FDE047'],
      [172, 120, 27, '#EA580C', '#FB923C'],
      [112, 146, 22, '#FACC15', '#FEF08A'],
      [152, 148, 23, '#F97316', '#FDBA74'],
    ];
    for (const [bx, by, br, outer, inner] of blooms) {
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 14 : 9;
        const rr = ring === 0 ? br : br * 0.56;
        ctx.fillStyle = ring === 0 ? outer : inner;
        for (let p = 0; p < count; p++) {
          const pa = (p / count) * Math.PI * 2 + ring * 0.3;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(pa) * rr * 0.52, by + Math.sin(pa) * rr * 0.52, rr * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'hibiscus') {
    // Glossy green leaves + vivid coral-red & rose-pink 5-petal hibiscus flowers
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.2;
      drawLeaf(ctx, 128 + Math.cos(a) * 18, 132 + Math.sin(a) * 18, 66, 22, a, i % 2 === 0 ? '#1C5E2A' : '#2C7A37', 'rgba(150,215,112,0.4)');
    }
    const flowers: [number, number, number, string][] = [
      [104, 102, 29, '#F43F5E'],
      [164, 114, 26, '#EC4899'],
      [126, 156, 24, '#FB7185'],
    ];
    for (const [fx, fy, fr, col] of flowers) {
      ctx.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(pa) * fr * 0.55, fy + Math.sin(pa) * fr * 0.55, fr * 0.48, fr * 0.36, pa, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#9F1239';
      ctx.beginPath();
      ctx.arc(fx, fy, fr * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(fx + 2, fy - 2, fr * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bougainvillea') {
    // Dense cascading sprays of vibrant magenta & fuchsia papery bracts + green leaves
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      drawLeaf(ctx, 128 + Math.cos(a) * 28, 128 + Math.sin(a) * 28, 52, 19, a, '#225D2A', 'rgba(120,185,95,0.4)');
    }
    const pinks = ['#DB2777', '#EC4899', '#C026D3', '#E11D48', '#F472B6'];
    for (let i = 0; i < 24; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * 72;
      const bx = 128 + Math.cos(a) * d;
      const by = 128 + Math.sin(a) * d;
      const col = pinks[i % pinks.length];
      for (let p = 0; p < 3; p++) {
        const pa = (p / 3) * Math.PI * 2 + rng();
        drawLeaf(ctx, bx, by, 24 + rng() * 10, 12 + rng() * 4, pa, col, 'rgba(255,210,235,0.45)');
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Indian meadow wildflower cluster anchored at bottom
    const stemCols = ['#3A7D32', '#4D963C'];
    const flowerCols = ['#FACC15', '#FFFBEB', '#F472B6', '#FB923C', '#C084FC'];
    for (let i = 0; i < 9; i++) {
      const bx = 74 + i * 13 + (rng() - 0.5) * 10;
      const topX = bx + (rng() - 0.5) * 44;
      const topY = 44 + rng() * 88;
      ctx.strokeStyle = stemCols[i % 2];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, 248);
      ctx.quadraticCurveTo((bx + topX) * 0.5, 160, topX, topY);
      ctx.stroke();

      drawLeaf(ctx, lerp(bx, topX, 0.45), lerp(248, topY, 0.45), 26, 6, -0.8, '#3B8233', 'rgba(160,220,115,0.4)');
      drawLeaf(ctx, lerp(bx, topX, 0.65), lerp(248, topY, 0.65), 24, 6, -2.3, '#4B963D', 'rgba(160,220,115,0.4)');

      const fcol = flowerCols[i % flowerCols.length];
      ctx.fillStyle = fcol;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(topX + Math.cos(pa) * 9, topY + Math.sin(pa) * 9, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(topX, topY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

/** Graceful arching coconut palm frond texture (256x512) with central rachis & V-angled feathery pinnae. */
export function createPalmFrondTexture(tr: Tracker): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Central golden-green rachis
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#6B8E2B');
  grad.addColorStop(1, '#4C8B2B');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 4);
  ctx.lineTo(w / 2, 14);
  ctx.stroke();

  // Dense feathery pinnae leaflets along both sides
  const pairs = 28;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = lerp(h - 26, 22, t);
    const env = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.94);
    const len = 24 + env * 102;
    const col = i % 3 === 0 ? '#2D7D32' : i % 3 === 1 ? '#3F963B' : '#52A843';
    drawLeaf(ctx, w / 2, y, len, 6.2, -0.34 - t * 0.25, col, 'rgba(182,232,126,0.45)');
    drawLeaf(ctx, w / 2, y, len, 6.2, Math.PI + 0.34 + t * 0.25, col, 'rgba(182,232,126,0.45)');
  }
  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

/** Notched circular emerald water lily / lotus pad with radial veins. */
export function createLotusPadTexture(tr: Tracker): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
  grad.addColorStop(0, '#4CA644');
  grad.addColorStop(0.65, '#2E8035');
  grad.addColorStop(1, '#1E5B29');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 118, 0.24, Math.PI * 2 - 0.24);
  ctx.closePath();
  ctx.fill();

  // Radial pale veins
  ctx.strokeStyle = 'rgba(165,228,125,0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const a = 0.4 + (i / 13) * (Math.PI * 2 - 0.8);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
    ctx.stroke();
  }

  // Subtle glistening rim & dew drops
  ctx.fillStyle = 'rgba(225,252,255,0.72)';
  [[96, 104, 4.5], [154, 140, 3.8], [134, 88, 3.2]].forEach(([dx, dy, dr]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  });

  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

/** Ornate Indian Monarch / Common Tiger butterfly single-wing sprite (anchored on left edge). */
export function createButterflyWingTexture(primaryHex: string, tr: Tracker): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Forewing + hindwing silhouette (body lies at x = 6)
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.moveTo(6, 62);
  ctx.bezierCurveTo(22, 10, 106, 6, 118, 42);
  ctx.bezierCurveTo(122, 66, 86, 74, 72, 74);
  ctx.bezierCurveTo(96, 82, 92, 116, 56, 118);
  ctx.bezierCurveTo(24, 118, 10, 92, 6, 62);
  ctx.fill();

  // Inner vivid colored wing panels
  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.moveTo(14, 58);
  ctx.bezierCurveTo(28, 22, 88, 20, 98, 44);
  ctx.bezierCurveTo(98, 60, 68, 66, 14, 62);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 68);
  ctx.bezierCurveTo(40, 74, 78, 86, 66, 104);
  ctx.bezierCurveTo(40, 110, 18, 92, 14, 68);
  ctx.fill();

  // Crisp black wing veins
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, 60);
  ctx.lineTo(94, 34);
  ctx.moveTo(12, 62);
  ctx.lineTo(90, 52);
  ctx.moveTo(12, 68);
  ctx.lineTo(68, 94);
  ctx.stroke();

  // Delicate white margin dots
  ctx.fillStyle = '#FFFBEB';
  [[108, 38], [106, 50], [98, 60], [76, 98], [62, 110]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

/** Soft radial glow sprite for fireflies, sun/moon halos, diya flames, and sparkles. */
export function createSoftGlowTexture(tr: Tracker): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,252,235,0.75)');
  g.addColorStop(0.6, 'rgba(255,245,205,0.22)');
  g.addColorStop(1, 'rgba(255,245,205,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTex(c, tr, { srgb: true, clamp: true });
}

/** Soft volumetric god-ray cone gradient texture (fades gently at top, bottom, and sides). */
export function createSunbeamTexture(tr: Tracker): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,248,200,0.0)');
  grad.addColorStop(0.18, 'rgba(255,244,185,0.72)');
  grad.addColorStop(0.68, 'rgba(255,236,165,0.34)');
  grad.addColorStop(1, 'rgba(255,232,150,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical volumetric streaks
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * (w / 6);
    const rg = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    rg.addColorStop(0, 'rgba(255,255,220,0)');
    rg.addColorStop(0.5, 'rgba(255,255,225,0.22)');
    rg.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - 10, 0, 20, h);
  }
  return finalizeTex(c, tr, { srgb: true, clamp: true });
}
