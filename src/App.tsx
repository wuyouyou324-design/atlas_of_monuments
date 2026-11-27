import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Globe2 } from 'lucide-react';
import { AmbientAudioEngine, AudioMixSettings } from './audio/AmbientAudioEngine';
import { ControlDock, ViewMode } from './components/ControlDock';
import { EarthViewport } from './components/EarthViewport';
import { MonumentViewport } from './components/MonumentViewport';
import {
  CameraPresetKey,
  MONUMENT_MAP,
  MONUMENTS,
  MonumentContinent,
  MonumentId,
  TimeOfDay,
} from './data/monuments';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('monument');
  const [monumentId, setMonumentId] = useState<MonumentId>('eiffel-tower');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(
    MONUMENT_MAP['eiffel-tower'].defaultTimeOfDay,
  );
  const [activeCamera, setActiveCamera] = useState<CameraPresetKey>('hero');
  const [cameraRequest, setCameraRequest] = useState<{
    preset: CameraPresetKey;
    nonce: number;
  } | null>(null);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [earthAutoRotate, setEarthAutoRotate] = useState(false);
  const [earthSearchQuery, setEarthSearchQuery] = useState('');
  const [earthContinent, setEarthContinent] = useState<MonumentContinent | 'All'>('All');
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);

  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioMix, setAudioMix] = useState<AudioMixSettings>({
    masterVolume: 0.65,
    atmosphere: 0.72,
    nature: 0.65,
    resonance: 0.6,
  });

  const audioRef = useRef<AmbientAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = new AmbientAudioEngine();
  }

  useEffect(() => {
    const engine = audioRef.current;
    return () => {
      engine?.dispose();
    };
  }, []);

  const handleSelectMonument = useCallback((id: MonumentId) => {
    setMonumentId(id);
    setTimeOfDay(MONUMENT_MAP[id].defaultTimeOfDay);
    setActiveCamera('hero');
    setExplodeAmount(0);
    audioRef.current?.setMonument(id);
  }, []);

  const handleFocusMonumentOnEarth = useCallback((id: MonumentId) => {
    setMonumentId(id);
    setTimeOfDay(MONUMENT_MAP[id].defaultTimeOfDay);
    setActiveCamera('hero');
    setExplodeAmount(0);
    audioRef.current?.setMonument(id);
  }, []);

  const handleOpenMonumentFromEarth = useCallback(
    (id: MonumentId) => {
      handleSelectMonument(id);
      setViewMode('monument');
    },
    [handleSelectMonument],
  );

  // When searching or filtering on the Earth map, rotate to the first matching monument automatically if the current one is filtered out
  useEffect(() => {
    if (viewMode !== 'earth') return;
    const q = earthSearchQuery.trim().toLowerCase();
    const matches = MONUMENTS.filter((m) => {
      const okContinent = earthContinent === 'All' || m.continent === earthContinent;
      const okQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.nativeTitle.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q) ||
        m.style.toLowerCase().includes(q) ||
        m.primaryMaterial.toLowerCase().includes(q);
      return okContinent && okQuery;
    });
    if (matches.length > 0 && !matches.some((m) => m.id === monumentId)) {
      handleFocusMonumentOnEarth(matches[0].id);
    }
  }, [earthContinent, earthSearchQuery, handleFocusMonumentOnEarth, monumentId, viewMode]);

  const handleSelectCamera = useCallback((preset: CameraPresetKey) => {
    setActiveCamera(preset);
    setCameraRequest((prev) => ({ preset, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleToggleAudio = useCallback(async () => {
    if (!audioRef.current) return;
    const nextState = await audioRef.current.setPlaying(!audioPlaying);
    setAudioPlaying(nextState);
  }, [audioPlaying]);

  const handleChangeAudioMix = useCallback((next: Partial<AudioMixSettings>) => {
    setAudioMix((prev) => {
      const merged = { ...prev, ...next };
      audioRef.current?.setMix(merged);
      return merged;
    });
  }, []);

  const sampleSpectrum = useCallback((bars: number[]) => {
    audioRef.current?.getSpectrumSample(bars);
  }, []);

  // Keyboard shortcuts: G = Earth Map toggle, H = toggle controls, M = toggle audio, Left/Right = switch monument
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'g' || e.key === 'G') {
        setViewMode((v) => (v === 'monument' ? 'earth' : 'monument'));
      } else if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((c) => !c);
      } else if (e.key === 'm' || e.key === 'M') {
        void handleToggleAudio();
      } else if (e.key === 'ArrowRight') {
        const idx = MONUMENTS.findIndex((m) => m.id === monumentId);
        handleSelectMonument(MONUMENTS[(idx + 1) % MONUMENTS.length].id);
      } else if (e.key === 'ArrowLeft') {
        const idx = MONUMENTS.findIndex((m) => m.id === monumentId);
        handleSelectMonument(MONUMENTS[(idx - 1 + MONUMENTS.length) % MONUMENTS.length].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectMonument, handleToggleAudio, monumentId]);

  const activeMonument = MONUMENT_MAP[monumentId];

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0e1116]">
      {/* Full-bleed 3D WebGL Scene (Monument View or 3D Earth Map) */}
      {viewMode === 'earth' ? (
        <EarthViewport
          activeMonumentId={monumentId}
          searchQuery={earthSearchQuery}
          continentFilter={earthContinent}
          autoRotate={earthAutoRotate}
          onFocusMonument={handleFocusMonumentOnEarth}
          onOpenMonument={handleOpenMonumentFromEarth}
        />
      ) : (
        <MonumentViewport
          monumentId={monumentId}
          timeOfDay={timeOfDay}
          explodeAmount={explodeAmount}
          autoRotate={autoRotate}
          cameraRequest={cameraRequest}
        />
      )}

      {/* Minimal Top-Left Architectural Title & Unboxed Spec Metadata */}
      <header className="fixed top-5 left-6 z-10 pointer-events-none max-w-[min(460px,74vw)]">
        <div className="text-xs font-medium tracking-wide text-[#e2a856]">
          {viewMode === 'earth' ? 'Atlas of Monuments · 3D Earth Map' : 'Atlas of Monuments'}
        </div>
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#f6f4ef] leading-tight mt-0.5 text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
          {activeMonument.name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#d6dce5] mt-1 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
          <span>
            {activeMonument.city}, {activeMonument.country}
          </span>
          <span aria-hidden="true">·</span>
          {viewMode === 'earth' ? (
            <>
              <span>{activeMonument.continent}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{activeMonument.coordinates}</span>
            </>
          ) : (
            <>
              <span className="font-mono-tabular">{activeMonument.yearCompleted}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{activeMonument.heightMeters} m</span>
              <span aria-hidden="true">·</span>
              <span>{activeMonument.soundscapeTitle}</span>
            </>
          )}
        </div>
      </header>

      {/* Top-Right View Mode Switch (3D Earth Map <-> 3D Building) */}
      <div className="fixed top-5 right-6 z-20">
        <button
          type="button"
          onClick={() =>
            setViewMode((v) => (v === 'monument' ? 'earth' : 'monument'))
          }
          title={
            viewMode === 'monument'
              ? 'Open 3D Earth Map (G)'
              : 'Inspect 3D Building Model (G)'
          }
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 bg-[#11151d]/94 text-xs font-semibold text-[#f3f1ec] shadow-[0_10px_30px_rgba(0,0,0,0.5)] hover:border-[#e2a856]/70 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {viewMode === 'monument' ? (
            <>
              <Globe2 className="w-4 h-4 text-[#e2a856]" />
              <span>3D Earth Map</span>
            </>
          ) : (
            <>
              <Box className="w-4 h-4 text-[#e2a856]" />
              <span>Inspect {activeMonument.name}</span>
            </>
          )}
        </button>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        activeMonument={activeMonument}
        onSelectMonument={handleSelectMonument}
        earthSearchQuery={earthSearchQuery}
        onChangeEarthSearchQuery={setEarthSearchQuery}
        earthContinent={earthContinent}
        onChangeEarthContinent={setEarthContinent}
        earthAutoRotate={earthAutoRotate}
        onToggleEarthAutoRotate={() => setEarthAutoRotate((r) => !r)}
        onFocusMonumentOnEarth={handleFocusMonumentOnEarth}
        onOpenMonumentFromEarth={handleOpenMonumentFromEarth}
        timeOfDay={timeOfDay}
        onChangeTimeOfDay={setTimeOfDay}
        activeCamera={activeCamera}
        onSelectCamera={handleSelectCamera}
        explodeAmount={explodeAmount}
        onChangeExplode={setExplodeAmount}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((r) => !r)}
        audioPlaying={audioPlaying}
        onToggleAudio={() => void handleToggleAudio()}
        audioMix={audioMix}
        onChangeAudioMix={handleChangeAudioMix}
        sampleSpectrum={sampleSpectrum}
        isCollapsed={isDockCollapsed}
        onToggleCollapse={() => setIsDockCollapsed((c) => !c)}
      />
    </main>
  );
}
