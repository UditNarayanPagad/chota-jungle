import * as THREE from 'three';
import {
  CREATURE_MAP,
  type AnimationState,
  type CreatureId,
  type FoodItem,
  type GraphicsQuality,
  type WeatherMode,
} from '../data/creatures';
import {
  defaultCreatureAdapter,
  type CharacterAssetAdapter,
  type HitZone,
  type RiggedCreature,
} from './creatureBuilder';
import { FoodAndEffectsSystem } from './foodSystem';
import { buildHabitat, type HabitatInstance } from './habitatBuilder';

export interface SceneManagerCallbacks {
  onCreatureTap?: (zone: HitZone) => void;
  onFoodArrived?: (food: FoodItem) => void;
}

const WEATHER_THEMES: Record<
  WeatherMode,
  {
    sky: string;
    fog: string;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    rimColor: string;
    rimIntensity: number;
    exposure: number;
  }
> = {
  sunny: {
    sky: '#8AD8FF',
    fog: '#DDF3FF',
    sunColor: '#FFF5D6',
    sunIntensity: 2.35,
    sunPos: [6, 10, 6],
    hemiSky: '#CBEFFF',
    hemiGround: '#C59A5B',
    hemiIntensity: 1.05,
    rimColor: '#FFE4A0',
    rimIntensity: 0.9,
    exposure: 1.12,
  },
  sunset: {
    sky: '#F59E6C',
    fog: '#FCD5B5',
    sunColor: '#FF9E44',
    sunIntensity: 2.25,
    sunPos: [-7, 5.5, 5],
    hemiSky: '#FDBA74',
    hemiGround: '#8B5A3C',
    hemiIntensity: 0.95,
    rimColor: '#F472B6',
    rimIntensity: 1.05,
    exposure: 1.08,
  },
  monsoon: {
    sky: '#6488A3',
    fog: '#94B0C2',
    sunColor: '#DBEAFE',
    sunIntensity: 1.35,
    sunPos: [3, 9, 4],
    hemiSky: '#93C5FD',
    hemiGround: '#3E6B48',
    hemiIntensity: 1.1,
    rimColor: '#7DD3FC',
    rimIntensity: 0.95,
    exposure: 1.04,
  },
  night: {
    sky: '#15224A',
    fog: '#1E2F5E',
    sunColor: '#C7D2FE',
    sunIntensity: 0.95,
    sunPos: [-5, 8, -4],
    hemiSky: '#435E9E',
    hemiGround: '#1E293B',
    hemiIntensity: 0.85,
    rimColor: '#FDE047',
    rimIntensity: 1.15,
    exposure: 1.0,
  },
};

export class SceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private adapter: CharacterAssetAdapter;
  private callbacks: SceneManagerCallbacks;
  private creature: RiggedCreature | null = null;
  private habitat: HabitatInstance | null = null;
  private effects: FoodAndEffectsSystem;

  private currentCreatureId: CreatureId;
  private quality: GraphicsQuality;
  private weather: WeatherMode = 'sunny';
  private animationState: AnimationState = 'idle';
  private stateElapsed = 0;
  private lipSyncLevel = 0;

  // Smooth constrained orbit camera state
  private orbitYaw = 0.08;
  private orbitPitch = 0.16;
  private orbitDistance = 5.4;
  private targetY = 1.1;
  private isDragging = false;
  private lastPointerPos = { x: 0, y: 0 };
  private pointerMoveDist = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  // Smooth camera frustum shift when a side or bottom UI drawer is open
  private viewOffsetX = 0;
  private targetViewOffsetX = 0;
  private viewOffsetY = 0;
  private targetViewOffsetY = 0;

  // Raycaster & eye look target
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private lookTarget = new THREE.Vector3(0, 1.3, 4.5);
  private targetCamPos = new THREE.Vector3();

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private effectTickTimer = 0;
  private disposed = false;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private isSoftwareRenderer = false;

  // Target weather colors for smooth transitions
  private targetSkyColor = new THREE.Color(WEATHER_THEMES.sunny.sky);
  private targetFogColor = new THREE.Color(WEATHER_THEMES.sunny.fog);
  private targetSunColor = new THREE.Color(WEATHER_THEMES.sunny.sunColor);

  constructor(
    container: HTMLElement,
    initialCreatureId: CreatureId,
    quality: GraphicsQuality,
    callbacks: SceneManagerCallbacks = {},
    adapter: CharacterAssetAdapter = defaultCreatureAdapter
  ) {
    this.container = container;
    this.currentCreatureId = initialCreatureId;
    this.quality = quality;
    this.callbacks = callbacks;
    this.adapter = adapter;

    // Renderer configured for high visual Pixar/Nintendo quality
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false, // captureSnapshotDataUrl renders synchronously before toDataURL
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = WEATHER_THEMES.sunny.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Detect CPU software rasterizers (e.g., SwiftShader/llvmpipe) to keep frame pacing responsive
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      this.isSoftwareRenderer = /swiftshader|llvmpipe|software/i.test(rStr);
    } catch {
      this.isSoftwareRenderer = false;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WEATHER_THEMES.sunny.sky);
    this.scene.fog = new THREE.FogExp2(WEATHER_THEMES.sunny.fog, 0.026);
    this.envRT = this.buildEnvironmentMap();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;

    // Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);

    // 3-Point Storybook Lighting
    this.hemiLight = new THREE.HemisphereLight(
      WEATHER_THEMES.sunny.hemiSky,
      WEATHER_THEMES.sunny.hemiGround,
      WEATHER_THEMES.sunny.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      WEATHER_THEMES.sunny.sunColor,
      WEATHER_THEMES.sunny.sunIntensity
    );
    this.sunLight.position.set(...WEATHER_THEMES.sunny.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 26;
    const d = 7.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Warm rim light behind character so 3D silhouettes pop!
    this.rimLight = new THREE.DirectionalLight(
      WEATHER_THEMES.sunny.rimColor,
      WEATHER_THEMES.sunny.rimIntensity
    );
    this.rimLight.position.set(-4.5, 4.8, -5.5);
    this.scene.add(this.rimLight);

    // Food & Particle system
    this.effects = new FoodAndEffectsSystem();
    this.scene.add(this.effects.group);

    this.applyQualityPreset(quality);
    void this.loadCreature(initialCreatureId);
    this.bindEvents();
    this.animate();
  }

  public applyQualityPreset(quality: GraphicsQuality): void {
    const changed = this.quality !== quality;
    this.quality = quality;

    const maxDpr = this.isSoftwareRenderer
      ? 1
      : quality === 'high'
        ? 2
        : quality === 'balanced'
          ? 1.5
          : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

    const shadowRes = this.isSoftwareRenderer
      ? 512
      : quality === 'high'
        ? 2048
        : quality === 'balanced'
          ? 1024
          : 512;
    if (this.sunLight.shadow.mapSize.width !== shadowRes) {
      this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (changed && this.habitat) {
      this.rebuildHabitat();
    }
  }

  private rebuildHabitat(): void {
    if (this.habitat) {
      this.scene.remove(this.habitat.group);
      this.habitat.dispose();
    }
    this.habitat = buildHabitat(this.currentCreatureId, this.quality);
    this.habitat.setWeather(this.weather);
    this.scene.add(this.habitat.group);
  }

  public async loadCreature(creatureId: CreatureId): Promise<void> {
    this.currentCreatureId = creatureId;
    const config = CREATURE_MAP[creatureId];

    if (this.creature) {
      this.scene.remove(this.creature.root);
      this.creature.dispose();
      this.creature = null;
    }

    const built = await this.adapter.createCreature(config);
    if (this.disposed) {
      built.dispose();
      return;
    }

    this.creature = built;
    this.scene.add(this.creature.root);
    this.rebuildHabitat();

    this.targetY = config.cameraTargetY;
    this.orbitDistance = config.cameraDistance;
    const defaultYaw: Record<CreatureId, number> = {
      shera: 0.45,
      gaju: 0.42,
      raja: 0.46,
      mayur: 0.20,
      mitthu: 0.34,
      chintu: 0.42,
    };
    this.orbitYaw = defaultYaw[creatureId];
    this.orbitPitch = 0.14;
    this.setAnimationState('idle');
  }

  private buildEnvironmentMap(): THREE.WebGLRenderTarget {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#B8E2FF');

    const panels: { pos: [number, number, number]; rotX?: number; size: [number, number]; color: string }[] = [
      { pos: [0, 9, 2], rotX: Math.PI * 0.5, size: [16, 16], color: '#FFF6D8' },
      { pos: [8, 4, 5], size: [10, 8], color: '#FFE4A8' },
      { pos: [-8, 4, 3], size: [10, 8], color: '#BEE7FF' },
      { pos: [0, -7, 0], rotX: -Math.PI * 0.5, size: [22, 22], color: '#9E8255' },
    ];
    for (const p of panels) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(p.size[0], p.size[1]),
        new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide })
      );
      mesh.position.set(...p.pos);
      if (p.rotX !== undefined) mesh.rotation.x = p.rotX;
      else mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const rt = pmrem.fromScene(envScene, 0.05);
    envScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    pmrem.dispose();
    return rt;
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    const theme = WEATHER_THEMES[weather];
    this.targetSkyColor.set(theme.sky);
    this.targetFogColor.set(theme.fog);
    this.targetSunColor.set(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.sunLight.position.set(...theme.sunPos);
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.rimLight.color.set(theme.rimColor);
    this.rimLight.intensity = theme.rimIntensity;
    this.renderer.toneMappingExposure = theme.exposure;
    this.scene.environmentIntensity =
      weather === 'night' ? 0.22 : weather === 'monsoon' ? 0.38 : weather === 'sunset' ? 0.48 : 0.55;
    this.habitat?.setWeather(weather);
  }

  public setAnimationState(state: AnimationState): void {
    this.animationState = state;
    this.stateElapsed = 0;
  }

  public setLipSyncLevel(level: number): void {
    this.lipSyncLevel = level;
  }

  public emitSoundWaveRings(color: string): void {
    if (!this.creature) return;
    const pos = this.creature.getMouthWorldPosition();
    this.effects.spawnSoundWaveRings(pos, color);
  }

  public triggerHeartBurst(): void {
    if (!this.creature) return;
    const pos = this.creature.getMouthWorldPosition();
    pos.y += 0.35;
    this.effects.spawnHearts(pos, 7);
  }

  public triggerSignatureActivity(durationSec = 2.8): void {
    this.setAnimationState('trick');
    this.habitat?.triggerActivityProp(durationSec);
    if (this.creature) {
      const pos = this.creature.getMouthWorldPosition();
      this.effects.spawnCrumbsAndSparkles(pos, CREATURE_MAP[this.currentCreatureId].accentColor);
    }
  }

  /** Shift camera frustum smoothly when a side/bottom UI drawer opens so the animal stays clearly centered in free space */
  public setViewOffsetShift(offsetX: number, offsetY = 0): void {
    this.targetViewOffsetX = offsetX;
    this.targetViewOffsetY = offsetY;
  }

  public feedFood(food: FoodItem): void {
    if (!this.creature) return;
    const target = this.creature.getMouthWorldPosition();
    const fromRightSide = this.targetViewOffsetX > 10;
    this.effects.tossFood(
      food.meshType,
      food.accentColor,
      target,
      () => {
        this.setAnimationState('eat');
        this.effects.spawnHearts(target, 4);
        this.callbacks.onFoodArrived?.(food);
      },
      fromRightSide
    );
  }

  /** Capture a clean centered high-res PNG postcard snapshot */
  public captureSnapshotDataUrl(): string {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.clearViewOffset();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.applyCurrentViewOffset(width, height);
    return dataUrl;
  }

  private applyCurrentViewOffset(width: number, height: number): void {
    if (Math.abs(this.viewOffsetX) > 0.4 || Math.abs(this.viewOffsetY) > 0.4) {
      this.camera.setViewOffset(
        width,
        height,
        this.viewOffsetX,
        this.viewOffsetY,
        width,
        height
      );
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.onResize);
  }

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      this.lastPinchDist = this.getPinchDistance();
      this.isDragging = false;
      this.pointerMoveDist = 999; // Suppress accidental pet tap on pinch release
      return;
    }
    this.isDragging = true;
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.pointerMoveDist = 0;
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      // Update 3D eye-tracking target from pointer position
      this.lookTarget.set(nx * 2.6, this.targetY + ny * 1.5, 4.2);
    }

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom on phones & tablets
    if (this.activePointers.size === 2) {
      const dist = this.getPinchDistance();
      if (this.lastPinchDist > 0 && dist > 0) {
        const delta = this.lastPinchDist - dist;
        const baseDist = CREATURE_MAP[this.currentCreatureId].cameraDistance;
        this.orbitDistance = THREE.MathUtils.clamp(
          this.orbitDistance + delta * 0.012,
          baseDist * 0.72,
          baseDist * 1.45
        );
      }
      this.lastPinchDist = dist;
      return;
    }

    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerPos.x;
    const dy = e.clientY - this.lastPointerPos.y;
    this.pointerMoveDist += Math.hypot(dx, dy);
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    // Smooth constrained camera orbit so kids can look around safely
    this.orbitYaw = THREE.MathUtils.clamp(this.orbitYaw - dx * 0.0065, -1.15, 1.15);
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0045, 0.02, 0.58);
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }
    if (!this.isDragging) return;
    this.isDragging = false;

    // If tap (not drag), raycast against the 3D creature for petting/tickling!
    if (this.pointerMoveDist < 12 && this.creature) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.creature.root, true);
      if (hits.length > 0) {
        const hit = hits[0];
        const zone = (hit.object.userData.hitZone as HitZone) || 'belly';
        if (zone === 'head') {
          this.effects.spawnHearts(hit.point, 6);
        } else {
          this.effects.spawnCrumbsAndSparkles(hit.point, '#FACC15');
        }
        this.callbacks.onCreatureTap?.(zone);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const baseDist = CREATURE_MAP[this.currentCreatureId].cameraDistance;
    this.orbitDistance = THREE.MathUtils.clamp(
      this.orbitDistance + e.deltaY * 0.003,
      baseDist * 0.72,
      baseDist * 1.45
    );
  };

  private onResize = (): void => {
    if (!this.container || this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.applyCurrentViewOffset(width, height);
    this.renderer.setSize(width, height);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    this.stateElapsed += dt;

    // Smooth camera view-offset transition when UI drawers open/close
    const dxOff = this.targetViewOffsetX - this.viewOffsetX;
    const dyOff = this.targetViewOffsetY - this.viewOffsetY;
    if (Math.abs(dxOff) > 0.25 || Math.abs(dyOff) > 0.25) {
      const k = Math.min(1, dt * 8.5);
      this.viewOffsetX += dxOff * k;
      this.viewOffsetY += dyOff * k;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.applyCurrentViewOffset(w, h);
    }

    // Smooth weather sky/fog color lerp
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this.targetSkyColor, dt * 3.5);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this.targetFogColor, dt * 3.5);
    }
    this.sunLight.color.lerp(this.targetSunColor, dt * 3.5);

    // Responsive distance boost on narrow portrait phones so wide silhouettes (elephant, tiger, peacock fan) never clip horizontally
    const aspect = this.camera.aspect || 1;
    const portraitBoost = aspect < 0.92 ? Math.min(1.68, 0.95 / Math.max(0.46, aspect)) : 1.0;
    const effDist = this.orbitDistance * portraitBoost;

    // Update orbital camera with gentle organic breathing
    const cx = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * effDist;
    const cy = this.targetY + Math.sin(this.orbitPitch) * effDist;
    const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * effDist;
    this.targetCamPos.set(cx, cy, cz);
    this.camera.position.lerp(this.targetCamPos, Math.min(1, dt * 7));
    this.camera.lookAt(0, this.targetY, 0);

    // Update creature animation + eye tracking (tracks airborne food first, else cursor!)
    if (this.creature) {
      const foodPos = this.effects.getActiveFoodPosition();
      const activeLook = foodPos ?? this.lookTarget;
      this.creature.update(
        dt,
        this.elapsed,
        this.animationState,
        this.lipSyncLevel,
        activeLook,
        this.stateElapsed,
        this.weather === 'monsoon'
      );

      // Periodic floating notes in dance mode or Zzz bubbles in sleep mode
      this.effectTickTimer += dt;
      if (this.animationState === 'dance' && this.effectTickTimer > 0.42) {
        this.effectTickTimer = 0;
        this.effects.spawnMusicNote(this.creature.getMouthWorldPosition());
      } else if (this.animationState === 'sleep' && this.effectTickTimer > 0.95) {
        this.effectTickTimer = 0;
        this.effects.spawnSleepBubble(this.creature.getMouthWorldPosition());
      }
    }

    this.habitat?.update(dt, this.elapsed, this.weather);
    this.effects.update(dt);

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);

    this.creature?.dispose();
    this.habitat?.dispose();
    this.effects.dispose();
    this.envRT?.dispose();
    this.envRT = null;
    this.renderer.dispose();
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }
}
