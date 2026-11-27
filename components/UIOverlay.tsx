import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Hand,
  Map as MapIcon,
  MousePointer2,
  Plus,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  EngineTelemetry,
  InteractionMode,
  VfxPresetId,
  WindowState,
} from '../types';
import { VFX_PRESETS } from '../constants';

interface UIOverlayProps {
  myId: string;
  peerCount: number;
  peers: Map<string, WindowState>;
  interactionMode: InteractionMode;
  setInteractionMode: (mode: InteractionMode) => void;
  presetId: VfxPresetId;
  setPresetId: (id: VfxPresetId) => void;
  telemetry: EngineTelemetry;
  onOpenMetaprompt: () => void;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({
  myId,
  peerCount,
  peers,
  interactionMode,
  setInteractionMode,
  presetId,
  setPresetId,
  telemetry,
  onOpenMetaprompt,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showTopology, setShowTopology] = useState(false);
  const [popupNotice, setPopupNotice] = useState<string | null>(null);
  const [currentWin, setCurrentWin] = useState({
    x: window.screenX ?? 0,
    y: window.screenY ?? 0,
    w: window.innerWidth,
    h: window.innerHeight,
  });

  // Keyboard shortcut [H] for Cinema / Zen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Poll window geometry only when Topology popover is open
  useEffect(() => {
    if (!showTopology) return;
    const interval = setInterval(() => {
      const x = window.screenX ?? 0;
      const y = window.screenY ?? 0;
      const w = window.innerWidth;
      const h = window.innerHeight;
      setCurrentWin((prev) =>
        prev.x === x && prev.y === y && prev.w === w && prev.h === h ? prev : { x, y, w, h }
      );
    }, 180);
    return () => clearInterval(interval);
  }, [showTopology]);

  const openNewWindow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPopupNotice(null);

    const w = 620;
    const h = 620;
    const screenLeft = window.screenX ?? 0;
    const screenTop = window.screenY ?? 0;
    const screenWidth = window.screen.availWidth || window.innerWidth;

    let left = screenLeft + (window.outerWidth || window.innerWidth) + 12;
    let top = screenTop;

    if (left + w > screenLeft + screenWidth) {
      left = screenLeft + 44;
      top = screenTop + 44;
    }

    const features = `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes`;
    try {
      const newWin = window.open(window.location.href, '_blank', features);
      if (!newWin) {
        setPopupNotice('Pop-up blocked. Allow pop-ups in your browser bar to span across windows.');
      }
    } catch {
      setPopupNotice('Unable to spawn a sibling window in this embedded frame.');
    }
  };

  const { mapItems, viewBox } = useMemo(() => {
    if (!showTopology) return { mapItems: [] as WindowState[], viewBox: '0 0 100 100' };
    const list: WindowState[] = Array.from(peers.values());
    list.push({
      id: myId,
      x: currentWin.x,
      y: currentWin.y,
      w: currentWin.w,
      h: currentWin.h,
      mouseX: 0,
      mouseY: 0,
      lastSeen: Date.now(),
      interactionMode,
    });

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    list.forEach((w) => {
      minX = Math.min(minX, w.x);
      maxX = Math.max(maxX, w.x + w.w);
      minY = Math.min(minY, w.y);
      maxY = Math.max(maxY, w.y + w.h);
    });

    const padding = 220;
    minX -= padding;
    minY -= padding;
    const width = maxX + padding - minX;
    const height = maxY + padding - minY;
    return { mapItems: list, viewBox: `${minX} ${minY} ${width} ${height}` };
  }, [showTopology, peers, myId, currentWin, interactionMode]);

  const activePreset = VFX_PRESETS[presetId];

  return (
    <>
      {/* Minimal Top-Left Readout (Zero Pills, Zero Pulsing Dots) */}
      <header className="pointer-events-none fixed top-5 left-6 z-20 select-none">
        <h1 className="font-display text-lg font-bold tracking-tight text-white/95">
          Neural Singularity
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-slate-400">
          <span>{peerCount} {peerCount === 1 ? 'Window' : 'Windows'}</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.particleCount.toLocaleString()} Particles</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.backend}</span>
          <span aria-hidden="true">·</span>
          <span>{telemetry.fps} FPS</span>
          {interactionMode === 'HAND' && telemetry.cameraActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">Gesture: {telemetry.activeGesture}</span>
            </>
          )}
          {interactionMode === 'WIND' && telemetry.cameraActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-violet-300">Blow tracking active</span>
            </>
          )}
        </div>
        {(telemetry.cameraError || popupNotice) && (
          <div
            data-hud-interactive="true"
            className="pointer-events-auto mt-2.5 max-w-sm rounded-lg border border-amber-400/30 bg-[#0B0F17]/95 px-3 py-2 text-xs text-amber-200"
          >
            {telemetry.cameraError || popupNotice}
          </div>
        )}
      </header>

      {/* Collapsible Bottom Control Dock */}
      <div
        data-hud-interactive="true"
        className="fixed bottom-5 left-1/2 z-30 flex w-max max-w-[94vw] -translate-x-1/2 flex-col items-center"
      >
        {/* Optional Topology Minimap Popover */}
        {showTopology && !dockCollapsed && (
          <div className="mb-3 w-72 rounded-xl border border-white/10 bg-[#0B0F17]/95 p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
              <span className="font-medium">Window Topology</span>
              <span className="font-mono-tabular text-[11px] text-slate-400">Node {myId}</span>
            </div>
            <div className="h-32 w-full overflow-hidden rounded-lg border border-white/5 bg-[#05070B]">
              <svg viewBox={viewBox} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
                {mapItems.map((w1, i) =>
                  mapItems.slice(i + 1).map((w2) => (
                    <line
                      key={`${w1.id}-${w2.id}`}
                      x1={w1.x + w1.w / 2}
                      y1={w1.y + w1.h / 2}
                      x2={w2.x + w2.w / 2}
                      y2={w2.y + w2.h / 2}
                      stroke="rgba(167,139,250,0.45)"
                      strokeWidth="22"
                    />
                  ))
                )}
                {mapItems.map((w) => {
                  const isMe = w.id === myId;
                  return (
                    <rect
                      key={w.id}
                      x={w.x}
                      y={w.y}
                      width={w.w}
                      height={w.h}
                      fill={isMe ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.18)'}
                      stroke={isMe ? '#38bdf8' : '#64748b'}
                      strokeWidth="14"
                      rx="24"
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((p) => !p)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#0B0F17]/90 px-3 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-white cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
        </button>

        {/* Main Unified Dock */}
        <div
          className={`transition-all duration-150 ease-out ${
            dockCollapsed
              ? 'pointer-events-none translate-y-6 opacity-0 h-0 overflow-hidden'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0B0F17]/90 px-3 py-2 shadow-2xl">
            {/* Interaction Mode Segmented Control */}
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1">
              <button
                type="button"
                onClick={() => setInteractionMode('GRAVITY')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  interactionMode === 'GRAVITY'
                    ? 'bg-sky-400/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                <span>Gravity</span>
              </button>
              <button
                type="button"
                onClick={() => setInteractionMode('WIND')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  interactionMode === 'WIND'
                    ? 'bg-violet-400/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                <span>Wind</span>
              </button>
              <button
                type="button"
                onClick={() => setInteractionMode('HAND')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  interactionMode === 'HAND'
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>Hand Sculpt</span>
              </button>
            </div>

            <div className="hidden h-5 w-px bg-white/10 sm:block" />

            {/* VFX Preset Selector */}
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1">
              {(Object.keys(VFX_PRESETS) as VfxPresetId[]).map((pid) => {
                const p = VFX_PRESETS[pid];
                const active = presetId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setPresetId(pid)}
                    title={p.subtitle}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: p.swatch }}
                    />
                    <span className="hidden md:inline">{p.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden h-5 w-px bg-white/10 sm:block" />

            {/* Secondary Actions: Topology, Spawn Window, Metaprompt Studio */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTopology((p) => !p)}
                aria-pressed={showTopology}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showTopology
                    ? 'border-sky-400/40 bg-sky-400/15 text-sky-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Topology</span>
              </button>

              <button
                type="button"
                onClick={openNewWindow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Window</span>
              </button>

              <button
                type="button"
                onClick={onOpenMetaprompt}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: activePreset.swatch }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Metaprompt</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};