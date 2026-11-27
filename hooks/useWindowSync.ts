import { useEffect, useRef, useState, useCallback } from 'react';
import { SyncMessage, WindowState, AppEvent, InteractionMode, HandGesture } from '../types';
import { CHANNEL_NAME, HEARTBEAT_INTERVAL, PRUNE_TIMEOUT } from '../constants';

interface VisionState {
  blowIntensity: number;
  faceX: number;
  faceY: number;
  handX: number;
  handY: number;
  handZ: number;
  handPinch: number;
  handSpread: number;
  handGesture: HandGesture;
  cameraActive: boolean;
  cameraError: string | null;
}

export const useWindowSync = () => {
  const [myId] = useState(() => Math.random().toString(36).slice(2, 9));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const peersRef = useRef<Map<string, WindowState>>(new Map());
  const [peerCount, setPeerCount] = useState(1);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('GRAVITY');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [activeGesture, setActiveGesture] = useState<HandGesture>('NONE');

  const eventQueueRef = useRef<AppEvent[]>([]);
  const mouseRef = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const modeRef = useRef<InteractionMode>('GRAVITY');
  modeRef.current = interactionMode;

  const visionRef = useRef<VisionState>({
    blowIntensity: 0,
    faceX: window.screenX + window.innerWidth / 2,
    faceY: window.screenY + window.innerHeight / 2,
    handX: window.screenX + window.innerWidth / 2,
    handY: window.screenY + window.innerHeight / 2,
    handZ: 0,
    handPinch: 0,
    handSpread: 0,
    handGesture: 'NONE',
    cameraActive: false,
    cameraError: null,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceMeshRef = useRef<any>(null);
  const handsRef = useRef<any>(null);
  const visionLoopIdRef = useRef<number>(0);
  const isInferencingRef = useRef<boolean>(false);
  const prevSpreadRef = useRef<number>(0);
  const lastSpreadBurstRef = useRef<number>(0);

  const broadcastEvent = useCallback(
    (event: AppEvent) => {
      eventQueueRef.current.push(event);
      if (!channelRef.current) return;
      const msg: SyncMessage = {
        type: 'EVENT',
        id: myId,
        event,
      };
      channelRef.current.postMessage(msg);
    },
    [myId]
  );

  // --- FaceMesh Landmark Extraction ---
  const onFaceResults = useCallback((results: any) => {
    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      const landmarks = results.multiFaceLandmarks[0];
      const nose = landmarks[1];
      const screenX = window.screenX + (1 - nose.x) * window.innerWidth;
      const screenY = window.screenY + nose.y * window.innerHeight;

      visionRef.current.faceX = screenX;
      visionRef.current.faceY = screenY;

      const topLip = landmarks[13];
      const bottomLip = landmarks[14];
      const leftCorner = landmarks[61];
      const rightCorner = landmarks[291];

      const dist = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y);
      const mouthWidth = dist(leftCorner, rightCorner);
      const mouthHeight = dist(topLip, bottomLip);
      const ratio = mouthHeight / (mouthWidth + 0.001);

      let intensity = 0;
      if (ratio > 0.45) {
        intensity = Math.min(1, (ratio - 0.45) * 2.2);
      }
      visionRef.current.blowIntensity = visionRef.current.blowIntensity * 0.65 + intensity * 0.35;
    } else {
      visionRef.current.blowIntensity *= 0.85;
    }
  }, []);

  // --- MediaPipe Hands 21-Landmark Sculpting Extraction ---
  const onHandResults = useCallback(
    (results: any) => {
      const multiHands = results.multiHandLandmarks;
      if (multiHands && multiHands.length > 0) {
        const primary = multiHands[0];
        const palm = primary[9]; // Middle finger MCP as stable palm anchor
        const wrist = primary[0];
        const thumbTip = primary[4];
        const indexTip = primary[8];

        const screenX = window.screenX + (1 - palm.x) * window.innerWidth;
        const screenY = window.screenY + palm.y * window.innerHeight;
        const handZ = Math.max(-1, Math.min(1, -(palm.z || 0) * 6));

        const palmSize = Math.hypot(palm.x - wrist.x, palm.y - wrist.y) + 0.001;
        const pinchDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
        const normalizedPinch = pinchDist / palmSize;
        const pinchStrength = Math.max(0, Math.min(1, 1 - (normalizedPinch - 0.22) / 0.55));

        let spread = 0;
        let gesture: HandGesture = pinchStrength > 0.58 ? 'PINCH' : 'PALM';

        if (multiHands.length >= 2) {
          const secondPalm = multiHands[1][9];
          const twoHandDist = Math.hypot(palm.x - secondPalm.x, palm.y - secondPalm.y);
          spread = Math.max(0, Math.min(1, (twoHandDist - 0.18) / 0.58));

          const midX = window.screenX + (1 - (palm.x + secondPalm.x) * 0.5) * window.innerWidth;
          const midY = window.screenY + ((palm.y + secondPalm.y) * 0.5) * window.innerHeight;
          visionRef.current.handX = midX;
          visionRef.current.handY = midY;

          if (spread > 0.55) {
            gesture = 'SPREAD';
          }

          const now = Date.now();
          if (spread > 0.7 && prevSpreadRef.current <= 0.55 && now - lastSpreadBurstRef.current > 900) {
            lastSpreadBurstRef.current = now;
            broadcastEvent({
              type: 'SHOCKWAVE',
              x: midX,
              y: midY,
              timestamp: now,
              originId: myId,
              intensity: 1.35,
            });
          }
          prevSpreadRef.current = spread;
        } else {
          visionRef.current.handX = screenX;
          visionRef.current.handY = screenY;
          prevSpreadRef.current = 0;
        }

        visionRef.current.handZ = handZ;
        visionRef.current.handPinch = visionRef.current.handPinch * 0.6 + pinchStrength * 0.4;
        visionRef.current.handSpread = visionRef.current.handSpread * 0.65 + spread * 0.35;
        visionRef.current.handGesture = gesture;
        setActiveGesture(gesture);
      } else {
        visionRef.current.handPinch *= 0.85;
        visionRef.current.handSpread *= 0.85;
        visionRef.current.handGesture = 'NONE';
        setActiveGesture('NONE');
      }
    },
    [broadcastEvent, myId]
  );

  // --- Shared Single-Stream Webcam Lifecycle ---
  const stopCamera = useCallback(() => {
    if (visionLoopIdRef.current) {
      cancelAnimationFrame(visionLoopIdRef.current);
      visionLoopIdRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    visionRef.current.cameraActive = false;
    visionRef.current.blowIntensity = 0;
    visionRef.current.handPinch = 0;
    visionRef.current.handSpread = 0;
    visionRef.current.handGesture = 'NONE';
    setCameraActive(false);
    setActiveGesture('NONE');
  }, []);

  const ensureVisionPipeline = useCallback(
    async (mode: InteractionMode) => {
      if (mode === 'GRAVITY') {
        stopCamera();
        setCameraError(null);
        return;
      }

      setCameraError(null);

      try {
        if (!videoRef.current) {
          const vid = document.createElement('video');
          vid.className = 'input_video';
          vid.playsInline = true;
          vid.muted = true;
          vid.style.display = 'none';
          document.body.appendChild(vid);
          videoRef.current = vid;
        }

        if (!streamRef.current) {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Webcam API unavailable in this browser context.');
          }
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
            audio: false,
          });
          streamRef.current = stream;
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if (mode === 'WIND' && !faceMeshRef.current) {
          const FM = (window as any).FaceMesh;
          if (!FM) throw new Error('MediaPipe FaceMesh script still loading—retry in a moment.');
          const faceMesh = new FM({
            locateFile: (file: string) =>
              `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`,
          });
          faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
          faceMesh.onResults(onFaceResults);
          faceMeshRef.current = faceMesh;
        }

        if (mode === 'HAND' && !handsRef.current) {
          const HandsCtor = (window as any).Hands;
          if (!HandsCtor) throw new Error('MediaPipe Hands script still loading—retry in a moment.');
          const hands = new HandsCtor({
            locateFile: (file: string) =>
              `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/${file}`,
          });
          hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.6,
            minTrackingConfidence: 0.6,
          });
          hands.onResults(onHandResults);
          handsRef.current = hands;
        }

        visionRef.current.cameraActive = true;
        setCameraActive(true);

        if (!visionLoopIdRef.current) {
          const runVisionFrame = async () => {
            if (modeRef.current === 'GRAVITY' || !streamRef.current || !videoRef.current) {
              visionLoopIdRef.current = 0;
              return;
            }
            if (videoRef.current.readyState >= 2 && !isInferencingRef.current) {
              isInferencingRef.current = true;
              try {
                if (modeRef.current === 'WIND' && faceMeshRef.current) {
                  await faceMeshRef.current.send({ image: videoRef.current });
                } else if (modeRef.current === 'HAND' && handsRef.current) {
                  await handsRef.current.send({ image: videoRef.current });
                }
              } catch {
                // Ignore transient single-frame inference hiccups
              } finally {
                isInferencingRef.current = false;
              }
            }
            visionLoopIdRef.current = requestAnimationFrame(runVisionFrame);
          };
          visionLoopIdRef.current = requestAnimationFrame(runVisionFrame);
        }
      } catch (err: any) {
        const msg = err?.message || 'Camera permission denied or unavailable.';
        visionRef.current.cameraError = msg;
        setCameraError(msg);
        stopCamera();
      }
    },
    [onFaceResults, onHandResults, stopCamera]
  );

  useEffect(() => {
    ensureVisionPipeline(interactionMode);
  }, [interactionMode, ensureVisionPipeline]);

  const getSelfState = useCallback((): WindowState => {
    return {
      id: myId,
      x: window.screenX,
      y: window.screenY,
      w: window.innerWidth,
      h: window.innerHeight,
      mouseX: window.screenX + mouseRef.current.x,
      mouseY: window.screenY + mouseRef.current.y,
      lastSeen: Date.now(),
      interactionMode,
      blowIntensity: visionRef.current.blowIntensity,
      faceX: visionRef.current.faceX,
      faceY: visionRef.current.faceY,
      handX: visionRef.current.handX,
      handY: visionRef.current.handY,
      handZ: visionRef.current.handZ,
      handPinch: visionRef.current.handPinch,
      handSpread: visionRef.current.handSpread,
      handGesture: visionRef.current.handGesture,
    };
  }, [myId, interactionMode]);

  const broadcast = useCallback(
    (type: 'HELLO' | 'UPDATE' | 'GOODBYE') => {
      if (!channelRef.current) return;
      const state = getSelfState();
      const msg: SyncMessage = { type, ...state };
      channelRef.current.postMessage(msg);
    },
    [getSelfState]
  );

  useEffect(() => {
    const handleMouseMove = (e: PointerEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', handleMouseMove);

    channelRef.current = new BroadcastChannel(CHANNEL_NAME);

    const handleMessage = (event: MessageEvent<SyncMessage>) => {
      const msg = event.data;
      if (msg.id === myId) return;

      if (msg.type === 'GOODBYE') {
        peersRef.current.delete(msg.id!);
      } else if (msg.type === 'EVENT' && msg.event) {
        eventQueueRef.current.push(msg.event);
      } else if (msg.id && msg.x !== undefined && msg.y !== undefined) {
        peersRef.current.set(msg.id, {
          id: msg.id,
          x: msg.x,
          y: msg.y,
          w: msg.w || 600,
          h: msg.h || 600,
          mouseX: msg.mouseX || 0,
          mouseY: msg.mouseY || 0,
          lastSeen: Date.now(),
          interactionMode: msg.interactionMode || 'GRAVITY',
          blowIntensity: msg.blowIntensity || 0,
          faceX: msg.faceX || 0,
          faceY: msg.faceY || 0,
          handX: msg.handX || 0,
          handY: msg.handY || 0,
          handZ: msg.handZ || 0,
          handPinch: msg.handPinch || 0,
          handSpread: msg.handSpread || 0,
          handGesture: msg.handGesture || 'NONE',
        });
        if (msg.type === 'HELLO') {
          broadcast('UPDATE');
        }
      }
      setPeerCount(peersRef.current.size + 1);
    };

    channelRef.current.onmessage = handleMessage;
    broadcast('HELLO');

    const intervalId = setInterval(() => {
      broadcast('UPDATE');
      const now = Date.now();
      let changed = false;
      peersRef.current.forEach((peer, id) => {
        if (now - peer.lastSeen > PRUNE_TIMEOUT) {
          peersRef.current.delete(id);
          changed = true;
        }
      });
      if (changed) setPeerCount(peersRef.current.size + 1);
    }, HEARTBEAT_INTERVAL);

    const cleanup = () => {
      broadcast('GOODBYE');
      channelRef.current?.close();
      window.removeEventListener('pointermove', handleMouseMove);
      stopCamera();
      if (videoRef.current && videoRef.current.parentNode) {
        videoRef.current.parentNode.removeChild(videoRef.current);
        videoRef.current = null;
      }
    };

    window.addEventListener('beforeunload', cleanup);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('beforeunload', cleanup);
      cleanup();
    };
  }, [myId, broadcast, stopCamera]);

  return {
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
  };
};