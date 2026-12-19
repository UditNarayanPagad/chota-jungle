import * as THREE from 'three';
import type { CreatureId, GraphicsQuality, WeatherMode } from '../data/creatures';
import { Tracker, makeRng, makeWind } from './habitatCore';
import { buildHabitatTerrain } from './habitatFlora';
import { buildHabitatScene } from './habitatScenes';
import { buildWeatherSystem } from './habitatWeather';

export interface HabitatInstance {
  group: THREE.Group;
  setWeather: (weather: WeatherMode) => void;
  triggerActivityProp: (durationSec?: number) => void;
  update: (dt: number, elapsed: number, weather: WeatherMode) => void;
  dispose: () => void;
}

const CREATURE_SEEDS: Record<CreatureId, number> = {
  shera: 104729,
  gaju: 224737,
  raja: 350377,
  mayur: 479909,
  mitthu: 611953,
  chintu: 746773,
};

/**
 * Builds rich, natural, living 3D native Indian habitats for all 6 creatures:
 * - Sculpted biome terrain (flat y = 0 clearing within r <= 2.45) & 360° distant Indian horizon
 * - Procedural 512x512 PBR ground, bark, stone & alpha-cutout botanical foliage textures
 * - Multi-branched organic Indian trees, bamboo, palms, lotuses & wind-swaying instanced grass
 * - Animated reflective custom-shader rivers, streams & lotus ponds
 * - Atmospheric 4-mode weather (Sunny, Sunset, Monsoon rain/ripples, Night stars/moon/fireflies/diyas)
 * - Signature interactive activity props triggered per creature
 */
export function buildHabitat(
  creatureId: CreatureId,
  quality: GraphicsQuality
): HabitatInstance {
  const group = new THREE.Group();
  const tr = new Tracker();
  const rng = makeRng(CREATURE_SEEDS[creatureId]);
  const wind = makeWind();
  const density = quality === 'high' ? 1.0 : quality === 'balanced' ? 0.65 : 0.38;

  // 1. Sculpted terrain + seamless layered Indian horizon
  const terrain = buildHabitatTerrain(creatureId, quality, group, tr, rng);

  // 2. Creature-specific Indian architecture, organic flora, water & activity prop
  const scene = buildHabitatScene({
    creatureId,
    quality,
    density,
    group,
    wind,
    terrain,
    tr,
    rng,
  });

  // 3. Atmospheric weather & time-of-day layers (Sunny, Sunset, Monsoon, Night)
  const weatherSys = buildWeatherSystem({
    creatureId,
    quality,
    group,
    wind,
    heightAt: terrain.heightAt,
    diyas: scene.diyas,
    tr,
    rng,
  });

  const setWeather = (weather: WeatherMode) => {
    weatherSys.setWeather(weather);
  };

  const triggerActivityProp = (durationSec = 2.6) => {
    scene.triggerActivity(durationSec);
  };

  const update = (dt: number, elapsed: number, weather: WeatherMode) => {
    weatherSys.update(dt, elapsed, weather);
    for (const water of scene.waters) {
      water.update(elapsed, weather);
    }
    scene.updateScene(dt, elapsed, weather);
    scene.updateActivity(dt, elapsed);
  };

  const dispose = () => {
    tr.disposeAll();
    group.clear();
  };

  return { group, setWeather, triggerActivityProp, update, dispose };
}
