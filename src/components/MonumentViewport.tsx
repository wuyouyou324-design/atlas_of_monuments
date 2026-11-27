import { useEffect, useRef, useState } from 'react';
import { CameraPresetKey, MonumentId, MONUMENT_MAP, TimeOfDay } from '../data/monuments';
import { MonumentSceneManager } from '../three/MonumentSceneManager';

interface MonumentViewportProps {
  monumentId: MonumentId;
  timeOfDay: TimeOfDay;
  explodeAmount: number;
  autoRotate: boolean;
  cameraRequest: { preset: CameraPresetKey; nonce: number } | null;
}

export function MonumentViewport({
  monumentId,
  timeOfDay,
  explodeAmount,
  autoRotate,
  cameraRequest,
}: MonumentViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<MonumentSceneManager | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Initialize Three.js scene once in an isolated mount container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const manager = new MonumentSceneManager(el, monumentId, timeOfDay, (lost) => {
      setContextLost(lost);
    });
    managerRef.current = manager;

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync monument selection
  useEffect(() => {
    managerRef.current?.setMonument(monumentId, false);
  }, [monumentId]);

  // Sync time of day lighting & sky
  useEffect(() => {
    managerRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  // Sync exploded section elevation
  useEffect(() => {
    managerRef.current?.setExplodeAmount(explodeAmount);
  }, [explodeAmount]);

  // Sync auto-rotate
  useEffect(() => {
    managerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  // Sync explicit camera preset triggers
  useEffect(() => {
    if (!cameraRequest) return;
    managerRef.current?.setCameraPreset(cameraRequest.preset);
  }, [cameraRequest]);

  const currentSpec = MONUMENT_MAP[monumentId];

  return (
    <div className="relative w-full h-full select-none">
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D model of ${currentSpec.name} in ${currentSpec.city}`}
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1116] text-center p-8 z-20">
          <div className="max-w-md space-y-3 border border-white/10 bg-[#151922] p-6 rounded-xl">
            <h2 className="font-display text-xl font-semibold text-[#f3f1ec]">
              3D Viewport Suspended
            </h2>
            <p className="text-sm text-[#a6adb8] leading-relaxed">
              The graphics context for {currentSpec.name} was paused by your browser. Reload or switch tabs to restore the WebGL canvas.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
