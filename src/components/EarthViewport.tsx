import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { MONUMENTS, MonumentContinent, MonumentId } from '../data/monuments';
import { EarthSceneManager } from '../three/EarthSceneManager';

interface EarthViewportProps {
  activeMonumentId: MonumentId;
  searchQuery: string;
  continentFilter: MonumentContinent | 'All';
  autoRotate: boolean;
  onFocusMonument: (id: MonumentId) => void;
  onOpenMonument: (id: MonumentId) => void;
}

export function EarthViewport({
  activeMonumentId,
  searchQuery,
  continentFilter,
  autoRotate,
  onFocusMonument,
  onOpenMonument,
}: EarthViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<EarthSceneManager | null>(null);
  const labelNodesRef = useRef<Map<MonumentId, HTMLElement>>(new Map());
  const [hoveredId, setHoveredId] = useState<MonumentId | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onFocusMonument, onOpenMonument });
  callbacksRef.current = { onFocusMonument, onOpenMonument };

  const initialMonumentRef = useRef<MonumentId | null>(activeMonumentId);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const manager = new EarthSceneManager(el, activeMonumentId, {
      onSelectPin: (id) => callbacksRef.current.onFocusMonument(id),
      onActivatePin: (id) => callbacksRef.current.onOpenMonument(id),
      onHoverPin: (id) => setHoveredId(id),
      onContextLost: (lost) => setContextLost(lost),
    });
    labelNodesRef.current.forEach((node, id) => {
      manager.setLabelElement(id, node);
    });
    manager.setFilter(continentFilter, searchQuery);
    manager.setAutoRotate(autoRotate);
    managerRef.current = manager;

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initialMonumentRef.current === activeMonumentId) {
      initialMonumentRef.current = null;
      return;
    }
    initialMonumentRef.current = null;
    managerRef.current?.focusMonument(activeMonumentId, false);
  }, [activeMonumentId]);

  useEffect(() => {
    managerRef.current?.setFilter(continentFilter, searchQuery);
  }, [continentFilter, searchQuery]);

  useEffect(() => {
    managerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  return (
    <div className="relative w-full h-full select-none overflow-hidden bg-[#070a10]">
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Earth map showing global monument locations"
      />

      {/* Projected 3D Pin Label Overlay (positioned directly in rAF loop) */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {MONUMENTS.map((m) => {
          const isActive = m.id === activeMonumentId;
          const isHovered = m.id === hoveredId;
          return (
            <div
              key={m.id}
              ref={(node) => {
                if (node) {
                  labelNodesRef.current.set(m.id, node);
                } else {
                  labelNodesRef.current.delete(m.id);
                }
                managerRef.current?.setLabelElement(m.id, node);
              }}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className="absolute top-0 left-0 pb-1.5 transition-opacity duration-150"
            >
              <button
                type="button"
                onClick={() => {
                  if (isActive) {
                    onOpenMonument(m.id);
                  } else {
                    onFocusMonument(m.id);
                  }
                }}
                onMouseEnter={() => {
                  setHoveredId(m.id);
                  managerRef.current?.setHoveredMonument(m.id);
                }}
                onMouseLeave={() => {
                  setHoveredId((cur) => (cur === m.id ? null : cur));
                  managerRef.current?.setHoveredMonument(null);
                }}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left shadow-[0_6px_20px_rgba(0,0,0,0.6)] transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isActive
                    ? 'bg-[#171c26]/95 border-[#e2a856] text-[#fff8ed]'
                    : isHovered
                      ? 'bg-[#171c26]/95 border-white/40 text-white'
                      : 'bg-[#11151d]/90 border-white/15 text-[#dbe1ea] hover:border-white/35 hover:text-white'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: m.accentHex }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold leading-tight whitespace-nowrap">
                    {m.name}
                  </span>
                  <span className="block text-[10px] text-[#9aa4b4] leading-tight whitespace-nowrap">
                    {m.city}, {m.country}
                  </span>
                </span>
                {isActive && (
                  <span className="inline-flex items-center gap-0.5 pl-1 text-[11px] font-medium text-[#e2a856] whitespace-nowrap">
                    <span>Open 3D</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070a10] text-center p-8 z-20">
          <div className="max-w-md space-y-3 border border-white/10 bg-[#151922] p-6 rounded-xl">
            <h2 className="font-display text-xl font-semibold text-[#f3f1ec]">
              3D Earth Map Suspended
            </h2>
            <p className="text-sm text-[#a6adb8] leading-relaxed">
              The graphics context for the globe was paused by your browser. Reload or switch back to view the 3D monuments.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
