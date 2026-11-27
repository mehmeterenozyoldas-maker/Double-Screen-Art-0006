import { MetapromptConfig } from '../types';
import { VFX_PRESETS } from '../constants';

export function generateMasterMetaprompt(config: MetapromptConfig): string {
  const preset = VFX_PRESETS[config.presetId];
  const isWebGPU = config.targetStack === 'webgpu-tsl';

  const sections: string[] = [];

  sections.push(`# MASTER METAPROMPT: TOUCHDESIGNER-GRADE REAL-TIME WEB 3D VFX ENGINE

You are a Principal Graphics Architect, Technical Art Director, and Motion Designer specializing in real-time GPU simulation, TouchDesigner-style node-graph pipelines (TOP / CHOP / SOP / POP), SDF raymarching, and spatial browser installations.

## 0. CORE OBJECTIVE & ARCHITECTURAL CONSTITUTION
Build a production-grade, zero-dependency-404 interactive 3D spatial art and VFX experience titled **"Neural Singularity"** using **${isWebGPU ? 'Three.js WebGPU + TSL (`three/webgpu` & `three/tsl`) with automatic WebGL2 backend fallback' : 'Three.js WebGL2 + Custom GLSL 300 es + GPUComputationRenderer + EffectComposer'}** inside React + TypeScript + Vite.

Every system must operate as a real-time TouchDesigner-equivalent signal graph:
- **CHOP Layer (Control / Kinematics)**: Frame-rate-independent second-order spring oscillators, multi-window spatial bounds, pointer attractors, and webcam vision telemetry.
- **POP / SOP Layer (GPU Geometry & Advection)**: Compute-driven particle storage buffers and instanced spatial structures.
- **MAT / SDF Layer (Optics & Shading)**: Raymarched Signed Distance Field liquid glass with smooth-union metaballs and RGB chromatic dispersion.
- **TOP Layer (Compositing & Post-FX)**: Multi-render-target (MRT) selective HDR bloom, bokeh depth of field, lens flare ghosts, radial chromatic aberration, and ACES Filmic tone mapping.

Active Aesthetic Profile: **${preset.name}** (\`${preset.subtitle}\`)
- Deep Core Color: \`${preset.deepColor}\` · Mid Scattering: \`${preset.midColor}\` · Fresnel Rim: \`${preset.rimColor}\`
- Particle Velocity Ramp: \`${preset.particleLowColor}\` → \`${preset.particleHighColor}\`
- Target Deployment Mode: **${config.intensityProfile === 'installation' ? 'Multi-Display Gallery Installation (65,536+ particles, full HDR pipeline)' : 'High-FPS Interactive Web (adaptive DPR, responsive HUD)'}**`);

  if (config.multiWindowSync) {
    sections.push(`## 1. MULTI-WINDOW SHARED COORDINATE ENGINE (CHOP SYNC)
Synchronize any number of independent browser windows into a single continuous 3D world stage:
1. **Transport**: Use \`BroadcastChannel('neural-singularity-v1')\` broadcasting \`HELLO\`, \`UPDATE\` (20Hz / 50ms heartbeat), \`GOODBYE\`, and discrete \`EVENT\` messages (e.g., \`SHOCKWAVE\`). Prune silent peers after 2500ms.
2. **Global World Bounds**: Every frame, compute the union bounding box across \`self\` and all active peers using \`window.screenX\`, \`window.screenY\`, \`window.innerWidth\`, and \`window.innerHeight\`.
3. **Seamless Cross-Bezel Projection**:
   - Compute \`localCenterX = (bounds.centerX - self.x) - self.w / 2\` and \`localCenterY = (bounds.centerY - self.y) - self.h / 2\`.
   - Convert CSS pixel offsets to calibrated 3D world units (\`PIXELS_TO_WORLD = 0.015\`) and translate the shared World Root Group (or apply \`camera.setViewOffset\`) so the central singularity, orbital rings, and advected particle ribbons cross physical window borders seamlessly.
4. **Embodied Window Inertia**: Track frame-to-frame \`deltaScreenX = window.screenX - prevX\` and \`deltaScreenY = window.screenY - prevY\`. Feed negative velocity impulses into a second-order spring so dragging a browser window physically sloshes particles and bends light trails in real time.`);
  }

  if (config.gpgpuParticles) {
    sections.push(`## 2. GPGPU 3D CURL-NOISE PARTICLE ADVECTION (POP NETWORK)
Simulate **65,536 GPU-advected particles** entirely on the GPU without CPU per-particle loops:
- **Storage Buffers**: ${isWebGPU ? 'Allocate `instancedArray(65536, "vec3")` for `positions` and `velocities`, plus `instancedArray(65536, "vec4")` for `meta` (`seed`, `orbitRadius`, `phase`, `energy`).' : 'Allocate RGBA32F ping-pong `WebGLRenderTarget` textures via `GPUComputationRenderer` (256×256) storing `xyz` position/velocity and `w` energy.'}
- **Divergence-Free 3D Curl Noise (\`∇ × ψ\`)**:
  - Sample 3D fractal noise (\`curlFreq = ${preset.curlFreq}\`, \`curlAmp = ${preset.curlAmp}\`) at finite differences \`±ε\` along X, Y, Z to derive a curl vector field that creates non-clumping, volumetric turbulent filaments.
- **Force Stack (Per-Particle Compute Kernel)**:
  1. Tangential orbital swirl around the singularity centroid (\`swirlSpeed = ${preset.swirlSpeed}\`) + mild radial spring return to each particle's accretion band.
  2. Multi-source interaction wells (local + remote window pointers/hands/faces): attract in \`GRAVITY\` mode, radially repel with turbulent lift in \`WIND\` mode, and twist along a helical curl axis in \`HAND\` vortex mode.
  3. Expanding radial \`SHOCKWAVE\` rings: compute distance to active shockwave epicenter and inject normal + Z-lift velocity impulses with smooth cosine falloff.
  4. Embodied window-drag inertia uniform + exponential velocity damping (\`0.965\`).
- **Rendering**: Draw via ${isWebGPU ? '`PointsNodeMaterial`' : 'custom `ShaderMaterial` point cloud'} with additive blending, soft circular Gaussian sprite falloff, and velocity-mapped HDR color ramp (\`particleLowColor\` → \`particleHighColor\`) that triggers selective bloom on high-energy streaks.`);
  }

  if (config.raymarchedGlass) {
    sections.push(`## 3. RAYMARCHED LIQUID GLASS SDF & DISPERSION (MAT / SDF)
Replace simple polygon spheres with a true **Signed Distance Field (SDF) Raymarched Volume** rendered inside a bounding proxy sphere (\`THREE.BackSide\` or front-face ray origin):
- **Dynamic Organic Topology**:
  - Evaluate a central breathing core sphere plus 5 orbiting satellite droplets combined via polynomial smooth-minimum (\`smin(a, b, k)\`) so droplets fluidly pinch off and merge back into the singularity.
  - Apply domain-warped 3D FBM surface displacement modulated by \`excitement\`, \`blowIntensity\`, \`handPinch\`, and active shockwave energy.
- **Optical Glass Physics**:
  - Compute analytic/central-difference SDF normals \`N = normalize(∇SDF(p))\`.
  - Apply **RGB Chromatic Dispersion** (\`IOR = ${preset.ior}\`, \`dispersion = ${preset.dispersion}\`): trace three slightly offset refracted rays (\`refract(V, N, 1.0 / (ior ± dispersion))\`) through a procedural HDR studio/nebula reflection dome.
  - Combine Schlick Fresnel specular highlights (\`F0 = 0.04\`), procedural crevice ambient occlusion, and an inner emissive plasma core glow so the orb reads as heavy, wet, refractive liquid crystal.`);
  }

  if (config.springChoreography) {
    sections.push(`## 4. KINETIC SPRING CHOREOGRAPHY & CAMERA RIG (CHOP RIG)
Eliminate linear mechanical interpolation—all motion must exhibit physical mass and momentum:
- **Second-Order Damped Springs**: Implement a \`SpringScalar\` / \`SpringVec3\` integrator (\`F = k*(target - x) - c*v\`, \`dt\` clamped to \`<= 0.05s\`) for:
  - Camera parallax pitch/yaw driven by pointer/face/hand position.
  - Dynamic FOV breathing (\`50°\` baseline widening up to \`58°\` during high-energy shockwaves or two-hand spread gestures).
  - Singularity centroid lag & window-drag slosh recovery.
  - Smooth preset morphing via frame-rate-independent exponential damping (\`1 - exp(-lambda * dt)\`).
- **Secondary Architectural Geometry**: Add counter-rotating instanced gyroscopic glass rings (using \`MeshPhysicalNodeMaterial\` with \`RoomEnvironment\` PMREM reflections), volumetric light beams, and Bezier silk energy bridges linking each peer window's center to the global singularity.`);
  }

  if (config.cinematicPostFx) {
    sections.push(`## 5. CINEMATIC POST-PROCESSING GRAPH (TOP COMPOSITOR)
${isWebGPU
  ? 'Compose a native Three.js `RenderPipeline` (`renderPipeline.outputNode`) with Multi-Render-Target (MRT) separation:'
  : 'Compose a multi-pass HDR `EffectComposer` with `HalfFloatType` render targets:'}
1. **Selective HDR Bloom**: Extract high-luminance emissive energy (\`threshold: ${preset.bloomThreshold}\`, \`strength: ${preset.bloomStrength}\`, \`radius: ${preset.bloomRadius}\`) so only particle streaks, shockwave crests, and singularity caustics bloom without washing out dark space.
2. **Optical Lens Flare Ghosts**: Chain \`lensflare(bloomPass)\` (\`threshold: ${preset.lensflareThreshold}\`) to project subtle anamorphic/ghost reflections across the frame during energy peaks.
3. **Cinematic Depth of Field (DOF)**: Focus dynamically on the singularity's view-Z plane (\`focalLength: ${preset.dofFocalLength}\`, \`bokehScale: ${preset.dofBokehScale}\`) so foreground and far background particles melt into soft optical bokeh.
4. **Dynamic Chromatic Aberration & ACES Filmic Tone Mapping**: Drive radial RGB lens fringing (\`base: ${preset.chromaticAmount}\`) dynamically from shockwave/wind intensity, finalized with \`ACESFilmicToneMapping\`.
5. **Software-WebGL Guard**: Probe \`WEBGL_debug_renderer_info\` at startup; if running on software rasterizers (\`SwiftShader\` / \`llvmpipe\`), pace loops via \`gl.fenceSync\` + \`afterDraw\` and bypass expensive multi-pass post-FX without changing scene logic.`);
  }

  if (config.mediapipeInputs) {
    sections.push(`## 6. MULTI-MODAL VISION SCULPTING (FACEMESH + HANDS)
Integrate webcam-driven spatial control over a **single shared \`MediaStream\`** (never open duplicate camera streams):
- **Mode 1 — \`GRAVITY\` (Default)**: Zero camera permissions requested on load. Pointer attracts particles; click broadcasts a synchronized world-space \`SHOCKWAVE\`.
- **Mode 2 — \`WIND\` (MediaPipe FaceMesh)**:
  - Map mirrored nose tip (landmark \`1\`) to screen-absolute force origin.
  - Compute lip aspect ratio \`dist(13, 14) / dist(61, 291)\`; values \`> 0.5\` smoothly drive \`blowIntensity\` (\`0..1\`), blasting particles away and spinning volumetric rays.
- **Mode 3 — \`HAND\` (MediaPipe Hands — 21 Landmarks)**:
  - Track index/palm centroid (landmark \`9\`) in 3D screen space (\`handX\`, \`handY\`, \`handZ\`).
  - **Pinch (\`thumb 4\` ↔ \`index 8\`)**: Condenses & charges the singularity core with golden-amber energy.
  - **Open Palm**: Applies tangential helical curl vortex force around the hand cursor.
  - **Two-Hand Spread**: Measures inter-palm distance; rapid expansion triggers a synced cross-window \`SHOCKWAVE\` and widens camera FOV.`);
  }

  sections.push(`## 7. ZERO-GC RUNTIME & STUDIO HUD CONTRACT
- **Zero Per-Frame Allocations**: Pre-allocate all \`Vector3\`, \`Matrix4\`, \`Color\`, and typed arrays at setup. Store React callbacks/state in \`useRef\` so HUD updates never remount the GPU canvas.
- **100% Unobstructed Viewport**: Render a minimal top-left title + unboxed tabular node readout (no pulsing dots, no fake telemetry). Consolidate all controls (Mode Switch, Preset Selector, Topology Minimap Popover, New Window, Metaprompt Studio, Hide HUD \`[H]\`) inside a single collapsible bottom dock using solid dark obsidian surfaces (\`rgba(11, 15, 23, 0.9)\`) with **zero CSS \`backdrop-filter\`** over the GPU canvas.
- **Strict Cleanup**: Dispose geometries, materials, storage buffers, render targets, \`BroadcastChannel\`, and webcam \`MediaStream\` tracks on unmount.`);

  return sections.join('\n\n');
}
