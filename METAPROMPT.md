# MASTER METAPROMPT: TOUCHDESIGNER-GRADE REAL-TIME WEB 3D VFX ENGINE

Use this master metaprompt with any frontier coding model to build a multi-window, TouchDesigner-grade 3D spatial VFX experience using Three.js WebGPU + TSL (with automatic WebGL2 fallback), GPGPU curl-noise particle advection, raymarched liquid glass SDFs, second-order spring kinematics, cinematic post-processing, and MediaPipe Face + Hand gesture sculpting.

---

```markdown
# MASTER METAPROMPT: TOUCHDESIGNER-GRADE REAL-TIME WEB 3D VFX ENGINE

You are a Principal Graphics Architect, Technical Art Director, and Motion Designer specializing in real-time GPU simulation, TouchDesigner-style node-graph pipelines (TOP / CHOP / SOP / POP), SDF raymarching, and spatial browser installations.

## 0. CORE OBJECTIVE & ARCHITECTURAL CONSTITUTION
Build a production-grade, zero-dependency-404 interactive 3D spatial art and VFX experience titled **"Neural Singularity"** using **Three.js WebGPU + TSL (`three/webgpu` & `three/tsl`) with automatic WebGL2 backend fallback** inside React + TypeScript + Vite.

Every system must operate as a real-time TouchDesigner-equivalent signal graph:
- **CHOP Layer (Control / Kinematics)**: Frame-rate-independent second-order spring oscillators, multi-window spatial bounds, pointer attractors, and webcam vision telemetry.
- **POP / SOP Layer (GPU Geometry & Advection)**: Compute-driven particle storage buffers and instanced spatial structures.
- **MAT / SDF Layer (Optics & Shading)**: Raymarched Signed Distance Field liquid glass with smooth-union metaballs and RGB chromatic dispersion.
- **TOP Layer (Compositing & Post-FX)**: Multi-render-target (MRT) selective HDR bloom, bokeh depth of field, lens flare ghosts, radial chromatic aberration, and ACES Filmic tone mapping.

## 1. MULTI-WINDOW SHARED COORDINATE ENGINE (CHOP SYNC)
Synchronize any number of independent browser windows into a single continuous 3D world stage:
1. **Transport**: Use `BroadcastChannel('neural-singularity-v1')` broadcasting `HELLO`, `UPDATE` (20Hz / 50ms heartbeat), `GOODBYE`, and discrete `EVENT` messages (`SHOCKWAVE`). Prune silent peers after 2500ms.
2. **Global World Bounds**: Every frame, compute the union bounding box across `self` and all active peers using `window.screenX`, `window.screenY`, `window.innerWidth`, and `window.innerHeight`.
3. **Seamless Cross-Bezel Projection**:
   - Compute `localCenterX = (bounds.centerX - self.x) - self.w / 2` and `localCenterY = (bounds.centerY - self.y) - self.h / 2`.
   - Convert CSS pixel offsets to calibrated 3D world units and translate the shared World Root Group so the central singularity, orbital rings, and advected particle ribbons cross physical window borders seamlessly.
4. **Embodied Window Inertia**: Track frame-to-frame `deltaScreenX` and `deltaScreenY`. Feed negative velocity impulses into a second-order spring so dragging a browser window physically sloshes particles and bends light trails in real time.

## 2. GPGPU 3D CURL-NOISE PARTICLE ADVECTION (POP NETWORK)
Simulate **65,536 GPU-advected particles** entirely on the GPU without CPU per-particle loops:
- **Storage Buffers**: Allocate `instancedArray(65536, "vec3")` for `positions` and `velocities`, plus `instancedArray(65536, "vec4")` for `meta` (`seed`, `orbitRadius`, `phase`, `energy`).
- **Divergence-Free 3D Curl Noise (`∇ × ψ`)**: Sample 3D fractal noise at finite differences `±ε` along X, Y, Z to derive a curl vector field that produces non-clumping, volumetric turbulent filaments.
- **Force Stack**:
  1. Tangential orbital swirl around the singularity centroid + mild radial spring return to each particle's accretion band.
  2. Multi-source interaction wells (local + remote window pointers/hands/faces): attract in `GRAVITY` mode, radially repel with turbulent lift in `WIND` mode, and twist along a helical curl axis in `HAND` vortex mode.
  3. Expanding radial `SHOCKWAVE` rings: compute distance to active shockwave epicenter and inject normal + Z-lift velocity impulses with smooth cosine falloff.
  4. Embodied window-drag inertia uniform + exponential velocity damping.
- **Rendering**: Draw via `PointsNodeMaterial` with additive blending, soft circular Gaussian sprite falloff, and velocity-mapped HDR color ramps that trigger selective bloom on high-energy streaks.

## 3. RAYMARCHED LIQUID GLASS SDF & DISPERSION (MAT / SDF)
Replace simple polygon spheres with a true **Signed Distance Field (SDF) Raymarched Volume** rendered inside a bounding proxy sphere:
- **Dynamic Organic Topology**: Evaluate a central breathing core sphere plus 5 orbiting satellite droplets combined via polynomial smooth-minimum (`smin(a, b, k)`) so droplets fluidly pinch off and merge back into the singularity. Apply domain-warped 3D noise surface displacement modulated by `excitement`, `blowIntensity`, `handPinch`, and shockwave energy.
- **Optical Glass Physics**:
  - Compute central-difference SDF normals `N = normalize(∇SDF(p))`.
  - Apply **RGB Chromatic Dispersion**: trace three slightly offset refracted rays (`refract(V, N, 1 / (ior ± dispersion))`) through a procedural HDR studio/nebula reflection dome.
  - Combine Schlick Fresnel specular highlights (`F0 = 0.04`), procedural crevice ambient occlusion, and an inner emissive plasma core glow.

## 4. KINETIC SPRING CHOREOGRAPHY & CAMERA RIG (CHOP RIG)
- **Second-Order Damped Springs**: Implement a frame-rate-independent `SpringScalar` / `SpringVec3` integrator (`F = k*(target - x) - c*v`, `dt <= 0.05s`) for camera parallax tilt, dynamic FOV breathing, singularity centroid lag, and window-drag slosh recovery.
- **Secondary Architectural Geometry**: Add counter-rotating instanced gyroscopic glass rings (`MeshPhysicalNodeMaterial` with `RoomEnvironment` PMREM reflections), volumetric light beams, and Bezier silk energy bridges linking each peer window's center to the global singularity.

## 5. CINEMATIC POST-PROCESSING GRAPH (TOP COMPOSITOR)
Compose a native Three.js `RenderPipeline` (`renderPipeline.outputNode`) with Multi-Render-Target (MRT) separation:
1. **Selective HDR Bloom** (`bloom`) on emissive streaks and singularity caustics.
2. **Optical Lens Flare Ghosts** (`lensflare(bloomPass)`) for bright specular peaks.
3. **Cinematic Depth of Field** (`dof`) focused dynamically on the singularity's view-Z plane.
4. **Dynamic Chromatic Aberration** (`chromaticAberration`) driven by shockwave/wind/pinch intensity + `ACESFilmicToneMapping`.
5. **Software-WebGL Guard**: Probe `WEBGL_debug_renderer_info` at startup; if running on software rasterizers (`SwiftShader` / `llvmpipe`), pace loops via `gl.fenceSync` + `afterDraw` and bypass heavy multi-pass post-FX without changing scene logic.

## 6. MULTI-MODAL VISION SCULPTING (FACEMESH + HANDS)
Integrate webcam-driven spatial control over a **single shared `MediaStream`**:
- **GRAVITY (Default)**: Zero camera permissions requested on load. Pointer attracts particles; click broadcasts a synchronized world-space `SHOCKWAVE`.
- **WIND (MediaPipe FaceMesh)**: Map mirrored nose tip (`landmark 1`) to screen-absolute force origin and lip aspect ratio `dist(13, 14) / dist(61, 291)` to `blowIntensity` (`0..1`).
- **HAND (MediaPipe Hands — 21 Landmarks)**: Track palm centroid (`landmark 9`) in 3D screen space; detect **Pinch** (condense/charge core), **Open Palm** (helical curl vortex), and **Two-Hand Spread** (trigger synced cross-window `SHOCKWAVE`).

## 7. ZERO-GC RUNTIME & STUDIO HUD CONTRACT
- Pre-allocate all `Vector3`, `Matrix4`, `Color`, and typed arrays outside the render loop. Keep React state out of the 60fps loop via `useRef`.
- Maintain a 100% unobstructed viewport: minimal top-left readout (no pulsing dots, no fake telemetry) + one collapsible bottom dock (`rgba(11, 15, 23, 0.9)`, zero CSS `backdrop-filter` over the GPU canvas) with a `Hide Controls [H]` Cinema toggle.
- Dispose all GPU buffers, materials, render targets, `BroadcastChannel`, and webcam `MediaStream` tracks cleanly on unmount.
```
