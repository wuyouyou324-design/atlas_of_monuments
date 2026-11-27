export type MonumentId =
  | 'eiffel-tower'
  | 'taj-mahal'
  | 'colosseum'
  | 'parthenon'
  | 'sydney-opera-house'
  | 'horyuji-pagoda';

export type TimeOfDay = 'dawn' | 'noon' | 'golden' | 'moonlight';

export type CameraPresetKey = 'hero' | 'aerial' | 'detail' | 'low';

export interface CameraPreset {
  key: CameraPresetKey;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export type MonumentContinent = 'Europe' | 'Asia' | 'Oceania';

export interface MonumentSpec {
  id: MonumentId;
  name: string;
  nativeTitle: string;
  city: string;
  country: string;
  continent: MonumentContinent;
  lat: number;
  lon: number;
  coordinates: string;
  yearCompleted: string;
  architect: string;
  style: string;
  heightMeters: number;
  primaryMaterial: string;
  defaultTimeOfDay: TimeOfDay;
  summary: string;
  structuralNotes: string[];
  soundscapeTitle: string;
  soundscapeDescription: string;
  soundscapeElements: string[];
  cameras: Record<CameraPresetKey, CameraPreset>;
  accentHex: string;
}

export const MONUMENTS: MonumentSpec[] = [
  {
    id: 'eiffel-tower',
    name: 'Eiffel Tower',
    nativeTitle: 'Tour Eiffel',
    city: 'Paris',
    country: 'France',
    continent: 'Europe',
    lat: 48.8584,
    lon: 2.2945,
    coordinates: '48.8584° N, 2.2945° E',
    yearCompleted: '1889',
    architect: 'Gustave Eiffel & Stephen Sauvestre',
    style: 'Structural Iron Lattice',
    heightMeters: 330,
    primaryMaterial: 'Puddled Wrought Iron',
    defaultTimeOfDay: 'golden',
    summary:
      'Constructed as the monumental entrance arch for the 1889 Exposition Universelle, the lattice tower curves upward along exponential wind-resistance equations to balance overturning torque.',
    structuralNotes: [
      'Four parabolic lattice pylons anchored on hydraulic masonry piers',
      'Two cantilevered observation decks bracing the tapering mid-shaft',
      '18,038 wrought-iron members joined by 2.5 million thermal rivets',
    ],
    soundscapeTitle: 'Champ de Mars Dusk',
    soundscapeDescription:
      'Brisk upper-deck wind sweeping through open iron trusses, balanced by warm Parisian reed fifths and distant evening chimes.',
    soundscapeElements: ['Upper-deck wind', 'Seine shimmer', 'Warm reed drone'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [18.5, 11.2, 21.5],
        target: [0, 8.8, 0],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [16, 26, 17],
        target: [0, 8.0, 0],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [7.6, 6.2, 8.8],
        target: [0, 5.4, 0],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [6.8, 1.8, 7.6],
        target: [0, 11.2, 0],
      },
    },
    accentHex: '#d99b52',
  },
  {
    id: 'taj-mahal',
    name: 'Taj Mahal',
    nativeTitle: 'ताज महल',
    city: 'Agra',
    country: 'India',
    continent: 'Asia',
    lat: 27.175,
    lon: 78.0421,
    coordinates: '27.1750° N, 78.0421° E',
    yearCompleted: '1648',
    architect: 'Ustad Ahmad Lahori',
    style: 'Mughal Symmetrical Classicism',
    heightMeters: 73,
    primaryMaterial: 'Makrana White Marble',
    defaultTimeOfDay: 'dawn',
    summary:
      'Set along the Yamuna River behind a geometric Charbagh garden, the ivory-marble mausoleum pairs Persian iwan proportions with a double-shelled bulbous onion dome and four outward-tilted minarets.',
    structuralNotes: [
      'Chamfered octagonal plinth faced in translucent Makrana marble',
      'Double-shell onion dome crowned by a gilded lotus-and-crescent finial',
      'Four three-tiered minarets canted slightly outward for seismic safety',
    ],
    soundscapeTitle: 'Yamuna Dawn & Charbagh',
    soundscapeDescription:
      'Gentle marble reflecting-pool water trickle paired with serene tanpura fifths and resonant bronze temple bells.',
    soundscapeElements: ['Charbagh fountain', 'Morning breeze', 'Tanpura resonance'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [14.5, 8.2, 20.5],
        target: [0, 4.4, -0.8],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [16, 23, 18],
        target: [0, 3.2, -0.5],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [6.6, 5.8, 8.4],
        target: [0, 4.8, -1.2],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [0.4, 2.0, 15.2],
        target: [0, 5.2, -1.2],
      },
    },
    accentHex: '#e3b978',
  },
  {
    id: 'colosseum',
    name: 'Colosseum',
    nativeTitle: 'Amphitheatrum Flavium',
    city: 'Rome',
    country: 'Italy',
    continent: 'Europe',
    lat: 41.8902,
    lon: 12.4922,
    coordinates: '41.8902° N, 12.4922° E',
    yearCompleted: '80 CE',
    architect: 'Flavian Imperial Architects',
    style: 'Roman Monumental Arcades',
    heightMeters: 48,
    primaryMaterial: 'Tivoli Travertine Limestone',
    defaultTimeOfDay: 'noon',
    summary:
      'An elliptical travertine amphitheatre engineered with 80 radial vaulted entrance bays, stacked Tuscan-Ionic-Corinthian arcades, and a subterranean hypogeum beneath the arena floor.',
    structuralNotes: [
      'Elliptical outer wall preserving the intact southern four-story facade',
      'Three superimposed arcaded tiers of 80 travertine arches each',
      'Exposed central hypogeum masonry corridors beneath the arena level',
    ],
    soundscapeTitle: 'Roman Stone Courtyard',
    soundscapeDescription:
      'Warm Mediterranean air moving through vaulted travertine arcades, with distant cicada shimmer and antique lyre harmonics.',
    soundscapeElements: ['Vaulted stone air', 'Mediterranean warmth', 'Antique lyre'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [16.5, 9.5, 16.5],
        target: [0, 2.6, 0],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [13, 22, 13],
        target: [0, 1.5, 0],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [8.8, 4.4, 9.5],
        target: [2.2, 2.8, 2.2],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [10.5, 1.6, 11.2],
        target: [0, 4.2, 0],
      },
    },
    accentHex: '#d4a16a',
  },
  {
    id: 'parthenon',
    name: 'Parthenon',
    nativeTitle: 'Παρθενών',
    city: 'Athens',
    country: 'Greece',
    continent: 'Europe',
    lat: 37.9715,
    lon: 23.7267,
    coordinates: '37.9715° N, 23.7267° E',
    yearCompleted: '438 BCE',
    architect: 'Ictinus, Callicrates & Phidias',
    style: 'Classical Doric Peripteral',
    heightMeters: 13.7,
    primaryMaterial: 'Pentelic Marble',
    defaultTimeOfDay: 'noon',
    summary:
      'Crowning the limestone plateau of the Acropolis, the Doric temple employs subtle optical refinements—upward stylobate curvature, column entasis, and inward axial tilt—to appear geometrically crisp.',
    structuralNotes: [
      'Three-stepped Pentelic marble stylobate resting on Acropolis bedrock',
      '8×17 peripteral colonnade of fluted Doric columns with echinus capitals',
      'Triglyph-and-metope entablature crowned by low-pitched marble pediments',
    ],
    soundscapeTitle: 'Acropolis Plateau Breeze',
    soundscapeDescription:
      'Dry Aegean hilltop wind crossing sun-warmed marble columns, accompanied by Phrygian plucked kithara overtones.',
    soundscapeElements: ['Aegean hilltop wind', 'Sunlit marble air', 'Kithara overtones'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [15.0, 7.2, 15.5],
        target: [0, 2.6, 0],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [13.5, 19.5, 13.5],
        target: [0, 2.0, 0],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [6.8, 4.0, 9.0],
        target: [0, 3.0, 2.0],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [8.8, 1.5, 10.2],
        target: [0, 3.6, 0],
      },
    },
    accentHex: '#e4be7b',
  },
  {
    id: 'sydney-opera-house',
    name: 'Sydney Opera House',
    nativeTitle: 'Bennelong Point Shells',
    city: 'Sydney',
    country: 'Australia',
    continent: 'Oceania',
    lat: -33.8568,
    lon: 151.2153,
    coordinates: '33.8568° S, 151.2153° E',
    yearCompleted: '1973',
    architect: 'Jørn Utzon & Ove Arup',
    style: 'Expressionist Modernist Shells',
    heightMeters: 65,
    primaryMaterial: 'Precast Concrete & Ceramic Tile',
    defaultTimeOfDay: 'golden',
    summary:
      'Anchored on a stepped granite podium at Bennelong Point, interlocking precast concrete vaults derived from a single sphere rise above Sydney Harbour like billowing sails.',
    structuralNotes: [
      'Monumental terraced red-granite podium & harbourside ceremonial steps',
      'Ten interlocking spherical-geometry ribbed shells clad in matte/gloss tiles',
      'Bronze-mullioned acoustic glass walls framing the harbourfront foyers',
    ],
    soundscapeTitle: 'Bennelong Harbour Twilight',
    soundscapeDescription:
      'Calm harbour water lapping against the granite seawall with coastal breeze and warm concert-hall cello resonance.',
    soundscapeElements: ['Harbour waves', 'Coastal breeze', 'Concert hall cello'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [16.0, 7.8, 16.5],
        target: [0, 3.0, 0],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [14, 21, 15],
        target: [0, 2.2, 0],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [7.2, 5.2, 8.6],
        target: [0.5, 3.8, 0],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [10.0, 1.8, 11.0],
        target: [0, 4.2, 0],
      },
    },
    accentHex: '#7eb6d9',
  },
  {
    id: 'horyuji-pagoda',
    name: 'Hōryū-ji Pagoda',
    nativeTitle: '法隆寺五重塔',
    city: 'Nara',
    country: 'Japan',
    continent: 'Asia',
    lat: 34.6144,
    lon: 135.7342,
    coordinates: '34.6144° N, 135.7342° E',
    yearCompleted: '607 CE',
    architect: 'Asuka Period Master Carpenters',
    style: 'Asuka Timber Joinery',
    heightMeters: 32.5,
    primaryMaterial: 'Hinoki Cypress & Kawara Tile',
    defaultTimeOfDay: 'moonlight',
    summary:
      'The world’s oldest surviving multi-story wooden structure relies on a free-hanging central hinoki cypress pillar (shinbashira) that dampens seismic energy beneath five sweeping tiled eaves.',
    structuralNotes: [
      'Double-tiered dressed stone kidan plinth in a raked gravel courtyard',
      'Five progressively tapering cypress stories with deep bracketed eaves',
      'Sacred bronze sōrin spire rising through nine concentric rings',
    ],
    soundscapeTitle: 'Nara Temple Courtyard',
    soundscapeDescription:
      'Soft cedar and bamboo wind rustle, delicate bronze fūrin chimes, and serene In-sen pentatonic koto overtones.',
    soundscapeElements: ['Bamboo wind', 'Temple wind chime', 'Pentatonic koto'],
    cameras: {
      hero: {
        key: 'hero',
        label: 'Hero',
        position: [13.5, 8.2, 15.0],
        target: [0, 5.5, 0],
      },
      aerial: {
        key: 'aerial',
        label: 'Aerial',
        position: [13, 21, 13],
        target: [0, 5.0, 0],
      },
      detail: {
        key: 'detail',
        label: 'Detail',
        position: [6.4, 5.4, 7.4],
        target: [0, 5.2, 0],
      },
      low: {
        key: 'low',
        label: 'Low Angle',
        position: [6.0, 1.5, 7.0],
        target: [0, 6.8, 0],
      },
    },
    accentHex: '#d97a54',
  },
];

export const MONUMENT_MAP: Record<MonumentId, MonumentSpec> = MONUMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MonumentId, MonumentSpec>,
);
