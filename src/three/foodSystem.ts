import * as THREE from 'three';
import type { FoodMeshType } from '../data/creatures';

interface FlyingFood {
  mesh: THREE.Group;
  start: THREE.Vector3;
  target: THREE.Vector3;
  elapsed: number;
  duration: number;
  accentColor: string;
  onArrive: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  kind: 'crumb' | 'heart' | 'sparkle' | 'wave' | 'note' | 'zzz';
}

/**
 * Builds stylized 3D food items authentic to Indian habitats.
 */
export function buildFoodMesh(type: FoodMeshType): THREE.Group {
  const group = new THREE.Group();

  switch (type) {
    case 'roti': {
      const roti = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.04, 20),
        new THREE.MeshStandardMaterial({ color: '#E3B26B', roughness: 0.85 })
      );
      group.add(roti);
      // Warm toasted spots
      [[-0.1, 0.08], [0.12, -0.05], [0, 0.14]].forEach(([x, z]) => {
        const spot = new THREE.Mesh(
          new THREE.CircleGeometry(0.05, 8),
          new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.9 })
        );
        spot.rotation.x = -Math.PI / 2;
        spot.position.set(x, 0.023, z);
        group.add(spot);
      });
      break;
    }
    case 'milk_bowl':
    case 'berry_milk': {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.18, 0.18, 18),
        new THREE.MeshStandardMaterial({
          color: type === 'berry_milk' ? '#EC4899' : '#38BDF8',
          roughness: 0.35,
        })
      );
      const milk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.03, 18),
        new THREE.MeshStandardMaterial({ color: '#FFFBEB', roughness: 0.2 })
      );
      milk.position.y = 0.08;
      group.add(bowl, milk);
      if (type === 'berry_milk') {
        [-0.08, 0.08, 0].forEach((bx, i) => {
          const berry = new THREE.Mesh(
            new THREE.SphereGeometry(0.045, 10, 10),
            new THREE.MeshStandardMaterial({ color: '#DB2777', roughness: 0.3 })
          );
          berry.position.set(bx, 0.11, i === 2 ? 0.08 : -0.05);
          group.add(berry);
        });
      }
      break;
    }
    case 'biscuit_bone':
    case 'honey_snack': {
      const col = type === 'honey_snack' ? '#F59E0B' : '#D97706';
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 });
      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 8, 10), mat);
      bar.rotation.z = Math.PI / 2;
      group.add(bar);
      [[-0.16, 0.06], [-0.16, -0.06], [0.16, 0.06], [0.16, -0.06]].forEach(([x, y]) => {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), mat);
        knob.position.set(x, y, 0);
        group.add(knob);
      });
      break;
    }
    case 'sugarcane': {
      const cane = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.08, 0.68, 12),
        new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.55 })
      );
      cane.rotation.z = 0.65;
      group.add(cane);
      [-0.18, 0, 0.18].forEach((ny) => {
        const node = new THREE.Mesh(
          new THREE.TorusGeometry(0.082, 0.015, 6, 12),
          new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.7 })
        );
        node.rotation.x = Math.PI / 2;
        node.position.set(-ny * 0.6, ny * 0.8, 0);
        group.add(node);
      });
      break;
    }
    case 'banana_bunch': {
      const banMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 });
      [-0.2, 0, 0.2].forEach((offset, i) => {
        const ban = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 14, Math.PI * 0.78), banMat);
        ban.position.set(offset * 0.55, 0, (i - 1) * 0.06);
        ban.rotation.z = -0.4 + offset;
        group.add(ban);
      });
      break;
    }
    case 'coconut': {
      const coco = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 14),
        new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.55 })
      );
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: '#F43F5E', roughness: 0.4 })
      );
      straw.position.set(0.06, 0.24, 0);
      straw.rotation.z = -0.25;
      group.add(coco, straw);
      break;
    }
    case 'forest_drumstick': {
      const meat = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 14, 12),
        new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.55 })
      );
      meat.scale.set(1.3, 0.9, 0.9);
      const bone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.6 })
      );
      bone.rotation.z = Math.PI / 2;
      bone.position.x = -0.22;
      group.add(meat, bone);
      break;
    }
    case 'wild_berries': {
      const colors = ['#9333EA', '#E11D48', '#7C3AED'];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 10, 10),
          new THREE.MeshPhysicalMaterial({ color: colors[i % 3], roughness: 0.25, clearcoat: 0.6 })
        );
        b.position.set(Math.cos(a) * 0.11, (i % 2) * 0.07, Math.sin(a) * 0.11);
        group.add(b);
      }
      break;
    }
    case 'golden_corn': {
      const cob = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.34, 10, 14),
        new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 })
      );
      cob.rotation.z = 0.4;
      const husk = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.7 })
      );
      husk.position.set(-0.08, -0.16, 0);
      husk.rotation.z = 0.4;
      group.add(cob, husk);
      break;
    }
    case 'green_sprouts': {
      const leafMat = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.6 });
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), leafMat);
        leaf.rotation.z = (i - 2) * 0.35;
        leaf.position.set((i - 2) * 0.06, 0.05, 0);
        group.add(leaf);
      }
      break;
    }
    case 'red_chili': {
      const redMat = new THREE.MeshPhysicalMaterial({ color: '#DC2626', roughness: 0.22, clearcoat: 0.85 });
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 12), redMat);
      chili.rotation.z = -1.2;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.025, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.7 })
      );
      stem.position.set(-0.22, 0.08, 0);
      stem.rotation.z = 0.5;
      group.add(chili, stem);
      break;
    }
    case 'pink_guava': {
      const skin = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 14, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.55 })
      );
      const flesh = new THREE.Mesh(
        new THREE.CircleGeometry(0.22, 16),
        new THREE.MeshStandardMaterial({ color: '#FB7185', roughness: 0.4, side: THREE.DoubleSide })
      );
      group.add(skin, flesh);
      break;
    }
    case 'ripe_mango': {
      const mango = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 14),
        new THREE.MeshPhysicalMaterial({ color: '#F59E0B', roughness: 0.32, clearcoat: 0.6 })
      );
      mango.scale.set(0.88, 1.25, 0.85);
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.7 })
      );
      leaf.position.set(0.08, 0.28, 0);
      leaf.rotation.z = -0.6;
      group.add(mango, leaf);
      break;
    }
    case 'peanuts': {
      const nutMat = new THREE.MeshStandardMaterial({ color: '#D6A66C', roughness: 0.85 });
      [-0.12, 0.12].forEach((nx, i) => {
        const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), nutMat);
        const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), nutMat);
        p1.position.set(nx - 0.05, i * 0.06, 0);
        p2.position.set(nx + 0.06, i * 0.06, 0.02);
        group.add(p1, p2);
      });
      break;
    }
  }

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
    }
  });
  return group;
}

/**
 * Manages flying 3D food tosses AND joyful 3D particles (crumbs, hearts, sparkles, sound rings, music notes, Zzz).
 */
export class FoodAndEffectsSystem {
  public readonly group = new THREE.Group();
  private flyingFoods: FlyingFood[] = [];
  private particles: Particle[] = [];

  private crumbGeo = new THREE.DodecahedronGeometry(0.06, 0);
  private sparkleGeo = new THREE.OctahedronGeometry(0.09, 0);
  private heartGeo: THREE.ExtrudeGeometry;
  private ringGeo = new THREE.TorusGeometry(0.22, 0.035, 10, 28);
  private sphereGeo = new THREE.SphereGeometry(0.09, 10, 10);

  constructor() {
    // Build a cute 3D heart shape for petting bursts
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.06);
    shape.bezierCurveTo(0, 0.12, -0.1, 0.12, -0.1, 0.04);
    shape.bezierCurveTo(-0.1, -0.04, 0, -0.1, 0, -0.15);
    shape.bezierCurveTo(0, -0.1, 0.1, -0.04, 0.1, 0.04);
    shape.bezierCurveTo(0.1, 0.12, 0, 0.12, 0, 0.06);
    this.heartGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    });
    this.heartGeo.center();
  }

  /** Returns current position of airborne food (so the animal's eyes track it!) */
  public getActiveFoodPosition(): THREE.Vector3 | null {
    if (this.flyingFoods.length === 0) return null;
    return this.flyingFoods[0].mesh.position;
  }

  public tossFood(
    meshType: FoodMeshType,
    accentColor: string,
    targetPos: THREE.Vector3,
    onArrive: () => void,
    fromRightSide = true
  ): void {
    const mesh = buildFoodMesh(meshType);
    // Launch visibly from right-front side (near the side Food Drawer) or clear front-center on narrow screens
    const startX = fromRightSide ? 1.75 + (Math.random() - 0.5) * 0.35 : (Math.random() - 0.5) * 0.9;
    const startY = Math.max(1.1, targetPos.y + 0.15);
    const start = new THREE.Vector3(startX, startY, 2.55);
    mesh.position.copy(start);
    mesh.scale.setScalar(1.18);
    this.group.add(mesh);

    this.flyingFoods.push({
      mesh,
      start,
      target: targetPos.clone(),
      elapsed: 0,
      duration: 0.9,
      accentColor,
      onArrive,
    });
  }

  public spawnCrumbsAndSparkles(pos: THREE.Vector3, color: string): void {
    for (let i = 0; i < 12; i++) {
      const isSparkle = i >= 7;
      const mat = new THREE.MeshStandardMaterial({
        color: isSparkle ? '#FACC15' : color,
        emissive: isSparkle ? '#F59E0B' : '#000000',
        emissiveIntensity: isSparkle ? 0.6 : 0,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(isSparkle ? this.sparkleGeo : this.crumbGeo, mat);
      mesh.position.copy(pos);
      this.group.add(mesh);

      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.6,
          1.2 + Math.random() * 1.8,
          (Math.random() - 0.5) * 2.0
        ),
        age: 0,
        maxAge: 0.75 + Math.random() * 0.35,
        kind: isSparkle ? 'sparkle' : 'crumb',
      });
    }
  }

  public spawnHearts(pos: THREE.Vector3, count = 6): void {
    const colors = ['#F43F5E', '#EC4899', '#FB7185'];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(this.heartGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.2, 0.25));
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.2 + Math.random() * 0.7, 0.2),
        age: 0,
        maxAge: 1.2 + Math.random() * 0.4,
        kind: 'heart',
      });
    }
  }

  /** Glowing animated 3D sound-wave rings emitted from the animal's mouth/beak! */
  public spawnSoundWaveRings(pos: THREE.Vector3, color: string): void {
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0, 0.15 + i * 0.08));
      mesh.scale.setScalar(0.35 + i * 0.22);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(0, 0.08, 1.55),
        age: -i * 0.12,
        maxAge: 0.85,
        kind: 'wave',
      });
    }
  }

  public spawnMusicNote(pos: THREE.Vector3): void {
    const colors = ['#F59E0B', '#EC4899', '#0EA5E9', '#22C55E'];
    const mat = new THREE.MeshStandardMaterial({
      color: colors[Math.floor(Math.random() * colors.length)],
      emissive: '#F59E0B',
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(this.sparkleGeo, mat);
    mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.4, 0.2));
    this.group.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.35, 0.1),
      age: 0,
      maxAge: 1.3,
      kind: 'note',
    });
  }

  public spawnSleepBubble(pos: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.78,
    });
    const mesh = new THREE.Mesh(this.sphereGeo, mat);
    mesh.position.copy(pos).add(new THREE.Vector3(0.25, 0.3, 0.2));
    mesh.scale.setScalar(0.6);
    this.group.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(0.25, 0.75, 0.1),
      age: 0,
      maxAge: 1.6,
      kind: 'zzz',
    });
  }

  public update(dt: number): void {
    // Update flying foods along parabolic arc
    for (let i = this.flyingFoods.length - 1; i >= 0; i--) {
      const f = this.flyingFoods[i];
      f.elapsed += dt;
      const t = Math.min(1, f.elapsed / f.duration);
      f.mesh.position.lerpVectors(f.start, f.target, t);
      f.mesh.position.y += Math.sin(t * Math.PI) * 1.25; // High visible arc!
      const arcScale = 1.05 + Math.sin(t * Math.PI) * 0.35;
      f.mesh.scale.setScalar(arcScale);
      f.mesh.rotation.x += dt * 4.2;
      f.mesh.rotation.y += dt * 3.8;

      if (Math.random() < dt * 16) {
        const trailMat = new THREE.MeshStandardMaterial({
          color: '#FEF08A',
          emissive: f.accentColor,
          emissiveIntensity: 0.7,
          roughness: 0.3,
        });
        const sp = new THREE.Mesh(this.sparkleGeo, trailMat);
        sp.position.copy(f.mesh.position);
        sp.scale.setScalar(0.5);
        this.group.add(sp);
        this.particles.push({
          mesh: sp,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.25, (Math.random() - 0.5) * 0.4),
          age: 0,
          maxAge: 0.32,
          kind: 'sparkle',
        });
      }

      if (t >= 1) {
        this.spawnCrumbsAndSparkles(f.target, f.accentColor);
        this.group.remove(f.mesh);
        this.disposeObject(f.mesh);
        this.flyingFoods.splice(i, 1);
        f.onArrive();
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age < 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      const ratio = p.age / p.maxAge;

      if (ratio >= 1) {
        this.group.remove(p.mesh);
        if (!Array.isArray(p.mesh.material)) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'crumb') {
        p.vel.y -= dt * 6.8;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 6;
        p.mesh.scale.setScalar(1 - ratio);
      } else if (p.kind === 'wave') {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(0.45 + ratio * 3.2);
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - ratio) * 0.85;
      } else if (p.kind === 'heart' || p.kind === 'note' || p.kind === 'sparkle') {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.y += dt * 2.5;
        const s = ratio < 0.2 ? ratio * 5 : 1 - (ratio - 0.2) / 0.8;
        p.mesh.scale.setScalar(Math.max(0.01, s));
      } else if (p.kind === 'zzz') {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(0.5 + ratio * 1.1);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.78;
      }
    }
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }

  public dispose(): void {
    this.flyingFoods.forEach((f) => {
      this.group.remove(f.mesh);
      this.disposeObject(f.mesh);
    });
    this.flyingFoods = [];
    this.particles.forEach((p) => {
      this.group.remove(p.mesh);
      if (!Array.isArray(p.mesh.material)) p.mesh.material.dispose();
    });
    this.particles = [];
    this.crumbGeo.dispose();
    this.sparkleGeo.dispose();
    this.heartGeo.dispose();
    this.ringGeo.dispose();
    this.sphereGeo.dispose();
  }
}
