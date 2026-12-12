import type {
  InstrumentParams,
  ProjectData,
  ShortcutMap,
  SequencerChannel,
  StepCell,
  MixerChannel,
  Track,
  Pattern,
  PlaylistClip,
  EffectInstance,
} from './types';
import { createEffectInstance } from './effectDefinitions';

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  'transport.playPause': 'Space',
  'transport.stop': 'Enter',
  'transport.record': 'KeyR',
  'transport.loop': 'KeyL',
  'transport.metronome': 'KeyM',
  'project.save': 'Ctrl+KeyS',
  'project.undo': 'Ctrl+KeyZ',
  'project.redo': 'Ctrl+KeyY',
  'edit.copy': 'Ctrl+KeyC',
  'edit.paste': 'Ctrl+KeyV',
  'edit.duplicate': 'Ctrl+KeyD',
  'edit.delete': 'Delete',
  'edit.splitClip': 'KeyB',
  'view.zoomIn': 'Equal',
  'view.zoomOut': 'Minus',
  'view.snapToggle': 'KeyG',
  'view.pianoRoll': 'F7',
  'view.mixer': 'F9',
  'view.browser': 'F8',
  'track.add': 'Ctrl+KeyT',
};

export interface InstrumentPreset {
  id: string;
  name: string;
  genre: string;
  instrument: InstrumentParams;
}

export const FACTORY_INSTRUMENT_PRESETS: InstrumentPreset[] = [
  {
    id: 'phonk-cowbell-aggressive',
    name: 'Memphis Aggressive Cowbell',
    genre: 'Drift Phonk',
    instrument: {
      type: 'cowbell',
      config: { tuning: 540, metallic: 0.72, resonance: 0.78, distortion: 0.85, pitchMod: 0.28, decay: 0.34 },
    },
  },
  {
    id: 'phonk-cowbell-brazilian',
    name: 'Brazilian Automotivo Bell',
    genre: 'Brazilian Phonk',
    instrument: {
      type: 'cowbell',
      config: { tuning: 660, metallic: 0.85, resonance: 0.9, distortion: 0.92, pitchMod: 0.45, decay: 0.24 },
    },
  },
  {
    id: 'phonk-808-distorted',
    name: 'Drift 808 Shredder',
    genre: 'Drift Phonk',
    instrument: {
      type: '808',
      config: {
        waveform: 'sine',
        subLevel: 0.95,
        distortion: 0.78,
        saturation: 0.82,
        harmonics: 0.55,
        pitchEnvAmount: 18,
        pitchEnvDecay: 0.06,
        glide: 0.08,
        filterCutoff: 2400,
        envelope: { attack: 0.004, decay: 0.45, sustain: 0.65, release: 0.35 },
      },
    },
  },
  {
    id: 'trap-808-spinz',
    name: 'Sub Spinz 808',
    genre: 'Trap / Hip-Hop',
    instrument: {
      type: '808',
      config: {
        waveform: 'sine',
        subLevel: 1.0,
        distortion: 0.25,
        saturation: 0.45,
        harmonics: 0.28,
        pitchEnvAmount: 12,
        pitchEnvDecay: 0.045,
        glide: 0.04,
        filterCutoff: 1400,
        envelope: { attack: 0.003, decay: 0.55, sustain: 0.55, release: 0.42 },
      },
    },
  },
  {
    id: 'synth-dark-pad',
    name: 'Dark Memphis Pad',
    genre: 'Memphis Phonk',
    instrument: {
      type: 'synth',
      config: {
        osc1Wave: 'sawtooth',
        osc2Wave: 'triangle',
        osc2Mix: 0.6,
        osc2Octave: -1,
        noiseLevel: 0.08,
        detuneCents: 18,
        unisonVoices: 4,
        unisonSpread: 0.75,
        filterType: 'lowpass',
        filterCutoff: 950,
        filterResonance: 3.5,
        lfoRate: 0.45,
        lfoDepth: 0.35,
        lfoTarget: 'filter',
        envelope: { attack: 0.35, decay: 0.7, sustain: 0.8, release: 1.1 },
      },
    },
  },
  {
    id: 'synth-edm-supersaw',
    name: 'EDM Anthem Supersaw',
    genre: 'EDM / House',
    instrument: {
      type: 'synth',
      config: {
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc2Mix: 0.85,
        osc2Octave: 0,
        noiseLevel: 0.05,
        detuneCents: 28,
        unisonVoices: 4,
        unisonSpread: 0.9,
        filterType: 'lowpass',
        filterCutoff: 6800,
        filterResonance: 2.2,
        lfoRate: 3.5,
        lfoDepth: 0.12,
        lfoTarget: 'pitch',
        envelope: { attack: 0.015, decay: 0.35, sustain: 0.72, release: 0.45 },
      },
    },
  },
  {
    id: 'synth-lofi-keys',
    name: 'Warm Lo-Fi Tape Keys',
    genre: 'Lo-Fi',
    instrument: {
      type: 'synth',
      config: {
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc2Mix: 0.45,
        osc2Octave: 1,
        noiseLevel: 0.04,
        detuneCents: 10,
        unisonVoices: 2,
        unisonSpread: 0.4,
        filterType: 'lowpass',
        filterCutoff: 1650,
        filterResonance: 1.2,
        lfoRate: 1.8,
        lfoDepth: 0.09,
        lfoTarget: 'pitch',
        envelope: { attack: 0.02, decay: 0.45, sustain: 0.4, release: 0.55 },
      },
    },
  },
  {
    id: 'synth-cinematic-brass',
    name: 'Cinematic Sub Brass',
    genre: 'Cinematic',
    instrument: {
      type: 'synth',
      config: {
        osc1Wave: 'sawtooth',
        osc2Wave: 'square',
        osc2Mix: 0.55,
        osc2Octave: -1,
        noiseLevel: 0.05,
        detuneCents: 14,
        unisonVoices: 3,
        unisonSpread: 0.65,
        filterType: 'lowpass',
        filterCutoff: 2400,
        filterResonance: 2.8,
        lfoRate: 0.8,
        lfoDepth: 0.15,
        lfoTarget: 'filter',
        envelope: { attack: 0.18, decay: 0.5, sustain: 0.82, release: 0.9 },
      },
    },
  },
];

export function makeEmptySteps(count: number): StepCell[] {
  return Array.from({ length: count }, () => ({
    active: false,
    velocity: 105,
    probability: 1,
    flam: false,
    ratchet: 1,
    pitchOffset: 0,
  }));
}

function makeStepsFromBinary(pattern: string, count = 16, velocity = 110): StepCell[] {
  const steps = makeEmptySteps(count);
  for (let i = 0; i < Math.min(pattern.length, count); i++) {
    if (pattern[i] === 'x' || pattern[i] === 'X') {
      steps[i].active = true;
      steps[i].velocity = pattern[i] === 'X' ? 124 : velocity;
    }
  }
  return steps;
}

export function createDefaultMixerChannels(): MixerChannel[] {
  const channels: MixerChannel[] = [
    {
      id: 'master',
      index: 0,
      name: 'Master',
      color: '#ff6b2b',
      isMaster: true,
      volume: 1.0,
      pan: 0,
      stereoSeparation: 1,
      mute: false,
      solo: false,
      routeToId: '',
      sends: [],
      effects: [createEffectInstance('limiter', 'fx-master-lim')],
    },
  ];

  const defaults = [
    { id: 'ch-1', name: 'Drums Bus', color: '#f97316' },
    { id: 'ch-2', name: '808 / Bass', color: '#ef4444' },
    { id: 'ch-3', name: 'Cowbell / Lead', color: '#eab308' },
    { id: 'ch-4', name: 'Synth / Chords', color: '#8b5cf6' },
    { id: 'ch-5', name: 'Vocals / FX', color: '#06b6d4' },
    { id: 'ch-6', name: 'Insert 6', color: '#10b981' },
    { id: 'ch-7', name: 'Insert 7', color: '#3b82f6' },
    { id: 'ch-8', name: 'Insert 8', color: '#ec4899' },
  ];

  defaults.forEach((d, idx) => {
    channels.push({
      id: d.id,
      index: idx + 1,
      name: d.name,
      color: d.color,
      isMaster: false,
      volume: 0.9,
      pan: 0,
      stereoSeparation: 1,
      mute: false,
      solo: false,
      routeToId: 'master',
      sends: [
        { targetChannelId: 'send-reverb', amount: 0 },
        { targetChannelId: 'send-delay', amount: 0 },
      ],
      effects: [],
    });
  });

  channels.push(
    {
      id: 'send-reverb',
      index: 9,
      name: 'Send A (Reverb)',
      color: '#14b8a6',
      isMaster: false,
      isSend: true,
      volume: 0.85,
      pan: 0,
      stereoSeparation: 1.2,
      mute: false,
      solo: false,
      routeToId: 'master',
      sends: [],
      effects: [createEffectInstance('reverb', 'fx-send-rev')],
    },
    {
      id: 'send-delay',
      index: 10,
      name: 'Send B (Delay)',
      color: '#6366f1',
      isMaster: false,
      isSend: true,
      volume: 0.8,
      pan: 0,
      stereoSeparation: 1.1,
      mute: false,
      solo: false,
      routeToId: 'master',
      sends: [],
      effects: [createEffectInstance('delay', 'fx-send-dly')],
    }
  );

  return channels;
}

export function createBlankProject(): ProjectData {
  const now = new Date().toISOString();
  const mixerChannels = createDefaultMixerChannels();

  const emptyChannels: SequencerChannel[] = [
    {
      id: 'seq-kick',
      name: 'Kick',
      color: '#f97316',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'kick', pitch: 54, decay: 0.34, tone: 0.45, punch: 0.85, noiseMix: 0.05, drive: 0.3 },
      },
      volume: 1.0,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-snare',
      name: 'Snare',
      color: '#38bdf8',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'snare', pitch: 185, decay: 0.22, tone: 0.65, punch: 0.7, noiseMix: 0.75, drive: 0.2 },
      },
      volume: 0.9,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-clap',
      name: 'Clap',
      color: '#a855f7',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'clap', pitch: 900, decay: 0.24, tone: 0.7, punch: 0.6, noiseMix: 0.95, drive: 0.15 },
      },
      volume: 0.82,
      pan: -0.08,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-hihat',
      name: 'Hi-Hat',
      color: '#10b981',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'hihat', pitch: 650, decay: 0.09, tone: 0.82, punch: 0.5, noiseMix: 0.92, drive: 0.1 },
      },
      volume: 0.75,
      pan: 0.15,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-808',
      name: '808 Bass',
      color: '#ef4444',
      mixerChannelId: 'ch-2',
      instrument: FACTORY_INSTRUMENT_PRESETS[3].instrument,
      volume: 0.95,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-synth',
      name: 'Synth Lead',
      color: '#8b5cf6',
      mixerChannelId: 'ch-4',
      instrument: FACTORY_INSTRUMENT_PRESETS[5].instrument,
      volume: 0.8,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
  ];

  const pattern1: Pattern = {
    id: 'pat-1',
    name: 'Pattern 1',
    color: '#ff6b2b',
    stepCount: 16,
    stepsPerBeat: 4,
    swing: 0,
    channels: emptyChannels,
    notes: {},
    ccAutomation: {},
  };

  return {
    version: '1.0.0',
    id: `proj-blank-${Date.now()}`,
    name: 'Untitled Project',
    author: 'SONORA Producer',
    createdAt: now,
    updatedAt: now,
    bpm: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    swing: 0,
    masterPitch: 0,
    sampleRate: 48000,
    loopEnabled: false,
    loopStartBeat: 0,
    loopEndBeat: 16,
    tracks: [
      { id: 'trk-1', name: 'Pattern Track 1', type: 'instrument', color: '#ff6b2b', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
      { id: 'trk-2', name: 'Audio Track 2', type: 'audio', color: '#22d3ee', mixerChannelId: 'ch-5', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
    ],
    clips: [],
    patterns: [pattern1],
    patternChain: ['pat-1'],
    mixerChannels,
    tempoMarkers: [],
    timeSignatureMarkers: [],
    activePatternId: 'pat-1',
    selectedTrackId: 'trk-1',
    sampleAssets: {},
  };
}

export function createStarterTemplate(templateId: string): ProjectData {
  const now = new Date().toISOString();
  const mixerChannels = createDefaultMixerChannels();

  const buildChannels = (kit: {
    kickPattern: string;
    snarePattern: string;
    hatPattern: string;
    clapPattern: string;
    cowbellPattern?: string;
    kickPitch?: number;
    cowbellTuning?: number;
  }): SequencerChannel[] => [
    {
      id: 'seq-kick',
      name: 'Kick',
      color: '#f97316',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'kick', pitch: kit.kickPitch ?? 54, decay: 0.34, tone: 0.45, punch: 0.85, noiseMix: 0.05, drive: 0.35 },
      },
      volume: 1.0,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeStepsFromBinary(kit.kickPattern),
    },
    {
      id: 'seq-snare',
      name: 'Snare',
      color: '#38bdf8',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'snare', pitch: 185, decay: 0.22, tone: 0.65, punch: 0.7, noiseMix: 0.75, drive: 0.2 },
      },
      volume: 0.9,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeStepsFromBinary(kit.snarePattern),
    },
    {
      id: 'seq-clap',
      name: 'Clap',
      color: '#a855f7',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'clap', pitch: 900, decay: 0.24, tone: 0.7, punch: 0.6, noiseMix: 0.95, drive: 0.15 },
      },
      volume: 0.82,
      pan: -0.08,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeStepsFromBinary(kit.clapPattern),
    },
    {
      id: 'seq-hihat',
      name: 'Hi-Hat',
      color: '#10b981',
      mixerChannelId: 'ch-1',
      instrument: {
        type: 'drumsynth',
        config: { drumType: 'hihat', pitch: 650, decay: 0.09, tone: 0.82, punch: 0.5, noiseMix: 0.92, drive: 0.1 },
      },
      volume: 0.75,
      pan: 0.15,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeStepsFromBinary(kit.hatPattern),
    },
    {
      id: 'seq-cowbell',
      name: 'Phonk Cowbell',
      color: '#eab308',
      mixerChannelId: 'ch-3',
      instrument: {
        type: 'cowbell',
        config: {
          tuning: kit.cowbellTuning ?? 540,
          metallic: 0.75,
          resonance: 0.8,
          distortion: 0.78,
          pitchMod: 0.25,
          decay: 0.3,
        },
      },
      volume: 0.85,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeStepsFromBinary(kit.cowbellPattern ?? '................'),
    },
    {
      id: 'seq-808',
      name: '808 Bass',
      color: '#ef4444',
      mixerChannelId: 'ch-2',
      instrument: FACTORY_INSTRUMENT_PRESETS[2].instrument,
      volume: 0.95,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
    {
      id: 'seq-synth',
      name: 'Lead / Pad',
      color: '#8b5cf6',
      mixerChannelId: 'ch-4',
      instrument: FACTORY_INSTRUMENT_PRESETS[4].instrument,
      volume: 0.8,
      pan: 0,
      pitch: 0,
      mute: false,
      solo: false,
      steps: makeEmptySteps(16),
    },
  ];

  const templates: Record<string, () => ProjectData> = {
    'drift-phonk': () => {
      const channels = buildChannels({
        kickPattern: 'X..x..x...X..x..',
        snarePattern: '....X.......X...',
        clapPattern: '....x.......x...',
        hatPattern: 'x.x.x.xxx.x.x.xx',
        cowbellPattern: '................',
        kickPitch: 52,
        cowbellTuning: 545,
      });
      // Add saturated drum bus & 808 distortion
      mixerChannels[1].effects = [createEffectInstance('saturation', 'fx-drum-sat')];
      mixerChannels[2].effects = [createEffectInstance('soft-clipper', 'fx-808-clip')];
      mixerChannels[3].effects = [createEffectInstance('distortion', 'fx-cb-dist'), createEffectInstance('reverb', 'fx-cb-rev')];
      mixerChannels[3].effects[1].mix = 0.22;

      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Drift Main Hook',
        color: '#ff6b2b',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0.08,
        channels,
        notes: {
          'seq-cowbell': [
            { id: 'n1', pitch: 60, startBeat: 0, durationBeats: 0.5, velocity: 118 },
            { id: 'n2', pitch: 63, startBeat: 0.5, durationBeats: 0.5, velocity: 110 },
            { id: 'n3', pitch: 67, startBeat: 1.0, durationBeats: 0.5, velocity: 120 },
            { id: 'n4', pitch: 66, startBeat: 1.5, durationBeats: 0.5, velocity: 112 },
            { id: 'n5', pitch: 60, startBeat: 2.0, durationBeats: 0.5, velocity: 115 },
            { id: 'n6', pitch: 63, startBeat: 2.5, durationBeats: 0.5, velocity: 112 },
            { id: 'n7', pitch: 68, startBeat: 3.0, durationBeats: 0.5, velocity: 124 },
            { id: 'n8', pitch: 67, startBeat: 3.5, durationBeats: 0.5, velocity: 110 },
          ],
          'seq-808': [
            { id: 'b1', pitch: 36, startBeat: 0, durationBeats: 1.5, velocity: 122 },
            { id: 'b2', pitch: 39, startBeat: 1.5, durationBeats: 1.0, velocity: 115 },
            { id: 'b3', pitch: 34, startBeat: 2.5, durationBeats: 1.5, velocity: 120 },
          ],
        },
        ccAutomation: {},
      };

      const tracks: Track[] = [
        { id: 'trk-1', name: 'Drums & Groove', type: 'instrument', color: '#f97316', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        { id: 'trk-2', name: '808 Bassline', type: 'instrument', color: '#ef4444', mixerChannelId: 'ch-2', instrument: channels[5].instrument, mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        { id: 'trk-3', name: 'Cowbell Lead', type: 'instrument', color: '#eab308', mixerChannelId: 'ch-3', instrument: channels[4].instrument, mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        { id: 'trk-4', name: 'Atmosphere / Vocal', type: 'audio', color: '#06b6d4', mixerChannelId: 'ch-5', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
      ];

      const clips: PlaylistClip[] = [
        { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Drift Main Hook', color: '#ff6b2b', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        { id: 'clip-2', trackId: 'trk-1', type: 'pattern', name: 'Drift Main Hook', color: '#ff6b2b', startBeat: 4, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        { id: 'clip-3', trackId: 'trk-1', type: 'pattern', name: 'Drift Main Hook', color: '#ff6b2b', startBeat: 8, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        { id: 'clip-4', trackId: 'trk-1', type: 'pattern', name: 'Drift Main Hook', color: '#ff6b2b', startBeat: 12, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
      ];

      return {
        version: '1.0.0',
        id: `proj-drift-${Date.now()}`,
        name: 'Tokyo Midnight Drift (Phonk)',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 132,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0.08,
        masterPitch: 0,
        sampleRate: 48000,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks,
        clips,
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },

    'brazilian-phonk': () => {
      const channels = buildChannels({
        kickPattern: 'X..x..x.X..x..x.',
        snarePattern: '..x...x...x...x.',
        clapPattern: '....X.......X...',
        hatPattern: 'xxxxxxxxxxxxxxxx',
        cowbellPattern: 'x.x.x..xx.x.x..x',
        kickPitch: 62,
        cowbellTuning: 660,
      });
      channels[4].instrument = FACTORY_INSTRUMENT_PRESETS[1].instrument;
      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Automotivo Bounce',
        color: '#22c55e',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0.05,
        channels,
        notes: {
          'seq-808': [
            { id: 'b1', pitch: 38, startBeat: 0, durationBeats: 0.75, velocity: 125 },
            { id: 'b2', pitch: 38, startBeat: 1.5, durationBeats: 0.75, velocity: 120 },
            { id: 'b3', pitch: 41, startBeat: 2.5, durationBeats: 0.75, velocity: 124 },
            { id: 'b4', pitch: 36, startBeat: 3.25, durationBeats: 0.75, velocity: 122 },
          ],
        },
        ccAutomation: {},
      };
      return {
        version: '1.0.0',
        id: `proj-brphonk-${Date.now()}`,
        name: 'Favela Automotivo (Brazilian Phonk)',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 138,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0.05,
        masterPitch: 0,
        sampleRate: 48000,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks: [
          { id: 'trk-1', name: 'Funk Pattern', type: 'instrument', color: '#22c55e', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
          { id: 'trk-2', name: 'Sub Bass', type: 'instrument', color: '#ef4444', mixerChannelId: 'ch-2', instrument: channels[5].instrument, mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        ],
        clips: [
          { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Automotivo Bounce', color: '#22c55e', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
          { id: 'clip-2', trackId: 'trk-1', type: 'pattern', name: 'Automotivo Bounce', color: '#22c55e', startBeat: 4, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        ],
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },

    'trap-808': () => {
      const channels = buildChannels({
        kickPattern: 'X.........x..x..',
        snarePattern: '........X.......',
        clapPattern: '........x.......',
        hatPattern: 'x.xxx.x.x.xxxxx.',
        kickPitch: 48,
      });
      channels[5].instrument = FACTORY_INSTRUMENT_PRESETS[3].instrument;
      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Trap Heavy 808',
        color: '#a855f7',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0.04,
        channels,
        notes: {
          'seq-808': [
            { id: 'b1', pitch: 36, startBeat: 0, durationBeats: 2, velocity: 120 },
            { id: 'b2', pitch: 39, startBeat: 2.5, durationBeats: 1, velocity: 118 },
            { id: 'b3', pitch: 34, startBeat: 3.5, durationBeats: 0.5, velocity: 112 },
          ],
          'seq-synth': [
            { id: 's1', pitch: 60, startBeat: 0, durationBeats: 2, velocity: 90 },
            { id: 's2', pitch: 63, startBeat: 0, durationBeats: 2, velocity: 85 },
            { id: 's3', pitch: 67, startBeat: 0, durationBeats: 2, velocity: 88 },
          ],
        },
        ccAutomation: {},
      };
      return {
        version: '1.0.0',
        id: `proj-trap-${Date.now()}`,
        name: 'Nocturnal Trap (808 Kit)',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 142,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0.04,
        masterPitch: 0,
        sampleRate: 48000,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks: [
          { id: 'trk-1', name: 'Trap Drums', type: 'instrument', color: '#a855f7', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
          { id: 'trk-2', name: 'Audio Vocals', type: 'audio', color: '#06b6d4', mixerChannelId: 'ch-5', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        ],
        clips: [
          { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Trap Heavy 808', color: '#a855f7', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
          { id: 'clip-2', trackId: 'trk-1', type: 'pattern', name: 'Trap Heavy 808', color: '#a855f7', startBeat: 4, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        ],
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },

    'lofi-chill': () => {
      const channels = buildChannels({
        kickPattern: 'X......x..x.....',
        snarePattern: '....X.......X...',
        clapPattern: '................',
        hatPattern: 'x.x.x.x.x.x.x.x.',
        kickPitch: 46,
      });
      channels[6].instrument = FACTORY_INSTRUMENT_PRESETS[6].instrument;
      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Dusty Tape Chords',
        color: '#f59e0b',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0.28,
        channels,
        notes: {
          'seq-synth': [
            { id: 'c1', pitch: 60, startBeat: 0, durationBeats: 2, velocity: 82 },
            { id: 'c2', pitch: 64, startBeat: 0, durationBeats: 2, velocity: 78 },
            { id: 'c3', pitch: 67, startBeat: 0, durationBeats: 2, velocity: 80 },
            { id: 'c4', pitch: 71, startBeat: 0, durationBeats: 2, velocity: 76 },
            { id: 'c5', pitch: 57, startBeat: 2, durationBeats: 2, velocity: 80 },
            { id: 'c6', pitch: 60, startBeat: 2, durationBeats: 2, velocity: 75 },
            { id: 'c7', pitch: 64, startBeat: 2, durationBeats: 2, velocity: 78 },
            { id: 'c8', pitch: 67, startBeat: 2, durationBeats: 2, velocity: 74 },
          ],
        },
        ccAutomation: {},
      };
      return {
        version: '1.0.0',
        id: `proj-lofi-${Date.now()}`,
        name: 'Rainy Window Lo-Fi',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 82,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0.28,
        masterPitch: 0,
        sampleRate: 44100,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks: [
          { id: 'trk-1', name: 'Lo-Fi Beat & Keys', type: 'instrument', color: '#f59e0b', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        ],
        clips: [
          { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Dusty Tape Chords', color: '#f59e0b', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
          { id: 'clip-2', trackId: 'trk-1', type: 'pattern', name: 'Dusty Tape Chords', color: '#f59e0b', startBeat: 4, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        ],
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },

    'house-edm': () => {
      const channels = buildChannels({
        kickPattern: 'X...X...X...X...',
        snarePattern: '....x.......x...',
        clapPattern: '....X.......X...',
        hatPattern: '..x...x...x...x.',
        kickPitch: 55,
      });
      channels[6].instrument = FACTORY_INSTRUMENT_PRESETS[5].instrument;
      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Four-on-the-Floor Club',
        color: '#06b6d4',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0.02,
        channels,
        notes: {
          'seq-synth': [
            { id: 'h1', pitch: 57, startBeat: 0, durationBeats: 0.75, velocity: 108 },
            { id: 'h2', pitch: 60, startBeat: 0, durationBeats: 0.75, velocity: 104 },
            { id: 'h3', pitch: 64, startBeat: 0, durationBeats: 0.75, velocity: 106 },
            { id: 'h4', pitch: 57, startBeat: 1.5, durationBeats: 1.0, velocity: 112 },
            { id: 'h5', pitch: 60, startBeat: 1.5, durationBeats: 1.0, velocity: 106 },
            { id: 'h6', pitch: 64, startBeat: 1.5, durationBeats: 1.0, velocity: 108 },
          ],
        },
        ccAutomation: {},
      };
      return {
        version: '1.0.0',
        id: `proj-house-${Date.now()}`,
        name: 'Warehouse Pulse (House / EDM)',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 126,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0.02,
        masterPitch: 0,
        sampleRate: 48000,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks: [
          { id: 'trk-1', name: 'Club Rhythm', type: 'instrument', color: '#06b6d4', mixerChannelId: 'ch-1', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        ],
        clips: [
          { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Four-on-the-Floor Club', color: '#06b6d4', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
          { id: 'clip-2', trackId: 'trk-1', type: 'pattern', name: 'Four-on-the-Floor Club', color: '#06b6d4', startBeat: 4, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        ],
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },

    cinematic: () => {
      const channels = buildChannels({
        kickPattern: 'X.......x.......',
        snarePattern: '........X.......',
        clapPattern: '................',
        hatPattern: '................',
        kickPitch: 42,
      });
      channels[6].instrument = FACTORY_INSTRUMENT_PRESETS[7].instrument;
      mixerChannels[4].effects = [createEffectInstance('reverb', 'fx-cin-rev')];
      mixerChannels[4].effects[0].params.decay = 4.8;
      mixerChannels[4].effects[0].mix = 0.45;
      const pattern1: Pattern = {
        id: 'pat-1',
        name: 'Trailer Brass Swell',
        color: '#6366f1',
        stepCount: 16,
        stepsPerBeat: 4,
        swing: 0,
        channels,
        notes: {
          'seq-synth': [
            { id: 'm1', pitch: 38, startBeat: 0, durationBeats: 4, velocity: 112 },
            { id: 'm2', pitch: 50, startBeat: 0, durationBeats: 4, velocity: 105 },
            { id: 'm3', pitch: 57, startBeat: 0, durationBeats: 4, velocity: 100 },
          ],
        },
        ccAutomation: {},
      };
      return {
        version: '1.0.0',
        id: `proj-cin-${Date.now()}`,
        name: 'Orbital Horizon (Cinematic)',
        author: 'SONORA Factory',
        createdAt: now,
        updatedAt: now,
        bpm: 96,
        timeSignature: { numerator: 4, denominator: 4 },
        swing: 0,
        masterPitch: 0,
        sampleRate: 48000,
        loopEnabled: true,
        loopStartBeat: 0,
        loopEndBeat: 16,
        tracks: [
          { id: 'trk-1', name: 'Orchestral Perc & Brass', type: 'instrument', color: '#6366f1', mixerChannelId: 'ch-4', mute: false, solo: false, recordArm: false, inputMonitoring: false, height: 64 },
        ],
        clips: [
          { id: 'clip-1', trackId: 'trk-1', type: 'pattern', name: 'Trailer Brass Swell', color: '#6366f1', startBeat: 0, durationBeats: 4, offsetBeats: 0, patternId: 'pat-1' },
        ],
        patterns: [pattern1],
        patternChain: ['pat-1'],
        mixerChannels,
        tempoMarkers: [],
        timeSignatureMarkers: [],
        activePatternId: 'pat-1',
        selectedTrackId: 'trk-1',
        sampleAssets: {},
      };
    },
  };

  return (templates[templateId] ?? templates['drift-phonk'])();
}

export const STARTER_TEMPLATE_LIST = [
  { id: 'drift-phonk', name: 'Tokyo Midnight Drift', genre: 'Drift Phonk', bpm: 132, description: 'Aggressive distorted cowbell, punchy drift 808, saturated drum bus' },
  { id: 'brazilian-phonk', name: 'Favela Automotivo', genre: 'Brazilian Phonk', bpm: 138, description: 'Syncopated Brazilian funk groove with metallic bell lead' },
  { id: 'trap-808', name: 'Nocturnal Trap', genre: 'Trap / Hip-Hop', bpm: 142, description: 'SpinZ sub-808, crisp rolling hi-hats, dark harmonic pad' },
  { id: 'lofi-chill', name: 'Rainy Window Lo-Fi', genre: 'Lo-Fi', bpm: 82, description: 'Swung dusty groove with warm 7th-chord tape keys' },
  { id: 'house-edm', name: 'Warehouse Pulse', genre: 'House / EDM', bpm: 126, description: 'Four-on-the-floor kick, driving off-beat hats, supersaw stabs' },
  { id: 'cinematic', name: 'Orbital Horizon', genre: 'Cinematic', bpm: 96, description: 'Deep trailer impacts and wide hall-reverbed brass swells' },
];
