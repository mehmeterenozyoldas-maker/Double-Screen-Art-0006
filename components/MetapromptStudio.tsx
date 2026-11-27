import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { MetapromptConfig, VfxPresetId } from '../types';
import { VFX_PRESETS } from '../constants';
import { generateMasterMetaprompt } from '../utils/metapromptGenerator';

interface MetapromptStudioProps {
  isOpen: boolean;
  onClose: () => void;
  config: MetapromptConfig;
  setConfig: React.Dispatch<React.SetStateAction<MetapromptConfig>>;
}

interface ModuleToggleItem {
  key: keyof Pick<
    MetapromptConfig,
    | 'gpgpuParticles'
    | 'raymarchedGlass'
    | 'springChoreography'
    | 'cinematicPostFx'
    | 'multiWindowSync'
    | 'mediapipeInputs'
  >;
  label: string;
  detail: string;
}

const MODULE_ITEMS: ModuleToggleItem[] = [
  {
    key: 'gpgpuParticles',
    label: 'GPGPU Curl-Noise Compute',
    detail: '65,536-particle GPU advection & force wells',
  },
  {
    key: 'raymarchedGlass',
    label: 'Raymarched Liquid Glass SDF',
    detail: 'Smooth-union metaballs & RGB dispersion',
  },
  {
    key: 'springChoreography',
    label: 'Kinetic Spring Rig',
    detail: 'Second-order inertia, parallax & FOV breathing',
  },
  {
    key: 'cinematicPostFx',
    label: 'Cinematic Post-FX Pipeline',
    detail: 'MRT Bloom, Bokeh DOF, Lensflare & Chromatic',
  },
  {
    key: 'multiWindowSync',
    label: 'Multi-Window Spatial Sync',
    detail: 'BroadcastChannel shared screen-space world',
  },
  {
    key: 'mediapipeInputs',
    label: 'MediaPipe Face & Hand Sculpt',
    detail: 'Single-stream blow gust & 21-point hand gestures',
  },
];

export const MetapromptStudio: React.FC<MetapromptStudioProps> = ({
  isOpen,
  onClose,
  config,
  setConfig,
}) => {
  const [copied, setCopied] = useState(false);

  const generatedPrompt = useMemo(() => generateMasterMetaprompt(config), [config]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = generatedPrompt;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `touchdesigner-web3d-metaprompt-${config.presetId}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleModule = (key: ModuleToggleItem['key']) => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      data-hud-interactive="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070B]/85 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="TouchDesigner 3D VFX Metaprompt Studio"
    >
      <div className="flex h-full max-h-[86vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F17] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              Metaprompt Studio
            </h2>
            <p className="text-xs text-slate-400">
              Compose and export a TouchDesigner-grade 3D VFX & motion design specification
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Metaprompt'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Metaprompt Studio"
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Split Content */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[340px_1fr]">
          {/* Left Configuration Column */}
          <div className="studio-scroll overflow-y-auto border-b border-white/10 p-5 lg:border-b-0 lg:border-r space-y-6">
            {/* Render Target */}
            <div>
              <div className="mb-2 text-xs font-medium text-slate-400">Shader & Compute Stack</div>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#070A10] p-1">
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, targetStack: 'webgpu-tsl' }))}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    config.targetStack === 'webgpu-tsl'
                      ? 'bg-sky-400/15 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  WebGPU + TSL
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, targetStack: 'webgl2-glsl' }))}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    config.targetStack === 'webgl2-glsl'
                      ? 'bg-sky-400/15 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  WebGL2 + GLSL
                </button>
              </div>
            </div>

            {/* Deployment Profile */}
            <div>
              <div className="mb-2 text-xs font-medium text-slate-400">Target Scale</div>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#070A10] p-1">
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, intensityProfile: 'installation' }))}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    config.intensityProfile === 'installation'
                      ? 'bg-violet-400/15 text-violet-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Installation
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, intensityProfile: 'interactive-web' }))}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    config.intensityProfile === 'interactive-web'
                      ? 'bg-violet-400/15 text-violet-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Interactive Web
                </button>
              </div>
            </div>

            {/* Aesthetic Seed */}
            <div>
              <div className="mb-2 text-xs font-medium text-slate-400">Aesthetic Look Seed</div>
              <div className="flex flex-col gap-1.5">
                {(Object.keys(VFX_PRESETS) as VfxPresetId[]).map((pid) => {
                  const preset = VFX_PRESETS[pid];
                  const active = config.presetId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, presetId: pid }))}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400/40 bg-sky-400/10 text-white'
                          : 'border-white/5 bg-[#070A10] text-slate-300 hover:border-white/15'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.swatch }}
                        />
                        <span className="text-xs font-medium">{preset.name}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        IOR {preset.ior.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modular TouchDesigner Systems */}
            <div>
              <div className="mb-2 text-xs font-medium text-slate-400">Included VFX Modules</div>
              <div className="space-y-2">
                {MODULE_ITEMS.map((item) => {
                  const enabled = config[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleModule(item.key)}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        enabled
                          ? 'border-white/15 bg-white/[0.04] text-slate-100'
                          : 'border-white/5 bg-transparent text-slate-500 hover:border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium">{item.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.detail}</div>
                      </div>
                      <span
                        className={`mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          enabled ? 'bg-sky-400' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`h-3 w-3 rounded-full bg-slate-950 transition-transform ${
                            enabled ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Live Metaprompt Output */}
          <div className="studio-scroll flex min-h-0 flex-col overflow-y-auto bg-[#070A10] p-6">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
              <span>Generated Specification</span>
              <span className="font-mono-tabular">{generatedPrompt.length.toLocaleString()} chars</span>
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono-tabular text-xs leading-relaxed text-slate-200 selection:bg-sky-400/30">
              {generatedPrompt}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
