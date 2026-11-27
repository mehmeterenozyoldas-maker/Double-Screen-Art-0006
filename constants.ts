import { VfxPreset, VfxPresetId, MetapromptConfig } from './types';

export const CHANNEL_NAME = 'neural-singularity-v1';
export const HEARTBEAT_INTERVAL = 50; // 20Hz smooth window & cursor sync
export const PRUNE_TIMEOUT = 2500;

// GPU Simulation Scale (256 x 256 = 65,536 particles)
export const PARTICLE_COUNT = 65536;
export const RING_RADIUS_BASE = 2.6;

// World coordinate scale: CSS pixels -> Three.js world units
export const PIXELS_TO_WORLD = 0.015;

export const VFX_PRESETS: Record<VfxPresetId, VfxPreset> = {
  'liquid-obsidian': {
    id: 'liquid-obsidian',
    name: 'Liquid Obsidian',
    subtitle: 'Refractive glass · cyan/violet curl',
    swatch: '#38BDF8',
    deepColor: '#050814',
    midColor: '#1d4ed8',
    rimColor: '#38bdf8',
    particleLowColor: '#2563eb',
    particleHighColor: '#c084fc',
    curlFreq: 0.42,
    curlAmp: 1.65,
    swirlSpeed: 0.85,
    ior: 1.54,
    dispersion: 0.045,
    bloomStrength: 0.82,
    bloomRadius: 0.55,
    bloomThreshold: 0.62,
    dofFocusOffset: 0.0,
    dofFocalLength: 14.0,
    dofBokehScale: 1.15,
    chromaticAmount: 0.35,
    lensflareThreshold: 0.72,
  },
  'cryo-caustics': {
    id: 'cryo-caustics',
    name: 'Cryo Caustics',
    subtitle: 'Glacial prism · crisp dispersion',
    swatch: '#67E8F9',
    deepColor: '#04121e',
    midColor: '#0284c7',
    rimColor: '#67e8f9',
    particleLowColor: '#0ea5e9',
    particleHighColor: '#a5f3fc',
    curlFreq: 0.58,
    curlAmp: 1.9,
    swirlSpeed: 0.65,
    ior: 1.72,
    dispersion: 0.075,
    bloomStrength: 0.9,
    bloomRadius: 0.65,
    bloomThreshold: 0.58,
    dofFocusOffset: 0.2,
    dofFocalLength: 16.0,
    dofBokehScale: 1.35,
    chromaticAmount: 0.48,
    lensflareThreshold: 0.68,
  },
  'solar-corona': {
    id: 'solar-corona',
    name: 'Solar Corona',
    subtitle: 'Molten amber · high-velocity flux',
    swatch: '#F59E0B',
    deepColor: '#120608',
    midColor: '#b45309',
    rimColor: '#fbbf24',
    particleLowColor: '#ea580c',
    particleHighColor: '#fde047',
    curlFreq: 0.48,
    curlAmp: 2.35,
    swirlSpeed: 1.25,
    ior: 1.46,
    dispersion: 0.055,
    bloomStrength: 1.05,
    bloomRadius: 0.6,
    bloomThreshold: 0.54,
    dofFocusOffset: -0.2,
    dofFocalLength: 12.5,
    dofBokehScale: 1.25,
    chromaticAmount: 0.42,
    lensflareThreshold: 0.65,
  },
};

export const DEFAULT_METAPROMPT_CONFIG: MetapromptConfig = {
  targetStack: 'webgpu-tsl',
  intensityProfile: 'installation',
  gpgpuParticles: true,
  raymarchedGlass: true,
  springChoreography: true,
  cinematicPostFx: true,
  multiWindowSync: true,
  mediapipeInputs: true,
  presetId: 'liquid-obsidian',
};
