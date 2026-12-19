import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap?: THREE.CanvasTexture;
}

/** Deterministic PRNG so procedural wildlife coats, skin, and plumage look consistently crafted. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Draw subtle organic blotch variation for natural biological depth. */
function paintOrganicMottling(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  colors: string[],
  count: number,
  minR: number,
  maxR: number,
  alpha: number
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = minR + rand() * (maxR - minR);
    const col = colors[Math.floor(rand() * colors.length)];
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * (0.4 + rand() * 0.6);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw thousands of directional fine fur strands simultaneously onto color, bump & roughness canvases. */
function paintFurStrands(
  cCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  opts: {
    count: number;
    lightColor: string;
    midColor: string;
    darkColor: string;
    lenMin: number;
    lenMax: number;
    widthMin: number;
    widthMax: number;
    sway: number;
    alpha: number;
    angleOffset?: number;
  }
): void {
  const angleBase = opts.angleOffset ?? Math.PI * 0.5;
  cCtx.lineCap = 'round';
  bCtx.lineCap = 'round';
  rCtx.lineCap = 'round';

  for (let i = 0; i < opts.count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = opts.lenMin + rand() * (opts.lenMax - opts.lenMin);
    const w = opts.widthMin + rand() * (opts.widthMax - opts.widthMin);
    const flow = Math.sin((y / size) * Math.PI * 2 + (x / size) * Math.PI) * opts.sway;
    const ang = angleBase + flow + (rand() - 0.5) * 0.22;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;

    const pick = rand();
    cCtx.strokeStyle = pick < 0.3 ? opts.lightColor : pick < 0.7 ? opts.midColor : opts.darkColor;
    cCtx.globalAlpha = opts.alpha * (0.55 + rand() * 0.45);
    cCtx.lineWidth = w;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x2, y2);
    cCtx.stroke();

    const bv = pick < 0.45 ? 198 + Math.floor(rand() * 48) : 68 + Math.floor(rand() * 58);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.globalAlpha = 0.35;
    bCtx.lineWidth = w * 0.9;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    const rv = 182 + Math.floor(rand() * 54);
    rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.globalAlpha = 0.25;
    rCtx.lineWidth = w;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;
}

// ============================================================================
// 1. SHERA — NATURAL INDIAN PARIAH DOG (Mottled Golden-Fawn + Darker Dorsal Saddle)
// ============================================================================
export function createSheraCoatPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(101);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // UV v=1 (top canvas y=0) maps to dorsal spine; v=0 (bottom y=size) maps to belly
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#96511F'); // Rich toasted-sienna dorsal spine saddle
  grad.addColorStop(0.22, '#B66B2F');
  grad.addColorStop(0.55, '#CC8442'); // Classic golden-fawn Indian Pariah flanks
  grad.addColorStop(0.8, '#DFAA6E');
  grad.addColorStop(1.0, '#F0DEC2'); // Natural pale cream underside
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#CECECE';
  rCtx.fillRect(0, 0, size, size);

  // Subtle darker dorsal agouti/sable shading along spine (y < 0.34 * size)
  const saddle = cCtx.createLinearGradient(0, 0, 0, size * 0.38);
  saddle.addColorStop(0.0, 'rgba(66, 36, 16, 0.34)');
  saddle.addColorStop(0.65, 'rgba(92, 48, 18, 0.14)');
  saddle.addColorStop(1.0, 'rgba(92, 48, 18, 0.0)');
  cCtx.fillStyle = saddle;
  cCtx.fillRect(0, 0, size, size * 0.38);

  // Natural brindle-fawn biological mottling
  paintOrganicMottling(
    cCtx,
    size,
    rand,
    ['#8C491B', '#E2AE74', '#BD7132', '#F2DFC0', '#6E3916'],
    62,
    20,
    82,
    0.22
  );

  // Dense short Indian Pariah double-coat fur strands (angled sleekly back along torso)
  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 6400,
    lightColor: '#F3DAB4',
    midColor: '#C77A3A',
    darkColor: '#6E3A17',
    lenMin: 6,
    lenMax: 14,
    widthMin: 0.8,
    widthMax: 1.8,
    sway: 0.12,
    alpha: 0.36,
    angleOffset: Math.PI * 0.42,
  });

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

/** Dedicated Indian Pariah leg texture: golden-fawn at upper leg (v=0 / y=size) -> pale buff lower ankle (v=1 / y=0). */
export function createSheraLimbPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(117);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#BA6E30');
  grad.addColorStop(0.45, '#CA8140');
  grad.addColorStop(0.78, '#DCA165');
  grad.addColorStop(1.0, '#EEDEC4');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#CECECE';
  rCtx.fillRect(0, 0, size, size);

  paintOrganicMottling(cCtx, size, rand, ['#A65D24', '#E5B982', '#C77A3A'], 38, 18, 68, 0.18);

  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 4200,
    lightColor: '#F3DAB4',
    midColor: '#C97E3E',
    darkColor: '#8B4A1D',
    lenMin: 6,
    lenMax: 13,
    widthMin: 0.8,
    widthMax: 1.7,
    sway: 0.1,
    alpha: 0.3,
  });

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

export function createCreamFurPBR(seed = 109, baseHex = '#EDE0C9', shadeHex = '#CEB28C'): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(seed);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#D2D2D2';
  rCtx.fillRect(0, 0, size, size);

  paintOrganicMottling(cCtx, size, rand, [shadeHex, '#F9F3E6', '#DEC6A6'], 40, 22, 74, 0.22);

  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 4800,
    lightColor: '#FCF8F0',
    midColor: baseHex,
    darkColor: shadeHex,
    lenMin: 7,
    lenMax: 16,
    widthMin: 0.85,
    widthMax: 1.8,
    sway: 0.15,
    alpha: 0.36,
  });

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

// ============================================================================
// 2. GAJU — NATURAL INDIAN ELEPHANT (Deeply Creased Slate Skin + Ochre Dust + Pink Freckles)
// ============================================================================
export function createElephantSkinPBR(withPinkFreckles = false): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(withPinkFreckles ? 205 : 202);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // Authentic weathered Indian Elephant warm charcoal-slate grey with dry earth undertones
  const bg = cCtx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#62666C');
  bg.addColorStop(0.45, '#595E65');
  bg.addColorStop(0.78, '#66625B'); // Subtle dry earth/ochre dust along lower body & knees
  bg.addColorStop(1.0, '#5D564E');
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  // Weathered mud & ochre dust mottling (Kaziranga / Kerala forest elephant)
  paintOrganicMottling(
    cCtx,
    size,
    rand,
    ['#877562', '#7C6D5E', '#464A50', '#7E838A', '#937C63'],
    74,
    18,
    84,
    0.26
  );

  // Deep transverse pachyderm skin folds & leathery creases
  for (let y = 5; y < size; y += 13) {
    const depth = 0.14 + rand() * 0.12;
    const width = 1.3 + rand() * 1.9;

    cCtx.strokeStyle = `rgba(34, 36, 40, ${depth})`;
    cCtx.lineWidth = width;
    bCtx.strokeStyle = `rgba(24, 24, 24, ${Math.min(0.85, depth * 3.8)})`;
    bCtx.lineWidth = width + 0.6;
    rCtx.strokeStyle = 'rgba(240, 240, 240, 0.34)';
    rCtx.lineWidth = width;

    cCtx.beginPath();
    bCtx.beginPath();
    rCtx.beginPath();
    const phase = rand() * Math.PI * 2;
    for (let x = 0; x <= size; x += 10) {
      const wy = y + Math.sin(x * 0.042 + phase) * 4.0 + Math.cos(x * 0.12 + y) * 1.6;
      if (x === 0) {
        cCtx.moveTo(x, wy);
        bCtx.moveTo(x, wy);
        rCtx.moveTo(x, wy);
      } else {
        cCtx.lineTo(x, wy);
        bCtx.lineTo(x, wy);
        rCtx.lineTo(x, wy);
      }
    }
    cCtx.stroke();
    bCtx.stroke();
    rCtx.stroke();

    // Subtle sunlit highlight ridge directly above fold crease
    cCtx.strokeStyle = 'rgba(164, 158, 148, 0.12)';
    cCtx.lineWidth = 1.1;
    cCtx.beginPath();
    for (let x = 0; x <= size; x += 14) {
      const wy = y - 2.2 + Math.sin(x * 0.042 + phase) * 4.0;
      if (x === 0) cCtx.moveTo(x, wy);
      else cCtx.lineTo(x, wy);
    }
    cCtx.stroke();
  }

  // Intersecting polygonal micro-fissures (authentic leathery elephant hide grain)
  for (let i = 0; i < 920; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 24;
    const ang = (rand() - 0.5) * 1.4 + Math.PI * 0.5;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;

    cCtx.strokeStyle = 'rgba(34, 36, 40, 0.14)';
    cCtx.lineWidth = 0.8 + rand() * 1.0;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x2, y2);
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(30, 30, 30, 0.34)';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();
  }

  // Tactile pebbled pachyderm skin granulations
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.1 + rand() * 2.8;
    const light = rand() > 0.46;
    bCtx.fillStyle = light ? 'rgba(225,225,225,0.22)' : 'rgba(36,36,36,0.22)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    cCtx.fillStyle = light ? 'rgba(155,148,138,0.1)' : 'rgba(30,32,36,0.12)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Authentic Asian Elephant depigmented rosy-tan freckles (lower ear borders, temples & trunk tip)
  if (withPinkFreckles) {
    const pinkWash = cCtx.createRadialGradient(
      size * 0.5,
      size * 0.62,
      size * 0.08,
      size * 0.5,
      size * 0.62,
      size * 0.54
    );
    pinkWash.addColorStop(0, 'rgba(206, 154, 152, 0.58)');
    pinkWash.addColorStop(0.58, 'rgba(184, 138, 138, 0.3)');
    pinkWash.addColorStop(1, 'rgba(95, 98, 104, 0.0)');
    cCtx.fillStyle = pinkWash;
    cCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 2.0 + rand() * 8.0;
      const ry = 1.8 + rand() * 6.0;
      const isPink = rand() < 0.62;
      cCtx.fillStyle = isPink
        ? `rgba(218, 168, 166, ${0.24 + rand() * 0.38})`
        : `rgba(68, 70, 76, ${0.28 + rand() * 0.34})`;
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

/** Smooth continuous Asian Elephant lower trunk PBR: slate-grey top (v=0 / y=size) fading organically into pink-speckled tip (v=1 / y=0). */
export function createElephantTrunkPBR(): PBRTextureSet {
  const base = createElephantSkinPBR(false);
  const size = 512;
  const rand = mulberry32(239);
  const [cCan, cCtx] = makeCanvas(size);
  cCtx.drawImage(base.map.image as HTMLCanvasElement, 0, 0);

  const wash = cCtx.createLinearGradient(0, size, 0, 0);
  wash.addColorStop(0.0, 'rgba(206, 154, 152, 0.0)');
  wash.addColorStop(0.35, 'rgba(206, 154, 152, 0.14)');
  wash.addColorStop(0.72, 'rgba(212, 158, 156, 0.42)');
  wash.addColorStop(1.0, 'rgba(218, 166, 164, 0.54)');
  cCtx.fillStyle = wash;
  cCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.78;
    const strength = Math.max(0, 1 - y / (size * 0.78));
    const rx = 2.0 + rand() * 7.2;
    const ry = 1.6 + rand() * 5.2;
    const isPink = rand() < 0.66;
    cCtx.fillStyle = isPink
      ? `rgba(222, 174, 172, ${strength * (0.22 + rand() * 0.36)})`
      : `rgba(62, 66, 72, ${strength * (0.26 + rand() * 0.32)})`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    cCtx.fill();
  }

  base.map.dispose();
  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: base.bumpMap,
    roughnessMap: base.roughnessMap,
  };
}

// ============================================================================
// 3. RAJA — NATURAL BENGAL TIGER (Rich Burnt-Ochre Fur + Branching Charcoal Stripes)
// ============================================================================
export function createTigerBodyPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(303);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // Natural wild Bengal Tiger burnt-ochre/rufous dorsal -> golden-amber flank -> crisp white underside
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#AE450D');
  grad.addColorStop(0.24, '#CA5C14');
  grad.addColorStop(0.56, '#DE7B26');
  grad.addColorStop(0.76, '#EBA95F');
  grad.addColorStop(0.86, '#F7EFE2');
  grad.addColorStop(1.0, '#FBF7F0');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  paintOrganicMottling(cCtx, size, rand, ['#9A3B08', '#E9943B', '#C95A13'], 48, 20, 78, 0.22);

  // Authentic asymmetrical branching & doubled charcoal-black Bengal Tiger flank stripes
  const stripePositions = [20, 58, 98, 140, 184, 226, 270, 316, 360, 404, 448, 488];
  stripePositions.forEach((baseX, idx) => {
    const hasFork = idx % 2 === 0 || idx % 5 === 0;
    const hasLoop = idx % 3 === 1;
    const maxLen = size * (0.68 + (idx % 3) * 0.07);
    const halfWBase = 7.0 + (idx % 3) * 2.4;

    const drawStripeBranch = (
      xStart: number,
      yStart: number,
      length: number,
      swayDir: number,
      widthScale: number,
      slantX = 0
    ) => {
      cCtx.save();
      cCtx.fillStyle = '#15100D';
      cCtx.beginPath();
      const steps = 16;
      const leftPts: [number, number][] = [];
      const rightPts: [number, number][] = [];

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const y = yStart + t * length;
        const cx = xStart + t * slantX + Math.sin(t * Math.PI * 1.55 + idx * 1.3) * 13 * swayDir;
        const taper = Math.sin(Math.min(1, t * 1.06) * Math.PI * 0.86) * (1 - t * 0.58);
        const w = Math.max(1.2, halfWBase * widthScale * taper * (0.82 + rand() * 0.34));
        leftPts.push([cx - w, y]);
        rightPts.push([cx + w, y]);
      }

      cCtx.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) cCtx.lineTo(leftPts[i][0], leftPts[i][1]);
      for (let i = rightPts.length - 1; i >= 0; i--) cCtx.lineTo(rightPts[i][0], rightPts[i][1]);
      cCtx.closePath();
      cCtx.fill();

      // Fur-serrated hair strokes feathering out from stripe edges
      cCtx.strokeStyle = '#1B1410';
      cCtx.lineWidth = 1.4;
      for (let i = 1; i < leftPts.length - 1; i++) {
        for (let k = 0; k < 4; k++) {
          const sidePts = k % 2 === 0 ? leftPts[i] : rightPts[i];
          const dx = (k % 2 === 0 ? -1 : 1) * (2.5 + rand() * 5.5);
          cCtx.globalAlpha = 0.58;
          cCtx.beginPath();
          cCtx.moveTo(sidePts[0], sidePts[1]);
          cCtx.lineTo(sidePts[0] + dx, sidePts[1] + 3.5 + rand() * 5.5);
          cCtx.stroke();
        }
      }
      cCtx.restore();
    };

    // Slight natural forward slant on ribs, backward slant on haunches
    const slant = idx < 5 ? -14 : 12;
    drawStripeBranch(baseX, 0, maxLen, idx % 2 === 0 ? 1 : -1, 1.0, slant);
    if (hasFork) {
      drawStripeBranch(baseX + 8, size * 0.14, maxLen * 0.56, -1, 0.62, slant * 0.7 + 12);
    }
    if (hasLoop) {
      drawStripeBranch(baseX - 9, size * 0.24, maxLen * 0.42, 1, 0.52, slant * 0.5 - 10);
    }
  });

  // Fine dense directional tiger fur over-strands
  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 6600,
    lightColor: '#F5D6AA',
    midColor: '#D66D1E',
    darkColor: '#2E1C11',
    lenMin: 6,
    lenMax: 15,
    widthMin: 0.85,
    widthMax: 1.85,
    sway: 0.13,
    alpha: 0.26,
    angleOffset: Math.PI * 0.45,
  });

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

/** Dedicated Bengal Tiger limb PBR texture with horizontal charcoal bars transitioning cleanly to white wrists/paws. */
export function createTigerLimbPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(341);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // TaperedTube UV: v=0 (canvas y=size) is upper shoulder/thigh; v=1 (canvas y=0) is lower ankle
  const grad = cCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#BE5210'); // Rich burnt-orange upper shoulder/thigh
  grad.addColorStop(0.5, '#D87522'); // Muscular forearm / shin
  grad.addColorStop(0.84, '#EDB876'); // Lower wrist
  grad.addColorStop(1.0, '#F7EFE2'); // Crisp white paw transition
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#CACACA';
  rCtx.fillRect(0, 0, size, size);

  const bandYs = [445, 392, 340, 286, 232, 178, 126];
  bandYs.forEach((by, idx) => {
    const bw = 9 + (idx < 3 ? 5 : 1);
    cCtx.fillStyle = '#16110E';
    cCtx.beginPath();
    cCtx.moveTo(0, by - bw * 0.5);
    for (let x = 0; x <= size; x += 24) {
      const wave = Math.sin((x / size) * Math.PI * 2 + idx) * 7;
      cCtx.lineTo(x, by + wave - bw * 0.5);
    }
    for (let x = size; x >= 0; x -= 24) {
      const wave = Math.sin((x / size) * Math.PI * 2 + idx) * 7;
      cCtx.lineTo(x, by + wave + bw * 0.5);
    }
    cCtx.closePath();
    cCtx.fill();
  });

  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 4600,
    lightColor: '#F7DFBA',
    midColor: '#D67022',
    darkColor: '#2B1A10',
    lenMin: 6,
    lenMax: 14,
    widthMin: 0.85,
    widthMax: 1.8,
    sway: 0.1,
    alpha: 0.25,
  });

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

/** Dedicated Bengal Tiger head texture with authentic forehead "Wang" stripes, white eyebrow spots & tear lines. */
export function createTigerHeadPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(319);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#B54A0F');
  grad.addColorStop(0.52, '#DA701D');
  grad.addColorStop(0.82, '#EFA85C');
  grad.addColorStop(1.0, '#FAF2E4');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  const cx = size * 0.5;

  const drawSoftPatch = (px: number, py: number, rx: number, ry: number, color: string, alpha = 0.92) => {
    cCtx.save();
    const g = cCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, color);
    g.addColorStop(0.62, color);
    g.addColorStop(1, 'rgba(255,244,226,0)');
    cCtx.globalAlpha = alpha;
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  };

  // Authentic bright white supraorbital eye-spots + lower white under-eye & cheek transitions
  drawSoftPatch(cx - 34, size * 0.41, 16, 11, '#FFF9EE', 0.94);
  drawSoftPatch(cx + 34, size * 0.41, 16, 11, '#FFF9EE', 0.94);
  drawSoftPatch(cx - 42, size * 0.53, 18, 12, '#FFF7EA', 0.85);
  drawSoftPatch(cx + 42, size * 0.53, 18, 12, '#FFF7EA', 0.85);
  drawSoftPatch(cx - 72, size * 0.64, 48, 36, '#FAF1E2', 0.9);
  drawSoftPatch(cx + 72, size * 0.64, 48, 36, '#FAF1E2', 0.9);

  cCtx.strokeStyle = '#15100D';
  cCtx.lineCap = 'round';

  const drawMark = (pts: [number, number][], w: number) => {
    cCtx.lineWidth = w;
    cCtx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? cCtx.moveTo(x, y) : cCtx.lineTo(x, y)));
    cCtx.stroke();
  };

  // Authentic Bengal forehead "Wang" (王) crown markings
  drawMark([[cx, size * 0.14], [cx, size * 0.37]], 6.5);
  drawMark([[cx - 26, size * 0.19], [cx, size * 0.21], [cx + 26, size * 0.19]], 6.0);
  drawMark([[cx - 38, size * 0.27], [cx, size * 0.29], [cx + 38, size * 0.27]], 7.2);
  drawMark([[cx - 24, size * 0.35], [cx, size * 0.37], [cx + 24, size * 0.35]], 5.8);

  [-1, 1].forEach((side) => {
    // Crisp dark tear-duct line running down inner eye corner along nasal bridge
    drawMark(
      [
        [cx + side * 28, size * 0.45],
        [cx + side * 22, size * 0.51],
        [cx + side * 20, size * 0.57],
      ],
      4.2
    );
    // Bold temple arch above eye
    drawMark(
      [
        [cx + side * 44, size * 0.24],
        [cx + side * 74, size * 0.31],
        [cx + side * 104, size * 0.41],
      ],
      8.0
    );
    // Mid cheek sweeping tiger stripe
    drawMark(
      [
        [cx + side * 56, size * 0.45],
        [cx + side * 90, size * 0.49],
        [cx + side * 124, size * 0.56],
      ],
      9.0
    );
    // Lower jaw cheek stripe
    drawMark(
      [
        [cx + side * 52, size * 0.57],
        [cx + side * 86, size * 0.62],
        [cx + side * 114, size * 0.68],
      ],
      7.2
    );
    // Neck & crown rear bands
    drawMark(
      [
        [cx + side * 142, size * 0.22],
        [cx + side * 162, size * 0.42],
        [cx + side * 155, size * 0.66],
      ],
      11.0
    );
    drawMark(
      [
        [cx + side * 194, size * 0.18],
        [cx + side * 212, size * 0.45],
        [cx + side * 202, size * 0.72],
      ],
      12.0
    );
  });

  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 5400,
    lightColor: '#F7DFBA',
    midColor: '#DA7220',
    darkColor: '#2E1B10',
    lenMin: 5,
    lenMax: 12,
    widthMin: 0.8,
    widthMax: 1.7,
    sway: 0.11,
    alpha: 0.24,
  });

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

// ============================================================================
// 4. MAYUR — NATURAL INDIAN PEACOCK (Iridescent Neck, Barred Wings, Ocellus Plumes)
// ============================================================================
export function createPeacockNeckPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(404);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#073B94');
  grad.addColorStop(0.45, '#0959B0');
  grad.addColorStop(0.84, '#087294');
  grad.addColorStop(1.0, '#0A826E');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7A7A7A';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#4E4E4E';
  rCtx.fillRect(0, 0, size, size);

  // Overlapping scalloped velvety-iridescent peacock neck featherlets
  const rowH = 14;
  const colW = 18;
  for (let row = -1; row < size / rowH + 2; row++) {
    const y = row * rowH;
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col < size / colW + 2; col++) {
      const x = col * colW + offset;
      const hueShift = rand();

      const fg = cCtx.createRadialGradient(x, y - 2, 1, x, y + 3, colW * 0.72);
      fg.addColorStop(0.0, hueShift > 0.55 ? '#1B94E8' : '#1072D4');
      fg.addColorStop(0.65, '#08479A');
      fg.addColorStop(1.0, '#05265E');
      cCtx.fillStyle = fg;
      cCtx.beginPath();
      cCtx.arc(x, y, colW * 0.56, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.strokeStyle = hueShift > 0.4 ? 'rgba(34, 211, 238, 0.3)' : 'rgba(52, 211, 153, 0.24)';
      cCtx.lineWidth = 1.3;
      cCtx.beginPath();
      cCtx.arc(x, y, colW * 0.5, 0.15 * Math.PI, 0.85 * Math.PI);
      cCtx.stroke();

      bCtx.fillStyle = 'rgba(218, 218, 218, 0.35)';
      bCtx.beginPath();
      bCtx.arc(x, y, colW * 0.48, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.strokeStyle = 'rgba(28, 28, 28, 0.52)';
      bCtx.lineWidth = 1.4;
      bCtx.beginPath();
      bCtx.arc(x, y, colW * 0.52, 0.1 * Math.PI, 0.9 * Math.PI);
      bCtx.stroke();
    }
  }

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

/** Authentic Indian Peacock intricately barred black-and-buff wing coverts + cinnamon primaries. */
export function createPeacockWingPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(412);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#127D65');
  grad.addColorStop(0.28, '#D2B488');
  grad.addColorStop(0.7, '#BE925C');
  grad.addColorStop(1.0, '#944820');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, size, size);

  const rowH = 22;
  const colW = 32;
  for (let row = 0; row < size / rowH + 1; row++) {
    const y = row * rowH;
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col < size / colW + 2; col++) {
      const x = col * colW + offset;
      const t = row / (size / rowH);
      cCtx.fillStyle = t < 0.2 ? '#117966' : t < 0.74 ? '#D9BC8F' : '#9B4C22';
      cCtx.beginPath();
      cCtx.ellipse(x, y, colW * 0.56, rowH * 0.68, 0, 0, Math.PI * 2);
      cCtx.fill();

      // Authentic crisp wavy black-sepia barring on buff wing coverts
      cCtx.strokeStyle = t < 0.2 ? '#06453E' : '#1E1814';
      cCtx.lineWidth = 3.2;
      cCtx.beginPath();
      cCtx.arc(x, y - 4, colW * 0.42, 0.14 * Math.PI, 0.86 * Math.PI);
      cCtx.stroke();

      cCtx.strokeStyle = t < 0.2 ? '#34D399' : '#2C2119';
      cCtx.lineWidth = 2.4;
      cCtx.beginPath();
      cCtx.arc(x, y + 3, colW * 0.48, 0.14 * Math.PI, 0.86 * Math.PI);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(232,232,232,0.45)';
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.moveTo(x, y - rowH * 0.5);
      bCtx.lineTo(x, y + rowH * 0.55);
      bCtx.stroke();
      bCtx.strokeStyle = 'rgba(28,28,28,0.45)';
      bCtx.beginPath();
      bCtx.arc(x, y + 3, colW * 0.5, 0.1 * Math.PI, 0.9 * Math.PI);
      bCtx.stroke();

      if (rand() > 0.65) {
        rCtx.fillStyle = 'rgba(92,92,92,0.35)';
        rCtx.beginPath();
        rCtx.ellipse(x, y, colW * 0.3, rowH * 0.35, 0, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

/**
 * High-detail 512x512 Peacock Train Plume with crisp alpha feather-barb cutout,
 * slender golden-ivory central rachis, emerald-copper silky fringe, and
 * jewel-like multi-ring iridescent ocellus eye-spot!
 */
export function createPeacockPlumePBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(429);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);
  const [aCan, aCtx] = makeCanvas(size);

  cCtx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#7A7A7A';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, size, size);

  const cx = size * 0.5;

  // 1. Silky radiating emerald-bronze feather barbs along the entire quill length
  for (let y = size - 8; y >= 30; y -= 3.0) {
    const t = 1 - y / size;
    const ocellusBulb = Math.exp(-Math.pow((t - 0.78) / 0.18, 2)) * 182;
    const shaftFringe = 30 + Math.sin(t * Math.PI) * 56;
    const halfSpan = Math.min(238, Math.max(20, shaftFringe + ocellusBulb));

    const sweepUp = 28 + t * 26;
    const isCopperBand = t > 0.58 && t < 0.94;

    [-1, 1].forEach((side) => {
      const jitter = (rand() - 0.5) * 18;
      const tipX = cx + side * (halfSpan + jitter);
      const tipY = Math.max(6, y - sweepUp + (rand() - 0.5) * 8);
      const ctrlX = cx + side * (halfSpan * 0.55);
      const ctrlY = y - sweepUp * 0.35;

      const g = cCtx.createLinearGradient(cx, y, tipX, tipY);
      if (isCopperBand) {
        g.addColorStop(0.0, '#0D8065');
        g.addColorStop(0.55, '#16B07E');
        g.addColorStop(0.82, '#C99622');
        g.addColorStop(1.0, '#3FD67A');
      } else {
        g.addColorStop(0.0, '#09614D');
        g.addColorStop(0.6, '#12946A');
        g.addColorStop(1.0, '#9AB02C');
      }

      cCtx.strokeStyle = g;
      cCtx.lineWidth = 2.5 + rand() * 1.3;
      cCtx.beginPath();
      cCtx.moveTo(cx, y);
      cCtx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      cCtx.stroke();

      aCtx.strokeStyle = '#FFFFFF';
      aCtx.lineWidth = 3.2;
      aCtx.beginPath();
      aCtx.moveTo(cx, y);
      aCtx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      aCtx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? '#C8C8C8' : '#4C4C4C';
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.moveTo(cx, y);
      bCtx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      bCtx.stroke();
    });
  }

  // Solid center core for the ocellus paddle in alpha mask
  const ey = size * 0.22;
  aCtx.fillStyle = '#FFFFFF';
  aCtx.beginPath();
  aCtx.ellipse(cx, ey, 146, 120, 0, 0, Math.PI * 2);
  aCtx.fill();

  // 2. Multi-Ring Iridescent Ocellus ("Eye-Spot")
  const haloG = cCtx.createRadialGradient(cx, ey, 44, cx, ey, 146);
  haloG.addColorStop(0.0, '#D49A1A');
  haloG.addColorStop(0.58, '#E4B224');
  haloG.addColorStop(0.82, '#20A068');
  haloG.addColorStop(1.0, 'rgba(16, 140, 100, 0.0)');
  cCtx.fillStyle = haloG;
  cCtx.beginPath();
  cCtx.ellipse(cx, ey, 146, 120, 0, 0, Math.PI * 2);
  cCtx.fill();

  const copperG = cCtx.createRadialGradient(cx, ey + 2, 28, cx, ey + 2, 106);
  copperG.addColorStop(0.0, '#D97706');
  copperG.addColorStop(0.68, '#A84B08');
  copperG.addColorStop(1.0, '#CA8A04');
  cCtx.fillStyle = copperG;
  cCtx.beginPath();
  cCtx.ellipse(cx, ey + 4, 106, 88, 0, 0, Math.PI * 2);
  cCtx.fill();

  const turqG = cCtx.createRadialGradient(cx, ey + 8, 18, cx, ey + 8, 80);
  turqG.addColorStop(0.0, '#22D3EE');
  turqG.addColorStop(0.58, '#06B6D4');
  turqG.addColorStop(0.92, '#0D9488');
  turqG.addColorStop(1.0, '#0F766E');
  cCtx.fillStyle = turqG;
  cCtx.beginPath();
  cCtx.ellipse(cx, ey + 10, 80, 67, 0, 0, Math.PI * 2);
  cCtx.fill();

  const blueG = cCtx.createRadialGradient(cx - 6, ey + 10, 6, cx, ey + 16, 52);
  blueG.addColorStop(0.0, '#3B82F6');
  blueG.addColorStop(0.45, '#1D4ED8');
  blueG.addColorStop(0.88, '#1E1B4B');
  blueG.addColorStop(1.0, '#171238');
  cCtx.fillStyle = blueG;
  cCtx.beginPath();
  cCtx.moveTo(cx, ey + 62);
  cCtx.bezierCurveTo(cx - 58, ey + 50, cx - 54, ey - 18, cx, ey - 22);
  cCtx.bezierCurveTo(cx + 54, ey - 18, cx + 58, ey + 50, cx, ey + 62);
  cCtx.closePath();
  cCtx.fill();

  cCtx.fillStyle = '#06B6D4';
  cCtx.beginPath();
  cCtx.ellipse(cx, ey + 54, 15, 16, 0, 0, Math.PI * 2);
  cCtx.fill();

  cCtx.fillStyle = '#100B2A';
  cCtx.beginPath();
  cCtx.ellipse(cx, ey + 18, 25, 21, 0, 0, Math.PI * 2);
  cCtx.fill();

  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  cCtx.lineWidth = 1.1;
  for (let a = 0; a < 44; a++) {
    const ang = (a / 44) * Math.PI * 2;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(ang) * 18, ey + 14 + Math.sin(ang) * 15);
    cCtx.lineTo(cx + Math.cos(ang) * 128, ey + 6 + Math.sin(ang) * 106);
    cCtx.stroke();
  }

  rCtx.fillStyle = '#282828';
  rCtx.beginPath();
  rCtx.ellipse(cx, ey + 6, 98, 82, 0, 0, Math.PI * 2);
  rCtx.fill();

  const shaftGrad = cCtx.createLinearGradient(0, size, 0, ey + 18);
  shaftGrad.addColorStop(0, '#E6D9B4');
  shaftGrad.addColorStop(0.75, '#C4B380');
  shaftGrad.addColorStop(1, 'rgba(196, 179, 128, 0.0)');
  cCtx.strokeStyle = shaftGrad;
  cCtx.lineWidth = 6.5;
  cCtx.beginPath();
  cCtx.moveTo(cx, size);
  cCtx.lineTo(cx, ey + 24);
  cCtx.stroke();

  aCtx.strokeStyle = '#FFFFFF';
  aCtx.lineWidth = 9;
  aCtx.beginPath();
  aCtx.moveTo(cx, size);
  aCtx.lineTo(cx, ey + 12);
  aCtx.stroke();

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
    alphaMap: finalizeTexture(aCan, false, 1, 1, true),
  };
}

/** Dedicated Indian Peacock head texture with crisp bare white facial skin patches & dark sapphire eye-stripe! */
export function createPeacockHeadPBR(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(437);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#073A8C');
  grad.addColorStop(0.5, '#0958AE');
  grad.addColorStop(1.0, '#0968A0');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#555555';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(29, 155, 240, 0.2)' : 'rgba(6, 40, 100, 0.22)';
    cCtx.beginPath();
    cCtx.ellipse(x, y, 4.5, 6.5, 0, 0, Math.PI * 2);
    cCtx.fill();
  }

  // On sculpted avian skull with phiStart = -PI/2, u = 0.5 is beak (+Z); lateral avian eyes sit around ±58° (u ≈ 0.5 ± 0.16)
  const cx = size * 0.5;
  [-1, 1].forEach((side) => {
    const eyeU = cx + side * 80;
    const eyeV = size * 0.45;

    // Upper crisp bare white eyebrow patch
    cCtx.fillStyle = '#F2F4F8';
    cCtx.beginPath();
    cCtx.ellipse(eyeU + side * 2, eyeV - 22, 34, 14, side * -0.14, 0, Math.PI * 2);
    cCtx.fill();

    // Lower bare white crescent cheek patch below eye
    cCtx.fillStyle = '#F2F4F8';
    cCtx.beginPath();
    cCtx.ellipse(eyeU + side * 4, eyeV + 24, 38, 20, side * 0.1, 0, Math.PI * 2);
    cCtx.fill();

    // Sleek dark sapphire-black lore & eye-band passing directly through eye
    cCtx.fillStyle = '#06204E';
    cCtx.beginPath();
    cCtx.ellipse(eyeU - side * 4, eyeV, 44, 12, 0, 0, Math.PI * 2);
    cCtx.fill();

    rCtx.fillStyle = '#C4C4C4';
    rCtx.beginPath();
    rCtx.ellipse(eyeU + side * 4, eyeV + 24, 38, 20, 0, 0, Math.PI * 2);
    rCtx.ellipse(eyeU + side * 2, eyeV - 22, 34, 14, 0, 0, Math.PI * 2);
    rCtx.fill();
  });

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

// ============================================================================
// 5. MITTHU — NATURAL ROSE-RINGED PARAKEET (Authentic Wild Leaf-Emerald & Olive Feathers)
// ============================================================================
export function createParakeetPlumagePBR(variant: 'body' | 'wing'): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(variant === 'body' ? 505 : 518);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  if (variant === 'body') {
    grad.addColorStop(0.0, '#3FA832'); // Rich natural leaf-green dorsal plumage
    grad.addColorStop(0.45, '#52BC3D');
    grad.addColorStop(0.82, '#78CD4E'); // Warm sunlit lime-yellowish breast tint
    grad.addColorStop(1.0, '#64BD44');
  } else {
    grad.addColorStop(0.0, '#369A2D'); // Emerald wing coverts
    grad.addColorStop(0.48, '#267E29'); // Deeper secondary olive-emerald
    grad.addColorStop(0.82, '#1A5E25'); // Dark olive-green flight primaries
    grad.addColorStop(1.0, '#164B26');
  }
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#A0A0A0';
  rCtx.fillRect(0, 0, size, size);

  const rowH = variant === 'body' ? 18 : 26;
  const colW = variant === 'body' ? 24 : 32;

  for (let row = -1; row < size / rowH + 2; row++) {
    const y = row * rowH;
    const off = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col < size / colW + 2; col++) {
      const x = col * colW + off;
      const t = row / (size / rowH);
      const v = rand();

      cCtx.fillStyle =
        variant === 'body'
          ? v > 0.5
            ? 'rgba(136, 214, 88, 0.22)'
            : 'rgba(34, 126, 40, 0.2)'
          : t > 0.65
            ? 'rgba(18, 72, 34, 0.36)'
            : 'rgba(56, 158, 48, 0.24)';

      cCtx.beginPath();
      cCtx.ellipse(x, y, colW * 0.54, rowH * 0.66, 0, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.strokeStyle =
        variant === 'body'
          ? 'rgba(24, 102, 36, 0.26)'
          : t > 0.6
            ? 'rgba(14, 52, 28, 0.5)'
            : 'rgba(20, 88, 34, 0.36)';
      cCtx.lineWidth = variant === 'body' ? 1.4 : 2.0;
      cCtx.beginPath();
      cCtx.arc(x, y + 2, colW * 0.48, 0.12 * Math.PI, 0.88 * Math.PI);
      cCtx.stroke();

      cCtx.strokeStyle = 'rgba(206, 240, 128, 0.18)';
      cCtx.lineWidth = 0.9;
      cCtx.beginPath();
      cCtx.arc(x, y, colW * 0.44, 0.2 * Math.PI, 0.8 * Math.PI);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(218, 218, 218, 0.36)';
      bCtx.lineWidth = 1.3;
      bCtx.beginPath();
      bCtx.moveTo(x, y - rowH * 0.5);
      bCtx.lineTo(x, y + rowH * 0.55);
      bCtx.stroke();

      bCtx.strokeStyle = 'rgba(42, 42, 42, 0.4)';
      bCtx.beginPath();
      bCtx.arc(x, y + 2, colW * 0.5, 0.12 * Math.PI, 0.88 * Math.PI);
      bCtx.stroke();
    }
  }

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

/**
 * Dedicated Male Rose-Ringed Parakeet head plumage PBR texture with flush feather-painted
 * jet-black chin bib & malar cheek stripe, crisp rose-pink collar ring, and soft turquoise nape!
 * Mapped onto createSculptedSphereGeometry (u=0.5 front beak +Z, u=0/1 rear nape -Z, y=0 crown, y=size throat).
 */
export function createParakeetHeadPBR(): PBRTextureSet {
  const base = createParakeetPlumagePBR('body');
  const size = 512;
  const [cCan, cCtx] = makeCanvas(size);
  cCtx.drawImage(base.map.image as HTMLCanvasElement, 0, 0);

  const cx = size * 0.5;

  // Soft sky-turquoise sheen on the rear nape & occiput (u near 0 and 1, y around 0.35..0.68)
  const paintNape = (xCenter: number) => {
    const g = cCtx.createRadialGradient(xCenter, size * 0.54, 12, xCenter, size * 0.54, 130);
    g.addColorStop(0.0, 'rgba(68, 188, 228, 0.72)');
    g.addColorStop(0.55, 'rgba(56, 176, 212, 0.34)');
    g.addColorStop(1.0, 'rgba(56, 176, 212, 0.0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, 0, size, size);
  };
  paintNape(0);
  paintNape(size);

  // Authentic rose-pink collar ring sweeping cleanly around sides & back of neck (y ~ 0.62..0.72 so clearly visible above torso!)
  cCtx.save();
  cCtx.strokeStyle = '#E84A76';
  cCtx.lineCap = 'round';
  cCtx.lineWidth = 26;
  cCtx.beginPath();
  cCtx.moveTo(0, size * 0.63);
  cCtx.quadraticCurveTo(size * 0.2, size * 0.67, cx - 64, size * 0.72);
  cCtx.stroke();
  cCtx.beginPath();
  cCtx.moveTo(size, size * 0.63);
  cCtx.quadraticCurveTo(size * 0.8, size * 0.67, cx + 64, size * 0.72);
  cCtx.stroke();

  // Subtle pale pink feather highlight along upper collar edge
  cCtx.strokeStyle = 'rgba(255, 174, 200, 0.65)';
  cCtx.lineWidth = 7;
  cCtx.beginPath();
  cCtx.moveTo(0, size * 0.61);
  cCtx.quadraticCurveTo(size * 0.2, size * 0.65, cx - 62, size * 0.7);
  cCtx.moveTo(size, size * 0.61);
  cCtx.quadraticCurveTo(size * 0.8, size * 0.65, cx + 62, size * 0.7);
  cCtx.stroke();

  // Crisp jet-black chin bib directly beneath lower beak + sweeping narrow black malar cheek stripe!
  cCtx.fillStyle = '#141518';
  cCtx.beginPath();
  cCtx.ellipse(cx, size * 0.74, 54, 34, 0, 0, Math.PI * 2);
  cCtx.fill();

  cCtx.strokeStyle = '#141518';
  cCtx.lineWidth = 17;
  cCtx.beginPath();
  cCtx.moveTo(cx - 40, size * 0.72);
  cCtx.quadraticCurveTo(cx - 84, size * 0.72, cx - 122, size * 0.68);
  cCtx.moveTo(cx + 40, size * 0.72);
  cCtx.quadraticCurveTo(cx + 84, size * 0.72, cx + 122, size * 0.68);
  cCtx.stroke();

  // Fine dark loral stripe from waxy cere toward eyes (subtle real male Psittacula krameri marking!)
  cCtx.strokeStyle = 'rgba(20, 22, 24, 0.65)';
  cCtx.lineWidth = 5;
  cCtx.beginPath();
  cCtx.moveTo(cx - 26, size * 0.44);
  cCtx.lineTo(cx - 64, size * 0.46);
  cCtx.moveTo(cx + 26, size * 0.44);
  cCtx.lineTo(cx + 64, size * 0.46);
  cCtx.stroke();
  cCtx.restore();

  base.map.dispose();
  return {
    map: finalizeTexture(cCan, true, 1, 1, false),
    bumpMap: base.bumpMap,
    roughnessMap: base.roughnessMap,
  };
}

// ============================================================================
// 6. CHINTU — NATURAL INDIAN RHESUS MACAQUE (Grizzled Olive-Brown + Russet Hindquarters)
// ============================================================================
export function createMonkeyFurPBR(zone: 'back' | 'rump' = 'back'): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(zone === 'rump' ? 614 : 606);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // Authentic Rhesus Macaque (Macaca mulatta): grizzled olive-brown upper body -> warm russet-ochre hindquarters!
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  if (zone === 'rump') {
    grad.addColorStop(0.0, '#9B5326');
    grad.addColorStop(0.45, '#B26532');
    grad.addColorStop(0.8, '#A65D2D');
    grad.addColorStop(1.0, '#854B24');
  } else {
    grad.addColorStop(0.0, '#6B563A'); // Grizzled olive-brown crown & shoulders
    grad.addColorStop(0.42, '#7D6644');
    grad.addColorStop(0.75, '#9A693B'); // Warm russet blend toward lower back
    grad.addColorStop(1.0, '#AA6E3B');
  }
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#D2D2D2';
  rCtx.fillRect(0, 0, size, size);

  paintOrganicMottling(
    cCtx,
    size,
    rand,
    zone === 'rump'
      ? ['#7C3E1A', '#C87940', '#965124', '#D18D54']
      : ['#54422B', '#967D54', '#725B3C', '#B07B46'],
    56,
    18,
    72,
    0.26
  );

  // Coarse grizzled agouti primate fur strands
  paintFurStrands(cCtx, bCtx, rCtx, size, rand, {
    count: 6400,
    lightColor: zone === 'rump' ? '#DFAA74' : '#C9B48B',
    midColor: zone === 'rump' ? '#A85E2F' : '#7D6543',
    darkColor: zone === 'rump' ? '#582B11' : '#3C2D1B',
    lenMin: 8,
    lenMax: 20,
    widthMin: 0.85,
    widthMax: 2.0,
    sway: 0.2,
    alpha: 0.38,
  });

  return {
    map: finalizeTexture(cCan, true, 1, 1, true),
    bumpMap: finalizeTexture(bCan, false, 1, 1, true),
    roughnessMap: finalizeTexture(rCan, false, 1, 1, true),
  };
}

export function createPrimateSkinPBR(): PBRTextureSet {
  const size = 256;
  const rand = mulberry32(619);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  // Authentic weathered pale pinkish-tan Rhesus macaque facial skin
  cCtx.fillStyle = '#D7A389';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  paintOrganicMottling(cCtx, size, rand, ['#C98572', '#E4B8A2', '#BA866D', '#CE8E7A'], 42, 12, 52, 0.28);

  // Fine natural skin pores & subtle primate wrinkle grain
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.6;
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(175,175,175,0.24)' : 'rgba(82,82,82,0.24)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: finalizeTexture(cCan, true),
    bumpMap: finalizeTexture(bCan, false),
    roughnessMap: finalizeTexture(rCan, false),
  };
}

// ============================================================================
// SHARED ANATOMICAL DETAIL TEXTURES: NATURAL WILDLIFE IRIS, WET NOSE, MOSSY BARK
// ============================================================================

/** Naturalistic radial striated wildlife iris & crisp dark pupil texture (no cartoon anime glow). */
export function createIrisTexture(opts: {
  outerHex: string;
  midHex: string;
  innerHex: string;
  pupilRatio?: number;
  limbalDarkness?: number;
  seed?: number;
}): THREE.CanvasTexture {
  const size = 256;
  const rand = mulberry32(opts.seed ?? 777);
  const [canvas, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.49;
  const pupilR = r * (opts.pupilRatio ?? 0.54);

  ctx.fillStyle = '#0F0C0A';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, pupilR * 0.8, cx, cy, r);
  grad.addColorStop(0.0, opts.innerHex);
  grad.addColorStop(0.48, opts.midHex);
  grad.addColorStop(0.84, opts.outerHex);
  grad.addColorStop(1.0, '#0D0906');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.clip();

  // Natural fibrous iris stroma striations
  for (let i = 0; i < 240; i++) {
    const ang = (i / 240) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const inner = pupilR * (0.94 + rand() * 0.1);
    const outer = r * (0.76 + rand() * 0.22);
    ctx.strokeStyle = rand() > 0.42 ? opts.innerHex : opts.outerHex;
    ctx.globalAlpha = 0.24 + rand() * 0.3;
    ctx.lineWidth = 0.9 + rand() * 1.7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.stroke();
  }

  // Subtle physical light scatter in lower iris (naturalistic, restrained!)
  const bounce = ctx.createRadialGradient(cx, cy + r * 0.44, 4, cx, cy + r * 0.4, r * 0.5);
  bounce.addColorStop(0, 'rgba(255, 240, 200, 0.2)');
  bounce.addColorStop(1, 'rgba(255, 240, 200, 0.0)');
  ctx.fillStyle = bounce;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Natural upper brow & lid shadow across top 30% of iris
  const topShadow = ctx.createLinearGradient(0, cy - r, 0, cy - r * 0.15);
  topShadow.addColorStop(0, 'rgba(8, 6, 4, 0.62)');
  topShadow.addColorStop(1, 'rgba(8, 6, 4, 0.0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, size, size * 0.55);

  // Dark outer limbal ring
  ctx.strokeStyle = `rgba(10, 7, 5, ${opts.limbalDarkness ?? 0.82})`;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp deep black pupil
  const pupGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, pupilR * 1.04);
  pupGrad.addColorStop(0.0, '#020204');
  pupGrad.addColorStop(0.86, '#050508');
  pupGrad.addColorStop(1.0, 'rgba(5,5,8,0.0)');
  ctx.fillStyle = pupGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR * 1.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  return finalizeTexture(canvas, true, 1, 1, true);
}

/** Fine pebbled wet nose leather bump texture for dogs and big cats. */
export function createNoseLeatherBump(): THREE.CanvasTexture {
  const size = 256;
  const rand = mulberry32(808);
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 720; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2.0 + rand() * 3.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#EBEBEB');
    g.addColorStop(0.7, '#9E9E9E');
    g.addColorStop(1, '#3D3D3D');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, false);
}

/** Natural mossy mango branch bark PBR texture for Mitthu's perch. */
export function createMossyBarkPBR(): PBRTextureSet {
  const size = 256;
  const rand = mulberry32(909);
  const [cCan, cCtx] = makeCanvas(size);
  const [bCan, bCtx] = makeCanvas(size);
  const [rCan, rCtx] = makeCanvas(size);

  cCtx.fillStyle = '#5F4332';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7C7C7C';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#D8D8D8';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const w = 1.5 + rand() * 3.5;
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(42, 26, 17, 0.45)' : 'rgba(130, 98, 72, 0.3)';
    cCtx.lineWidth = w;
    bCtx.strokeStyle = i % 2 === 0 ? 'rgba(28, 28, 28, 0.55)' : 'rgba(210, 210, 210, 0.35)';
    bCtx.lineWidth = w;

    cCtx.beginPath();
    bCtx.beginPath();
    cCtx.moveTo(x, 0);
    bCtx.moveTo(x, 0);
    for (let y = 32; y <= size; y += 32) {
      const dx = x + Math.sin(y * 0.05 + i) * 6;
      cCtx.lineTo(dx, y);
      bCtx.lineTo(dx, y);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  paintOrganicMottling(cCtx, size, rand, ['#4D7C2A', '#659B34', '#3D6822'], 38, 10, 34, 0.55);

  return {
    map: finalizeTexture(cCan, true, 2, 1),
    bumpMap: finalizeTexture(bCan, false, 2, 1),
    roughnessMap: finalizeTexture(rCan, false, 2, 1),
  };
}
