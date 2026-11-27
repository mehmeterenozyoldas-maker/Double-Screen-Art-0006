import React, { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  Loop,
  Break,
  float,
  vec2,
  vec3,
  vec4,
  color as tslColor,
  uniform,
  instancedArray,
  instanceIndex,
  hash,
  select,
  mix,
  smoothstep,
  clamp,
  abs,
  sin,
  cos,
  pow,
  sqrt,
  length,
  distance,
  dot,
  cross,
  normalize,
  reflect,
  refract,
  max,
  min,
  exp,
  positionWorld,
  cameraPosition,
  uv,
  pass,
  mx_noise_vec3,
  mx_noise_float,
  mx_fractal_noise_vec3,
} from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { chromaticAberration } from 'three/addons/tsl/display/ChromaticAberrationNode.js';
import { lensflare } from 'three/addons/tsl/display/LensflareNode.js';
import { WindowState, WorldBounds, AppEvent, VfxPresetId, EngineTelemetry, HandGesture } from '../types';
import { PARTICLE_COUNT, PIXELS_TO_WORLD, RING_RADIUS_BASE, VFX_PRESETS } from '../constants';
import { SpringScalar, SpringVec3, expDamp } from '../utils/springPhysics';

interface PortalVisualizerProps {
  peersRef: React.MutableRefObject<Map<string, WindowState>>;
  eventQueueRef: React.MutableRefObject<AppEvent[]>;
  getSelfState: () => WindowState;
  broadcastEvent: (event: AppEvent) => void;
  presetId: VfxPresetId;
  onTelemetry: (telemetry: EngineTelemetry) => void;
  cameraActive: boolean;
  cameraError: string | null;
  activeGesture: HandGesture;
}

interface ActiveShockwave {
  wx: number;
  wy: number;
  startTime: number;
  intensity: number;
}

// Pre-allocated scratch helpers (Zero-GC render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const PortalVisualizer: React.FC<PortalVisualizerProps> = ({
  peersRef,
  getSelfState,
  eventQueueRef,
  broadcastEvent,
  presetId,
  onTelemetry,
  cameraActive,
  cameraError,
  activeGesture,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const presetRef = useRef<VfxPresetId>(presetId);
  presetRef.current = presetId;

  const latestPropsRef = useRef({
    getSelfState,
    broadcastEvent,
    onTelemetry,
    cameraActive,
    cameraError,
    activeGesture,
  });
  latestPropsRef.current = {
    getSelfState,
    broadcastEvent,
    onTelemetry,
    cameraActive,
    cameraError,
    activeGesture,
  };

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGPURenderer | null = null;
    let renderPipeline: THREE.RenderPipeline | null = null;
    let pmremTexture: THREE.Texture | null = null;
    let activeShockwaves: ActiveShockwave[] = [];

    const isSoftwareGl = detectSoftwareGl();
    let prevWinX = window.screenX;
    let prevWinY = window.screenY;

    // Second-order spring kinematics (CHOP layer)
    const worldOffsetSpring = new SpringVec3(0, 0, 0, 120, 17);
    const inertiaSpring = new SpringVec3(0, 0, 0, 85, 11);
    const parallaxSpring = new SpringVec3(0, 0, 0, 95, 15);
    const fovSpring = new SpringScalar(50, 110, 16);
    const shockSpring = new SpringScalar(0, 180, 14);
    const excitementSpring = new SpringScalar(0, 90, 14);

    // Tracked smooth preset parameters
    const initialPreset = VFX_PRESETS[presetRef.current];
    const smoothPreset = {
      deep: new THREE.Color(initialPreset.deepColor),
      mid: new THREE.Color(initialPreset.midColor),
      rim: new THREE.Color(initialPreset.rimColor),
      pLow: new THREE.Color(initialPreset.particleLowColor),
      pHigh: new THREE.Color(initialPreset.particleHighColor),
      curlFreq: initialPreset.curlFreq,
      curlAmp: initialPreset.curlAmp,
      swirlSpeed: initialPreset.swirlSpeed,
      ior: initialPreset.ior,
      dispersion: initialPreset.dispersion,
      bloomStrength: initialPreset.bloomStrength,
      bloomRadius: initialPreset.bloomRadius,
      bloomThreshold: initialPreset.bloomThreshold,
      dofFocusOffset: initialPreset.dofFocusOffset,
      dofFocalLength: initialPreset.dofFocalLength,
      dofBokehScale: initialPreset.dofBokehScale,
      chromaticAmount: initialPreset.chromaticAmount,
      lensflareThreshold: initialPreset.lensflareThreshold,
    };

    const calculateWorldBounds = (self: WindowState): WorldBounds => {
      const allPeers: WindowState[] = Array.from<WindowState>(peersRef.current.values());
      if (allPeers.length === 0) {
        return {
          minX: self.x,
          maxX: self.x + self.w,
          minY: self.y,
          maxY: self.y + self.h,
          centerX: self.x + self.w / 2,
          centerY: self.y + self.h / 2,
          width: self.w,
          height: self.h,
        };
      }
      allPeers.push(self);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const peer of allPeers) {
        minX = Math.min(minX, peer.x);
        maxX = Math.max(maxX, peer.x + peer.w);
        minY = Math.min(minY, peer.y);
        maxY = Math.max(maxY, peer.y + peer.h);
      }
      return {
        minX,
        maxX,
        minY,
        maxY,
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
        width: maxX - minX,
        height: maxY - minY,
      };
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if ((ev.target as HTMLElement)?.closest('[data-hud-interactive="true"]')) return;
      const self = latestPropsRef.current.getSelfState();
      latestPropsRef.current.broadcastEvent({
        type: 'SHOCKWAVE',
        x: self.x + ev.clientX,
        y: self.y + ev.clientY,
        timestamp: Date.now(),
        originId: self.id,
        intensity: 1.0,
      });
      shockSpring.impulse(12.0);
    };
    window.addEventListener('pointerdown', handlePointerDown);

    const initEngine = async () => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#05070b');
      scene.fog = new THREE.FogExp2('#05070b', 0.022);

      const camera = new THREE.PerspectiveCamera(
        50,
        window.innerWidth / window.innerHeight,
        0.1,
        180
      );
      camera.position.set(0, 0.2, 16);

      const localRenderer = new THREE.WebGPURenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      localRenderer.setSize(window.innerWidth, window.innerHeight);
      localRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      localRenderer.outputColorSpace = THREE.SRGBColorSpace;
      localRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      localRenderer.toneMappingExposure = 1.15;

      const domEl = localRenderer.domElement;
      domEl.style.width = '100%';
      domEl.style.height = '100%';
      domEl.style.display = 'block';

      await localRenderer.init();
      if (disposed) {
        localRenderer.dispose();
        return;
      }

      renderer = localRenderer;
      mount.appendChild(domEl);

      const isWebGPUBackend = Boolean((renderer.backend as any)?.isWebGPUBackend);

      // Studio PMREM Environment for physical metallic/glass gyro rings
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      pmremTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      scene.environment = pmremTexture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Balanced 3-point + Hemisphere Lighting Rig
      const hemiLight = new THREE.HemisphereLight('#60a5fa', '#090d16', 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#f8fafc', 2.2);
      keyLight.position.set(8, 12, 10);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight('#38bdf8', 18, 40, 1.5);
      rimLight.position.set(-7, -5, 6);
      scene.add(rimLight);

      // Shared World Root (translated across multi-window boundaries)
      const worldGroup = new THREE.Group();
      scene.add(worldGroup);

      // --- SHARED TSL UNIFORMS ---
      const uTime = uniform(0);
      const uDt = uniform(0.016);
      const uExcitement = uniform(0);
      const uShock = uniform(0);
      const uInertia = uniform(new THREE.Vector3());
      const uAttractor = uniform(new THREE.Vector3());
      const uForceMode = uniform(0); // 0 = GRAVITY, 1 = WIND, 2 = HAND
      const uForceStrength = uniform(1.0);
      const uHandPinch = uniform(0);
      const uHandSpread = uniform(0);
      const uShockOrigin = uniform(new THREE.Vector3());
      const uShockRadius = uniform(0);
      const uShockActive = uniform(0);
      const uSingularityPos = uniform(new THREE.Vector3());

      // Preset Uniforms
      const uDeepColor = uniform(smoothPreset.deep.clone());
      const uMidColor = uniform(smoothPreset.mid.clone());
      const uRimColor = uniform(smoothPreset.rim.clone());
      const uParticleLow = uniform(smoothPreset.pLow.clone());
      const uParticleHigh = uniform(smoothPreset.pHigh.clone());
      const uCurlFreq = uniform(smoothPreset.curlFreq);
      const uCurlAmp = uniform(smoothPreset.curlAmp);
      const uSwirlSpeed = uniform(smoothPreset.swirlSpeed);
      const uIor = uniform(smoothPreset.ior);
      const uDispersion = uniform(smoothPreset.dispersion);

      // ================================================================
      // 1. POP LAYER: 65,536-PARTICLE GPGPU CURL-NOISE ADVECTION
      // ================================================================
      const positionsBuffer = instancedArray(PARTICLE_COUNT, 'vec3');
      const velocitiesBuffer = instancedArray(PARTICLE_COUNT, 'vec3');
      const metaBuffer = instancedArray(PARTICLE_COUNT, 'vec4'); // (targetRadius, phase, layer, energy)

      const computeInit = Fn(() => {
        const pos = positionsBuffer.element(instanceIndex);
        const vel = velocitiesBuffer.element(instanceIndex);
        const meta = metaBuffer.element(instanceIndex);

        const h1 = hash(instanceIndex);
        const h2 = hash(instanceIndex.add(1337));
        const h3 = hash(instanceIndex.add(7919));
        const h4 = hash(instanceIndex.add(4201));

        const angle = h1.mul(Math.PI * 2);
        // Band distribution: accretion disk + outer halo
        const band = mix(float(3.2), float(14.5), pow(h2, float(0.65)));
        const zThickness = h3.sub(0.5).mul(mix(float(1.2), float(5.5), h2));

        pos.x.assign(cos(angle).mul(band));
        pos.y.assign(sin(angle).mul(band));
        pos.z.assign(zThickness);

        vel.assign(vec3(sin(angle).negate(), cos(angle), float(0)).mul(0.8));
        meta.assign(vec4(band, angle, h4, float(0)));
      })().compute(PARTICLE_COUNT);

      // Divergence-free 3D Curl Noise via finite differences
      const curlNoise3D = Fn(([p]: [any]) => {
        const eps = float(0.08);
        const n0 = mx_fractal_noise_vec3(p);
        const nx = mx_fractal_noise_vec3(p.add(vec3(eps, 0, 0)));
        const ny = mx_fractal_noise_vec3(p.add(vec3(0, eps, 0)));
        const nz = mx_fractal_noise_vec3(p.add(vec3(0, 0, eps)));

        const dFy_dz = nz.y.sub(n0.y).div(eps);
        const dFz_dy = ny.z.sub(n0.z).div(eps);
        const dFz_dx = nx.z.sub(n0.z).div(eps);
        const dFx_dz = nz.x.sub(n0.x).div(eps);
        const dFx_dy = ny.x.sub(n0.x).div(eps);
        const dFy_dx = nx.y.sub(n0.y).div(eps);

        return vec3(dFz_dy.sub(dFy_dz), dFx_dz.sub(dFz_dx), dFy_dx.sub(dFx_dy));
      });

      const computeUpdate = Fn(() => {
        const pos = positionsBuffer.element(instanceIndex);
        const vel = velocitiesBuffer.element(instanceIndex);
        const meta = metaBuffer.element(instanceIndex);

        const p = pos.toVar();
        const v = vel.toVar();
        const targetR = meta.x;
        const seed = meta.z;

        // 1. 3D Curl Turbulence
        const noiseCoord = p.mul(uCurlFreq).add(vec3(uTime.mul(0.12), uTime.mul(-0.08), uTime.mul(0.06)));
        const curl = curlNoise3D(noiseCoord).mul(uCurlAmp);
        v.addAssign(curl.mul(uDt));

        // 2. Accretion Swirl + Radial Restoring Spring
        const rXY = max(length(p.xy), float(0.05));
        const radialDir = vec3(p.x.div(rXY), p.y.div(rXY), float(0));
        const tangentDir = vec3(radialDir.y.negate(), radialDir.x, float(0));

        const swirlForce = tangentDir.mul(uSwirlSpeed.mul(float(1.0).add(uExcitement.mul(0.9))));
        v.addAssign(swirlForce.mul(uDt));

        const radiusPull = targetR.sub(rXY).mul(0.35);
        v.addAssign(radialDir.mul(radiusPull).mul(uDt));
        v.z.addAssign(p.z.negate().mul(0.45).mul(uDt));

        // 3. Multi-Modal Interaction Force Well (Gravity / Wind / Hand Sculpt)
        const toWell = uAttractor.sub(p);
        const distWell = max(length(toWell), float(0.25));
        const wellDir = toWell.div(distWell);
        const wellFalloff = smoothstep(float(7.5), float(0.4), distWell);

        // Gravity pull
        const gravityPull = wellDir.mul(wellFalloff).mul(11.0);
        // Wind blow repulsion + chaotic lift
        const windPush = wellDir.negate().mul(wellFalloff).mul(uForceStrength).mul(26.0);
        // Hand sculpt: Pinch condenses + Palm swirls tangentially
        const handTangent = cross(wellDir, vec3(0, 0, 1));
        const handCondense = wellDir.mul(uHandPinch.mul(18.0));
        const handSwirl = handTangent.mul(float(1.0).sub(uHandPinch).mul(16.0));
        const handForce = handCondense.add(handSwirl).mul(wellFalloff);

        const activeWellForce = select(
          uForceMode.equal(float(1)),
          windPush,
          select(uForceMode.equal(float(2)), handForce, gravityPull)
        );
        v.addAssign(activeWellForce.mul(uDt));

        // 4. Radial Shockwave Ring Impulse
        const toShock = p.sub(uShockOrigin);
        const dShock = max(length(toShock), float(0.01));
        const waveBand = exp(pow(dShock.sub(uShockRadius).div(1.4), float(2)).negate());
        const shockImpulse = toShock.div(dShock).add(vec3(0, 0, 0.55)).mul(waveBand).mul(uShockActive).mul(28.0);
        v.addAssign(shockImpulse.mul(uDt));

        // 5. Embodied Window-Drag Inertia + Damping
        v.addAssign(uInertia.mul(mix(float(0.4), float(1.4), seed)).mul(uDt));
        v.mulAssign(float(0.962));

        p.addAssign(v.mul(uDt));

        // Soft boundary wrap if blown very far
        const distOrigin = length(p);
        If(distOrigin.greaterThan(22.0), () => {
          p.assign(normalize(p).mul(float(3.5).add(seed.mul(8.0))));
          v.mulAssign(0.25);
        });

        pos.assign(p);
        vel.assign(v);

        const speedEnergy = clamp(length(v).div(7.5), float(0), float(1));
        meta.w.assign(speedEnergy);
      })().compute(PARTICLE_COUNT);

      renderer.compute(computeInit);

      // Render 65,536 particles as HDR glowing instanced billboard Sprites
      const particleMaterial = new THREE.SpriteNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      particleMaterial.positionNode = positionsBuffer.element(instanceIndex);

      particleMaterial.scaleNode = Fn(() => {
        const meta = metaBuffer.element(instanceIndex);
        const energy = meta.w;
        const baseScale = mix(float(0.055), float(0.14), meta.z);
        return vec2(baseScale.add(energy.mul(0.12)));
      })();

      const particleColorFn = Fn(() => {
        const meta = metaBuffer.element(instanceIndex);
        const energy = meta.w;
        const centered = uv().sub(0.5);
        const dist = length(centered).mul(2.0);
        const radialGlow = exp(dist.mul(dist).mul(-3.8));
        const col = mix(uParticleLow, uParticleHigh, clamp(energy.mul(1.35), float(0), float(1)));
        const shockBoost = float(1.0).add(uShock.mul(0.85)).add(energy.mul(1.5));
        return vec4(col.mul(shockBoost), radialGlow.mul(mix(float(0.42), float(0.95), energy)));
      });

      particleMaterial.colorNode = particleColorFn();

      const particleSprites = new THREE.Sprite(particleMaterial);
      (particleSprites as any).count = PARTICLE_COUNT;
      particleSprites.frustumCulled = false;
      worldGroup.add(particleSprites);

      // ================================================================
      // 2. MAT / SDF LAYER: RAYMARCHED LIQUID GLASS SINGULARITY CORE
      // ================================================================
      // Polynomial smooth minimum for organic metaball fusion
      const smin = (a: any, b: any, k: any) => {
        const fa = float(a);
        const fb = float(b);
        const fk = float(k);
        const h = max(fk.sub(abs(fa.sub(fb))), float(0.0)).div(fk);
        return min(fa, fb).sub(h.mul(h).mul(fk).mul(0.25));
      };

      // Procedural Studio/Nebula Reflection Environment for Raymarched Glass
      const sampleEnv = Fn(([dir]: [any]) => {
        const up = clamp(dir.y.mul(0.5).add(0.5), float(0), float(1));
        const horizon = pow(float(1.0).sub(abs(dir.y)), float(6.0));
        const studioStripA = smoothstep(float(0.78), float(0.96), dot(dir, normalize(vec3(0.7, 0.85, 0.6))));
        const studioStripB = smoothstep(float(0.84), float(0.98), dot(dir, normalize(vec3(-0.85, -0.3, 0.55))));
        const baseEnv = mix(uDeepColor.mul(1.4), uMidColor.mul(0.9), up);
        return baseEnv
          .add(uRimColor.mul(horizon).mul(0.55))
          .add(vec3(0.95, 0.98, 1.0).mul(studioStripA).mul(2.4))
          .add(uRimColor.mul(studioStripB).mul(1.7));
      });

      // Signed Distance Field in singularity-local coordinates
      const mapSingularitySDF = (p: any) => {
        const coreR = float(RING_RADIUS_BASE * 0.56).mul(
          float(1.0).add(uExcitement.mul(0.08)).add(uShock.mul(0.12)).sub(uHandPinch.mul(0.16))
        );
        const baseDist = length(p).sub(coreR);

        // 4 orbiting organic liquid droplets fused with smin
        const orbitScale = float(1.15).sub(uHandPinch.mul(0.45)).add(uHandSpread.mul(0.35));
        const b1 = vec3(sin(uTime.mul(1.1)).mul(1.25), cos(uTime.mul(0.85)).mul(0.95), sin(uTime.mul(0.6)).mul(0.8)).mul(orbitScale);
        const b2 = vec3(cos(uTime.mul(0.9).add(2.1)).mul(1.15), sin(uTime.mul(1.2).add(1.0)).mul(1.1), cos(uTime.mul(0.7)).mul(0.9)).mul(orbitScale);
        const b3 = vec3(sin(uTime.mul(0.75).add(4.2)).mul(0.95), cos(uTime.mul(1.05).add(3.1)).mul(1.2), sin(uTime.mul(0.95).add(1.5)).mul(1.0)).mul(orbitScale);

        const d1 = length(p.sub(b1)).sub(0.54);
        const d2 = length(p.sub(b2)).sub(0.46);
        const d3 = length(p.sub(b3)).sub(0.42);

        const d0 = smin(baseDist, d1, 0.75);
        const d01 = smin(d0, d2, 0.7);
        const d02 = smin(d01, d3, 0.65);

        // Domain-warped organic liquid glass ripples
        const ripple = mx_noise_float(p.mul(1.15).add(vec3(uTime.mul(0.35), uTime.mul(-0.22), uTime.mul(0.18))));
        const amp = float(0.11).add(uExcitement.mul(0.08)).add(uShock.mul(0.18));
        return d02.add(ripple.mul(amp));
      };

      const calcSdfNormal = Fn(([p]: [any]) => {
        const eps = float(0.025);
        const dx = mapSingularitySDF(p.add(vec3(eps, 0, 0))).sub(mapSingularitySDF(p.sub(vec3(eps, 0, 0))));
        const dy = mapSingularitySDF(p.add(vec3(0, eps, 0))).sub(mapSingularitySDF(p.sub(vec3(0, eps, 0))));
        const dz = mapSingularitySDF(p.add(vec3(0, 0, eps))).sub(mapSingularitySDF(p.sub(vec3(0, 0, eps))));
        return normalize(vec3(dx, dy, dz));
      });

      const raymarchGlassFragment = Fn(() => {
        const ro = cameraPosition.sub(uSingularityPos);
        const rd = normalize(positionWorld.sub(cameraPosition));

        // Advance ray start to bounding sphere front entry so steps concentrate on the core
        const distCam = length(ro);
        const t = max(float(0.0), distCam.sub(4.2)).toVar();
        const hit = float(0.0).toVar();
        const glow = float(0.0).toVar();

        Loop(36, () => {
          const p = ro.add(rd.mul(t));
          const d = mapSingularitySDF(p);
          glow.addAssign(exp(abs(d).negate().mul(2.8)).mul(0.028));
          If(d.lessThan(0.014), () => {
            hit.assign(1.0);
            Break();
          });
          If(t.greaterThan(distCam.add(4.6)), () => {
            Break();
          });
          t.addAssign(max(d.mul(0.82), float(0.03)));
        });

        const finalRgb = vec3(0).toVar();
        const finalAlpha = float(0).toVar();

        If(hit.greaterThan(0.5), () => {
          const hitPos = ro.add(rd.mul(t));
          const baseN = calcSdfNormal(hitPos);
          const microWave = mx_noise_vec3(hitPos.mul(3.4).add(vec3(0, uTime.mul(0.25), 0))).mul(0.06);
          const N = normalize(baseN.add(microWave));
          const V = rd.negate();

          const nDotV = max(dot(N, V), float(0.001));
          const fresnel = float(0.05).add(float(0.95).mul(pow(float(1.0).sub(nDotV), float(4.2))));

          // RGB Chromatic Dispersion Refraction
          const etaR = float(1.0).div(max(uIor.sub(uDispersion), float(1.05)));
          const etaG = float(1.0).div(uIor);
          const etaB = float(1.0).div(uIor.add(uDispersion));

          const refrR = sampleEnv(refract(rd, N, etaR)).r;
          const refrG = sampleEnv(refract(rd, N, etaG)).g;
          const refrB = sampleEnv(refract(rd, N, etaB)).b;
          const refractedCol = vec3(refrR, refrG, refrB);

          const reflCol = sampleEnv(reflect(rd, N));

          // Specular wet highlight
          const lightDir = normalize(vec3(0.55, 0.82, 0.72));
          const halfVec = normalize(lightDir.add(V));
          const spec = pow(max(dot(N, halfVec), float(0.0)), float(160.0)).mul(1.85);

          // Inner core volumetric luminescence
          const innerCore = exp(length(hitPos).negate().mul(0.75)).mul(uRimColor).mul(float(0.75).add(uShock.mul(1.4)).add(uHandPinch.mul(1.1)));

          const glassBody = mix(refractedCol.mul(0.9).add(innerCore), reflCol, fresnel);
          finalRgb.assign(glassBody.add(vec3(0.95, 0.98, 1.0).mul(spec)).add(uRimColor.mul(glow).mul(0.65)));
          finalAlpha.assign(clamp(float(0.72).add(fresnel.mul(0.28)), float(0), float(1)));
        }).Else(() => {
          // Soft volumetric aura around the SDF silhouette
          finalRgb.assign(uRimColor.mul(glow).mul(float(1.1).add(uShock.mul(1.2))));
          finalAlpha.assign(clamp(glow.mul(0.85), float(0), float(0.85)));
        });

        return vec4(finalRgb, finalAlpha);
      });

      const raymarchMaterial = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      });
      const rmResult = raymarchGlassFragment();
      raymarchMaterial.colorNode = rmResult.rgb.mul(1.15);
      raymarchMaterial.opacityNode = rmResult.a;

      const singularityVolume = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 32, 32),
        raymarchMaterial
      );
      worldGroup.add(singularityVolume);

      // ================================================================
      // 3. SOP LAYER: KINETIC GYRO RINGS & MULTI-WINDOW SILK BRIDGES
      // ================================================================
      const ringMaterial = new THREE.MeshPhysicalNodeMaterial({
        color: '#dbeafe',
        metalness: 0.88,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        iridescence: 0.75,
        iridescenceIOR: 1.38,
        transparent: true,
        opacity: 0.72,
      });

      const gyroGroup = new THREE.Group();
      worldGroup.add(gyroGroup);

      const gyroRings: THREE.Mesh[] = [];
      const ringConfigs = [
        { radius: 3.85, tube: 0.028 },
        { radius: 4.55, tube: 0.022 },
        { radius: 5.35, tube: 0.018 },
      ];
      for (const cfg of ringConfigs) {
        const ringGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 20, 128);
        const ringMesh = new THREE.Mesh(ringGeo, ringMaterial);
        gyroGroup.add(ringMesh);
        gyroRings.push(ringMesh);
      }

      // Pool of Multi-Window Silk Energy Bridges (up to 8 remote windows)
      const MAX_BRIDGES = 8;
      const BRIDGE_SEGMENTS = 36;
      const bridgeMaterial = new THREE.LineBasicMaterial({
        color: '#a78bfa',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      });
      const bridgePool: THREE.Line[] = [];
      for (let b = 0; b < MAX_BRIDGES; b++) {
        const bGeo = new THREE.BufferGeometry();
        bGeo.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array((BRIDGE_SEGMENTS + 1) * 3), 3)
        );
        const line = new THREE.Line(bGeo, bridgeMaterial);
        line.visible = false;
        line.frustumCulled = false;
        worldGroup.add(line);
        bridgePool.push(line);
      }

      // Shockwave Visual Torus Pool
      const MAX_SHOCKWAVES = 4;
      const shockRingGeo = new THREE.TorusGeometry(1, 0.035, 12, 96);
      const shockMeshes: THREE.Mesh[] = [];
      const shockMaterials: THREE.MeshBasicNodeMaterial[] = [];
      for (let s = 0; s < MAX_SHOCKWAVES; s++) {
        const sMat = new THREE.MeshBasicNodeMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        sMat.colorNode = tslColor('#7dd3fc').mul(2.1);
        const sMesh = new THREE.Mesh(shockRingGeo, sMat);
        sMesh.visible = false;
        worldGroup.add(sMesh);
        shockMeshes.push(sMesh);
        shockMaterials.push(sMat);
      }

      // Interaction Indicator Beacon (Local + Remote)
      const beaconGeo = new THREE.IcosahedronGeometry(0.16, 1);
      const localBeaconMat = new THREE.MeshBasicNodeMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.9,
      });
      localBeaconMat.colorNode = tslColor('#38bdf8').mul(2.4);
      const localBeacon = new THREE.Mesh(beaconGeo, localBeaconMat);
      worldGroup.add(localBeacon);

      // ================================================================
      // 4. TOP LAYER: CINEMATIC POST-PROCESSING PIPELINE
      // ================================================================
      let bloomPass: any = null;
      let dofPass: any = null;
      let chromaPass: any = null;
      let flarePass: any = null;

      const uFocusDist = uniform(16.0);
      const uFocalLen = uniform(initialPreset.dofFocalLength);
      const uBokehScale = uniform(initialPreset.dofBokehScale);
      const uChromaStrength = uniform(initialPreset.chromaticAmount);
      const uFlareThreshold = uniform(initialPreset.lensflareThreshold);

      if (!isSoftwareGl) {
        try {
          renderPipeline = new THREE.RenderPipeline(renderer);
          const scenePass = pass(scene, camera);

          const sceneColor = scenePass.getTextureNode('output');
          const viewZNode = scenePass.getViewZNode();

          bloomPass = bloom(
            sceneColor,
            initialPreset.bloomStrength,
            initialPreset.bloomRadius,
            initialPreset.bloomThreshold
          );

          flarePass = lensflare(bloomPass, {
            ghostTint: vec3(0.55, 0.78, 1.0),
            threshold: uFlareThreshold,
            ghostSamples: float(4),
            ghostSpacing: float(0.28),
            ghostAttenuationFactor: float(22),
          });

          const hdrComposite = sceneColor.add(bloomPass).add(flarePass.mul(0.38));
          dofPass = dof(hdrComposite, viewZNode, uFocusDist, uFocalLen, uBokehScale);
          chromaPass = chromaticAberration(dofPass, uChromaStrength, vec2(0.5, 0.5), float(1.12));

          renderPipeline.outputNode = chromaPass;
        } catch (pipeErr) {
          console.warn('Post-processing pipeline unavailable, rendering directly:', pipeErr);
          renderPipeline = null;
        }
      }

      // Resize Handler
      const handleResize = () => {
        if (!renderer) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      // Context loss safety
      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      domEl.addEventListener('webglcontextlost', handleContextLost);

      // ================================================================
      // 5. ANIMATION LOOP (Zero-GC + Software-GL Fence Pacing)
      // ================================================================
      let lastTimeMs = performance.now();
      let fpsFrames = 0;
      let fpsAccum = 0;
      let currentFps = 60;
      let lastTelemetryPush = 0;

      const afterDraw = (cb: () => void) => {
        const gl = (renderer as any)?.getContext?.() as WebGL2RenderingContext | undefined;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const tick = () => {
        if (disposed || !renderer) return;

        const nowMs = performance.now();
        const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
        lastTimeMs = nowMs;
        const elapsedSec = nowMs * 0.001;

        // FPS Counter
        fpsFrames++;
        fpsAccum += dt;
        if (fpsAccum >= 0.5) {
          currentFps = Math.round(fpsFrames / fpsAccum);
          fpsFrames = 0;
          fpsAccum = 0;
        }

        // Smoothly morph VFX Preset uniforms
        const targetPreset = VFX_PRESETS[presetRef.current];
        const dampRate = 4.5;
        const tDamp = 1 - Math.exp(-dampRate * dt);
        _colorA.set(targetPreset.deepColor);
        smoothPreset.deep.lerp(_colorA, tDamp);
        _colorA.set(targetPreset.midColor);
        smoothPreset.mid.lerp(_colorA, tDamp);
        _colorA.set(targetPreset.rimColor);
        smoothPreset.rim.lerp(_colorA, tDamp);
        _colorA.set(targetPreset.particleLowColor);
        smoothPreset.pLow.lerp(_colorA, tDamp);
        _colorA.set(targetPreset.particleHighColor);
        smoothPreset.pHigh.lerp(_colorA, tDamp);

        smoothPreset.curlFreq = expDamp(smoothPreset.curlFreq, targetPreset.curlFreq, dampRate, dt);
        smoothPreset.curlAmp = expDamp(smoothPreset.curlAmp, targetPreset.curlAmp, dampRate, dt);
        smoothPreset.swirlSpeed = expDamp(smoothPreset.swirlSpeed, targetPreset.swirlSpeed, dampRate, dt);
        smoothPreset.ior = expDamp(smoothPreset.ior, targetPreset.ior, dampRate, dt);
        smoothPreset.dispersion = expDamp(smoothPreset.dispersion, targetPreset.dispersion, dampRate, dt);
        smoothPreset.bloomStrength = expDamp(smoothPreset.bloomStrength, targetPreset.bloomStrength, dampRate, dt);
        smoothPreset.bloomRadius = expDamp(smoothPreset.bloomRadius, targetPreset.bloomRadius, dampRate, dt);
        smoothPreset.bloomThreshold = expDamp(smoothPreset.bloomThreshold, targetPreset.bloomThreshold, dampRate, dt);
        smoothPreset.dofFocalLength = expDamp(smoothPreset.dofFocalLength, targetPreset.dofFocalLength, dampRate, dt);
        smoothPreset.dofBokehScale = expDamp(smoothPreset.dofBokehScale, targetPreset.dofBokehScale, dampRate, dt);
        smoothPreset.chromaticAmount = expDamp(smoothPreset.chromaticAmount, targetPreset.chromaticAmount, dampRate, dt);
        smoothPreset.lensflareThreshold = expDamp(smoothPreset.lensflareThreshold, targetPreset.lensflareThreshold, dampRate, dt);

        (uDeepColor.value as THREE.Color).copy(smoothPreset.deep);
        (uMidColor.value as THREE.Color).copy(smoothPreset.mid);
        (uRimColor.value as THREE.Color).copy(smoothPreset.rim);
        (uParticleLow.value as THREE.Color).copy(smoothPreset.pLow);
        (uParticleHigh.value as THREE.Color).copy(smoothPreset.pHigh);
        uCurlFreq.value = smoothPreset.curlFreq;
        uCurlAmp.value = smoothPreset.curlAmp;
        uSwirlSpeed.value = smoothPreset.swirlSpeed;
        uIor.value = smoothPreset.ior;
        uDispersion.value = smoothPreset.dispersion;

        // Multi-window spatial state & bounds
        const self = latestPropsRef.current.getSelfState();
        const bounds = calculateWorldBounds(self);
        const peers: WindowState[] = Array.from<WindowState>(peersRef.current.values());

        // Drain incoming shockwaves
        const wallNow = Date.now();
        while (eventQueueRef.current.length > 0) {
          const ev = eventQueueRef.current.shift();
          if (ev && ev.type === 'SHOCKWAVE') {
            activeShockwaves.push({
              wx: ev.x,
              wy: ev.y,
              startTime: wallNow,
              intensity: ev.intensity ?? 1.0,
            });
            shockSpring.impulse(9.0);
          }
        }
        activeShockwaves = activeShockwaves.filter((sw) => wallNow - sw.startTime < 2600);

        // Embodied Window Inertia
        const winDX = window.screenX - prevWinX;
        const winDY = window.screenY - prevWinY;
        prevWinX = window.screenX;
        prevWinY = window.screenY;
        if (Math.abs(winDX) > 0.5 || Math.abs(winDY) > 0.5) {
          inertiaSpring.impulse(-winDX * 0.45, winDY * 0.45, 0);
        }
        inertiaSpring.setTarget(0, 0, 0);
        inertiaSpring.step(dt);

        // Shared World-to-Local Singularity Projection
        const localCenterCssX = bounds.centerX - (self.x + self.w / 2);
        const localCenterCssY = bounds.centerY - (self.y + self.h / 2);
        worldOffsetSpring.setTarget(
          localCenterCssX * PIXELS_TO_WORLD,
          -localCenterCssY * PIXELS_TO_WORLD,
          0
        );
        worldOffsetSpring.step(dt);

        worldGroup.position.set(
          worldOffsetSpring.x.value,
          worldOffsetSpring.y.value,
          worldOffsetSpring.z.value
        );
        (uSingularityPos.value as THREE.Vector3).copy(worldGroup.position);

        // Determine primary local interaction source in Singularity-Local 3D space
        let srcScreenX = self.mouseX;
        let srcScreenY = self.mouseY;
        let srcZ = 1.2;
        let modeIdx = 0;
        let forcePower = 1.0;

        if (self.interactionMode === 'WIND') {
          modeIdx = 1;
          srcScreenX = self.faceX || self.x + self.w / 2;
          srcScreenY = self.faceY || self.y + self.h / 2;
          forcePower = 0.25 + (self.blowIntensity || 0) * 1.65;
        } else if (self.interactionMode === 'HAND') {
          modeIdx = 2;
          srcScreenX = self.handX || self.x + self.w / 2;
          srcScreenY = self.handY || self.y + self.h / 2;
          srcZ = 1.0 + (self.handZ || 0) * 2.5;
        }

        const attrLocalX = (srcScreenX - bounds.centerX) * PIXELS_TO_WORLD;
        const attrLocalY = -(srcScreenY - bounds.centerY) * PIXELS_TO_WORLD;
        (uAttractor.value as THREE.Vector3).set(attrLocalX, attrLocalY, srcZ);
        localBeacon.position.set(attrLocalX, attrLocalY, srcZ);
        const beaconScale = 1 + (self.blowIntensity || 0) * 1.4 + (self.handPinch || 0) * 1.1;
        localBeacon.scale.setScalar(beaconScale);
        localBeacon.rotation.y += dt * 1.8;

        // Excitement & Shockwave Springs
        const peerProx = peers.length > 0 ? Math.min(1, 0.45 + peers.length * 0.22) : 0.15;
        const bioEnergy = Math.max(self.blowIntensity || 0, self.handPinch || 0, self.handSpread || 0);
        excitementSpring.target = Math.min(1.6, peerProx * 0.65 + bioEnergy * 0.95);
        excitementSpring.step(dt);

        shockSpring.target = 0;
        shockSpring.step(dt);
        const shockEnergy = clampShock(shockSpring.value * 0.12);

        // Camera Parallax & Dynamic FOV Choreography
        const normX = ((srcScreenX - self.x) / Math.max(self.w, 1) - 0.5) * 2;
        const normY = ((srcScreenY - self.y) / Math.max(self.h, 1) - 0.5) * 2;
        parallaxSpring.setTarget(normX * 1.15, -normY * 0.85, 0);
        parallaxSpring.step(dt);

        camera.position.x = parallaxSpring.x.value;
        camera.position.y = parallaxSpring.y.value + Math.sin(elapsedSec * 0.45) * 0.15;
        camera.lookAt(worldGroup.position.x * 0.25, worldGroup.position.y * 0.25, 0);

        fovSpring.target = 50 + shockEnergy * 6.5 + (self.handSpread || 0) * 5.5 + (self.blowIntensity || 0) * 3.5;
        fovSpring.step(dt);
        if (Math.abs(camera.fov - fovSpring.value) > 0.02) {
          camera.fov = fovSpring.value;
          camera.updateProjectionMatrix();
        }

        // Update GPU Compute Uniforms
        uTime.value = elapsedSec;
        uDt.value = dt;
        uExcitement.value = excitementSpring.value;
        uShock.value = shockEnergy;
        (uInertia.value as THREE.Vector3).set(
          inertiaSpring.x.value,
          inertiaSpring.y.value,
          0
        );
        uForceMode.value = modeIdx;
        uForceStrength.value = forcePower;
        uHandPinch.value = self.handPinch || 0;
        uHandSpread.value = self.handSpread || 0;

        // Latest Shockwave Uniform for Particle Impulse
        if (activeShockwaves.length > 0) {
          const latestSw = activeShockwaves[activeShockwaves.length - 1];
          const ageSec = (wallNow - latestSw.startTime) / 1000;
          const progress = Math.min(1, ageSec / 2.4);
          const easeOut = 1 - Math.pow(1 - progress, 3);
          (uShockOrigin.value as THREE.Vector3).set(
            (latestSw.wx - bounds.centerX) * PIXELS_TO_WORLD,
            -(latestSw.wy - bounds.centerY) * PIXELS_TO_WORLD,
            0
          );
          uShockRadius.value = easeOut * 18.0;
          uShockActive.value = (1 - progress) * latestSw.intensity;
        } else {
          uShockActive.value = 0;
        }

        // Update Visual Shockwave Torus Rings
        for (let s = 0; s < MAX_SHOCKWAVES; s++) {
          const mesh = shockMeshes[s];
          const mat = shockMaterials[s];
          const sw = activeShockwaves[s];
          if (sw) {
            const ageSec = (wallNow - sw.startTime) / 1000;
            const progress = Math.min(1, ageSec / 2.4);
            const easeOut = 1 - Math.pow(1 - progress, 3);
            mesh.visible = true;
            mesh.position.set(
              (sw.wx - bounds.centerX) * PIXELS_TO_WORLD,
              -(sw.wy - bounds.centerY) * PIXELS_TO_WORLD,
              0
            );
            const r = Math.max(0.1, easeOut * 16.0);
            mesh.scale.set(r, r, 1 + (1 - progress) * 2.5);
            mat.opacity = (1 - progress) * 0.72;
          } else {
            mesh.visible = false;
          }
        }

        // Rotate Kinetic Gyro Rings
        const spinMult = 1 + excitementSpring.value * 0.9 + (self.blowIntensity || 0) * 1.4;
        gyroRings.forEach((ring, idx) => {
          const dir = idx % 2 === 0 ? 1 : -1;
          ring.rotation.x += dt * (0.22 + idx * 0.11) * dir * spinMult;
          ring.rotation.y += dt * (0.31 + idx * 0.09) * -dir * spinMult;
          const ringScale = 1 + (self.handSpread || 0) * 0.25 + shockEnergy * 0.12;
          ring.scale.setScalar(ringScale);
        });

        // Update Multi-Window Silk Bridges
        for (let b = 0; b < MAX_BRIDGES; b++) {
          const line = bridgePool[b];
          const peer = peers[b];
          if (!peer) {
            line.visible = false;
            continue;
          }
          line.visible = true;
          const pCX = (peer.x + peer.w / 2 - bounds.centerX) * PIXELS_TO_WORLD;
          const pCY = -(peer.y + peer.h / 2 - bounds.centerY) * PIXELS_TO_WORLD;
          const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i <= BRIDGE_SEGMENTS; i++) {
            const t = i / BRIDGE_SEGMENTS;
            const lx = pCX * (1 - t);
            const ly = pCY * (1 - t) + Math.sin(t * Math.PI * 2 + elapsedSec * 2.2 + b) * 0.35 * Math.sin(t * Math.PI);
            const lz = Math.sin(t * Math.PI) * 1.6;
            arr[i * 3] = lx;
            arr[i * 3 + 1] = ly;
            arr[i * 3 + 2] = lz;
          }
          posAttr.needsUpdate = true;
        }

        // Update Post-Processing Uniforms
        if (bloomPass) {
          bloomPass.strength.value = smoothPreset.bloomStrength + shockEnergy * 0.35;
          bloomPass.radius.value = smoothPreset.bloomRadius;
          bloomPass.threshold.value = smoothPreset.bloomThreshold;
        }
        if (dofPass) {
          _vec3A.copy(worldGroup.position).sub(camera.position);
          uFocusDist.value = Math.max(4.0, _vec3A.length() + smoothPreset.dofFocusOffset);
          uFocalLen.value = smoothPreset.dofFocalLength;
          uBokehScale.value = smoothPreset.dofBokehScale;
        }
        if (chromaPass) {
          uChromaStrength.value =
            smoothPreset.chromaticAmount + shockEnergy * 0.85 + (self.blowIntensity || 0) * 0.45;
        }
        if (flarePass) {
          uFlareThreshold.value = smoothPreset.lensflareThreshold;
        }

        // Execute Compute Shader + Render Pipeline
        renderer.compute(computeUpdate);
        if (renderPipeline) {
          renderPipeline.render();
        } else {
          renderer.render(scene, camera);
        }

        // Push throttled telemetry (4Hz)
        if (nowMs - lastTelemetryPush > 250) {
          lastTelemetryPush = nowMs;
          latestPropsRef.current.onTelemetry({
            backend: isWebGPUBackend ? 'WebGPU' : 'WebGL2',
            fps: currentFps,
            particleCount: PARTICLE_COUNT,
            cameraActive: latestPropsRef.current.cameraActive,
            cameraError: latestPropsRef.current.cameraError,
            activeGesture: latestPropsRef.current.activeGesture,
          });
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        window.removeEventListener('resize', handleResize);
        domEl.removeEventListener('webglcontextlost', handleContextLost);
        particleMaterial.dispose();
        raymarchMaterial.dispose();
        ringMaterial.dispose();
        bridgeMaterial.dispose();
        localBeaconMat.dispose();
        singularityVolume.geometry.dispose();
        beaconGeo.dispose();
        shockRingGeo.dispose();
        gyroRings.forEach((r) => r.geometry.dispose());
        bridgePool.forEach((l) => l.geometry.dispose());
        shockMaterials.forEach((m) => m.dispose());
        pmremTexture?.dispose();
      };
    };

    let cleanupScene: (() => void) | undefined;
    initEngine()
      .then((cleanup) => {
        cleanupScene = cleanup;
      })
      .catch((err) => {
        console.error('Failed to initialize Three.js WebGPU/TSL engine:', err);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointerdown', handlePointerDown);
      cleanupScene?.();
      if (renderer) {
        if (renderer.domElement && renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        renderer.dispose();
        renderer = null;
      }
    };
  }, [peersRef, eventQueueRef]);

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
};

function clampShock(v: number): number {
  return Math.max(0, Math.min(1.5, v));
}