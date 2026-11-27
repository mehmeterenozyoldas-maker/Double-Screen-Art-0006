import React, { useState } from 'react';
import { useWindowSync } from './hooks/useWindowSync';
import { PortalVisualizer } from './components/PortalVisualizer';
import { UIOverlay } from './components/UIOverlay';
import { MetapromptStudio } from './components/MetapromptStudio';
import { DEFAULT_METAPROMPT_CONFIG, PARTICLE_COUNT } from './constants';
import { EngineTelemetry, MetapromptConfig, VfxPresetId } from './types';

const App: React.FC = () => {
  const {
    myId,
    peersRef,
    peerCount,
    getSelfState,
    broadcastEvent,
    eventQueueRef,
    interactionMode,
    setInteractionMode,
    cameraActive,
    cameraError,
    activeGesture,
  } = useWindowSync();

  const [presetId, setPresetId] = useState<VfxPresetId>('liquid-obsidian');
  const [metapromptOpen, setMetapromptOpen] = useState(false);
  const [metapromptConfig, setMetapromptConfig] = useState<MetapromptConfig>(
    DEFAULT_METAPROMPT_CONFIG
  );
  const [telemetry, setTelemetry] = useState<EngineTelemetry>({
    backend: 'WebGPU',
    fps: 60,
    particleCount: PARTICLE_COUNT,
    cameraActive: false,
    cameraError: null,
    activeGesture: 'NONE',
  });

  const handlePresetChange = (nextPreset: VfxPresetId) => {
    setPresetId(nextPreset);
    setMetapromptConfig((prev) => ({ ...prev, presetId: nextPreset }));
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05070B] text-white select-none">
      {/* Three.js WebGPU / TSL 3D VFX Viewport */}
      <PortalVisualizer
        peersRef={peersRef}
        getSelfState={getSelfState}
        broadcastEvent={broadcastEvent}
        eventQueueRef={eventQueueRef}
        presetId={presetId}
        onTelemetry={setTelemetry}
        cameraActive={cameraActive}
        cameraError={cameraError}
        activeGesture={activeGesture}
      />

      {/* Minimal Top-Left Readout & Collapsible Bottom Control Dock */}
      <UIOverlay
        myId={myId}
        peerCount={peerCount}
        peers={peersRef.current}
        interactionMode={interactionMode}
        setInteractionMode={setInteractionMode}
        presetId={presetId}
        setPresetId={handlePresetChange}
        telemetry={telemetry}
        onOpenMetaprompt={() => setMetapromptOpen(true)}
      />

      {/* Master TouchDesigner-Grade Metaprompt Studio */}
      <MetapromptStudio
        isOpen={metapromptOpen}
        onClose={() => setMetapromptOpen(false)}
        config={metapromptConfig}
        setConfig={setMetapromptConfig}
      />
    </div>
  );
};

export default App;