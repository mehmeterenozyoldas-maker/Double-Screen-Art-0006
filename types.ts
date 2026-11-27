export type InteractionMode = 'GRAVITY' | 'WIND' | 'HAND';

export type HandGesture = 'NONE' | 'PINCH' | 'PALM' | 'SPREAD';

export type MessageType = 'HELLO' | 'UPDATE' | 'GOODBYE' | 'EVENT';

export type VfxPresetId = 'liquid-obsidian' | 'cryo-caustics' | 'solar-corona';

export interface WindowState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mouseX: number;
  mouseY: number;
  lastSeen: number;

  // Interaction Data
  interactionMode?: InteractionMode;
  blowIntensity?: number; // 0.0 to 1.0
  faceX?: number; // Screen absolute coordinates
  faceY?: number;

  // MediaPipe Hand Sculpting Data
  handX?: number; // Screen absolute coordinates
  handY?: number;
  handZ?: number; // Normalized depth (-1 to 1)
  handPinch?: number; // 0.0 (open) to 1.0 (pinched)
  handSpread?: number; // Two-hand spread 0.0 to 1.0
  handGesture?: HandGesture;
}

export interface AppEvent {
  type: 'SHOCKWAVE';
  x: number; // World screen coordinates
  y: number;
  timestamp: number;
  originId: string;
  intensity?: number;
}

export interface SyncMessage extends Partial<WindowState> {
  type: MessageType;
  event?: AppEvent;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

export interface VfxPreset {
  id: VfxPresetId;
  name: string;
  subtitle: string;
  swatch: string;
  deepColor: string;
  midColor: string;
  rimColor: string;
  particleLowColor: string;
  particleHighColor: string;
  curlFreq: number;
  curlAmp: number;
  swirlSpeed: number;
  ior: number;
  dispersion: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  dofFocusOffset: number;
  dofFocalLength: number;
  dofBokehScale: number;
  chromaticAmount: number;
  lensflareThreshold: number;
}

export interface MetapromptConfig {
  targetStack: 'webgpu-tsl' | 'webgl2-glsl';
  intensityProfile: 'installation' | 'interactive-web';
  gpgpuParticles: boolean;
  raymarchedGlass: boolean;
  springChoreography: boolean;
  cinematicPostFx: boolean;
  multiWindowSync: boolean;
  mediapipeInputs: boolean;
  presetId: VfxPresetId;
}

export interface EngineTelemetry {
  backend: 'WebGPU' | 'WebGL2';
  fps: number;
  particleCount: number;
  cameraActive: boolean;
  cameraError: string | null;
  activeGesture: HandGesture;
}