import { MonumentId } from '../data/monuments';

export interface AudioMixSettings {
  masterVolume: number;
  atmosphere: number;
  nature: number;
  resonance: number;
}

interface MonumentSonicProfile {
  windFreq: number;
  windQ: number;
  windLfoRate: number;
  windDepth: number;
  waterFreq: number;
  waterQ: number;
  waterPulseRate: number;
  waterPresence: number;
  droneNotesHz: number[];
  droneWave: OscillatorType;
  chimeScaleHz: number[];
  chimeIntervalMs: number;
  chimeTone: 'bell' | 'pluck' | 'furin';
}

const SONIC_PROFILES: Record<MonumentId, MonumentSonicProfile> = {
  'eiffel-tower': {
    windFreq: 420,
    windQ: 2.4,
    windLfoRate: 0.14,
    windDepth: 210,
    waterFreq: 860,
    waterQ: 1.5,
    waterPulseRate: 0.22,
    waterPresence: 0.45,
    droneNotesHz: [146.83, 220.0, 293.66, 369.99], // D3, A3, D4, F#4
    droneWave: 'triangle',
    chimeScaleHz: [587.33, 659.25, 880.0, 1174.66],
    chimeIntervalMs: 3600,
    chimeTone: 'bell',
  },
  'taj-mahal': {
    windFreq: 260,
    windQ: 1.8,
    windLfoRate: 0.09,
    windDepth: 95,
    waterFreq: 1150,
    waterQ: 2.2,
    waterPulseRate: 0.35,
    waterPresence: 0.85,
    droneNotesHz: [138.59, 207.65, 277.18, 349.23], // C#3, G#3, C#4, F4 (Tanpura fifths)
    droneWave: 'sawtooth',
    chimeScaleHz: [415.3, 554.37, 698.46, 830.61],
    chimeIntervalMs: 4200,
    chimeTone: 'bell',
  },
  colosseum: {
    windFreq: 310,
    windQ: 3.1,
    windLfoRate: 0.11,
    windDepth: 140,
    waterFreq: 2400,
    waterQ: 4.0,
    waterPulseRate: 0.45,
    waterPresence: 0.28,
    droneNotesHz: [110.0, 164.81, 220.0, 261.63], // A2, E3, A3, C4
    droneWave: 'sine',
    chimeScaleHz: [329.63, 392.0, 440.0, 523.25, 659.25],
    chimeIntervalMs: 2800,
    chimeTone: 'pluck',
  },
  parthenon: {
    windFreq: 540,
    windQ: 2.8,
    windLfoRate: 0.17,
    windDepth: 230,
    waterFreq: 1600,
    waterQ: 2.6,
    waterPulseRate: 0.28,
    waterPresence: 0.35,
    droneNotesHz: [164.81, 246.94, 329.63, 349.23], // E3, B3, E4, F4 (Phrygian color)
    droneWave: 'triangle',
    chimeScaleHz: [329.63, 349.23, 440.0, 493.88, 659.25],
    chimeIntervalMs: 2600,
    chimeTone: 'pluck',
  },
  'sydney-opera-house': {
    windFreq: 360,
    windQ: 1.7,
    windLfoRate: 0.12,
    windDepth: 150,
    waterFreq: 520,
    waterQ: 1.2,
    waterPulseRate: 0.16, // Harbour wave cadence
    waterPresence: 1.0,
    droneNotesHz: [98.0, 146.83, 246.94, 369.99], // G2, D3, B3, F#4 (Concert hall swell)
    droneWave: 'sine',
    chimeScaleHz: [392.0, 493.88, 587.33, 739.99],
    chimeIntervalMs: 4400,
    chimeTone: 'bell',
  },
  'horyuji-pagoda': {
    windFreq: 480,
    windQ: 2.2,
    windLfoRate: 0.13,
    windDepth: 190,
    waterFreq: 980,
    waterQ: 2.0,
    waterPulseRate: 0.25,
    waterPresence: 0.55,
    droneNotesHz: [146.83, 155.56, 220.0, 293.66], // D3, Eb3, A3, D4 (In-sen)
    droneWave: 'sine',
    chimeScaleHz: [587.33, 622.25, 783.99, 880.0, 1046.5, 1174.66],
    chimeIntervalMs: 3100,
    chimeTone: 'furin',
  },
};

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private atmosphereBus: GainNode | null = null;
  private natureBus: GainNode | null = null;
  private resonanceBus: GainNode | null = null;

  private windFilter: BiquadFilterNode | null = null;
  private windLfo: OscillatorNode | null = null;
  private windLfoGain: GainNode | null = null;

  private waterFilter: BiquadFilterNode | null = null;
  private waterGainNode: GainNode | null = null;
  private waterLfo: OscillatorNode | null = null;
  private waterLfoGain: GainNode | null = null;

  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;

  private chimeTimer: number | null = null;
  private isPlaying = false;
  private currentMonument: MonumentId = 'eiffel-tower';
  private mix: AudioMixSettings = {
    masterVolume: 0.65,
    atmosphere: 0.72,
    nature: 0.65,
    resonance: 0.6,
  };

  private frequencyBins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32));

  private initContext(): void {
    if (this.ctx) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.ratio.value = 3;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.82;
    this.frequencyBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Sub-buses
    this.atmosphereBus = this.ctx.createGain();
    this.atmosphereBus.gain.value = this.mix.atmosphere * 0.42;
    this.atmosphereBus.connect(this.compressor);

    this.natureBus = this.ctx.createGain();
    this.natureBus.gain.value = this.mix.nature * 0.35;
    this.natureBus.connect(this.compressor);

    this.resonanceBus = this.ctx.createGain();
    this.resonanceBus.gain.value = this.mix.resonance * 0.28;

    // Warm Stereo-style Echo Tail for Resonance
    this.delayNode = this.ctx.createDelay(2.0);
    this.delayNode.delayTime.value = 0.42;
    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.value = 0.44;
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1800;

    this.resonanceBus.connect(this.compressor);
    this.resonanceBus.connect(this.delayNode);
    this.delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(this.delayNode);
    delayFilter.connect(this.compressor);

    // Build shared pink-noise buffer (4 seconds seamless loop)
    const bufferSize = this.ctx.sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }

    // 1. Wind / Atmosphere Layer
    const windNoise = this.ctx.createBufferSource();
    windNoise.buffer = noiseBuffer;
    windNoise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';

    this.windLfo = this.ctx.createOscillator();
    this.windLfo.type = 'sine';
    this.windLfoGain = this.ctx.createGain();
    this.windLfo.connect(this.windLfoGain);
    this.windLfoGain.connect(this.windFilter.frequency);

    windNoise.connect(this.windFilter);
    this.windFilter.connect(this.atmosphereBus);
    windNoise.start();
    this.windLfo.start();

    // 2. Water / Harbour / Fountain Layer
    const waterNoise = this.ctx.createBufferSource();
    waterNoise.buffer = noiseBuffer;
    waterNoise.loop = true;

    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'bandpass';

    this.waterGainNode = this.ctx.createGain();
    this.waterGainNode.gain.value = 0.5;

    this.waterLfo = this.ctx.createOscillator();
    this.waterLfo.type = 'sine';
    this.waterLfoGain = this.ctx.createGain();
    this.waterLfoGain.gain.value = 0.35;
    this.waterLfo.connect(this.waterLfoGain);
    this.waterLfoGain.connect(this.waterGainNode.gain);

    waterNoise.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGainNode);
    this.waterGainNode.connect(this.natureBus);
    waterNoise.start();
    this.waterLfo.start();

    // 3. Harmonic Drone Bank (4 voices through warm lowpass)
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 680;
    this.droneFilter.Q.value = 0.8;
    const droneLevel = this.ctx.createGain();
    droneLevel.gain.value = 0.14;
    this.droneFilter.connect(droneLevel);
    droneLevel.connect(this.resonanceBus);

    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      osc.detune.value = (i - 1.5) * 4.5;
      osc.connect(this.droneFilter);
      osc.start();
      this.droneOscs.push(osc);
    }

    this.applyMonumentProfile(this.currentMonument, true);
  }

  private applyMonumentProfile(id: MonumentId, immediate = false): void {
    if (!this.ctx || !this.windFilter || !this.windLfo || !this.windLfoGain || !this.waterFilter || !this.waterLfo || !this.waterGainNode) {
      return;
    }

    const p = SONIC_PROFILES[id];
    const now = this.ctx.currentTime;
    const tau = immediate ? 0.02 : 0.8;

    this.windFilter.frequency.setTargetAtTime(p.windFreq, now, tau);
    this.windFilter.Q.setTargetAtTime(p.windQ, now, tau);
    this.windLfo.frequency.setTargetAtTime(p.windLfoRate, now, tau);
    this.windLfoGain.gain.setTargetAtTime(p.windDepth, now, tau);

    this.waterFilter.frequency.setTargetAtTime(p.waterFreq, now, tau);
    this.waterFilter.Q.setTargetAtTime(p.waterQ, now, tau);
    this.waterLfo.frequency.setTargetAtTime(p.waterPulseRate, now, tau);
    this.waterGainNode.gain.setTargetAtTime(p.waterPresence * 0.55, now, tau);

    this.droneOscs.forEach((osc, idx) => {
      osc.type = p.droneWave;
      const hz = p.droneNotesHz[idx] ?? p.droneNotesHz[0];
      osc.frequency.setTargetAtTime(hz, now, tau);
    });

    this.restartChimeScheduler();
  }

  private restartChimeScheduler(): void {
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (!this.isPlaying || !this.ctx) return;

    const p = SONIC_PROFILES[this.currentMonument];
    this.chimeTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || !this.resonanceBus) return;
      this.triggerRegionalChime(p);
    }, p.chimeIntervalMs);
  }

  private triggerRegionalChime(profile: MonumentSonicProfile): void {
    if (!this.ctx || !this.resonanceBus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq =
      profile.chimeScaleHz[Math.floor(Math.random() * profile.chimeScaleHz.length)];

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    if (profile.chimeTone === 'furin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2.756, now); // Inharmonic wind-chime shimmer
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    } else if (profile.chimeTone === 'pluck') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2.0, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    }

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.25;

    osc.connect(env);
    harmonic.connect(harmGain);
    harmGain.connect(env);
    env.connect(this.resonanceBus);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 3.6);
    harmonic.stop(now + 3.6);
  }

  public async setPlaying(play: boolean): Promise<boolean> {
    this.isPlaying = play;
    if (play) {
      try {
        this.initContext();
        if (this.ctx && this.ctx.state === 'suspended') {
          await Promise.race([
            this.ctx.resume(),
            new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
          ]);
        }
        if (this.ctx && this.masterGain) {
          const now = this.ctx.currentTime;
          this.masterGain.gain.setTargetAtTime(this.mix.masterVolume, now, 0.35);
        }
        this.restartChimeScheduler();
        // Play one delicate greeting chime when activating
        this.triggerRegionalChime(SONIC_PROFILES[this.currentMonument]);
      } catch {
        this.isPlaying = false;
      }
    } else {
      if (this.chimeTimer !== null) {
        window.clearInterval(this.chimeTimer);
        this.chimeTimer = null;
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(0, now, 0.2);
      }
    }
    return this.isPlaying;
  }

  public setMonument(id: MonumentId): void {
    this.currentMonument = id;
    if (this.ctx) {
      this.applyMonumentProfile(id, false);
      if (this.isPlaying) {
        this.triggerRegionalChime(SONIC_PROFILES[id]);
      }
    }
  }

  public setMix(next: Partial<AudioMixSettings>): void {
    this.mix = { ...this.mix, ...next };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(this.mix.masterVolume, now, 0.08);
    }
    if (this.atmosphereBus) {
      this.atmosphereBus.gain.setTargetAtTime(this.mix.atmosphere * 0.42, now, 0.08);
    }
    if (this.natureBus) {
      this.natureBus.gain.setTargetAtTime(this.mix.nature * 0.35, now, 0.08);
    }
    if (this.resonanceBus) {
      this.resonanceBus.gain.setTargetAtTime(this.mix.resonance * 0.28, now, 0.08);
    }
  }

  public getSpectrumSample(targetBars: number[]): void {
    if (!this.analyser || !this.isPlaying) {
      for (let i = 0; i < targetBars.length; i++) targetBars[i] = 0;
      return;
    }
    this.analyser.getByteFrequencyData(this.frequencyBins);
    const step = Math.max(1, Math.floor(this.frequencyBins.length / targetBars.length));
    for (let i = 0; i < targetBars.length; i++) {
      const idx = Math.min(this.frequencyBins.length - 1, i * step);
      targetBars[i] = this.frequencyBins[idx] / 255;
    }
  }

  public dispose(): void {
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
