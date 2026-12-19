import * as THREE from 'three';
import type { AnimationState, CreatureConfig, CreatureId } from '../data/creatures';
import {
  addWhiskers,
  createAnatomicalEye,
  createArchedFeatherGeometry,
  createElephantFoot,
  createOrganicTorsoGeometry,
  createPeacockFoot,
  createPrimateHandOrFoot,
  createSculptedEarGeometry,
  createSculptedPaw,
  createSculptedSphereGeometry,
  createTaperedTubeGeometry,
  createZygodactylFoot,
} from './creatureAnatomy';
import {
  createCreamFurPBR,
  createElephantSkinPBR,
  createElephantTrunkPBR,
  createMonkeyFurPBR,
  createNoseLeatherBump,
  createParakeetHeadPBR,
  createParakeetPlumagePBR,
  createPeacockHeadPBR,
  createPeacockNeckPBR,
  createPeacockPlumePBR,
  createPeacockWingPBR,
  createPrimateSkinPBR,
  createSheraCoatPBR,
  createSheraLimbPBR,
  createTigerBodyPBR,
  createTigerHeadPBR,
  createTigerLimbPBR,
  type PBRTextureSet,
} from './creatureTextures';

export type HitZone = 'head' | 'belly' | 'tail' | 'wing' | 'trunk';

export interface EyeRig {
  group: THREE.Group;
  pupil: THREE.Mesh;
  eyelid: THREE.Mesh;
  basePupilPos: THREE.Vector3;
  lowerEyelid?: THREE.Mesh;
}

export interface RiggedCreature {
  id: CreatureId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  eyes: EyeRig[];
  leftEar?: THREE.Object3D;
  rightEar?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  tailGroup?: THREE.Object3D;
  trunkSegments?: THREE.Group[];
  peacockFanGroup?: THREE.Group;
  fanFeathers?: THREE.Object3D[];
  limbs: THREE.Object3D[];
  mouthAnchor: THREE.Object3D;
  baseY: number;
  getMouthWorldPosition: (target?: THREE.Vector3) => THREE.Vector3;
  update: (
    dt: number,
    elapsed: number,
    state: AnimationState,
    lipSync: number,
    lookTarget: THREE.Vector3 | null,
    stateElapsed: number,
    weatherIsMonsoon?: boolean
  ) => void;
  dispose: () => void;
}

/**
 * Extensible CharacterAssetAdapter so optional custom .glb models can be plugged in later
 * without changing SceneManager or PlayStage.
 */
export interface CharacterAssetAdapter {
  createCreature(config: CreatureConfig): Promise<RiggedCreature> | RiggedCreature;
}

function registerPBR(set: PBRTextureSet, bucket: THREE.Texture[]): void {
  bucket.push(set.map, set.bumpMap, set.roughnessMap);
  if (set.alphaMap) bucket.push(set.alphaMap);
}

function tagZone(obj: THREE.Object3D, zone: HitZone): void {
  obj.userData.hitZone = zone;
  obj.traverse((child) => {
    child.userData.hitZone = zone;
  });
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Procedural Natural Wildlife 3D Creature Builder implementing CharacterAssetAdapter.
 * Crafts Planet Zoo / National Geographic-grade anatomically true Indian wildlife
 * with realistic adult proportions, sculpted musculature, layered feathers/fur,
 * deeply-set small natural eyes, and expressive Talking-Tom / Talking-Cactus voice animation.
 */
export class ProceduralCreatureAdapter implements CharacterAssetAdapter {
  public createCreature(config: CreatureConfig): RiggedCreature {
    switch (config.id) {
      case 'shera':
        return this.buildShera(config);
      case 'gaju':
        return this.buildGaju(config);
      case 'raja':
        return this.buildRaja(config);
      case 'mayur':
        return this.buildMayur(config);
      case 'mitthu':
        return this.buildMitthu(config);
      case 'chintu':
        return this.buildChintu(config);
    }
  }

  // =========================================================================
  // 1. SHERA — NATURAL INDIAN PARIAH DOG (INDog / Canis lupus familiaris)
  // =========================================================================
  private buildShera(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const coatPBR = createSheraCoatPBR();
    const limbPBR = createSheraLimbPBR();
    const creamPBR = createCreamFurPBR(111, '#EFE0C6', '#D2B48C');
    const noseBump = createNoseLeatherBump();
    registerPBR(coatPBR, textures);
    registerPBR(limbPBR, textures);
    registerPBR(creamPBR, textures);
    textures.push(noseBump);

    const coatMat = new THREE.MeshPhysicalMaterial({
      map: coatPBR.map,
      bumpMap: coatPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: coatPBR.roughnessMap,
      roughness: 0.86,
      sheen: 0.34,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#F2D5AE'),
    });

    const limbMat = new THREE.MeshPhysicalMaterial({
      map: limbPBR.map,
      bumpMap: limbPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: limbPBR.roughnessMap,
      roughness: 0.86,
      sheen: 0.32,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#F0D4AE'),
    });

    const darkCoatMat = new THREE.MeshPhysicalMaterial({
      color: '#9C5422',
      map: coatPBR.map,
      bumpMap: coatPBR.bumpMap,
      bumpScale: 0.018,
      roughness: 0.86,
      sheen: 0.28,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#D9A06C'),
    });

    const creamMat = new THREE.MeshPhysicalMaterial({
      map: creamPBR.map,
      bumpMap: creamPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: creamPBR.roughnessMap,
      roughness: 0.88,
      sheen: 0.34,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#FAF0DF'),
    });

    const noseMat = new THREE.MeshPhysicalMaterial({
      color: '#1D140F',
      bumpMap: noseBump,
      bumpScale: 0.013,
      roughness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    });

    const lipDarkMat = new THREE.MeshStandardMaterial({ color: '#1F1612', roughness: 0.62 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: '#D8A68F', roughness: 0.82 });
    const mouthInnerMat = new THREE.MeshStandardMaterial({ color: '#63202C', roughness: 0.58 });
    const tongueMat = new THREE.MeshPhysicalMaterial({
      color: '#E06476',
      roughness: 0.26,
      clearcoat: 0.76,
      clearcoatRoughness: 0.16,
    });
    const toothMat = new THREE.MeshStandardMaterial({ color: '#F6F2E8', roughness: 0.25 });

    // --- Athletic Lean Indian Pariah Torso (deep narrow ribcage -> tucked waist -> sloped croup) ---
    const torsoGeo = createOrganicTorsoGeometry({
      length: 1.24,
      zOffset: 0.02,
      rings: 32,
      radialSegs: 28,
      profileFn: (t) => {
        const chest = Math.exp(-Math.pow((t - 0.76) / 0.22, 2));
        const withers = Math.exp(-Math.pow((t - 0.74) / 0.14, 2));
        const waist = Math.exp(-Math.pow((t - 0.38) / 0.16, 2));
        const croup = Math.exp(-Math.pow((t - 0.15) / 0.18, 2));
        const rumpDrop = t < 0.22 ? (0.22 - t) * 0.24 : 0;
        return {
          width: 0.165 + chest * 0.068 + croup * 0.048 - waist * 0.024,
          topH: 0.155 + withers * 0.058 + croup * 0.038 - rumpDrop * 0.16,
          botH: 0.13 + chest * 0.145 + croup * 0.035 - waist * 0.048,
          centerY: 0.715 + withers * 0.024 - rumpDrop * 0.13,
        };
      },
      sectionFn: (t, theta, x, y, centerY) => {
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const scapula = Math.exp(-Math.pow((t - 0.74) / 0.12, 2)) * Math.max(0, cosT) * Math.abs(sinT);
        const keel = Math.exp(-Math.pow((t - 0.78) / 0.2, 2)) * Math.max(0, -cosT);
        const outX = x * (1 - keel * 0.1) + Math.sign(x || 1) * scapula * 0.022;
        const outY = y + (y > centerY ? scapula * 0.014 : 0);
        return [outX, outY];
      },
    });
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // Sleek cream brisket & lower chest keel nested cleanly into ribcage
    const chestApron = new THREE.Mesh(
      createSculptedSphereGeometry(1, 16, 14, (v, nx, ny, nz) => {
        const taper = ny < 0 ? 1 + ny * 0.34 : 1;
        v.set(nx * 0.125 * taper, ny * 0.185, nz * 0.095);
      }),
      creamMat
    );
    chestApron.position.set(0, 0.655, 0.485);
    chestApron.rotation.x = 0.28;
    bodyGroup.add(chestApron);
    tagZone(chestApron, 'belly');

    // --- Lean Muscular Canine Neck Rising Seamlessly at ~42° from Withers ---
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, 0.36),
      new THREE.Vector3(0, 0.89, 0.52),
      new THREE.Vector3(0, 1.08, 0.65),
    ]);
    const neck = new THREE.Mesh(
      createTaperedTubeGeometry(
        neckCurve,
        16,
        16,
        (t) => 0.155 - t * 0.06,
        (t) => 0.172 - t * 0.068,
        { capStart: false, capEnd: true }
      ),
      coatMat
    );
    bodyGroup.add(neck);
    tagZone(neck, 'belly');

    // Subtle pale cream throat front blending neck into chest
    const throatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.69, 0.48),
      new THREE.Vector3(0, 0.87, 0.585),
      new THREE.Vector3(0, 1.02, 0.665),
    ]);
    const throat = new THREE.Mesh(
      createTaperedTubeGeometry(throatCurve, 10, 10, (t) => 0.068 - t * 0.022, (t) => 0.052 - t * 0.016),
      creamMat
    );
    bodyGroup.add(throat);
    tagZone(throat, 'belly');

    // --- 4 Long Slender Athletic Canine Legs Grounded Cleanly at y = 0 (seamlessly tucked into torso!) ---
    const limbs: THREE.Object3D[] = [];

    // Front Legs (tucked cleanly inside shoulder ribcage -> elbow -> slender forearm -> wrist -> paw)
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.15, 0.72, 0.36);

      const frontCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.06, 0.03, -0.02), // Tucked cleanly inside ribcage (zero dome bump!)
        new THREE.Vector3(side * 0.004, -0.19, -0.066), // Angled humerus -> canine elbow
        new THREE.Vector3(0, -0.44, -0.012), // Slender forearm (radius/ulna)
        new THREE.Vector3(0, -0.59, 0.006), // Carpus (wrist)
        new THREE.Vector3(0, -0.68, 0.036), // Gently sloped pastern into paw
      ]);
      const legMesh = new THREE.Mesh(
        createTaperedTubeGeometry(
          frontCurve,
          18,
          12,
          (t) => (t < 0.35 ? 0.088 - t * 0.105 : 0.052 - (t - 0.35) * 0.028),
          (t) => (t < 0.35 ? 0.105 - t * 0.12 : 0.062 - (t - 0.35) * 0.034),
          { capStart: false, capEnd: true }
        ),
        limbMat
      );
      leg.add(legMesh);

      const paw = createSculptedPaw({
        furMat: creamMat,
        padColor: '#2A1D17',
        clawColor: '#221814',
        width: 0.112,
        length: 0.152,
        height: 0.052,
        showClaws: true,
      });
      paw.position.set(0, -0.72, 0.05);
      leg.add(paw);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // Hind Legs (muscular thigh tucked cleanly inside hip -> stifle -> backward canine hock -> paw)
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.155, 0.72, -0.36);

      const hindCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.06, 0.02, 0.01), // Tucked cleanly inside pelvis (zero dome bump!)
        new THREE.Vector3(side * 0.006, -0.17, 0.115), // Angled femur -> stifle (knee)
        new THREE.Vector3(0, -0.44, -0.135), // Prominent backward-pointing canine hock (tarsus)!
        new THREE.Vector3(0, -0.675, -0.075), // Slender vertical metatarsus down to paw
      ]);
      const legMesh = new THREE.Mesh(
        createTaperedTubeGeometry(
          hindCurve,
          18,
          12,
          (t) => (t < 0.42 ? 0.114 - t * 0.14 : 0.055 - (t - 0.42) * 0.034),
          (t) => (t < 0.42 ? 0.136 - t * 0.168 : 0.065 - (t - 0.42) * 0.042),
          { capStart: false, capEnd: true }
        ),
        limbMat
      );
      leg.add(legMesh);

      const paw = createSculptedPaw({
        furMat: creamMat,
        padColor: '#2A1D17',
        clawColor: '#221814',
        width: 0.106,
        length: 0.148,
        height: 0.05,
        showClaws: true,
      });
      paw.position.set(0, -0.72, -0.06);
      leg.add(paw);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // --- Natural Curled Indian Pariah Sickle Tail with Feathered Cream Underside ---
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.77, -0.57);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.02, 0.03, -0.19),
      new THREE.Vector3(-0.07, 0.22, -0.3),
      new THREE.Vector3(-0.09, 0.42, -0.22),
      new THREE.Vector3(-0.04, 0.48, -0.07),
    ]);
    const tailMain = new THREE.Mesh(
      createTaperedTubeGeometry(
        tailCurve,
        18,
        10,
        (t) => 0.046 + Math.sin(t * Math.PI) * 0.014 - t * 0.025,
        (t) => 0.052 + Math.sin(t * Math.PI) * 0.018 - t * 0.028
      ),
      limbMat
    );
    tailGroup.add(tailMain);

    const tailPlumeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.03, 0.08, -0.2),
      new THREE.Vector3(-0.08, 0.26, -0.26),
      new THREE.Vector3(-0.08, 0.41, -0.17),
      new THREE.Vector3(-0.03, 0.46, -0.05),
    ]);
    const tailPlume = new THREE.Mesh(
      createTaperedTubeGeometry(
        tailPlumeCurve,
        12,
        8,
        (t) => 0.026 * Math.sin(t * Math.PI * 0.88 + 0.15),
        (t) => 0.034 * Math.sin(t * Math.PI * 0.88 + 0.15)
      ),
      creamMat
    );
    tailGroup.add(tailPlume);
    bodyGroup.add(tailGroup);
    tagZone(tailGroup, 'tail');

    // --- Proportional Natural Wedge-Shaped Adult Canine Head ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.11, 0.67);
    bodyGroup.add(headGroup);

    // Sculpted wedge canine cranium with fuller forehead dome, gentle brow stop & deep orbital hollows
    const skullGeo = createSculptedSphereGeometry(0.165, 26, 22, (v, nx, ny, nz) => {
      const wedgeFront = nz > 0 ? 1 - nz * 0.22 : 1;
      let x = nx * 0.142 * wedgeFront;
      let y = ny * 0.136;
      let z = nz * 0.172;
      if (ny < 0.12 && ny > -0.45 && nz > -0.15 && nz < 0.5) {
        x *= 1.08;
      }
      // Subtle supraorbital brow ridge arching cleanly over deeply-set eyes
      if (nz > 0.3 && ny > 0.18 && ny < 0.6) {
        z += 0.022 * Math.cos(nx * 2.4);
        y += 0.012 * Math.exp(-Math.pow((Math.abs(nx) - 0.42) / 0.25, 2));
      }
      const eyeDistL = Math.hypot(nx + 0.48, ny - 0.18, nz - 0.82);
      const eyeDistR = Math.hypot(nx - 0.48, ny - 0.18, nz - 0.82);
      const minEye = Math.min(eyeDistL, eyeDistR);
      if (minEye < 0.34) {
        z -= (0.34 - minEye) * 0.065;
      }
      v.set(x, y, z);
    });
    const skull = new THREE.Mesh(skullGeo, coatMat);
    headGroup.add(skull);

    // Sleek tapered Indian Pariah upper muzzle (long clean nasal bridge!)
    const snoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.016, 0.07),
      new THREE.Vector3(0, -0.012, 0.2),
      new THREE.Vector3(0, -0.022, 0.322),
    ]);
    const upperSnout = new THREE.Mesh(
      createTaperedTubeGeometry(
        snoutCurve,
        14,
        14,
        (t) => 0.088 - t * 0.044,
        (t) => 0.072 - t * 0.034
      ),
      coatMat
    );
    headGroup.add(upperSnout);

    // Subtle flush dark canine upper lip edge tucked cleanly underneath upper snout (NOT a thick black tube!)
    [-1, 1].forEach((side) => {
      const lipCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.068, -0.048, 0.105),
        new THREE.Vector3(side * 0.05, -0.052, 0.215),
        new THREE.Vector3(side * 0.032, -0.048, 0.305),
        new THREE.Vector3(0, -0.044, 0.326),
      ]);
      const lip = new THREE.Mesh(
        createTaperedTubeGeometry(lipCurve, 10, 6, (t) => 0.0052 * (1 - t * 0.2)),
        lipDarkMat
      );
      headGroup.add(lip);
    });

    // Wet pebbled dark canine rhinarium (nose)
    const noseGroup = new THREE.Group();
    noseGroup.position.set(0, -0.009, 0.338);
    const noseGeo = createSculptedSphereGeometry(0.042, 16, 12, (v, nx, ny, nz) => {
      const cleft = Math.exp(-Math.pow(nx * 6.5, 2)) * (ny < 0 ? 0.01 : 0.003);
      const taperBot = ny < 0 ? 1 + ny * 0.38 : 1;
      v.set(nx * 0.042 * taperBot, ny * 0.032, nz * 0.03 - cleft);
    });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    noseGroup.add(nose);
    const nostrilMat = new THREE.MeshStandardMaterial({ color: '#070504', roughness: 0.4 });
    [-1, 1].forEach((side) => {
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), nostrilMat);
      nos.scale.set(0.85, 1.3, 0.55);
      nos.position.set(side * 0.016, -0.002, 0.023);
      nos.rotation.z = side * 0.35;
      noseGroup.add(nos);
    });
    headGroup.add(noseGroup);

    addWhiskers(headGroup, {
      originX: 0.046,
      originY: -0.034,
      originZ: 0.275,
      length: 0.1,
      countPerSide: 4,
      color: '#EBDAC2',
      opacity: 0.4,
    });

    // Articulated Hinged Lower Jaw + flush dark lip line + pink inner mouth + curved wet tongue + canines
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.056, 0.095);
    headGroup.add(jawGroup);

    const lowerJaw = new THREE.Mesh(
      createSculptedSphereGeometry(0.08, 16, 12, (v, nx, ny, nz) => {
        const taperFront = nz > 0 ? 1 - nz * 0.36 : 1;
        v.set(nx * 0.058 * taperFront, ny * 0.026, nz * 0.125);
      }),
      creamMat
    );
    lowerJaw.position.set(0, -0.015, 0.105);
    jawGroup.add(lowerJaw);

    const lowerLipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, 0.003, 0.035),
      new THREE.Vector3(-0.038, 0.002, 0.16),
      new THREE.Vector3(0, 0.004, 0.218),
      new THREE.Vector3(0.038, 0.002, 0.16),
      new THREE.Vector3(0.052, 0.003, 0.035),
    ]);
    const lowerLip = new THREE.Mesh(
      createTaperedTubeGeometry(lowerLipCurve, 12, 6, () => 0.0048),
      lipDarkMat
    );
    jawGroup.add(lowerLip);

    const innerMouth = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mouthInnerMat);
    innerMouth.scale.set(0.88, 0.24, 1.6);
    innerMouth.position.set(0, 0.001, 0.1);
    jawGroup.add(innerMouth);

    const tongueCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.002, 0.045),
      new THREE.Vector3(0, 0.006, 0.13),
      new THREE.Vector3(0, -0.006, 0.2),
    ]);
    const tongueMesh = new THREE.Mesh(
      createTaperedTubeGeometry(tongueCurve, 10, 8, (t) => 0.026 * (1 - t * 0.25), () => 0.0085),
      tongueMat
    );
    jawGroup.add(tongueMesh);

    [-0.024, 0.024].forEach((tx) => {
      const lowerCanine = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.019, 6), toothMat);
      lowerCanine.position.set(tx, 0.013, 0.175);
      jawGroup.add(lowerCanine);
    });

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.05, 0.32);
    headGroup.add(mouthAnchor);

    // Small, Alert Almond-Shaped Dark Amber-Brown Canine Eyes Recessed Deeply Beneath Brow Ridges!
    const leftEye = createAnatomicalEye({
      radius: 0.031,
      eyelidColor: '#AE662D',
      rimColor: '#22150E',
      outerIrisHex: '#200F05',
      midIrisHex: '#5E3010',
      innerIrisHex: '#A85F24',
      pupilRatio: 0.54,
      almondX: 1.24,
      almondY: 0.84,
      tiltZ: 0.08,
      scleraColor: '#B8ACA0',
      browFold: true,
      seed: 101,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.072, 0.036, 0.098);
    leftEye.group.rotation.y = -0.32;

    const rightEye = createAnatomicalEye({
      radius: 0.031,
      eyelidColor: '#AE662D',
      rimColor: '#22150E',
      outerIrisHex: '#200F05',
      midIrisHex: '#5E3010',
      innerIrisHex: '#A85F24',
      pupilRatio: 0.54,
      almondX: 1.24,
      almondY: 0.84,
      tiltZ: -0.08,
      scleraColor: '#B8ACA0',
      browFold: true,
      seed: 102,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.072, 0.036, 0.098);
    rightEye.group.rotation.y = 0.32;
    headGroup.add(leftEye.group, rightEye.group);

    // Tall Upright Forward-Angled Triangular Prick Ears (clean seamless base, zero floating balls!)
    const earOuterGeo = createSculptedEarGeometry({
      width: 0.076,
      height: 0.148,
      thickness: 0.022,
      concaveDepth: 0.026,
      pointed: 0.94,
    });
    const earInnerGeo = createSculptedEarGeometry({
      width: 0.048,
      height: 0.102,
      thickness: 0.01,
      concaveDepth: 0.018,
      pointed: 0.9,
    });

    const makeEar = (side: number) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.085, 0.095, -0.018);

      const outer = new THREE.Mesh(earOuterGeo, darkCoatMat);
      outer.position.set(side * 0.022, 0.105, 0.008);
      outer.rotation.set(0.16, side * 0.24, -side * 0.18);
      ear.add(outer);

      const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
      inner.position.set(side * 0.022, 0.094, 0.021);
      inner.rotation.set(0.16, side * 0.24, -side * 0.18);
      ear.add(inner);

      return ear;
    };
    const leftEar = makeEar(-1);
    const rightEar = makeEar(1);
    headGroup.add(leftEar, rightEar);
    tagZone(headGroup, 'head');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftEar,
      rightEar,
      tailGroup,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
      noseGroup,
      tongueMesh,
    });
  }

  // =========================================================================
  // 2. GAJU — NATURAL INDIAN ELEPHANT (Elephas maximus indicus)
  // =========================================================================
  private buildGaju(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const skinPBR = createElephantSkinPBR(false);
    const freckledPBR = createElephantSkinPBR(true);
    const trunkLowerPBR = createElephantTrunkPBR();
    registerPBR(skinPBR, textures);
    registerPBR(freckledPBR, textures);
    registerPBR(trunkLowerPBR, textures);

    const skinMat = new THREE.MeshStandardMaterial({
      map: skinPBR.map,
      bumpMap: skinPBR.bumpMap,
      bumpScale: 0.036,
      roughnessMap: skinPBR.roughnessMap,
      roughness: 0.92,
    });

    const freckledMat = new THREE.MeshStandardMaterial({
      map: freckledPBR.map,
      bumpMap: freckledPBR.bumpMap,
      bumpScale: 0.028,
      roughnessMap: freckledPBR.roughnessMap,
      roughness: 0.88,
    });

    const trunkLowerMat = new THREE.MeshStandardMaterial({
      map: trunkLowerPBR.map,
      bumpMap: trunkLowerPBR.bumpMap,
      bumpScale: 0.03,
      roughnessMap: trunkLowerPBR.roughnessMap,
      roughness: 0.9,
    });

    const tuskMat = new THREE.MeshPhysicalMaterial({
      color: '#EFE5CA',
      roughness: 0.28,
      clearcoat: 0.42,
      clearcoatRoughness: 0.26,
    });

    const nailMat = new THREE.MeshStandardMaterial({ color: '#BEB6A8', roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#222426', roughness: 0.94 });
    const mouthPinkMat = new THREE.MeshStandardMaterial({ color: '#B46A76', roughness: 0.66 });

    // --- Authentic Asian Elephant Compact Barrel Torso (gently arched/domed back sloping down to rump) ---
    const torsoGeo = createOrganicTorsoGeometry({
      length: 1.66,
      zOffset: -0.05,
      rings: 32,
      radialSegs: 28,
      profileFn: (t) => {
        const mid = Math.sin(t * Math.PI);
        const backArch = Math.exp(-Math.pow((t - 0.6) / 0.3, 2));
        const shoulderMass = Math.exp(-Math.pow((t - 0.78) / 0.2, 2));
        const rumpSlope = t < 0.44 ? (0.44 - t) * 0.52 : 0;
        return {
          width: 0.34 + mid * 0.24 + shoulderMass * 0.04,
          topH: 0.3 + mid * 0.17 + backArch * 0.115 - rumpSlope * 0.22,
          botH: 0.28 + mid * 0.24,
          centerY: 1.09 + backArch * 0.048 - rumpSlope * 0.15,
        };
      },
      sectionFn: (t, theta, x, y, centerY) => {
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const spineRidge = Math.pow(Math.max(0, cosT), 5) * 0.028;
        const hipBone = Math.exp(-Math.pow((t - 0.2) / 0.08, 2)) * Math.max(0, cosT * 0.6 + Math.abs(sinT) * 0.5);
        const flankDip = Math.exp(-Math.pow((t - 0.34) / 0.09, 2)) * Math.pow(Math.abs(sinT), 2);
        const outX = x * (1 - flankDip * 0.055) + Math.sign(x || 1) * hipBone * 0.022;
        const outY = y + spineRidge + (y > centerY ? hipBone * 0.015 : 0);
        return [outX, outY];
      },
    });
    const torso = new THREE.Mesh(torsoGeo, skinMat);
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // Short heavy muscular Asian elephant neck bridge
    const neck = new THREE.Mesh(
      createSculptedSphereGeometry(0.38, 18, 14, (v, nx, ny, nz) => {
        v.set(nx * 0.34, ny * 0.36, nz * 0.32);
      }),
      skinMat
    );
    neck.position.set(0, 1.32, 0.58);
    bodyGroup.add(neck);
    tagZone(neck, 'belly');

    // --- 4 Heavy Columnar Wrinkled Legs + Cushioned Feet (5 Front / 4 Rear Toenails) at y = 0 ---
    const limbs: THREE.Object3D[] = [];
    const legSpecs: { x: number; y: number; z: number; front: boolean }[] = [
      { x: -0.31, y: 0.86, z: 0.43, front: true },
      { x: 0.31, y: 0.86, z: 0.43, front: true },
      { x: -0.3, y: 0.8, z: -0.52, front: false },
      { x: 0.3, y: 0.8, z: -0.52, front: false },
    ];

    legSpecs.forEach(({ x, y, z, front }) => {
      const leg = new THREE.Group();
      leg.position.set(x, y, z);

      // Tucked smoothly inward into massive elephant barrel so zero cylindrical shoulder seam shows!
      const legCurve = front
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(-Math.sign(x) * 0.11, 0.24, -0.05),
            new THREE.Vector3(-Math.sign(x) * 0.01, -0.02, 0.01),
            new THREE.Vector3(0, -0.36, 0.02),
            new THREE.Vector3(0, -0.72, 0.0),
          ])
        : new THREE.CatmullRomCurve3([
            new THREE.Vector3(-Math.sign(x) * 0.11, 0.22, 0.05),
            new THREE.Vector3(-Math.sign(x) * 0.01, -0.05, 0.06),
            new THREE.Vector3(0, -0.34, 0.04),
            new THREE.Vector3(0, -0.66, -0.02),
          ]);
      const pillar = new THREE.Mesh(
        createTaperedTubeGeometry(
          legCurve,
          18,
          16,
          (t) => (front ? 0.215 - t * 0.045 : 0.22 - t * 0.058) + (t > 0.38 && t < 0.62 ? 0.014 : 0),
          (t) => (front ? 0.225 - t * 0.048 : 0.235 - t * 0.062) + (t > 0.38 && t < 0.62 ? 0.016 : 0),
          { capStart: false, capEnd: true, rippleAmp: 0.024, rippleFreq: 7 }
        ),
        skinMat
      );
      leg.add(pillar);

      const foot = createElephantFoot(skinMat, nailMat, front ? 0.182 : 0.172, front ? 5 : 4);
      foot.position.set(0, -y, front ? 0.0 : -0.02);
      leg.add(foot);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // --- Slender Hanging Elephant Tail with Coarse Black Tip Tuft ---
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 1.16, -0.86);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.22, -0.09),
      new THREE.Vector3(0, -0.5, -0.1),
      new THREE.Vector3(0, -0.72, -0.08),
    ]);
    const tailShaft = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 12, 8, (t) => 0.044 - t * 0.022),
      skinMat
    );
    tailGroup.add(tailShaft);

    [-0.22, -0.08, 0.08, 0.22].forEach((a) => {
      const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.22, 6), hairMat);
      bristle.position.set(Math.sin(a) * 0.026, -0.78, -0.08);
      bristle.rotation.set(Math.PI, 0, -a * 0.85);
      tailGroup.add(bristle);
    });
    bodyGroup.add(tailGroup);
    tagZone(tailGroup, 'tail');

    // --- Proportional Authentic Twin-Domed Asian Elephant Skull (NO cartoon tilak dot!) ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.44, 0.78);
    bodyGroup.add(headGroup);

    const skullGeo = createSculptedSphereGeometry(0.42, 30, 26, (v, nx, ny, nz) => {
      let x = nx * 0.345;
      let y = ny * 0.435;
      let z = nz * 0.365;

      // Authentic Asian Elephant twin parietal skull domes + distinct central valley
      if (ny > 0.22) {
        const lift = (ny - 0.22) / 0.78;
        const domePair = Math.exp(-Math.pow((Math.abs(nx) - 0.4) / 0.28, 2));
        const valley = Math.exp(-Math.pow(nx / 0.2, 2));
        y += lift * domePair * 0.13 - lift * valley * 0.042;
      }

      // Slight sunken temporal hollows behind brow ridges
      if (Math.abs(nx) > 0.48 && ny > -0.05 && ny < 0.42 && nz > -0.1 && nz < 0.42) {
        x -= Math.sign(nx) * 0.028 * Math.exp(-Math.pow((ny - 0.18) / 0.2, 2));
      }

      // Prominent wrinkled supraorbital brow ridges protecting deeply-set eyes
      if (nz > 0.25 && ny > 0.14 && ny < 0.38) {
        const brow = Math.exp(-Math.pow((Math.abs(nx) - 0.62) / 0.24, 2));
        z += brow * 0.042;
        x += Math.sign(nx || 1) * brow * 0.024;
      }

      // Heavy vertical maxillary tusk-sheaths flanking the upper trunk base
      if (ny < -0.06 && nz > 0.16) {
        const sheath = Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.22, 2));
        z += sheath * 0.085;
        y -= sheath * 0.035;
      }

      v.set(x, y, z);
    });
    const skull = new THREE.Mesh(skullGeo, skinMat);
    headGroup.add(skull);

    // Sparse coarse dark bristles on Asian elephant crown domes
    [-0.12, -0.07, 0.07, 0.12].forEach((fx, idx) => {
      const wispCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx, 0.49, -0.02),
        new THREE.Vector3(fx * 1.06, 0.54 + (idx % 2) * 0.015, 0.0),
      ]);
      const wisp = new THREE.Mesh(
        createTaperedTubeGeometry(wispCurve, 4, 5, (t) => 0.005 * (1 - t * 0.7)),
        hairMat
      );
      headGroup.add(wisp);
    });

    // --- Authentic Smaller, Flat, Triangular-Trapezoidal Asian Elephant Ears ---
    const earOuterGeo = createSculptedEarGeometry({
      width: 0.275,
      height: 0.41,
      thickness: 0.036,
      concaveDepth: 0.038,
      foldTop: 0.12,
      taperBottom: 0.85,
    });
    const earInnerGeo = createSculptedEarGeometry({
      width: 0.235,
      height: 0.355,
      thickness: 0.018,
      concaveDepth: 0.028,
      foldTop: 0.08,
      taperBottom: 0.85,
    });

    const makeEar = (side: number) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.31, 0.06, -0.08);

      const flap = new THREE.Mesh(earOuterGeo, skinMat);
      flap.position.set(side * 0.17, -0.05, -0.03);
      flap.rotation.y = side * 0.32;
      flap.rotation.z = -side * 0.08;
      ear.add(flap);

      const inner = new THREE.Mesh(earInnerGeo, freckledMat);
      inner.position.set(side * 0.17, -0.06, 0.004);
      inner.rotation.y = side * 0.32;
      inner.rotation.z = -side * 0.08;
      ear.add(inner);

      return ear;
    };
    const leftEar = makeEar(-1);
    const rightEar = makeEar(1);
    headGroup.add(leftEar, rightEar);

    // --- Small, Gentle, Clearly Visible Deeply-Set Hazel-Brown Asian Elephant Eyes + Lashes ---
    const leftEye = createAnatomicalEye({
      radius: 0.042,
      eyelidColor: '#5B6067',
      rimColor: '#35393F',
      outerIrisHex: '#180E08',
      midIrisHex: '#5A361E',
      innerIrisHex: '#9C6639',
      pupilRatio: 0.52,
      almondX: 1.22,
      almondY: 0.86,
      scleraColor: '#ADA498',
      browFold: true,
      eyelashes: true,
      seed: 201,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.278, 0.052, 0.232);
    leftEye.group.rotation.y = -0.52;

    const rightEye = createAnatomicalEye({
      radius: 0.042,
      eyelidColor: '#5B6067',
      rimColor: '#35393F',
      outerIrisHex: '#180E08',
      midIrisHex: '#5A361E',
      innerIrisHex: '#9C6639',
      pupilRatio: 0.52,
      almondX: 1.22,
      almondY: 0.86,
      scleraColor: '#ADA498',
      browFold: true,
      eyelashes: true,
      seed: 202,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.278, 0.052, 0.232);
    rightEye.group.rotation.y = 0.52;
    headGroup.add(leftEye.group, rightEye.group);

    [-1, 1].forEach((side) => {
      const underFold = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 6, 14, Math.PI), skinMat);
      underFold.position.set(side * 0.278, 0.036, 0.232);
      underFold.rotation.set(0, side * 0.52, Math.PI);
      headGroup.add(underFold);
    });

    // --- Realistic Slender Curving Aged-Ivory Tusks Emerging from Tusk Sheaths ---
    [-1, 1].forEach((side) => {
      const tuskCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.165, -0.21, 0.21),
        new THREE.Vector3(side * 0.195, -0.34, 0.37),
        new THREE.Vector3(side * 0.21, -0.38, 0.53),
        new THREE.Vector3(side * 0.2, -0.32, 0.67),
      ]);
      const tusk = new THREE.Mesh(
        createTaperedTubeGeometry(tuskCurve, 14, 12, (t) => 0.044 * (1 - t * 0.78)),
        tuskMat
      );
      headGroup.add(tusk);
    });

    // --- Articulated Pointed Asian Elephant Lower Lip / Jaw ---
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.34, 0.05);
    headGroup.add(jawGroup);
    const lowerLip = new THREE.Mesh(
      createSculptedSphereGeometry(0.14, 14, 12, (v, nx, ny, nz) => {
        const taperFront = nz > 0 ? 1 - nz * 0.44 : 1;
        v.set(nx * 0.13 * taperFront, ny * 0.062, nz * 0.185);
      }),
      skinMat
    );
    lowerLip.position.set(0, -0.032, 0.11);
    jawGroup.add(lowerLip);
    const innerMouth = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mouthPinkMat);
    innerMouth.scale.set(0.95, 0.42, 1.25);
    innerMouth.position.set(0, 0.012, 0.11);
    jawGroup.add(innerMouth);

    // --- 4-Segment Articulated Muscular S-Curved Trunk Reaching Naturally Near Ground (y ~ 0.26) ---
    const trunkSegments: THREE.Group[] = [];

    const seg1 = new THREE.Group();
    seg1.position.set(0, -0.02, 0.31);
    const seg1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.12, -0.09),
      new THREE.Vector3(0, -0.04, 0.11),
      new THREE.Vector3(0, -0.26, 0.21),
    ]);
    const seg1Mesh = new THREE.Mesh(
      createTaperedTubeGeometry(
        seg1Curve,
        16,
        16,
        (t) => 0.166 - t * 0.048,
        (t) => 0.159 - t * 0.044,
        { rippleAmp: 0.042, rippleFreq: 7, capStart: false, capEnd: false }
      ),
      skinMat
    );
    seg1.add(seg1Mesh);
    headGroup.add(seg1);
    trunkSegments.push(seg1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, -0.26, 0.21);
    const seg2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.045, -0.025),
      new THREE.Vector3(0, -0.15, 0.06),
      new THREE.Vector3(0, -0.34, 0.06),
    ]);
    const seg2Mesh = new THREE.Mesh(
      createTaperedTubeGeometry(
        seg2Curve,
        14,
        14,
        (t) => 0.115 - t * 0.026,
        (t) => 0.111 - t * 0.024,
        { rippleAmp: 0.044, rippleFreq: 8, capStart: false, capEnd: false }
      ),
      skinMat
    );
    seg2.add(seg2Mesh);
    seg1.add(seg2);
    trunkSegments.push(seg2);

    // Segment 3 continues weathered slate-grey; Segment 4 fades smoothly into pink-freckled tip!
    const seg3 = new THREE.Group();
    seg3.position.set(0, -0.34, 0.06);
    const seg3Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, -0.012),
      new THREE.Vector3(0, -0.16, -0.01),
      new THREE.Vector3(0, -0.33, 0.04),
    ]);
    const seg3Mesh = new THREE.Mesh(
      createTaperedTubeGeometry(
        seg3Curve,
        14,
        14,
        (t) => 0.088 - t * 0.022,
        (t) => 0.085 - t * 0.02,
        { rippleAmp: 0.042, rippleFreq: 7, capStart: false, capEnd: false }
      ),
      skinMat
    );
    seg3.add(seg3Mesh);
    seg2.add(seg3);
    trunkSegments.push(seg3);

    const seg4 = new THREE.Group();
    seg4.position.set(0, -0.33, 0.04);
    const seg4Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.036, -0.01),
      new THREE.Vector3(0, -0.13, 0.04),
      new THREE.Vector3(0, -0.22, 0.16),
    ]);
    const seg4Mesh = new THREE.Mesh(
      createTaperedTubeGeometry(
        seg4Curve,
        14,
        14,
        (t) => 0.065 - t * 0.019,
        (t) => 0.063 - t * 0.017,
        { rippleAmp: 0.034, rippleFreq: 6, capStart: false }
      ),
      trunkLowerMat
    );
    seg4.add(seg4Mesh);

    const fingerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.185, 0.165),
      new THREE.Vector3(0, -0.176, 0.225),
      new THREE.Vector3(0, -0.212, 0.248),
    ]);
    const trunkFinger = new THREE.Mesh(
      createTaperedTubeGeometry(fingerCurve, 8, 8, (t) => 0.026 * (1 - t * 0.62)),
      freckledMat
    );
    seg4.add(trunkFinger);

    const nostrilDarkMat = new THREE.MeshStandardMaterial({ color: '#22181A', roughness: 0.55 });
    [-0.016, 0.016].forEach((nx) => {
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), nostrilDarkMat);
      nos.position.set(nx, -0.222, 0.178);
      seg4.add(nos);
    });
    seg3.add(seg4);
    trunkSegments.push(seg4);

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.22, 0.22);
    seg4.add(mouthAnchor);

    tagZone(headGroup, 'head');
    tagZone(seg1, 'trunk');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftEar,
      rightEar,
      tailGroup,
      trunkSegments,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
    });
  }

  // =========================================================================
  // 3. RAJA — NATURAL BENGAL TIGER (Panthera tigris tigris)
  // =========================================================================
  private buildRaja(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const bodyPBR = createTigerBodyPBR();
    const limbPBR = createTigerLimbPBR();
    const headPBR = createTigerHeadPBR();
    const creamPBR = createCreamFurPBR(333, '#F8F1E4', '#E2CFAF');
    const noseBump = createNoseLeatherBump();
    registerPBR(bodyPBR, textures);
    registerPBR(limbPBR, textures);
    registerPBR(headPBR, textures);
    registerPBR(creamPBR, textures);
    textures.push(noseBump);

    const tigerMat = new THREE.MeshPhysicalMaterial({
      map: bodyPBR.map,
      bumpMap: bodyPBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: bodyPBR.roughnessMap,
      roughness: 0.85,
      sheen: 0.38,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color('#F5CFA0'),
    });

    const tigerLimbMat = new THREE.MeshPhysicalMaterial({
      map: limbPBR.map,
      bumpMap: limbPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: limbPBR.roughnessMap,
      roughness: 0.85,
      sheen: 0.36,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color('#F5D2A6'),
    });

    const tigerHeadMat = new THREE.MeshPhysicalMaterial({
      map: headPBR.map,
      bumpMap: headPBR.bumpMap,
      bumpScale: 0.018,
      roughnessMap: headPBR.roughnessMap,
      roughness: 0.85,
      sheen: 0.38,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color('#F6D5AB'),
    });

    const creamMat = new THREE.MeshPhysicalMaterial({
      map: creamPBR.map,
      bumpMap: creamPBR.bumpMap,
      bumpScale: 0.015,
      roughnessMap: creamPBR.roughnessMap,
      roughness: 0.88,
      sheen: 0.38,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color('#FCF8F0'),
    });

    const charcoalMat = new THREE.MeshStandardMaterial({
      color: '#17110E',
      bumpMap: bodyPBR.bumpMap,
      bumpScale: 0.014,
      roughness: 0.86,
    });

    const noseMat = new THREE.MeshPhysicalMaterial({
      color: '#B8544E',
      bumpMap: noseBump,
      bumpScale: 0.014,
      roughness: 0.36,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
    });

    const mouthInnerMat = new THREE.MeshStandardMaterial({ color: '#641C28', roughness: 0.58 });
    const tongueMat = new THREE.MeshPhysicalMaterial({
      color: '#E0687A',
      roughness: 0.28,
      clearcoat: 0.7,
    });
    const toothMat = new THREE.MeshStandardMaterial({ color: '#F8F4EA', roughness: 0.24 });

    // --- Powerful Sinuous Horizontal Bengal Tiger Torso (prominent withers -> supple waist -> strong haunches) ---
    const torsoGeo = createOrganicTorsoGeometry({
      length: 1.54,
      zOffset: -0.02,
      rings: 34,
      radialSegs: 28,
      profileFn: (t) => {
        const chest = Math.exp(-Math.pow((t - 0.77) / 0.22, 2));
        const withers = Math.exp(-Math.pow((t - 0.75) / 0.14, 2));
        const hip = Math.exp(-Math.pow((t - 0.17) / 0.2, 2));
        const waist = Math.exp(-Math.pow((t - 0.43) / 0.16, 2));
        return {
          width: 0.195 + chest * 0.072 + hip * 0.05 - waist * 0.025,
          topH: 0.165 + withers * 0.058 + hip * 0.04,
          botH: 0.155 + chest * 0.125 + hip * 0.052 - waist * 0.028,
          centerY: 0.695 + withers * 0.022 - (t < 0.18 ? (0.18 - t) * 0.08 : 0),
        };
      },
      sectionFn: (t, theta, x, y, centerY) => {
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // Sculpted muscular big-cat shoulder blades + slight lumbar hollow
        const scapula = Math.exp(-Math.pow((t - 0.74) / 0.12, 2)) * Math.max(0, cosT) * Math.abs(sinT);
        const outX = x + Math.sign(x || 1) * scapula * 0.03;
        const outY = y + (y > centerY ? scapula * 0.018 : 0);
        return [outX, outY];
      },
    });
    const torso = new THREE.Mesh(torsoGeo, tigerMat);
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // Sleek white throat, chest & belly underside transition
    const bellyFur = new THREE.Mesh(
      createSculptedSphereGeometry(1, 18, 14, (v, nx, ny, nz) => {
        v.set(nx * 0.185, ny * 0.135, nz * 0.56);
      }),
      creamMat
    );
    bellyFur.position.set(0, 0.525, 0.06);
    bodyGroup.add(bellyFur);
    tagZone(bellyFur, 'belly');

    // --- Thick Muscular Predatory Feline Neck Blending Seamlessly from Shoulders ---
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, 0.44),
      new THREE.Vector3(0, 0.84, 0.68),
      new THREE.Vector3(0, 0.94, 0.86),
    ]);
    const neck = new THREE.Mesh(
      createTaperedTubeGeometry(
        neckCurve,
        16,
        18,
        (t) => 0.215 - t * 0.052,
        (t) => 0.21 - t * 0.048,
        { capStart: false, capEnd: true }
      ),
      tigerMat
    );
    bodyGroup.add(neck);
    tagZone(neck, 'belly');

    const throatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.6, 0.56),
      new THREE.Vector3(0, 0.74, 0.73),
      new THREE.Vector3(0, 0.85, 0.85),
    ]);
    const throat = new THREE.Mesh(
      createTaperedTubeGeometry(throatCurve, 10, 10, (t) => 0.098 - t * 0.025, (t) => 0.068 - t * 0.016),
      creamMat
    );
    bodyGroup.add(throat);
    tagZone(throat, 'belly');

    // --- 4 Thick Muscular Striped Big-Cat Limbs Tucked Cleanly Inside Torso + Wide Paws at y = 0 ---
    const limbs: THREE.Object3D[] = [];

    // Forelimbs (tucked cleanly inside muscular chest/scapula -> elbow -> forearm -> wide white paw)
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.195, 0.72, 0.46);

      const foreCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.085, 0.01, -0.02), // Tucked cleanly inside ribcage (zero dome!)
        new THREE.Vector3(side * 0.006, -0.2, -0.065), // Powerful feline elbow
        new THREE.Vector3(0, -0.46, 0.0), // Muscular forearm
        new THREE.Vector3(0, -0.64, 0.038), // Heavy wrist & pastern
      ]);
      const limbMesh = new THREE.Mesh(
        createTaperedTubeGeometry(
          foreCurve,
          18,
          14,
          (t) => 0.118 - t * 0.042,
          (t) => 0.132 - t * 0.046,
          { capStart: false, capEnd: true }
        ),
        tigerLimbMat
      );
      leg.add(limbMesh);

      const paw = createSculptedPaw({
        furMat: creamMat,
        padColor: '#2B1B18',
        clawColor: '#E5DCCD',
        width: 0.165,
        length: 0.195,
        height: 0.068,
        showClaws: false,
      });
      paw.position.set(0, -0.72, 0.056);
      leg.add(paw);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // Hindlimbs (explosive thigh tucked cleanly inside pelvis -> stifle -> defined hock -> wide white paw)
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.2, 0.72, -0.48);

      const hindCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.085, 0.0, 0.02), // Tucked cleanly inside pelvis (zero dome!)
        new THREE.Vector3(side * 0.01, -0.19, 0.125), // Stifle (knee)
        new THREE.Vector3(0, -0.45, -0.145), // Defined feline hock
        new THREE.Vector3(0, -0.665, -0.065), // Metatarsus
      ]);
      const limbMesh = new THREE.Mesh(
        createTaperedTubeGeometry(
          hindCurve,
          18,
          14,
          (t) => (t < 0.44 ? 0.138 - t * 0.125 : 0.082 - (t - 0.44) * 0.036),
          (t) => (t < 0.44 ? 0.158 - t * 0.145 : 0.095 - (t - 0.44) * 0.042),
          { capStart: false, capEnd: true }
        ),
        tigerLimbMat
      );
      leg.add(limbMesh);

      const paw = createSculptedPaw({
        furMat: creamMat,
        padColor: '#2B1B18',
        clawColor: '#E5DCCD',
        width: 0.158,
        length: 0.19,
        height: 0.066,
        showClaws: false,
      });
      paw.position.set(0, -0.72, -0.05);
      leg.add(paw);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // --- Long Graceful Black-Ringed Bengal Tiger Tail (~1.26 long, sweeping gracefully into 3/4 silhouette!) ---
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.76, -0.75);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.07, -0.11, -0.32),
      new THREE.Vector3(-0.22, -0.22, -0.68),
      new THREE.Vector3(-0.36, -0.12, -0.98),
      new THREE.Vector3(-0.42, 0.12, -1.14),
    ]);
    const tailMesh = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 26, 12, (t) => 0.05 - t * 0.017),
      tigerMat
    );
    tailGroup.add(tailMesh);

    [0.16, 0.29, 0.42, 0.55, 0.68, 0.8, 0.91].forEach((t) => {
      const pt = tailCurve.getPointAt(t);
      const tan = tailCurve.getTangentAt(t);
      const r = 0.05 - t * 0.017;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.0085, 8, 14), charcoalMat);
      ring.position.copy(pt);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      tailGroup.add(ring);
    });
    const tailTipPt = tailCurve.getPointAt(1);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), charcoalMat);
    tailTip.position.copy(tailTipPt);
    tailGroup.add(tailTip);
    bodyGroup.add(tailGroup);
    tagZone(tailGroup, 'tail');

    // --- Broad, Powerful Sculpted Adult Bengal Tiger Head ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.95, 0.87);
    bodyGroup.add(headGroup);

    const skullGeo = createSculptedSphereGeometry(0.215, 28, 24, (v, nx, ny, nz) => {
      let x = nx * 0.205;
      let y = ny * 0.184;
      let z = nz * 0.214;
      // Broad muscular feline cheeks flaring gently along jawline
      if (ny < 0.02 && ny > -0.6 && nz > -0.25 && nz < 0.45) {
        x *= 1.1;
      }
      // Strong broad big-cat nasal bridge & prominent noble brow shelves
      if (nz > 0.25 && ny > -0.1 && ny < 0.36) {
        z += Math.exp(-Math.pow(nx * 2.6, 2)) * 0.044;
      }
      if (nz > 0.28 && ny > 0.18 && ny < 0.5) {
        z += Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.24, 2)) * 0.024;
        y += Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.24, 2)) * 0.012;
      }
      // Deeply recessed predator eye sockets
      const dL = Math.hypot(nx + 0.46, ny - 0.16, nz - 0.82);
      const dR = Math.hypot(nx - 0.46, ny - 0.16, nz - 0.82);
      const minD = Math.min(dL, dR);
      if (minD < 0.32) {
        z -= (0.32 - minD) * 0.068;
      }
      v.set(x, y, z);
    });
    const skull = new THREE.Mesh(skullGeo, tigerHeadMat);
    headGroup.add(skull);

    // Broad muscular square feline upper snout/nasal bridge (ends cleanly behind the triangular nose!)
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.028, 0.095),
      new THREE.Vector3(0, 0.01, 0.178),
      new THREE.Vector3(0, -0.008, 0.242),
    ]);
    const nasalBridge = new THREE.Mesh(
      createTaperedTubeGeometry(bridgeCurve, 10, 12, (t) => 0.092 - t * 0.034, (t) => 0.072 - t * 0.028),
      tigerHeadMat
    );
    headGroup.add(nasalBridge);

    // Sleek, flat swept-back white Bengal Tiger facial cheek ruffs hugging the jawline cleanly (NOT puffy spheres!)
    [-1, 1].forEach((side) => {
      const ruff = new THREE.Mesh(
        createSculptedSphereGeometry(1, 14, 12, (v, nx, ny, nz) => {
          const taper = nz > 0 ? 1 - nz * 0.3 : 1;
          v.set(nx * 0.056 * taper, ny * 0.088, nz * 0.118);
        }),
        creamMat
      );
      ruff.position.set(side * 0.175, -0.062, 0.018);
      ruff.rotation.set(0.14, -side * 0.42, side * 0.28);
      headGroup.add(ruff);
    });

    // Tightly integrated square feline whisker pads + follicle dots + flush black lip edges + fine whiskers
    [-1, 1].forEach((side) => {
      const pad = new THREE.Mesh(
        createSculptedSphereGeometry(0.064, 14, 12, (v, nx, ny, nz) => {
          v.set(nx * 0.058, ny * 0.044, nz * 0.072);
        }),
        creamMat
      );
      pad.position.set(side * 0.046, -0.048, 0.236);
      headGroup.add(pad);

      const lipCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.095, -0.062, 0.145),
        new THREE.Vector3(side * 0.07, -0.074, 0.242),
        new THREE.Vector3(0, -0.064, 0.292),
      ]);
      const lip = new THREE.Mesh(createTaperedTubeGeometry(lipCurve, 8, 6, () => 0.0072), charcoalMat);
      headGroup.add(lip);

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 6, 6), charcoalMat);
          dot.position.set(
            side * (0.044 + c * 0.016),
            -0.044 - r * 0.015,
            0.296 - c * 0.01
          );
          headGroup.add(dot);
        }
      }
    });

    [-0.034, 0.034].forEach((tx) => {
      const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.028, 7), toothMat);
      upperFang.rotation.x = Math.PI;
      upperFang.position.set(tx, -0.084, 0.25);
      headGroup.add(upperFang);
    });

    addWhiskers(headGroup, {
      originX: 0.068,
      originY: -0.048,
      originZ: 0.272,
      length: 0.19,
      countPerSide: 6,
      color: '#FFFDF8',
      opacity: 0.76,
    });

    // Wet Triangular Terracotta-Pink Tiger Nose with Crisp Charcoal Upper Rim
    const noseGroup = new THREE.Group();
    noseGroup.position.set(0, -0.008, 0.298);
    const noseGeo = createSculptedSphereGeometry(0.042, 16, 14, (v, nx, ny, nz) => {
      const tri = ny < 0 ? 1 + ny * 0.58 : 1 + ny * 0.22;
      const cleft = Math.exp(-Math.pow(nx * 7.5, 2)) * (ny < 0 ? 0.01 : 0.003);
      v.set(nx * 0.044 * tri, ny * 0.032, nz * 0.03 - cleft);
    });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    noseGroup.add(nose);
    const noseRim = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), charcoalMat);
    noseRim.scale.set(1.3, 0.86, 0.55);
    noseRim.position.set(0, -0.002, 0.008);
    noseGroup.add(noseRim);
    headGroup.add(noseGroup);

    // Articulated Lower Jaw + white chin + dark lip edge + pink tongue + lower canines
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.082, 0.115);
    headGroup.add(jawGroup);

    const chin = new THREE.Mesh(
      createSculptedSphereGeometry(0.082, 14, 12, (v, nx, ny, nz) => {
        v.set(nx * 0.072, ny * 0.036, nz * 0.098);
      }),
      creamMat
    );
    chin.position.set(0, -0.018, 0.092);
    jawGroup.add(chin);

    const lowerLipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0.004, 0.03),
      new THREE.Vector3(-0.054, 0.002, 0.14),
      new THREE.Vector3(0, 0.004, 0.178),
      new THREE.Vector3(0.054, 0.002, 0.14),
      new THREE.Vector3(0.07, 0.004, 0.03),
    ]);
    const lowerLip = new THREE.Mesh(createTaperedTubeGeometry(lowerLipCurve, 10, 6, () => 0.007), charcoalMat);
    jawGroup.add(lowerLip);

    const innerMouth = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mouthInnerMat);
    innerMouth.scale.set(1.0, 0.28, 1.32);
    innerMouth.position.set(0, 0.002, 0.092);
    jawGroup.add(innerMouth);

    const tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), tongueMat);
    tongueMesh.scale.set(0.9, 0.24, 1.45);
    tongueMesh.position.set(0, 0.006, 0.122);
    jawGroup.add(tongueMesh);

    [-0.03, 0.03].forEach((tx) => {
      const canine = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.025, 7), toothMat);
      canine.position.set(tx, 0.015, 0.138);
      jawGroup.add(canine);
    });

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.068, 0.288);
    headGroup.add(mouthAnchor);

    // Small, Intense Golden-Amber Almond Big-Cat Eyes Deeply Recessed Beneath Noble Brow Ridge!
    const leftEye = createAnatomicalEye({
      radius: 0.031,
      eyelidColor: '#C66318',
      rimColor: '#19110C',
      outerIrisHex: '#7A3006',
      midIrisHex: '#D88212',
      innerIrisHex: '#F7D25A',
      pupilRatio: 0.48,
      almondX: 1.24,
      almondY: 0.8,
      tiltZ: 0.12,
      scleraColor: '#BCA890',
      browFold: true,
      seed: 301,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.086, 0.048, 0.172);
    leftEye.group.rotation.y = -0.22;

    const rightEye = createAnatomicalEye({
      radius: 0.031,
      eyelidColor: '#C66318',
      rimColor: '#19110C',
      outerIrisHex: '#7A3006',
      midIrisHex: '#D88212',
      innerIrisHex: '#F7D25A',
      pupilRatio: 0.48,
      almondX: 1.24,
      almondY: 0.8,
      tiltZ: -0.12,
      scleraColor: '#BCA890',
      browFold: true,
      seed: 302,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.086, 0.048, 0.172);
    rightEye.group.rotation.y = 0.22;
    headGroup.add(leftEye.group, rightEye.group);

    // Small Rounded Black-Backed Tiger Ears with Authentic Crisp White Ocelli Spots on Back!
    const earOuterGeo = createSculptedEarGeometry({
      width: 0.068,
      height: 0.068,
      thickness: 0.026,
      concaveDepth: 0.02,
      pointed: 0.04,
    });
    const earInnerGeo = createSculptedEarGeometry({
      width: 0.044,
      height: 0.044,
      thickness: 0.01,
      concaveDepth: 0.014,
      pointed: 0.04,
    });

    const makeEar = (side: number) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.145, 0.148, -0.015);

      const outer = new THREE.Mesh(earOuterGeo, charcoalMat);
      outer.rotation.y = side * 0.24;
      outer.rotation.z = -side * 0.22;
      ear.add(outer);

      const inner = new THREE.Mesh(earInnerGeo, creamMat);
      inner.position.set(0, -0.004, 0.014);
      inner.rotation.y = side * 0.24;
      inner.rotation.z = -side * 0.22;
      ear.add(inner);

      // Authentic Bengal Tiger white flash ocelli spot on back of ear
      const ocellusSpot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), creamMat);
      ocellusSpot.scale.set(1.05, 0.92, 0.34);
      ocellusSpot.position.set(0, 0.004, -0.022);
      ear.add(ocellusSpot);

      return ear;
    };
    const leftEar = makeEar(-1);
    const rightEar = makeEar(1);
    headGroup.add(leftEar, rightEar);
    tagZone(headGroup, 'head');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftEar,
      rightEar,
      tailGroup,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
      noseGroup,
      tongueMesh,
    });
  }

  // =========================================================================
  // 4. MAYUR — NATURAL INDIAN PEACOCK (Pavo cristatus)
  // =========================================================================
  private buildMayur(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const neckPBR = createPeacockNeckPBR();
    const headPBR = createPeacockHeadPBR();
    const wingPBR = createPeacockWingPBR();
    const plumePBR = createPeacockPlumePBR();
    registerPBR(neckPBR, textures);
    registerPBR(headPBR, textures);
    registerPBR(wingPBR, textures);
    registerPBR(plumePBR, textures);

    const royalIridescentMat = new THREE.MeshPhysicalMaterial({
      map: neckPBR.map,
      bumpMap: neckPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: neckPBR.roughnessMap,
      roughness: 0.42,
      metalness: 0.28,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
      iridescence: 0.9,
      iridescenceIOR: 1.42,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 480,
      sheen: 0.56,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#22D3EE'),
    });

    const peacockHeadMat = new THREE.MeshPhysicalMaterial({
      map: headPBR.map,
      bumpMap: headPBR.bumpMap,
      bumpScale: 0.008,
      roughnessMap: headPBR.roughnessMap,
      roughness: 0.44,
      metalness: 0.18,
      clearcoat: 0.36,
      iridescence: 0.75,
      iridescenceIOR: 1.4,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 460,
    });

    const emeraldMantleMat = new THREE.MeshPhysicalMaterial({
      color: '#0B8362',
      bumpMap: neckPBR.bumpMap,
      bumpScale: 0.014,
      roughness: 0.44,
      metalness: 0.24,
      clearcoat: 0.36,
      iridescence: 0.85,
      iridescenceIOR: 1.38,
      iridescenceThicknessMinimum: 220,
      iridescenceThicknessMaximum: 520,
    });

    const wingCovertMat = new THREE.MeshPhysicalMaterial({
      map: wingPBR.map,
      bumpMap: wingPBR.bumpMap,
      bumpScale: 0.02,
      roughnessMap: wingPBR.roughnessMap,
      roughness: 0.6,
      metalness: 0.1,
      clearcoat: 0.24,
      sheen: 0.28,
      sheenColor: new THREE.Color('#DFBA84'),
      side: THREE.DoubleSide,
    });

    const primaryCinnamonMat = new THREE.MeshPhysicalMaterial({
      color: '#964920',
      roughness: 0.56,
      clearcoat: 0.22,
      side: THREE.DoubleSide,
    });

    const plumeMat = new THREE.MeshPhysicalMaterial({
      map: plumePBR.map,
      alphaMap: plumePBR.alphaMap,
      alphaTest: 0.34,
      bumpMap: plumePBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: plumePBR.roughnessMap,
      roughness: 0.42,
      metalness: 0.26,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
      iridescence: 0.88,
      iridescenceIOR: 1.44,
      iridescenceThicknessMinimum: 200,
      iridescenceThicknessMaximum: 540,
      side: THREE.DoubleSide,
    });

    const beakMat = new THREE.MeshPhysicalMaterial({
      color: '#5C544B',
      roughness: 0.28,
      clearcoat: 0.62,
    });
    const legMat = new THREE.MeshStandardMaterial({ color: '#8E806A', roughness: 0.78 });
    const clawMat = new THREE.MeshStandardMaterial({ color: '#332B24', roughness: 0.45 });
    const crestShaftMat = new THREE.MeshStandardMaterial({ color: '#D6C69C', roughness: 0.48 });

    // --- Slender Aristocratic Galliform Teardrop Body ---
    const torsoGeo = createOrganicTorsoGeometry({
      length: 0.96,
      zOffset: -0.04,
      rings: 28,
      radialSegs: 24,
      profileFn: (t) => {
        const breast = Math.exp(-Math.pow((t - 0.78) / 0.24, 2));
        const mid = Math.sin(t * Math.PI);
        return {
          width: 0.085 + mid * 0.15 + breast * 0.045,
          topH: 0.095 + mid * 0.135 + breast * 0.035,
          botH: 0.08 + mid * 0.175 + breast * 0.065,
          centerY: 0.85 + t * 0.16,
        };
      },
    });
    const torso = new THREE.Mesh(torsoGeo, royalIridescentMat);
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // Flush iridescent emerald-bronze dorsal back mantle hugging torso contour cleanly
    const mantle = new THREE.Mesh(
      createSculptedSphereGeometry(1, 16, 12, (v, nx, ny, nz) => {
        v.set(nx * 0.185, ny * 0.052, nz * 0.32);
      }),
      emeraldMantleMat
    );
    mantle.position.set(0, 1.035, -0.08);
    mantle.rotation.x = 0.22;
    bodyGroup.add(mantle);
    tagZone(mantle, 'belly');

    // --- Long, Slender, Graceful S-Curved Royal-Sapphire Neck ---
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.96, 0.25),
      new THREE.Vector3(0, 1.18, 0.36),
      new THREE.Vector3(0, 1.44, 0.29),
      new THREE.Vector3(0, 1.65, 0.315),
    ]);
    const neck = new THREE.Mesh(
      createTaperedTubeGeometry(
        neckCurve,
        22,
        18,
        (t) => 0.118 - t * 0.068,
        (t) => 0.128 - t * 0.074
      ),
      royalIridescentMat
    );
    bodyGroup.add(neck);
    tagZone(neck, 'belly');

    // --- Long Slender Scaly Avian Legs (backward intertarsal bend + male leg spur) at y = 0 ---
    const limbs: THREE.Object3D[] = [];
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.115, 0.72, 0.02);

      const thigh = new THREE.Mesh(
        createSculptedSphereGeometry(0.085, 12, 10, (v, nx, ny, nz) => {
          v.set(nx * 0.065, ny * 0.115, nz * 0.08);
        }),
        royalIridescentMat
      );
      thigh.position.set(0, -0.03, 0);
      leg.add(thigh);

      const shinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.09, -0.01),
        new THREE.Vector3(0, -0.35, -0.072),
        new THREE.Vector3(0, -0.695, 0.005),
      ]);
      const shin = new THREE.Mesh(
        createTaperedTubeGeometry(shinCurve, 12, 10, (t) => 0.025 - t * 0.007),
        legMat
      );
      leg.add(shin);

      const spur = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.046, 6), clawMat);
      spur.position.set(0, -0.52, -0.055);
      spur.rotation.x = -Math.PI * 0.64;
      leg.add(spur);

      const foot = createPeacockFoot(legMat, clawMat);
      foot.position.set(0, -0.72, 0.005);
      leg.add(foot);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // --- Neatly Folded Layered Wings (Barred Black-and-Buff Coverts + Cinnamon Primaries) ---
    const makeWing = (side: number) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.2, 0.96, 0.02);

      const covertGeo = createSculptedSphereGeometry(1, 18, 14, (v, nx, ny, nz) => {
        const taperBack = nz < 0 ? 1 + nz * 0.45 : 1;
        v.set(nx * 0.062, ny * 0.165 * taperBack, nz * 0.35);
      });
      const covert = new THREE.Mesh(covertGeo, wingCovertMat);
      covert.position.set(side * 0.015, -0.035, -0.11);
      covert.rotation.set(-0.14, side * 0.12, 0);
      wing.add(covert);

      const primaryGeo = createArchedFeatherGeometry(0.075, 0.34, 0.04, 0.012, 4, 8);
      for (let f = 0; f < 5; f++) {
        const feather = new THREE.Mesh(primaryGeo, primaryCinnamonMat);
        feather.position.set(side * (0.026 - f * 0.006), -0.06 - f * 0.026, -0.18 - f * 0.044);
        feather.rotation.set(-Math.PI * 0.45 - f * 0.035, side * 0.12, side * (0.06 + f * 0.04));
        wing.add(feather);
      }

      tagZone(wing, 'wing');
      return wing;
    };
    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    bodyGroup.add(leftWing, rightWing);

    // --- Proportional Sleek Slender Avian Head + White Bare Face Patches + 11-Plume Kalgi Crest ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0.32);
    bodyGroup.add(headGroup);

    const skullGeo = createSculptedSphereGeometry(0.11, 24, 20, (v, nx, ny, nz) => {
      const taperFront = nz > 0.15 ? 1 - (nz - 0.15) * 0.38 : 1;
      v.set(nx * 0.074 * taperFront, ny * 0.078, nz * 0.116);
    });
    const skull = new THREE.Mesh(skullGeo, peacockHeadMat);
    headGroup.add(skull);

    const crestGroup = new THREE.Group();
    crestGroup.position.set(0, 0.072, -0.018);
    const crestCount = 11;
    for (let idx = 0; idx < crestCount; idx++) {
      const u = idx / (crestCount - 1);
      const ang = (u - 0.5) * 0.96;
      const centerLift = 1 - Math.abs(u - 0.5) * 1.45;
      const len = 0.145 + centerLift * 0.048;
      const zTilt = (idx % 2 === 0 ? -0.06 : 0.06) - 0.14;

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.003, len, 5), crestShaftMat);
      stem.position.set(Math.sin(ang) * len * 0.5, Math.cos(ang) * len * 0.5, zTilt * 0.45);
      stem.rotation.set(zTilt, 0, -ang);
      crestGroup.add(stem);

      const fanTip = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), royalIridescentMat);
      fanTip.scale.set(0.78, 1.2, 0.32);
      fanTip.position.set(Math.sin(ang) * len, Math.cos(ang) * len, zTilt * 0.9);
      fanTip.rotation.z = -ang;
      crestGroup.add(fanTip);
    }
    headGroup.add(crestGroup);

    const upperBeakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, 0.088),
      new THREE.Vector3(0, 0.005, 0.16),
      new THREE.Vector3(0, -0.018, 0.228),
    ]);
    const upperBeak = new THREE.Mesh(
      createTaperedTubeGeometry(
        upperBeakCurve,
        10,
        10,
        (t) => 0.032 * (1 - t * 0.86),
        (t) => 0.027 * (1 - t * 0.84)
      ),
      beakMat
    );
    headGroup.add(upperBeak);

    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.012, 0.088);
    headGroup.add(jawGroup);
    const lowerBeakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.006, 0.062),
      new THREE.Vector3(0, -0.011, 0.118),
    ]);
    const lowerBeak = new THREE.Mesh(
      createTaperedTubeGeometry(
        lowerBeakCurve,
        8,
        8,
        (t) => 0.025 * (1 - t * 0.86),
        (t) => 0.016 * (1 - t * 0.84)
      ),
      beakMat
    );
    jawGroup.add(lowerBeak);

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.012, 0.22);
    headGroup.add(mouthAnchor);

    const leftEye = createAnatomicalEye({
      radius: 0.023,
      eyelidColor: '#073578',
      rimColor: '#051E46',
      outerIrisHex: '#120B07',
      midIrisHex: '#2E1A0E',
      innerIrisHex: '#5A361D',
      pupilRatio: 0.68,
      scleraColor: '#2B221D',
      seed: 401,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.056, 0.014, 0.038);
    leftEye.group.rotation.y = -0.66;

    const rightEye = createAnatomicalEye({
      radius: 0.023,
      eyelidColor: '#073578',
      rimColor: '#051E46',
      outerIrisHex: '#120B07',
      midIrisHex: '#2E1A0E',
      innerIrisHex: '#5A361D',
      pupilRatio: 0.68,
      scleraColor: '#2B221D',
      seed: 402,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.056, 0.014, 0.038);
    rightEye.group.rotation.y = 0.66;
    headGroup.add(leftEye.group, rightEye.group);
    tagZone(headGroup, 'head');

    // --- 2-Tier 21-Plume Natural Peacock Train (trails downward-back at idle -> fans 190° display wheel!) ---
    const peacockFanGroup = new THREE.Group();
    peacockFanGroup.position.set(0, 0.89, -0.37);
    bodyGroup.add(peacockFanGroup);

    // Sleek low-profile emerald covert cushion blending smoothly into rump
    const fanBaseRuff = new THREE.Mesh(
      createSculptedSphereGeometry(0.14, 14, 12, (v, nx, ny, nz) => {
        v.set(nx * 0.16, ny * 0.08, nz * 0.09);
      }),
      emeraldMantleMat
    );
    fanBaseRuff.position.set(0, 0.0, 0.04);
    peacockFanGroup.add(fanBaseRuff);

    const fanFeathers: THREE.Object3D[] = [];

    // Outer Grand Tier: 13 long sweeping arched ocellus plumes spanning 190° (1.06 * PI)
    const outerCount = 13;
    for (let i = 0; i < outerCount; i++) {
      const t = i / (outerCount - 1);
      const spreadAngle = (t - 0.5) * Math.PI * 1.06; // Full 190° majestic display wheel!
      const archFactor = 1 - Math.abs(t - 0.5) * 1.15;
      const length = 1.44 + archFactor * 0.54;
      const width = 0.36 + archFactor * 0.08;

      const pivot = new THREE.Group();
      const plumeGeo = createArchedFeatherGeometry(width, length, 0.22, 0.038, 6, 14);
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.z = -0.04 - Math.abs(t - 0.5) * 0.09;
      pivot.add(plume);

      pivot.userData.targetAngle = spreadAngle;
      pivot.userData.tier = 'outer';
      pivot.rotation.z = spreadAngle * 0.07;
      peacockFanGroup.add(pivot);
      fanFeathers.push(pivot);
    }

    // Inner Staggered Tier: 8 lush mid-length ocellus plumes nestled forward for rich layered depth
    const innerCount = 8;
    for (let i = 0; i < innerCount; i++) {
      const t = (i + 0.5) / innerCount;
      const spreadAngle = (t - 0.5) * Math.PI * 0.94;
      const archFactor = 1 - Math.abs(t - 0.5) * 1.1;
      const length = 1.04 + archFactor * 0.34;
      const width = 0.34 + archFactor * 0.06;

      const pivot = new THREE.Group();
      const plumeGeo = createArchedFeatherGeometry(width, length, 0.14, 0.032, 6, 12);
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.z = 0.045 - Math.abs(t - 0.5) * 0.05;
      pivot.add(plume);

      pivot.userData.targetAngle = spreadAngle;
      pivot.userData.tier = 'inner';
      pivot.rotation.z = spreadAngle * 0.07;
      peacockFanGroup.add(pivot);
      fanFeathers.push(pivot);
    }
    tagZone(peacockFanGroup, 'tail');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftWing,
      rightWing,
      tailGroup: peacockFanGroup,
      peacockFanGroup,
      fanFeathers,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
      crestGroup,
    });
  }

  // =========================================================================
  // 5. MITTHU — NATURAL ROSE-RINGED PARAKEET (Psittacula krameri)
  // =========================================================================
  private buildMitthu(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const bodyPBR = createParakeetPlumagePBR('body');
    const headPBR = createParakeetHeadPBR();
    const wingPBR = createParakeetPlumagePBR('wing');
    registerPBR(bodyPBR, textures);
    registerPBR(headPBR, textures);
    registerPBR(wingPBR, textures);

    const emeraldMat = new THREE.MeshPhysicalMaterial({
      map: bodyPBR.map,
      bumpMap: bodyPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: bodyPBR.roughnessMap,
      roughness: 0.64,
      sheen: 0.36,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color('#C8EB82'),
    });

    const headPlumageMat = new THREE.MeshPhysicalMaterial({
      map: headPBR.map,
      bumpMap: headPBR.bumpMap,
      bumpScale: 0.012,
      roughnessMap: headPBR.roughnessMap,
      roughness: 0.62,
      sheen: 0.36,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color('#D4F09A'),
    });

    const wingMat = new THREE.MeshPhysicalMaterial({
      map: wingPBR.map,
      bumpMap: wingPBR.bumpMap,
      bumpScale: 0.016,
      roughnessMap: wingPBR.roughnessMap,
      roughness: 0.6,
      sheen: 0.32,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color('#A8E068'),
      side: THREE.DoubleSide,
    });

    const primaryOliveMat = new THREE.MeshPhysicalMaterial({
      color: '#1C5B26',
      roughness: 0.56,
      sheen: 0.24,
      sheenColor: new THREE.Color('#2E9954'),
      side: THREE.DoubleSide,
    });

    const tailTurqMat = new THREE.MeshPhysicalMaterial({
      color: '#1A8FB8',
      bumpMap: wingPBR.bumpMap,
      bumpScale: 0.01,
      roughness: 0.46,
      clearcoat: 0.32,
      sheen: 0.42,
      sheenColor: new THREE.Color('#67E0F2'),
      side: THREE.DoubleSide,
    });

    const beakCrimsonMat = new THREE.MeshPhysicalMaterial({
      color: '#CE192E',
      roughness: 0.18,
      clearcoat: 0.94,
      clearcoatRoughness: 0.08,
    });

    const lowerBeakMat = new THREE.MeshPhysicalMaterial({
      color: '#181618',
      roughness: 0.28,
      clearcoat: 0.68,
    });

    const cereMat = new THREE.MeshStandardMaterial({ color: '#E4CCB0', roughness: 0.68 });
    const nostrilMat = new THREE.MeshStandardMaterial({ color: '#2E231D', roughness: 0.5 });
    const footMat = new THREE.MeshStandardMaterial({ color: '#86837A', roughness: 0.76 });
    const clawMat = new THREE.MeshStandardMaterial({ color: '#292624', roughness: 0.45 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: '#DE7082', roughness: 0.4 });

    // --- Sleek Aerodynamic ~38° Forward-Leaning Rose-Ringed Parakeet Body ---
    const torsoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.24, -0.175),
      new THREE.Vector3(0, 1.4, -0.025),
      new THREE.Vector3(0, 1.56, 0.115),
      new THREE.Vector3(0, 1.7, 0.168),
    ]);
    const torso = new THREE.Mesh(
      createTaperedTubeGeometry(
        torsoCurve,
        20,
        18,
        (t) => 0.058 + Math.sin(t * Math.PI * 0.92) * 0.088,
        (t) => 0.064 + Math.sin(t * Math.PI * 0.92) * 0.098
      ),
      emeraldMat
    );
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // --- Authentic Scaly Grey Zygodactyl Feet Gripping Mango Branch at (0, 1.088, 0.035), r = 0.098 ---
    const limbs: THREE.Object3D[] = [];
    [-1, 1].forEach((side) => {
      const footGroup = new THREE.Group();
      footGroup.position.set(side * 0.086, 1.186, 0.035);

      const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), emeraldMat);
      thigh.scale.set(0.82, 1.35, 0.88);
      thigh.position.set(0, 0.095, -0.015);
      footGroup.add(thigh);

      const foot = createZygodactylFoot(footMat, clawMat, 0.098);
      footGroup.add(foot);

      bodyGroup.add(footGroup);
      tagZone(footGroup, 'belly');
      limbs.push(footGroup);
    });

    // --- Sleek Layered Folded Wings (Emerald Coverts + Pointed Dark Olive Primaries Crossing Lower Back) ---
    const makeWing = (side: number) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.132, 1.54, 0.055);

      const covertGeo = createSculptedSphereGeometry(1, 16, 14, (v, nx, ny, nz) => {
        const taperBot = ny < 0 ? 1 + ny * 0.42 : 1;
        v.set(nx * 0.046, ny * 0.21, nz * 0.145 * taperBot);
      });
      const covert = new THREE.Mesh(covertGeo, wingMat);
      covert.position.set(side * 0.012, -0.105, -0.065);
      covert.rotation.set(0.58, -side * 0.14, side * 0.08);
      wing.add(covert);

      const primaryGeo = createArchedFeatherGeometry(0.062, 0.38, 0.045, 0.01, 4, 8);
      for (let f = 0; f < 5; f++) {
        const feather = new THREE.Mesh(primaryGeo, f >= 2 ? primaryOliveMat : wingMat);
        feather.position.set(side * (0.022 - f * 0.008), -0.11 - f * 0.028, -0.075 - f * 0.024);
        feather.rotation.set(Math.PI + 0.62 - f * 0.03, side * 0.14, -side * (0.08 + f * 0.04));
        wing.add(feather);
      }

      tagZone(wing, 'wing');
      return wing;
    };
    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    bodyGroup.add(leftWing, rightWing);

    // --- Long Slender Graduated Emerald-to-Turquoise Tail (~0.84 long — Iconic Real Tota Silhouette!) ---
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 1.24, -0.185);

    const makeTailFeather = (width: number, length: number, mat: THREE.Material) => {
      const g = createArchedFeatherGeometry(width, length, 0.065, 0.01, 4, 12);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const v = THREE.MathUtils.clamp(pos.getY(i) / length, 0, 1);
        const taper = 1 - Math.pow(v, 1.5) * 0.82;
        pos.setX(i, pos.getX(i) * taper);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      return new THREE.Mesh(g, mat);
    };

    [-0.014, 0.014].forEach((tx, idx) => {
      const streamer = makeTailFeather(0.052, 0.86 - idx * 0.025, tailTurqMat);
      streamer.position.set(tx, 0.015, -0.008 * idx);
      streamer.rotation.set(Math.PI + 0.34, 0, tx * 1.4);
      tailGroup.add(streamer);
    });
    [-1, 1].forEach((side) => {
      const midF = makeTailFeather(0.048, 0.58, wingMat);
      midF.position.set(side * 0.032, 0.022, 0.008);
      midF.rotation.set(Math.PI + 0.36, 0, side * 0.08);
      tailGroup.add(midF);

      const outerF = makeTailFeather(0.042, 0.38, emeraldMat);
      outerF.position.set(side * 0.05, 0.03, 0.016);
      outerF.rotation.set(Math.PI + 0.38, 0, side * 0.14);
      tailGroup.add(outerF);
    });
    bodyGroup.add(tailGroup);
    tagZone(tailGroup, 'tail');

    // --- Proportional Sleek Parakeet Head with Flush Painted Black Chin Bib, Rose Collar & Turquoise Nape! ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.765, 0.182);
    bodyGroup.add(headGroup);

    const skullGeo = createSculptedSphereGeometry(0.128, 28, 24, (v, nx, ny, nz) => {
      const taperFront = nz > 0.2 ? 1 - (nz - 0.2) * 0.16 : 1;
      const flatCrown = ny > 0.45 ? 1 - (ny - 0.45) * 0.15 : 1;
      // Gently extend lower throat so painted rose-pink collar & black bib flow cleanly into neck!
      const neckFlow = ny < -0.35 ? 1 + (-ny - 0.35) * 0.22 : 1;
      v.set(nx * 0.106 * taperFront, ny * 0.122 * flatCrown * neckFlow, nz * 0.136);
    });
    const skull = new THREE.Mesh(skullGeo, headPlumageMat);
    headGroup.add(skull);

    // Pale waxy cere + paired nostrils directly above hooked beak base
    const cere = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), cereMat);
    cere.scale.set(1.1, 0.46, 0.7);
    cere.position.set(0, 0.032, 0.125);
    headGroup.add(cere);
    [-0.015, 0.015].forEach((nx) => {
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), nostrilMat);
      nos.position.set(nx, 0.034, 0.146);
      headGroup.add(nos);
    });

    // Glossy bright crimson deeply-hooked upper maxilla
    const beakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.022, 0.11),
      new THREE.Vector3(0, 0.018, 0.18),
      new THREE.Vector3(0, -0.01, 0.224),
      new THREE.Vector3(0, -0.07, 0.21),
    ]);
    const upperBeak = new THREE.Mesh(
      createTaperedTubeGeometry(
        beakCurve,
        16,
        14,
        (t) => 0.046 * Math.pow(1 - t * 0.9, 0.8),
        (t) => 0.054 * Math.pow(1 - t * 0.9, 0.8)
      ),
      beakCrimsonMat
    );
    headGroup.add(upperBeak);

    // Articulated jet-black lower mandible + fleshy pink parrot tongue
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.034, 0.104);
    headGroup.add(jawGroup);

    const lowerBeakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.015, 0.048),
      new THREE.Vector3(0, -0.006, 0.088),
    ]);
    const lowerBeak = new THREE.Mesh(
      createTaperedTubeGeometry(
        lowerBeakCurve,
        10,
        10,
        (t) => 0.036 * (1 - t * 0.68),
        (t) => 0.028 * (1 - t * 0.68)
      ),
      lowerBeakMat
    );
    jawGroup.add(lowerBeak);

    const tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), tongueMat);
    tongueMesh.scale.set(0.85, 0.5, 1.3);
    tongueMesh.position.set(0, 0.006, 0.044);
    jawGroup.add(tongueMesh);

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.028, 0.222);
    headGroup.add(mouthAnchor);

    // Small Sharp Authentic Rose-Ringed Parakeet Eyes Recessed Cleanly Flush Inside Sleek Cheeks!
    const leftEye = createAnatomicalEye({
      radius: 0.024,
      eyelidColor: '#48B638',
      eyeRingColor: '#E8683C',
      outerIrisHex: '#C2B784',
      midIrisHex: '#E8DFAA',
      innerIrisHex: '#FFFCE2',
      pupilRatio: 0.56,
      scleraColor: '#E5DCA8',
      seed: 501,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.073, 0.022, 0.056);
    leftEye.group.rotation.y = -0.52;

    const rightEye = createAnatomicalEye({
      radius: 0.024,
      eyelidColor: '#48B638',
      eyeRingColor: '#E8683C',
      outerIrisHex: '#C2B784',
      midIrisHex: '#E8DFAA',
      innerIrisHex: '#FFFCE2',
      pupilRatio: 0.56,
      scleraColor: '#E5DCA8',
      seed: 502,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.073, 0.022, 0.056);
    rightEye.group.rotation.y = 0.52;
    headGroup.add(leftEye.group, rightEye.group);
    tagZone(headGroup, 'head');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftWing,
      rightWing,
      tailGroup,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
      tongueMesh,
    });
  }

  // =========================================================================
  // 6. CHINTU — NATURAL INDIAN RHESUS MACAQUE (Macaca mulatta)
  // =========================================================================
  private buildChintu(config: CreatureConfig): RiggedCreature {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const textures: THREE.Texture[] = [];

    const furPBR = createMonkeyFurPBR('back');
    const rumpPBR = createMonkeyFurPBR('rump');
    const bellyPBR = createCreamFurPBR(622, '#D7CEBE', '#B8AD9B');
    const skinPBR = createPrimateSkinPBR();
    registerPBR(furPBR, textures);
    registerPBR(rumpPBR, textures);
    registerPBR(bellyPBR, textures);
    registerPBR(skinPBR, textures);

    const furMat = new THREE.MeshPhysicalMaterial({
      map: furPBR.map,
      bumpMap: furPBR.bumpMap,
      bumpScale: 0.022,
      roughnessMap: furPBR.roughnessMap,
      roughness: 0.88,
      sheen: 0.32,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#D8C29C'),
    });

    const rumpFurMat = new THREE.MeshPhysicalMaterial({
      map: rumpPBR.map,
      bumpMap: rumpPBR.bumpMap,
      bumpScale: 0.022,
      roughnessMap: rumpPBR.roughnessMap,
      roughness: 0.88,
      sheen: 0.34,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#E0AA76'),
    });

    const bellyMat = new THREE.MeshPhysicalMaterial({
      map: bellyPBR.map,
      bumpMap: bellyPBR.bumpMap,
      bumpScale: 0.014,
      roughnessMap: bellyPBR.roughnessMap,
      roughness: 0.88,
      sheen: 0.28,
      sheenColor: new THREE.Color('#ECE6DA'),
    });

    const skinMat = new THREE.MeshPhysicalMaterial({
      map: skinPBR.map,
      bumpMap: skinPBR.bumpMap,
      bumpScale: 0.012,
      roughnessMap: skinPBR.roughnessMap,
      roughness: 0.72,
      sheen: 0.16,
      sheenColor: new THREE.Color('#E8BEB0'),
    });

    const innerEarMat = new THREE.MeshStandardMaterial({ color: '#CC927C', roughness: 0.78 });
    const nostrilMat = new THREE.MeshStandardMaterial({ color: '#4E2C1E', roughness: 0.56 });
    const lipLineMat = new THREE.MeshStandardMaterial({ color: '#8A5A4A', roughness: 0.66 });
    const mouthInnerMat = new THREE.MeshStandardMaterial({ color: '#6E2230', roughness: 0.6 });
    const tongueMat = new THREE.MeshPhysicalMaterial({ color: '#DD687A', roughness: 0.3, clearcoat: 0.55 });
    const toothMat = new THREE.MeshStandardMaterial({ color: '#F6F1E6', roughness: 0.28 });

    // --- Natural Perched / Crouched Semi-Quadrupedal Primate Torso (leaning forward ~35°) ---
    const torsoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, -0.24), // Low agile russet hips/rump
      new THREE.Vector3(0, 0.6, -0.08), // Slender athletic macaque waist
      new THREE.Vector3(0, 0.78, 0.07), // Sculpted olive-brown ribcage
      new THREE.Vector3(0, 0.91, 0.16), // Forward-poised shoulders
    ]);
    const torso = new THREE.Mesh(
      createTaperedTubeGeometry(
        torsoCurve,
        22,
        20,
        (t) => {
          const chest = Math.exp(-Math.pow((t - 0.76) / 0.25, 2));
          const hip = Math.exp(-Math.pow((t - 0.12) / 0.22, 2));
          return 0.118 + chest * 0.058 + hip * 0.036;
        },
        (t) => {
          const chest = Math.exp(-Math.pow((t - 0.76) / 0.25, 2));
          const hip = Math.exp(-Math.pow((t - 0.12) / 0.22, 2));
          return 0.108 + chest * 0.052 + hip * 0.038;
        }
      ),
      furMat
    );
    bodyGroup.add(torso);
    tagZone(torso, 'belly');

    // Authentic warm russet-reddish-ochre Rhesus Macaque hindquarters saddle
    const rumpSaddle = new THREE.Mesh(
      createSculptedSphereGeometry(1, 16, 14, (v, nx, ny, nz) => {
        v.set(nx * 0.162, ny * 0.145, nz * 0.175);
      }),
      rumpFurMat
    );
    rumpSaddle.position.set(0, 0.48, -0.21);
    rumpSaddle.rotation.x = 0.45;
    bodyGroup.add(rumpSaddle);
    tagZone(rumpSaddle, 'belly');

    // Soft light grey-buff chest & belly fur
    const belly = new THREE.Mesh(
      createSculptedSphereGeometry(1, 16, 14, (v, nx, ny, nz) => {
        v.set(nx * 0.125, ny * 0.24, nz * 0.095);
      }),
      bellyMat
    );
    belly.position.set(0, 0.66, 0.07);
    belly.rotation.x = 0.62;
    bodyGroup.add(belly);
    tagZone(belly, 'belly');

    // --- Limbs: 2 Nimble Forward-Poised Arms + 2 Bent Perched Hind Legs at y = 0 ---
    const limbs: THREE.Object3D[] = [];

    // Left & Right Agile Macaque Arms tucked cleanly into upper shoulders (zero robot shoulder pads!)
    [-1, 1].forEach((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.145, 0.85, 0.13);

      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.05, 0.01, -0.015), // Tucked cleanly inside upper ribcage
        new THREE.Vector3(side * 0.058, -0.26, -0.045), // Agile bent primate elbow
        new THREE.Vector3(side * 0.024, -0.47, 0.185), // Slender forearm poised forward
      ]);
      const armMesh = new THREE.Mesh(
        createTaperedTubeGeometry(armCurve, 16, 12, (t) => 0.056 - t * 0.02, undefined, {
          capStart: false,
          capEnd: true,
        }),
        furMat
      );
      arm.add(armMesh);

      const hand = createPrimateHandOrFoot(skinMat, side, false);
      hand.position.set(side * 0.024, -0.475, 0.185);
      hand.rotation.set(-0.35, -side * 0.25, 0);
      arm.add(hand);

      bodyGroup.add(arm);
      tagZone(arm, 'belly');
      limbs.push(arm);
    });

    // Left & Right Bent Muscular Russet-Thighed Hind Legs Grounded Cleanly at y = 0 (limbs[2], limbs[3])
    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.132, 0.45, -0.22);

      const thighCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.04, 0.03, 0.0),
        new THREE.Vector3(side * 0.025, -0.05, 0.14),
        new THREE.Vector3(side * 0.028, -0.14, 0.245),
      ]);
      const thighMesh = new THREE.Mesh(
        createTaperedTubeGeometry(thighCurve, 12, 12, (t) => 0.088 - t * 0.028, (t) => 0.095 - t * 0.03, {
          capStart: false,
          capEnd: true,
        }),
        rumpFurMat
      );
      leg.add(thighMesh);

      const shinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.028, -0.135, 0.242),
        new THREE.Vector3(side * 0.018, -0.28, 0.155),
        new THREE.Vector3(side * 0.01, -0.415, 0.075),
      ]);
      const shinMesh = new THREE.Mesh(
        createTaperedTubeGeometry(shinCurve, 12, 10, (t) => 0.056 - t * 0.02),
        furMat
      );
      leg.add(shinMesh);

      const foot = createPrimateHandOrFoot(skinMat, side, true);
      foot.position.set(side * 0.01, -0.45, 0.075);
      foot.rotation.y = side * 0.14;
      leg.add(foot);

      bodyGroup.add(leg);
      tagZone(leg, 'belly');
      limbs.push(leg);
    });

    // --- Natural Medium-Long Furred Rhesus Macaque Tail Curving Gracefully Behind (visible in 3/4 view!) ---
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.45, -0.34);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.06, -0.02, -0.24),
      new THREE.Vector3(-0.18, 0.1, -0.46),
      new THREE.Vector3(-0.28, 0.34, -0.54),
      new THREE.Vector3(-0.22, 0.5, -0.44),
    ]);
    const tailMesh = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 24, 10, (t) => 0.036 - t * 0.013),
      furMat
    );
    tailGroup.add(tailMesh);
    bodyGroup.add(tailGroup);
    tagZone(tailGroup, 'tail');

    // --- Realistic Rhesus Macaque Head (Prognathous Muzzle, Clean Furry Brow Ridge & Close-Set Amber Eyes) ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.99, 0.24);
    bodyGroup.add(headGroup);

    const skullGeo = createSculptedSphereGeometry(0.155, 24, 20, (v, nx, ny, nz) => {
      let x = nx * 0.144;
      let y = ny * 0.138;
      let z = nz * 0.168;
      // Clean furry macaque supraorbital brow ridge arching cleanly ABOVE face mask
      if (nz > 0.28 && ny > 0.28 && ny < 0.56) {
        z += 0.026 * Math.cos(nx * 1.9);
        y += 0.01;
      }
      if (ny > 0.55 && nz < 0.2) {
        y -= 0.012 * (0.2 - nz);
      }
      v.set(x, y, z);
    });
    const skull = new THREE.Mesh(skullGeo, furMat);
    headGroup.add(skull);

    // Subtle close-fitting macaque jawline cheek fur blending smoothly into skull (NO earmuff balls!)
    [-1, 1].forEach((side) => {
      const cheekHair = new THREE.Mesh(
        createSculptedSphereGeometry(1, 12, 10, (v, nx, ny, nz) => {
          v.set(nx * 0.034, ny * 0.064, nz * 0.062);
        }),
        furMat
      );
      cheekHair.position.set(side * 0.118, -0.024, 0.042);
      cheekHair.rotation.set(0.06, -side * 0.34, side * 0.14);
      headGroup.add(cheekHair);
    });

    // Bare Pale Pinkish-Tan Primate Upper Face Mask (clean brow transition, zero brown triangle clipping!)
    const upperFace = new THREE.Mesh(
      createSculptedSphereGeometry(1, 20, 18, (v, nx, ny, nz) => {
        let z = nz * 0.068;
        if (nz > 0.2) {
          const dL = Math.hypot(nx + 0.42, ny - 0.06);
          const dR = Math.hypot(nx - 0.42, ny - 0.06);
          const minD = Math.min(dL, dR);
          if (minD < 0.32) {
            z -= (0.32 - minD) * 0.038;
          }
        }
        v.set(nx * 0.112, ny * 0.084, z);
      }),
      skinMat
    );
    upperFace.position.set(0, 0.024, 0.122);
    headGroup.add(upperFace);

    // Authentic Slight Forward-Projecting Macaque Muzzle (prognathism)
    const muzzle = new THREE.Mesh(
      createSculptedSphereGeometry(1, 18, 14, (v, nx, ny, nz) => {
        const taperFront = nz > 0 ? 1 - nz * 0.24 : 1;
        v.set(nx * 0.09 * taperFront, ny * 0.064, nz * 0.116);
      }),
      skinMat
    );
    muzzle.position.set(0, -0.036, 0.155);
    headGroup.add(muzzle);

    // Slender Old-World Catarrhine Nose Bridge + Crisp Closely-Spaced Downward Nostrils
    const noseBridge = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), skinMat);
    noseBridge.scale.set(0.74, 1.05, 1.12);
    noseBridge.position.set(0, -0.004, 0.228);
    headGroup.add(noseBridge);
    [-0.012, 0.012].forEach((nx) => {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), nostrilMat);
      nostril.scale.set(0.72, 1.32, 0.58);
      nostril.position.set(nx, -0.015, 0.262);
      nostril.rotation.z = nx > 0 ? 0.34 : -0.34;
      headGroup.add(nostril);
    });

    // Subtle upper lip contour line
    const upperLip = new THREE.Mesh(
      createTaperedTubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.062, -0.062, 0.178),
          new THREE.Vector3(0, -0.064, 0.258),
          new THREE.Vector3(0.062, -0.062, 0.178),
        ]),
        10,
        6,
        () => 0.0055
      ),
      lipLineMat
    );
    headGroup.add(upperLip);

    // Expressive Articulated Macaque Lower Jaw + Pink Tongue + Tiny Teeth
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.064, 0.118);
    headGroup.add(jawGroup);

    const lowerJaw = new THREE.Mesh(
      createSculptedSphereGeometry(0.072, 14, 12, (v, nx, ny, nz) => {
        const taperFront = nz > 0 ? 1 - nz * 0.24 : 1;
        v.set(nx * 0.068 * taperFront, ny * 0.032, nz * 0.092);
      }),
      skinMat
    );
    lowerJaw.position.set(0, -0.018, 0.068);
    jawGroup.add(lowerJaw);

    const innerMouth = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mouthInnerMat);
    innerMouth.scale.set(0.95, 0.28, 1.25);
    innerMouth.position.set(0, 0.002, 0.072);
    jawGroup.add(innerMouth);

    const tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), tongueMat);
    tongueMesh.scale.set(0.88, 0.26, 1.35);
    tongueMesh.position.set(0, 0.006, 0.095);
    jawGroup.add(tongueMesh);

    [-0.022, 0.022].forEach((tx) => {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.014, 6), toothMat);
      tooth.position.set(tx, 0.012, 0.112);
      jawGroup.add(tooth);
    });

    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.056, 0.248);
    headGroup.add(mouthAnchor);

    // Realistic Compact Bare Pinkish-Tan Macaque Ears
    const earOuterGeo = createSculptedEarGeometry({
      width: 0.052,
      height: 0.064,
      thickness: 0.018,
      concaveDepth: 0.018,
      pointed: 0.0,
    });
    const earInnerGeo = createSculptedEarGeometry({
      width: 0.036,
      height: 0.046,
      thickness: 0.009,
      concaveDepth: 0.012,
      pointed: 0.0,
    });

    const makeEar = (side: number) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.144, 0.018, -0.015);

      const outer = new THREE.Mesh(earOuterGeo, skinMat);
      outer.rotation.y = side * 0.26;
      ear.add(outer);

      const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
      inner.position.set(0, -0.002, 0.009);
      inner.rotation.y = side * 0.26;
      ear.add(inner);

      return ear;
    };
    const leftEar = makeEar(-1);
    const rightEar = makeEar(1);
    headGroup.add(leftEar, rightEar);

    // Small, Close-Set, Expressive Amber-Brown Macaque Eyes Deeply Set Under Furry Brow Ridge!
    const leftEye = createAnatomicalEye({
      radius: 0.025,
      eyelidColor: '#C9957C',
      rimColor: '#563424',
      outerIrisHex: '#201006',
      midIrisHex: '#6E3B16',
      innerIrisHex: '#BC7C30',
      pupilRatio: 0.52,
      almondX: 1.14,
      almondY: 0.84,
      scleraColor: '#BAA898',
      browFold: true,
      seed: 601,
      texturesOut: textures,
    });
    leftEye.group.position.set(-0.045, 0.034, 0.16);
    leftEye.group.rotation.y = -0.1;

    const rightEye = createAnatomicalEye({
      radius: 0.025,
      eyelidColor: '#C9957C',
      rimColor: '#563424',
      outerIrisHex: '#201006',
      midIrisHex: '#6E3B16',
      innerIrisHex: '#BC7C30',
      pupilRatio: 0.52,
      almondX: 1.14,
      almondY: 0.84,
      scleraColor: '#BAA898',
      browFold: true,
      seed: 602,
      texturesOut: textures,
    });
    rightEye.group.position.set(0.045, 0.034, 0.16);
    rightEye.group.rotation.y = 0.1;
    headGroup.add(leftEye.group, rightEye.group);
    tagZone(headGroup, 'head');

    enableShadows(root);
    return this.createRigController({
      id: config.id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes: [leftEye, rightEye],
      leftEar,
      rightEar,
      tailGroup,
      limbs,
      mouthAnchor,
      baseY: 0,
      textures,
      tongueMesh,
    });
  }

  // =========================================================================
  // SHARED EXPRESSIVE ANIMATION STATE MACHINE + TALKING-TOM / TALKING-CACTUS GROOVE
  // =========================================================================
  private createRigController(params: {
    id: CreatureId;
    root: THREE.Group;
    bodyGroup: THREE.Group;
    headGroup: THREE.Group;
    jawGroup: THREE.Group;
    eyes: EyeRig[];
    leftEar?: THREE.Object3D;
    rightEar?: THREE.Object3D;
    leftWing?: THREE.Object3D;
    rightWing?: THREE.Object3D;
    tailGroup?: THREE.Object3D;
    trunkSegments?: THREE.Group[];
    peacockFanGroup?: THREE.Group;
    fanFeathers?: THREE.Object3D[];
    limbs: THREE.Object3D[];
    mouthAnchor: THREE.Object3D;
    baseY: number;
    textures: THREE.Texture[];
    noseGroup?: THREE.Object3D;
    crestGroup?: THREE.Object3D;
    tongueMesh?: THREE.Object3D;
  }): RiggedCreature {
    const {
      id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes,
      leftEar,
      rightEar,
      leftWing,
      rightWing,
      tailGroup,
      trunkSegments,
      peacockFanGroup,
      fanFeathers,
      limbs,
      mouthAnchor,
      baseY,
      textures,
      noseGroup,
      crestGroup,
      tongueMesh,
    } = params;

    const baseHeadPos = headGroup.position.clone();
    const baseBodyPos = bodyGroup.position.clone();
    const baseNosePos = noseGroup ? noseGroup.position.clone() : null;
    const baseTongueY = tongueMesh ? tongueMesh.position.y : 0;
    const tmpWorld = new THREE.Vector3();
    const tmpLocal = new THREE.Vector3();

    let nextBlinkAt = 2.0 + Math.random() * 1.6;
    let blinkAmount = 0;
    let happySquint = 0;
    // Natural peacock starts with folded trailing train in idle, fanning out during dance/trick/monsoon/talk
    let fanOpenFactor = 0.0;
    let nextEarTwitchAt = 3.2;
    let earTwitchSide = 1;
    let prevState: AnimationState = 'idle';
    let talkPhase = 0;

    const getMouthWorldPosition = (target = new THREE.Vector3()): THREE.Vector3 => {
      mouthAnchor.updateWorldMatrix(true, false);
      return mouthAnchor.getWorldPosition(target);
    };

    const update = (
      dt: number,
      elapsed: number,
      state: AnimationState,
      lipSync: number,
      lookTarget: THREE.Vector3 | null,
      stateElapsed: number,
      weatherIsMonsoon = false
    ) => {
      const clampedDt = Math.min(dt, 0.05);
      const lerpFactor = Math.min(1, clampedDt * 9.0);
      const fastLerp = Math.min(1, clampedDt * 15.0);
      const lip = THREE.MathUtils.clamp(lipSync, 0, 1);

      // Advance organic Talking-Cactus / Talking-Tom speech-rhythm phase dynamically with syllables
      if (state === 'talk') {
        talkPhase += clampedDt * (4.6 + lip * 10.5);
      } else {
        talkPhase += clampedDt * 2.4;
      }

      if (prevState === 'trick' && state !== 'trick') {
        bodyGroup.rotation.x = normalizeAngle(bodyGroup.rotation.x);
        bodyGroup.rotation.y = normalizeAngle(bodyGroup.rotation.y);
      }
      prevState = state;

      // --- 1. Natural Ribcage Breathing (grounded cleanly, restrained organic volume) ---
      const breathSpeed = state === 'sleep' ? 1.3 : state === 'dance' ? 5.6 : state === 'listen' ? 2.6 : 1.95;
      const breathAmp = state === 'sleep' ? 0.022 : state === 'listen' ? 0.016 : 0.012;
      const breath = Math.sin(elapsed * breathSpeed) * breathAmp;
      bodyGroup.scale.set(1 + breath * 0.7, 1 + breath * 0.45, 1 + breath * 0.5);

      // Periodic organic micro ear-twitch (alive wildlife detail)
      let microTwitchL = 0;
      let microTwitchR = 0;
      if (state !== 'sleep' && elapsed >= nextEarTwitchAt) {
        const twitchPhase = elapsed - nextEarTwitchAt;
        if (twitchPhase < 0.22) {
          const pulse = Math.sin((twitchPhase / 0.22) * Math.PI) * 0.2;
          if (earTwitchSide < 0) microTwitchL = pulse;
          else microTwitchR = pulse;
        } else {
          nextEarTwitchAt = elapsed + 2.8 + Math.random() * 4.2;
          earTwitchSide = Math.random() > 0.5 ? 1 : -1;
        }
      }

      // Neutral grounded posture targets
      let bodyY = baseBodyPos.y;
      let bodyZ = baseBodyPos.z;
      let bodyRotX = 0;
      let bodyRotY = 0;
      let bodyRotZ = 0;

      let headRotX = Math.sin(elapsed * 0.95) * 0.028 - breath * 0.5;
      let headRotY = Math.sin(elapsed * 0.62) * 0.068;
      let headRotZ = Math.sin(elapsed * 0.78) * 0.022;
      let headPosY = baseHeadPos.y + breath * 0.1;
      let headPosZ = baseHeadPos.z;

      let jawOpen = 0;
      let earWiggle = Math.sin(elapsed * 1.9) * 0.032;
      let earCupListen = 0;
      let tailWagSpeed = 2.6;
      let tailWagAmp = 0.14;
      let wingFlap = 0;
      let targetFan = weatherIsMonsoon ? 0.96 : 0.0;
      let targetSquint = 0;

      // --- 2. State-Specific Choreography (All 10 AnimationStates) ---
      switch (state) {
        case 'idle': {
          // Grounded firmly at baseBodyPos.y = 0 (no floating paws/feet!)
          break;
        }
        case 'listen': {
          // Talking-Tom attentive listening: lean forward, perk/cup ears, ~11° curious head tilt!
          bodyZ = baseBodyPos.z + 0.12;
          bodyRotX = 0.068;
          headPosZ = baseHeadPos.z + 0.02;
          headRotZ = 0.19 + Math.sin(elapsed * 2.2) * 0.035;
          headRotX = -0.065;
          earWiggle = 0.26 + Math.sin(elapsed * 7.5) * 0.055;
          earCupListen = 1.0;
          tailWagSpeed = 5.0;
          tailWagAmp = 0.22;
          targetFan = weatherIsMonsoon ? 0.92 : 0.08;
          break;
        }
        case 'talk': {
          // Talking-Tom + Dancing Talking Cactus groove synced directly to lipSync syllable peaks!
          const shapedLip = Math.pow(lip, 0.72);
          const jawScale = id === 'mitthu' || id === 'mayur' ? 0.52 : id === 'gaju' ? 0.46 : 0.62;
          jawOpen = 0.05 + shapedLip * jawScale;

          const sway = Math.sin(talkPhase);
          const beat = Math.abs(Math.sin(talkPhase));
          const groove = 0.35 + shapedLip * 0.85;

          // Lively Talking-Cactus torso rhythm sway + playful syllable bounce
          bodyRotZ = sway * (0.048 + shapedLip * 0.088);
          bodyRotY = Math.sin(talkPhase * 0.5) * (0.065 + shapedLip * 0.11);
          bodyRotX = -shapedLip * 0.045;
          bodyY = baseBodyPos.y + (id === 'mitthu' ? beat * 0.028 * groove : beat * (0.02 + shapedLip * 0.052));

          // Crisp expressive syllable head-bob + counter-tilt
          headRotX = -shapedLip * 0.19 + Math.sin(talkPhase * 2.0) * (0.045 + shapedLip * 0.07);
          headRotZ = -sway * (0.09 + shapedLip * 0.14);
          headRotY = Math.sin(talkPhase * 0.5 + 0.4) * (0.07 + shapedLip * 0.1);

          earWiggle = shapedLip * 0.28 + Math.sin(talkPhase * 2.0) * 0.08;
          tailWagSpeed = 7.6 + shapedLip * 4.0;
          tailWagAmp = 0.28 + shapedLip * 0.26;
          wingFlap = 0.16 + shapedLip * 0.44;
          targetFan = weatherIsMonsoon ? 0.96 : 0.58 + shapedLip * 0.28;
          break;
        }
        case 'eat': {
          const chew = Math.abs(Math.sin(elapsed * 12.5));
          jawOpen = chew * 0.48;
          headRotX = 0.18 + Math.sin(elapsed * 12.5) * 0.12;
          bodyY = baseBodyPos.y + (id === 'mitthu' ? 0.015 : Math.abs(Math.sin(elapsed * 6.2)) * 0.032);
          tailWagSpeed = 9.8;
          tailWagAmp = 0.42;
          earWiggle = Math.sin(elapsed * 9.5) * 0.12;
          targetSquint = 0.36;
          break;
        }
        case 'pet': {
          headRotZ = Math.sin(elapsed * 4.2) * 0.18;
          headRotX = -0.14;
          bodyRotZ = Math.sin(elapsed * 4.2) * 0.045;
          tailWagSpeed = 11.2;
          tailWagAmp = 0.48;
          targetFan = 0.76;
          targetSquint = 0.85;
          break;
        }
        case 'tickle': {
          const gig = Math.sin(elapsed * 19);
          bodyRotZ = gig * 0.13;
          bodyY = baseBodyPos.y + Math.abs(gig) * (id === 'mitthu' ? 0.04 : 0.11);
          headRotZ = -gig * 0.18;
          jawOpen = 0.24 + Math.abs(gig) * 0.26;
          tailWagSpeed = 13.5;
          tailWagAmp = 0.54;
          wingFlap = 0.48 + Math.abs(gig) * 0.42;
          targetSquint = 0.72;
          break;
        }
        case 'vocalize': {
          const pulse = Math.abs(Math.sin(stateElapsed * 7.2));
          jawOpen = 0.34 + pulse * 0.44;
          headRotX = -0.24 - pulse * 0.14;
          bodyRotX = -0.075;
          bodyY = baseBodyPos.y + (id === 'mitthu' ? 0.025 : pulse * 0.068);
          earWiggle = 0.24;
          tailWagSpeed = 8.6;
          tailWagAmp = 0.38;
          wingFlap = 0.42 + pulse * 0.36;
          targetFan = 1.0;
          break;
        }
        case 'dance': {
          const beat = elapsed * 6.4;
          bodyY = baseBodyPos.y + Math.abs(Math.sin(beat)) * (id === 'mitthu' ? 0.06 : 0.18);
          bodyRotZ = Math.sin(beat * 0.5) * 0.14;
          bodyRotY = Math.sin(beat * 0.5) * 0.28;
          headRotZ = -Math.sin(beat * 0.5) * 0.16;
          headRotY = Math.sin(beat) * 0.14;
          jawOpen = 0.12 + Math.abs(Math.sin(beat)) * 0.18;
          tailWagSpeed = 10.5;
          tailWagAmp = 0.48;
          wingFlap = 0.44 + Math.abs(Math.sin(beat)) * 0.52;
          targetFan = 1.0;
          targetSquint = 0.3;
          break;
        }
        case 'trick': {
          if (id === 'shera') {
            const t = stateElapsed;
            if (t < 1.1) {
              bodyRotX = 0.26;
              bodyZ = Math.sin(t * 6) * 0.28;
              tailWagSpeed = 15;
              tailWagAmp = 0.64;
            } else {
              bodyRotY = (t - 1.1) * Math.PI * 3.2;
              bodyY = baseBodyPos.y + Math.abs(Math.sin(t * 9)) * 0.26;
              jawOpen = 0.36;
              tailWagSpeed = 15;
            }
          } else if (id === 'gaju') {
            const t = stateElapsed;
            if (t < 0.8) {
              bodyRotX = 0.18;
              headRotX = 0.24;
            } else {
              bodyRotX = -0.12;
              headRotX = -0.32;
              bodyY = baseBodyPos.y + Math.abs(Math.sin(t * 7)) * 0.11;
              earWiggle = 0.52 + Math.sin(t * 14) * 0.26;
              jawOpen = 0.32;
            }
          } else if (id === 'raja') {
            const t = stateElapsed;
            if (t < 0.9) {
              bodyY = baseBodyPos.y - 0.13;
              bodyRotX = 0.18;
              bodyRotZ = Math.sin(t * 21) * 0.09;
              tailWagSpeed = 13.5;
            } else if (t < 1.9) {
              const leapT = (t - 0.9) / 1.0;
              bodyY = baseBodyPos.y + Math.sin(leapT * Math.PI) * 0.88;
              bodyZ = Math.sin(leapT * Math.PI) * 0.68;
              bodyRotX = -0.3 + leapT * 0.48;
              jawOpen = 0.46;
            } else {
              bodyY = baseBodyPos.y + Math.abs(Math.sin(t * 8)) * 0.1;
              tailWagSpeed = 11.5;
            }
          } else if (id === 'mayur') {
            targetFan = 1.0;
            bodyRotY = Math.sin(stateElapsed * 2.2) * 0.72;
            bodyY = baseBodyPos.y + Math.abs(Math.sin(stateElapsed * 5.4)) * 0.1;
            headRotZ = Math.sin(stateElapsed * 4.8) * 0.14;
            wingFlap = 0.38 + Math.sin(stateElapsed * 10) * 0.2;
          } else if (id === 'mitthu') {
            const t = stateElapsed;
            const loopAngle = t * 2.5;
            bodyY = baseBodyPos.y + Math.sin(Math.min(1, t / 2.6) * Math.PI) * 1.1;
            bodyZ = Math.sin(loopAngle) * 0.82;
            bodyGroup.position.x = THREE.MathUtils.lerp(
              bodyGroup.position.x,
              Math.sin(loopAngle * 0.5) * 1.08,
              lerpFactor
            );
            bodyRotY = loopAngle;
            wingFlap = 1.0;
            jawOpen = 0.26 + Math.abs(Math.sin(t * 10)) * 0.24;
          } else if (id === 'chintu') {
            const t = stateElapsed;
            if (t < 1.3) {
              bodyGroup.position.x = THREE.MathUtils.lerp(
                bodyGroup.position.x,
                Math.sin(t * 4.5) * 1.05,
                lerpFactor
              );
              bodyY = baseBodyPos.y + 0.52 + Math.cos(t * 4.5) * 0.22;
              bodyRotZ = -Math.sin(t * 4.5) * 0.36;
            } else {
              const flipT = Math.min(1, (t - 1.3) / 1.1);
              bodyGroup.position.x = THREE.MathUtils.lerp(bodyGroup.position.x, 0, lerpFactor);
              bodyY = baseBodyPos.y + Math.sin(flipT * Math.PI) * 1.16;
              bodyRotX = -flipT * Math.PI * 2;
              jawOpen = 0.34;
            }
          }
          break;
        }
        case 'sleep': {
          bodyY = baseBodyPos.y - (id === 'mitthu' ? 0.022 : 0.1);
          headRotX = 0.28;
          headRotZ = 0.14;
          tailWagSpeed = 0.7;
          tailWagAmp = 0.03;
          targetFan = 0.0;
          break;
        }
      }

      if (!(state === 'trick' && (id === 'mitthu' || id === 'chintu'))) {
        bodyGroup.position.x = THREE.MathUtils.lerp(bodyGroup.position.x, baseBodyPos.x, lerpFactor);
      }

      // --- 3. Smooth Natural Eye Tracking & Head Look ---
      if (lookTarget && state !== 'sleep' && state !== 'trick') {
        headGroup.getWorldPosition(tmpWorld);
        tmpLocal.copy(lookTarget).sub(tmpWorld);
        const lookYaw = THREE.MathUtils.clamp(Math.atan2(tmpLocal.x, Math.max(1.2, tmpLocal.z)), -0.44, 0.44);
        const lookPitch = THREE.MathUtils.clamp(-Math.atan2(tmpLocal.y, Math.max(1.5, tmpLocal.z)), -0.24, 0.24);
        const focusGain = state === 'listen' ? 0.68 : 0.52;
        headRotY += lookYaw * focusGain;
        headRotX += lookPitch * (focusGain * 0.65);

        eyes.forEach((eye) => {
          eye.pupil.position.copy(eye.basePupilPos);
          eye.pupil.rotation.y = THREE.MathUtils.lerp(eye.pupil.rotation.y, lookYaw * 0.36, lerpFactor);
          eye.pupil.rotation.x = THREE.MathUtils.lerp(eye.pupil.rotation.x, lookPitch * 0.28, lerpFactor);
        });
      } else {
        eyes.forEach((eye) => {
          eye.pupil.position.copy(eye.basePupilPos);
          eye.pupil.rotation.x = THREE.MathUtils.lerp(eye.pupil.rotation.x, 0, lerpFactor);
          eye.pupil.rotation.y = THREE.MathUtils.lerp(eye.pupil.rotation.y, 0, lerpFactor);
        });
      }

      // --- 4. Natural Blinking & Expressive Squint ---
      if (state === 'sleep') {
        blinkAmount = THREE.MathUtils.lerp(blinkAmount, 1.0, clampedDt * 5);
      } else if (state === 'pet') {
        blinkAmount = THREE.MathUtils.lerp(blinkAmount, 0.56, clampedDt * 7);
      } else {
        if (elapsed >= nextBlinkAt) {
          blinkAmount = 1.0;
          if (elapsed >= nextBlinkAt + 0.13) {
            nextBlinkAt = elapsed + 2.5 + Math.random() * 3.0;
          }
        } else {
          blinkAmount = THREE.MathUtils.lerp(blinkAmount, 0, clampedDt * 18);
        }
      }
      happySquint = THREE.MathUtils.lerp(happySquint, targetSquint, clampedDt * 7);

      const openLidAngle = state === 'listen' ? -Math.PI * 0.44 : -Math.PI * 0.4;
      eyes.forEach((eye) => {
        eye.eyelid.rotation.x = THREE.MathUtils.lerp(openLidAngle, 0.08, blinkAmount);
        if (eye.lowerEyelid) {
          eye.lowerEyelid.rotation.x = THREE.MathUtils.lerp(Math.PI + 0.36, Math.PI - 0.16, happySquint);
        }
      });

      // --- 5. Smooth Body, Head, Crisp Jaw/Tongue, Nose Sniff & Crest Bob Interpolation ---
      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, bodyY, lerpFactor);
      bodyGroup.position.z = THREE.MathUtils.lerp(bodyGroup.position.z, bodyZ, lerpFactor);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, bodyRotX, lerpFactor);
      bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, bodyRotY, lerpFactor);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, bodyRotZ, lerpFactor);

      headGroup.position.y = THREE.MathUtils.lerp(headGroup.position.y, headPosY, lerpFactor);
      headGroup.position.z = THREE.MathUtils.lerp(headGroup.position.z, headPosZ, lerpFactor);
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, headRotX, lerpFactor);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, headRotY, lerpFactor);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, headRotZ, lerpFactor);

      // Extra-crisp jaw lip-sync response so speech looks unmistakable!
      jawGroup.rotation.x = THREE.MathUtils.lerp(jawGroup.rotation.x, jawOpen, Math.min(1, clampedDt * 28));
      if (tongueMesh) {
        const tongueLift = state === 'talk' ? Math.sin(talkPhase * 2.2) * 0.004 * lip + jawOpen * 0.008 : 0;
        tongueMesh.position.y = THREE.MathUtils.lerp(tongueMesh.position.y, baseTongueY + tongueLift, fastLerp);
      }

      if (noseGroup && baseNosePos && state !== 'sleep') {
        const sniff =
          state === 'listen' || state === 'eat'
            ? Math.sin(elapsed * 14) * 0.005
            : Math.max(0, Math.sin(elapsed * 3.1)) * Math.sin(elapsed * 12) * 0.0025;
        noseGroup.position.y = baseNosePos.y + sniff;
      }

      if (crestGroup) {
        const crestBob =
          Math.sin(elapsed * 4.2 - 0.5) * 0.055 +
          (state === 'talk' ? Math.sin(talkPhase * 2.0) * (0.06 + lip * 0.14) : 0) +
          Math.abs(headRotX) * 0.25;
        crestGroup.rotation.x = THREE.MathUtils.lerp(crestGroup.rotation.x, crestBob, lerpFactor);
      }

      // --- 6. Smoothly Lerped Ears, Wings, Tail, 4-Segment Trunk & Limbs ---
      if (leftEar && rightEar) {
        if (id === 'gaju') {
          const flap = Math.sin(elapsed * 2.1) * 0.12 + earWiggle * 0.56 + (state === 'talk' ? Math.sin(talkPhase) * lip * 0.24 : 0);
          const listenFlare = earCupListen * 0.34;
          leftEar.rotation.y = THREE.MathUtils.lerp(
            leftEar.rotation.y,
            -0.14 - flap + listenFlare - microTwitchL * 0.5,
            lerpFactor
          );
          rightEar.rotation.y = THREE.MathUtils.lerp(
            rightEar.rotation.y,
            0.14 + flap - listenFlare + microTwitchR * 0.5,
            lerpFactor
          );
        } else {
          const cupForward = earCupListen * 0.18;
          leftEar.rotation.z = THREE.MathUtils.lerp(leftEar.rotation.z, earWiggle + microTwitchL, fastLerp);
          rightEar.rotation.z = THREE.MathUtils.lerp(rightEar.rotation.z, -earWiggle - microTwitchR, fastLerp);
          leftEar.rotation.x = THREE.MathUtils.lerp(leftEar.rotation.x, cupForward, lerpFactor);
          rightEar.rotation.x = THREE.MathUtils.lerp(rightEar.rotation.x, cupForward, lerpFactor);
        }
      }

      if (leftWing && rightWing) {
        const activeFlap =
          wingFlap > 0.05
            ? Math.abs(Math.sin(state === 'talk' ? talkPhase * 1.8 : elapsed * 21)) * (0.28 + wingFlap * 0.56)
            : Math.abs(Math.sin(elapsed * 2.0)) * 0.025;
        leftWing.rotation.z = THREE.MathUtils.lerp(leftWing.rotation.z, activeFlap, fastLerp);
        rightWing.rotation.z = THREE.MathUtils.lerp(rightWing.rotation.z, -activeFlap, fastLerp);
      }

      if (tailGroup && !peacockFanGroup) {
        const targetTailY = Math.sin(elapsed * tailWagSpeed) * tailWagAmp;
        const targetTailX =
          Math.sin(elapsed * (tailWagSpeed * 0.5) + 0.8) * (tailWagAmp * 0.24) +
          (id === 'mitthu' && state === 'talk' ? lip * 0.22 * Math.sin(talkPhase * 2) : 0);
        tailGroup.rotation.y = THREE.MathUtils.lerp(tailGroup.rotation.y, targetTailY, fastLerp);
        tailGroup.rotation.x = THREE.MathUtils.lerp(tailGroup.rotation.x, targetTailX, lerpFactor);
      }

      // Elephant Articulated 4-Segment Muscular Trunk Physics
      if (trunkSegments && trunkSegments.length >= 3) {
        const targets = [
          Math.sin(elapsed * 1.8) * 0.08,
          Math.sin(elapsed * 1.8 - 0.55) * 0.11,
          Math.sin(elapsed * 1.8 - 1.1) * 0.14,
          Math.sin(elapsed * 1.8 - 1.65) * 0.16,
        ];
        let swayY = Math.sin(elapsed * 1.25) * 0.12;

        if (state === 'vocalize' || (state === 'trick' && stateElapsed >= 0.8)) {
          targets[0] = -0.82;
          targets[1] = -0.52;
          targets[2] = -0.44;
          targets[3] = -0.36;
          swayY = Math.sin(elapsed * 8.0) * 0.14;
        } else if (state === 'trick' && stateElapsed < 0.8) {
          targets[0] = 0.36;
          targets[1] = 0.24;
          targets[2] = 0.22;
          targets[3] = 0.18;
        } else if (state === 'listen') {
          targets[0] = -0.18;
          targets[1] = 0.08;
          targets[2] = -0.12;
          targets[3] = -0.18;
          swayY = Math.sin(elapsed * 2.2) * 0.08;
        } else if (state === 'eat') {
          targets[0] = -0.38 + Math.sin(elapsed * 9.0) * 0.2;
          targets[1] = 0.44;
          targets[2] = 0.42;
          targets[3] = 0.32;
        } else if (state === 'talk') {
          targets[0] = -0.22 - lip * 0.42;
          targets[1] = -0.1 - lip * 0.26;
          targets[2] = -0.08 - lip * 0.22 + Math.sin(talkPhase * 2) * 0.12;
          targets[3] = -0.12 - lip * 0.2;
          swayY = Math.sin(talkPhase) * (0.16 + lip * 0.28);
        } else if (state === 'dance') {
          targets[0] = -0.3 + Math.sin(elapsed * 6.4) * 0.28;
          targets[1] = -0.14 + Math.sin(elapsed * 6.4 - 0.5) * 0.22;
          targets[2] = -0.1 + Math.sin(elapsed * 6.4 - 1.0) * 0.24;
          targets[3] = -0.14 + Math.sin(elapsed * 6.4 - 1.5) * 0.26;
          swayY = Math.sin(elapsed * 3.2) * 0.38;
        } else if (state === 'sleep') {
          targets[0] = 0.14;
          targets[1] = 0.12;
          targets[2] = 0.1;
          targets[3] = 0.08;
          swayY = 0;
        }

        trunkSegments[0].rotation.y = THREE.MathUtils.lerp(trunkSegments[0].rotation.y, swayY, lerpFactor);
        for (let i = 0; i < trunkSegments.length; i++) {
          trunkSegments[i].rotation.x = THREE.MathUtils.lerp(
            trunkSegments[i].rotation.x,
            targets[Math.min(i, targets.length - 1)],
            lerpFactor
          );
        }
      }

      // Peacock Multi-Tiered 21-Plume Natural Trailing Cascade <-> Majestic 190° Display Wheel
      if (peacockFanGroup && fanFeathers) {
        fanOpenFactor = THREE.MathUtils.lerp(fanOpenFactor, targetFan, clampedDt * 3.4);
        // Folded idle: sweeps smoothly backward & downward (x = -1.82); Display: rises upright to -0.05!
        peacockFanGroup.rotation.x = THREE.MathUtils.lerp(-1.82, -0.05, fanOpenFactor);
        peacockFanGroup.scale.setScalar(0.84 + fanOpenFactor * 0.18);
        const shimmer =
          state === 'dance' || state === 'trick' || state === 'vocalize'
            ? Math.sin(elapsed * 15) * 0.032
            : state === 'talk'
              ? Math.sin(talkPhase * 2) * (0.015 + lip * 0.025)
              : Math.sin(elapsed * 1.9) * 0.01;
        peacockFanGroup.rotation.z = shimmer;

        fanFeathers.forEach((pivot, i) => {
          const fullAngle = (pivot.userData.targetAngle as number) || 0;
          const microRustle = fanOpenFactor > 0.55 ? Math.sin(elapsed * 12 + i * 0.7) * 0.014 : 0;
          pivot.rotation.z = fullAngle * (0.065 + fanOpenFactor * 0.935) + microRustle;
        });
      }

      // Smoothly Lerped Animated Limbs
      limbs.forEach((limb, idx) => {
        let targetX = 0;
        let targetZ = 0;
        if (state === 'talk') {
          const phase = idx % 2 === 0 ? 0 : Math.PI;
          if (id === 'chintu' && idx < 2) {
            // Expressive macaque hand gesturing while talking!
            targetX = -0.22 - lip * 0.38 + Math.sin(talkPhase + phase) * (0.14 + lip * 0.18);
            targetZ = (idx === 0 ? 1 : -1) * (0.08 + lip * 0.18);
          } else if (id !== 'mitthu') {
            targetX = Math.sin(talkPhase + phase) * (0.04 + lip * 0.08);
          }
        } else if (state === 'listen' && id === 'chintu' && idx < 2) {
          targetX = -0.18;
        } else if (state === 'dance') {
          const phase = idx % 2 === 0 ? 0 : Math.PI;
          if (id === 'chintu' && idx < 2) {
            targetX = -0.45 + Math.sin(elapsed * 6.4 + phase) * 0.42;
            targetZ = (idx === 0 ? 1 : -1) * (0.36 + Math.sin(elapsed * 6.4) * 0.24);
          } else if (id !== 'mitthu') {
            targetX = Math.sin(elapsed * 6.4 + phase) * 0.26;
          }
        } else if (state === 'trick' && id === 'chintu' && idx < 2) {
          targetZ = idx === 0 ? 2.15 : -2.15;
        } else if (state === 'tickle' && id !== 'mitthu') {
          targetX = Math.sin(elapsed * 18 + idx) * 0.22;
        }
        limb.rotation.x = THREE.MathUtils.lerp(limb.rotation.x, targetX, fastLerp);
        limb.rotation.z = THREE.MathUtils.lerp(limb.rotation.z, targetZ, fastLerp);
      });
    };

    const dispose = () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textureSet = new Set<THREE.Texture>(textures);

      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) geometries.add(mesh.geometry);
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            materials.add(m);
            const std = m as THREE.MeshPhysicalMaterial;
            if (std.map) textureSet.add(std.map);
            if (std.bumpMap) textureSet.add(std.bumpMap);
            if (std.roughnessMap) textureSet.add(std.roughnessMap);
            if (std.alphaMap) textureSet.add(std.alphaMap);
          });
        }
      });

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textureSet.forEach((t) => t.dispose());
    };

    return {
      id,
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      eyes,
      leftEar,
      rightEar,
      leftWing,
      rightWing,
      tailGroup,
      trunkSegments,
      peacockFanGroup,
      fanFeathers,
      limbs,
      mouthAnchor,
      baseY,
      getMouthWorldPosition,
      update,
      dispose,
    };
  }
}

export const defaultCreatureAdapter: CharacterAssetAdapter = new ProceduralCreatureAdapter();
