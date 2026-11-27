import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Box,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Globe2,
  Layers,
  Pause,
  Play,
  RotateCw,
  Search,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AudioMixSettings } from '../audio/AmbientAudioEngine';
import {
  CameraPresetKey,
  MONUMENTS,
  MonumentContinent,
  MonumentId,
  MonumentSpec,
  TimeOfDay,
} from '../data/monuments';

export type DockTab = 'monuments' | 'atmosphere' | 'explore' | 'soundscape';
export type ViewMode = 'monument' | 'earth';

interface ControlDockProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  activeMonument: MonumentSpec;
  onSelectMonument: (id: MonumentId) => void;
  earthSearchQuery: string;
  onChangeEarthSearchQuery: (query: string) => void;
  earthContinent: MonumentContinent | 'All';
  onChangeEarthContinent: (continent: MonumentContinent | 'All') => void;
  earthAutoRotate: boolean;
  onToggleEarthAutoRotate: () => void;
  onFocusMonumentOnEarth: (id: MonumentId) => void;
  onOpenMonumentFromEarth: (id: MonumentId) => void;
  timeOfDay: TimeOfDay;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  activeCamera: CameraPresetKey;
  onSelectCamera: (preset: CameraPresetKey) => void;
  explodeAmount: number;
  onChangeExplode: (val: number) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  audioPlaying: boolean;
  onToggleAudio: () => void;
  audioMix: AudioMixSettings;
  onChangeAudioMix: (next: Partial<AudioMixSettings>) => void;
  sampleSpectrum: (bars: number[]) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const TIME_OPTIONS: Array<{ key: TimeOfDay; label: string; swatch: string }> = [
  { key: 'dawn', label: 'Dawn', swatch: '#d99e82' },
  { key: 'noon', label: 'Noon', swatch: '#b7cde0' },
  { key: 'golden', label: 'Golden Hour', swatch: '#d9874e' },
  { key: 'moonlight', label: 'Moonlight', swatch: '#3d5885' },
];

const CAMERA_OPTIONS: Array<{ key: CameraPresetKey; label: string }> = [
  { key: 'hero', label: 'Hero' },
  { key: 'aerial', label: 'Aerial' },
  { key: 'detail', label: 'Detail' },
  { key: 'low', label: 'Low Angle' },
];

const CONTINENT_OPTIONS: Array<MonumentContinent | 'All'> = [
  'All',
  'Europe',
  'Asia',
  'Oceania',
];

export function ControlDock({
  viewMode,
  onChangeViewMode,
  activeMonument,
  onSelectMonument,
  earthSearchQuery,
  onChangeEarthSearchQuery,
  earthContinent,
  onChangeEarthContinent,
  earthAutoRotate,
  onToggleEarthAutoRotate,
  onFocusMonumentOnEarth,
  onOpenMonumentFromEarth,
  timeOfDay,
  onChangeTimeOfDay,
  activeCamera,
  onSelectCamera,
  explodeAmount,
  onChangeExplode,
  autoRotate,
  onToggleAutoRotate,
  audioPlaying,
  onToggleAudio,
  audioMix,
  onChangeAudioMix,
  sampleSpectrum,
  isCollapsed,
  onToggleCollapse,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('monuments');
  const [showDossier, setShowDossier] = useState(false);
  const barsRef = useRef<number[]>(new Array(14).fill(0));
  const barElsRef = useRef<Array<HTMLSpanElement | null>>([]);

  const filteredEarthMonuments = useMemo(() => {
    const q = earthSearchQuery.trim().toLowerCase();
    return MONUMENTS.filter((m) => {
      const matchesContinent =
        earthContinent === 'All' || m.continent === earthContinent;
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.nativeTitle.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q) ||
        m.style.toLowerCase().includes(q) ||
        m.primaryMaterial.toLowerCase().includes(q);
      return matchesContinent && matchesQuery;
    });
  }, [earthContinent, earthSearchQuery]);

  // Update real-time analyser bars directly via refs (zero React re-renders or layout reflows)
  useEffect(() => {
    const applyBars = (playing: boolean) => {
      for (let i = 0; i < 14; i++) {
        const el = barElsRef.current[i];
        if (!el) continue;
        const val = playing ? Math.max(0.08, barsRef.current[i] ?? 0.08) : 0.08;
        el.style.transform = `scaleY(${val.toFixed(3)})`;
        el.style.backgroundColor = playing ? '#e2a856' : 'rgba(255,255,255,0.18)';
      }
    };

    if (!audioPlaying) {
      applyBars(false);
      return;
    }

    let rafId = 0;
    let lastUpdate = 0;
    const step = (now: number) => {
      if (now - lastUpdate > 75) {
        sampleSpectrum(barsRef.current);
        applyBars(true);
        lastUpdate = now;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [audioPlaying, sampleSpectrum, activeTab, viewMode]);

  const currentIdx = MONUMENTS.findIndex((m) => m.id === activeMonument.id);
  const goPrev = () => {
    const prevIdx = (currentIdx - 1 + MONUMENTS.length) % MONUMENTS.length;
    onSelectMonument(MONUMENTS[prevIdx].id);
  };
  const goNext = () => {
    const nextIdx = (currentIdx + 1) % MONUMENTS.length;
    onSelectMonument(MONUMENTS[nextIdx].id);
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,94vw)] pointer-events-none">
      {/* Architectural Dossier Sheet (opens cleanly above dock only on user request) */}
      {showDossier && !isCollapsed && viewMode === 'monument' && (
        <div
          className="pointer-events-auto mb-2.5 rounded-xl border border-white/12 bg-[#11151d]/95 p-5 shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
          role="dialog"
          aria-label={`${activeMonument.name} architectural dossier`}
        >
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9aa3b2]">
                <span>{activeMonument.style}</span>
                <span aria-hidden="true">·</span>
                <span>{activeMonument.architect}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeMonument.coordinates}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#f3f1ec] mt-1">
                {activeMonument.name} ({activeMonument.nativeTitle})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowDossier(false)}
              className="p-1.5 rounded-lg text-[#9aa3b2] hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
              aria-label="Close architectural notes"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-3.5 text-sm">
            <div className="md:col-span-7 space-y-2">
              <p className="text-[#cfd5df] leading-relaxed">{activeMonument.summary}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9aa3b2] pt-1">
                <span>Height: <strong className="text-[#f3f1ec] font-mono-tabular">{activeMonument.heightMeters} m</strong></span>
                <span aria-hidden="true">·</span>
                <span>Completed: <strong className="text-[#f3f1ec] font-mono-tabular">{activeMonument.yearCompleted}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Material: <strong className="text-[#f3f1ec]">{activeMonument.primaryMaterial}</strong></span>
              </div>
            </div>
            <div className="md:col-span-5 md:border-l md:border-white/10 md:pl-5 space-y-1.5">
              <div className="text-xs font-medium text-[#e2a856]">Structural Elements</div>
              <ul className="space-y-1.5 text-xs text-[#b8c0cc]">
                {activeMonument.structuralNotes.map((note, idx) => (
                  <li key={idx} className="leading-snug">
                    0{idx + 1}. {note}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Collapse / Expand Handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 border-white/12 bg-[#11151d]/94 text-xs font-medium text-[#b8c0cc] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          title="Toggle Controls (H)"
        >
          {isCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#e2a856]" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#e2a856]" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main Unified Control Dock */}
      <div
        className={`pointer-events-auto rounded-xl border border-white/12 bg-[#11151d]/94 shadow-[0_18px_48px_rgba(0,0,0,0.6)] transition-all duration-200 ease-out origin-bottom ${
          isCollapsed
            ? 'opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-0'
            : 'opacity-100 translate-y-0'
        }`}
      >
        {viewMode === 'earth' ? (
          <>
            {/* Earth Map Top Bar: Search + Continent Filter + Global Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-white/10">
              <div className="relative flex-1 min-w-[200px] max-w-[340px]">
                <Search
                  className="w-3.5 h-3.5 text-[#8f98a8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={earthSearchQuery}
                  onChange={(e) => onChangeEarthSearchQuery(e.target.value)}
                  placeholder="Search monument, city, country..."
                  aria-label="Search monuments on Earth map"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-white/12 bg-[#0a0d13] text-xs text-[#f3f1ec] placeholder-[#7f8897] focus:border-[#e2a856] focus:outline-none"
                />
                {earthSearchQuery && (
                  <button
                    type="button"
                    onClick={() => onChangeEarthSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8f98a8] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Continent Filter Buttons */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CONTINENT_OPTIONS.map((continent) => {
                  const active = earthContinent === continent;
                  return (
                    <button
                      key={continent}
                      type="button"
                      onClick={() => onChangeEarthContinent(continent)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        active
                          ? 'bg-[#e2a856] text-[#11151d]'
                          : 'text-[#b8c0cc] hover:text-white hover:bg-white/8'
                      }`}
                    >
                      {continent}
                    </button>
                  );
                })}
              </div>

              {/* Right Quick Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleEarthAutoRotate}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    earthAutoRotate
                      ? 'bg-[#e2a856]/18 border-[#e2a856]/60 text-[#f7dfb9]'
                      : 'border-white/10 bg-white/5 text-[#cfd5df] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Spin</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAudio}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    audioPlaying
                      ? 'bg-[#2a3b34] text-[#9de0bd] border border-[#4c856b]/50 hover:bg-[#334940]'
                      : 'bg-white/10 text-[#f3f1ec] border border-white/12 hover:bg-white/16'
                  }`}
                  title="Toggle Ambient Soundscape (M)"
                >
                  {audioPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[#e2a856]" />
                  )}
                  <span className="hidden md:inline">
                    {audioPlaying ? 'Audio On' : 'Play Audio'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMonumentFromEarth(activeMonument.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#e2a856] text-[#11151d] hover:bg-[#eab86c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Inspect 3D</span>
                </button>
              </div>
            </div>

            {/* Earth Map Bottom Strip: Matching Monument Quick Jumpers */}
            <div className="px-3.5 py-3">
              {filteredEarthMonuments.length === 0 ? (
                <div className="flex items-center justify-between gap-3 py-1 text-xs text-[#9aa3b2]">
                  <span>No monuments match “{earthSearchQuery}” in {earthContinent}.</span>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeEarthSearchQuery('');
                      onChangeEarthContinent('All');
                    }}
                    className="px-2.5 py-1 rounded-md border border-white/15 bg-white/8 text-[#f3f1ec] hover:bg-white/14 whitespace-nowrap shrink-0"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {filteredEarthMonuments.map((m) => {
                    const selected = m.id === activeMonument.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (selected) {
                            onOpenMonumentFromEarth(m.id);
                          } else {
                            onFocusMonumentOnEarth(m.id);
                          }
                        }}
                        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          selected
                            ? 'bg-white/14 border-[#e2a856]/75 text-white'
                            : 'bg-white/4 border-white/8 text-[#b8c0cc] hover:bg-white/9 hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: m.accentHex }}
                              aria-hidden="true"
                            />
                            <span>{m.name}</span>
                          </div>
                          <div className="text-[11px] text-[#939cab] whitespace-nowrap mt-0.5">
                            {m.city}, {m.country}
                          </div>
                        </div>
                        {selected && (
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#e2a856] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Top Row: Tabs + Quick Earth Map + Soundscape Toggle + Dossier Button */}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 border-b border-white/10">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveTab('monuments')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'monuments'
                      ? 'bg-[#e2a856] text-[#11151d]'
                      : 'text-[#b8c0cc] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Monuments</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('atmosphere')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'atmosphere'
                      ? 'bg-[#e2a856] text-[#11151d]'
                      : 'text-[#b8c0cc] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Atmosphere</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('explore')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'explore'
                      ? 'bg-[#e2a856] text-[#11151d]'
                      : 'text-[#b8c0cc] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Explore &amp; View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('soundscape')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'soundscape'
                      ? 'bg-[#e2a856] text-[#11151d]'
                      : 'text-[#b8c0cc] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Soundscape</span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeViewMode('earth')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#e2a856]/45 bg-[#e2a856]/12 text-[#f7dfb9] hover:bg-[#e2a856]/22 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                  title="Locate monuments on 3D Earth map (G)"
                >
                  <Globe2 className="w-3.5 h-3.5 text-[#e2a856]" />
                  <span className="hidden sm:inline">Earth Map</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDossier((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    showDossier
                      ? 'border-[#e2a856]/60 bg-[#e2a856]/15 text-[#f7dfb9]'
                      : 'border-white/10 bg-white/5 text-[#cfd5df] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Notes</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAudio}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    audioPlaying
                      ? 'bg-[#2a3b34] text-[#9de0bd] border border-[#4c856b]/50 hover:bg-[#334940]'
                      : 'bg-white/10 text-[#f3f1ec] border border-white/12 hover:bg-white/16'
                  }`}
                  title="Toggle Ambient Soundscape (M)"
                >
                  {audioPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Audio On</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-[#e2a856]" />
                      <span>Play Audio</span>
                    </>
                  )}
                </button>
              </div>
            </div>

        {/* Bottom Panel Content */}
        <div className="px-3.5 py-3">
          {activeTab === 'monuments' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                className="p-2 rounded-lg border border-white/10 bg-white/5 text-[#cfd5df] hover:text-white hover:bg-white/12 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                aria-label="Previous monument"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {MONUMENTS.map((m) => {
                  const selected = m.id === activeMonument.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMonument(m.id)}
                      className={`px-3 py-2 rounded-lg text-left transition-colors shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        selected
                          ? 'bg-white/14 border-[#e2a856]/70 text-white'
                          : 'bg-white/4 border-white/8 text-[#b8c0cc] hover:bg-white/9 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold whitespace-nowrap">{m.name}</div>
                      <div className="text-[11px] text-[#939cab] whitespace-nowrap">
                        {m.city} · {m.yearCompleted}
                      </div>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={goNext}
                className="p-2 rounded-lg border border-white/10 bg-white/5 text-[#cfd5df] hover:text-white hover:bg-white/12 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                aria-label="Next monument"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'atmosphere' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {TIME_OPTIONS.map((opt) => {
                  const active = timeOfDay === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onChangeTimeOfDay(opt.key)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        active
                          ? 'bg-white/14 border-[#e2a856]/70 text-white'
                          : 'bg-white/4 border-white/8 text-[#b8c0cc] hover:bg-white/9 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-[#9aa3b2] hidden sm:block">
                Warm interior lanterns &amp; facade uplights engage automatically at Dusk &amp; Moonlight.
              </div>
            </div>
          )}

          {activeTab === 'explore' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {/* Camera Presets + Orbit Toggle */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="inline-flex items-center gap-1 text-xs text-[#9aa3b2] mr-1 shrink-0">
                  <Camera className="w-3.5 h-3.5" />
                  <span>View</span>
                </span>
                {CAMERA_OPTIONS.map((cam) => {
                  const active = activeCamera === cam.key;
                  return (
                    <button
                      key={cam.key}
                      type="button"
                      onClick={() => onSelectCamera(cam.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        active
                          ? 'bg-white/14 border-[#e2a856]/70 text-white'
                          : 'bg-white/4 border-white/8 text-[#b8c0cc] hover:bg-white/9 hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ml-1 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    autoRotate
                      ? 'bg-[#e2a856]/18 border-[#e2a856]/60 text-[#f7dfb9]'
                      : 'bg-white/4 border-white/8 text-[#b8c0cc] hover:bg-white/9 hover:text-white'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Orbit</span>
                </button>
              </div>

              {/* Exploded Architectural Layer Separation Slider */}
              <div className="flex items-center gap-3 min-w-[230px]">
                <label
                  htmlFor="explode-slider"
                  className="text-xs font-medium text-[#cfd5df] whitespace-nowrap shrink-0"
                >
                  Section Lift
                </label>
                <input
                  id="explode-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explodeAmount}
                  onChange={(e) => onChangeExplode(parseFloat(e.target.value))}
                  className="arch-slider w-full"
                />
                <span className="text-xs font-mono-tabular text-[#e2a856] w-9 text-right shrink-0">
                  {Math.round(explodeAmount * 100)}%
                </span>
              </div>
            </div>
          )}

          {activeTab === 'soundscape' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Regional Soundscape Description & Live Spectrum */}
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="p-2.5 rounded-lg border border-white/12 bg-white/8 text-[#f3f1ec] hover:bg-white/14 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                  aria-label={audioPlaying ? 'Mute soundscape' : 'Play soundscape'}
                >
                  {audioPlaying ? (
                    <Volume2 className="w-4 h-4 text-[#9de0bd]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#9aa3b2]" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#f3f1ec] truncate">
                    {activeMonument.soundscapeTitle}
                  </div>
                  <div className="text-[11px] text-[#9aa3b2] truncate">
                    {activeMonument.soundscapeElements.join(' · ')}
                  </div>
                </div>
                {/* Real AnalyserNode Audio Spectrum Bars */}
                <div
                  className="hidden sm:flex items-end gap-[3px] h-6 px-2 border-l border-white/10"
                  aria-hidden="true"
                >
                  {Array.from({ length: 14 }, (_, i) => (
                    <span
                      key={i}
                      ref={(el) => {
                        barElsRef.current[i] = el;
                      }}
                      className="w-[3px] h-6 rounded-sm origin-bottom transition-transform duration-75"
                      style={{
                        transform: 'scaleY(0.08)',
                        backgroundColor: audioPlaying ? '#e2a856' : 'rgba(255,255,255,0.18)',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Mix Sliders */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div className="flex flex-col gap-1 min-w-[92px]">
                  <div className="flex justify-between text-[11px] text-[#b8c0cc]">
                    <span>Master</span>
                    <span className="font-mono-tabular">
                      {Math.round(audioMix.masterVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={audioMix.masterVolume}
                    onChange={(e) =>
                      onChangeAudioMix({ masterVolume: parseFloat(e.target.value) })
                    }
                    className="arch-slider w-full"
                    aria-label="Master Volume"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-[92px]">
                  <div className="flex justify-between text-[11px] text-[#b8c0cc]">
                    <span>Wind</span>
                    <span className="font-mono-tabular">
                      {Math.round(audioMix.atmosphere * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={audioMix.atmosphere}
                    onChange={(e) =>
                      onChangeAudioMix({ atmosphere: parseFloat(e.target.value) })
                    }
                    className="arch-slider w-full"
                    aria-label="Wind Atmosphere Mix"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-[92px]">
                  <div className="flex justify-between text-[11px] text-[#b8c0cc]">
                    <span>Water</span>
                    <span className="font-mono-tabular">
                      {Math.round(audioMix.nature * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={audioMix.nature}
                    onChange={(e) =>
                      onChangeAudioMix({ nature: parseFloat(e.target.value) })
                    }
                    className="arch-slider w-full"
                    aria-label="Water and Environment Mix"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-[92px]">
                  <div className="flex justify-between text-[11px] text-[#b8c0cc]">
                    <span>Tone</span>
                    <span className="font-mono-tabular">
                      {Math.round(audioMix.resonance * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={audioMix.resonance}
                    onChange={(e) =>
                      onChangeAudioMix({ resonance: parseFloat(e.target.value) })
                    }
                    className="arch-slider w-full"
                    aria-label="Acoustic Resonance Mix"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
}
