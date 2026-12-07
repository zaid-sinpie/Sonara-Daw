export type SampleRate = 44100 | 48000 | 88200 | 96000;
export type BufferSize = 128 | 256 | 512 | 1024 | 2048;

export type ScaleType =
  | 'Minor'
  | 'Major'
  | 'Harmonic Minor'
  | 'Phrygian'
  | 'Pentatonic Minor'
  | 'Pentatonic Major'
  | 'Dorian'
  | 'Mixolydian'
  | 'Chromatic';

export type InstrumentType =
  | 'sampler'
  | '808'
  | 'synth'
  | 'drumsynth'
  | 'cowbell';

export type EffectType =
  | 'parametric-eq'
  | 'graphic-eq'
  | 'compressor'
  | 'multiband-compressor'
  | 'limiter'
  | 'soft-clipper'
  | 'hard-clipper'
  | 'distortion'
  | 'saturation'
  | 'reverb'
  | 'delay'
  | 'chorus'
  | 'flanger'
  | 'phaser'
  | 'stereo-widener'
  | 'auto-filter'
  | 'high-pass'
  | 'low-pass'
  | 'bitcrusher'
  | 'noise-gate'
  | 'de-esser'
  | 'transient-shaper'
  | 'pitch-shifter'
  | 'stereo-panner';

export type CurveType = 'linear' | 'bezier' | 'step';

export interface ADSREnvelope {
  attack: number;  // seconds
  decay: number;   // seconds
  sustain: number; // 0..1
  release: number; // seconds
}

export interface SamplerConfig {
  samplePath: string | null;
  sampleName: string;
  sampleStart: number; // 0..1
  sampleEnd: number;   // 0..1
  pitchSemitones: number; // -24..24
  fineTuneCents: number;  // -100..100
  reverse: boolean;
  loop: boolean;
  loopStart: number; // 0..1
  loopEnd: number;   // 0..1
  mode: 'oneshot' | 'loop' | 'slice';
  playbackRate: number; // time stretch ratio 0.5..2.0
  envelope: ADSREnvelope;
  slices: number[]; // normalized 0..1 slice markers
}

export interface Synth808Config {
  waveform: 'sine' | 'triangle' | 'sawtooth';
  subLevel: number;     // 0..1
  distortion: number;   // 0..1
  saturation: number;   // 0..1
  harmonics: number;    // 0..1
  pitchEnvAmount: number; // semitones 0..36
  pitchEnvDecay: number;  // seconds 0.01..0.5
  glide: number;        // seconds 0..0.5
  filterCutoff: number; // Hz 40..12000
  envelope: ADSREnvelope;
}

export interface PolySynthConfig {
  osc1Wave: 'sine' | 'sawtooth' | 'square' | 'triangle';
  osc2Wave: 'sine' | 'sawtooth' | 'square' | 'triangle';
  osc2Mix: number;      // 0..1
  osc2Octave: -2 | -1 | 0 | 1 | 2;
  noiseLevel: number;   // 0..1
  detuneCents: number;  // 0..50
  unisonVoices: 1 | 2 | 3 | 4;
  unisonSpread: number; // 0..1
  filterType: 'lowpass' | 'highpass' | 'bandpass';
  filterCutoff: number; // Hz 20..20000
  filterResonance: number; // 0..20
  lfoRate: number;      // Hz 0.1..20
  lfoDepth: number;     // 0..1
  lfoTarget: 'pitch' | 'filter' | 'amp';
  envelope: ADSREnvelope;
}

export interface DrumSynthConfig {
  drumType: 'kick' | 'snare' | 'hihat' | 'clap' | 'perc';
  pitch: number;   // Hz 30..800
  decay: number;   // seconds 0.03..1.5
  tone: number;    // 0..1
  punch: number;   // 0..1
  noiseMix: number;// 0..1
  drive: number;   // 0..1
}

export interface CowbellSynthConfig {
  tuning: number;      // Hz 250..1200
  metallic: number;    // 0..1 (detuned square pair ratio)
  resonance: number;   // 0..1
  distortion: number;  // 0..1
  pitchMod: number;    // 0..1
  decay: number;       // seconds 0.05..1.2
}

export type InstrumentParams =
  | { type: 'sampler'; config: SamplerConfig }
  | { type: '808'; config: Synth808Config }
  | { type: 'synth'; config: PolySynthConfig }
  | { type: 'drumsynth'; config: DrumSynthConfig }
  | { type: 'cowbell'; config: CowbellSynthConfig };

export interface EffectInstance {
  id: string;
  type: EffectType;
  name: string;
  bypassed: boolean;
  mix: number; // 0..1 wet/dry
  params: Record<string, number>;
}

export interface MidiNote {
  id: string;
  pitch: number;     // MIDI note 0..127 (C4 = 60)
  startBeat: number; // relative to clip/pattern start
  durationBeats: number;
  velocity: number;  // 0..127
  pan?: number;      // -1..1 expression
  pitchBend?: number;// -2..2 semitones
}

export interface MidiCCPoint {
  id: string;
  cc: number;        // e.g., 1 (Mod), 7 (Vol), 10 (Pan), 64 (Sustain), 74 (Cutoff)
  beat: number;
  value: number;     // 0..127
}

export interface StepCell {
  active: boolean;
  velocity: number;    // 0..127
  probability: number; // 0..1
  flam: boolean;
  ratchet: 1 | 2 | 3 | 4;
  pitchOffset: number; // -12..12 semitones
}

export interface SequencerChannel {
  id: string;
  name: string;
  color: string;
  mixerChannelId: string;
  instrument: InstrumentParams;
  volume: number; // 0..1.5
  pan: number;    // -1..1
  pitch: number;  // -24..24 semitones
  mute: boolean;
  solo: boolean;
  steps: StepCell[];
}

export interface Pattern {
  id: string;
  name: string;
  color: string;
  stepCount: number; // 16, 32, 64
  stepsPerBeat: number; // 4 (16th notes)
  swing: number;     // 0..1
  channels: SequencerChannel[];
  notes: Record<string, MidiNote[]>; // channelId -> notes in piano roll
  ccAutomation: Record<string, MidiCCPoint[]>; // channelId -> CC points
}

export type ClipType = 'audio' | 'pattern' | 'midi' | 'automation';

export interface AutomationPoint {
  id: string;
  beat: number;
  value: number; // normalized 0..1
  curve: CurveType;
  tension?: number; // -1..1 for bezier
}

export interface AutomationTarget {
  kind: 'mixer-volume' | 'mixer-pan' | 'track-pitch' | 'effect-param' | 'synth-param' | 'tempo';
  targetId: string; // mixerChannelId, trackId, or effectId
  paramName: string;
  min: number;
  max: number;
}

export interface PlaylistClip {
  id: string;
  trackId: string;
  type: ClipType;
  name: string;
  color: string;
  startBeat: number;
  durationBeats: number;
  offsetBeats: number; // trim start offset into source
  takeIndex?: number;
  // Audio clip fields
  samplePath?: string;
  gain?: number;       // linear 0..2
  pitchSemitones?: number;
  timeStretch?: number;
  reverse?: boolean;
  fadeInBeats?: number;
  fadeOutBeats?: number;
  crossfadeBeats?: number;
  // Pattern clip fields
  patternId?: string;
  // MIDI clip fields
  notes?: MidiNote[];
  ccPoints?: MidiCCPoint[];
  // Automation clip fields
  automationTarget?: AutomationTarget;
  automationPoints?: AutomationPoint[];
}

export interface Track {
  id: string;
  name: string;
  type: 'audio' | 'instrument' | 'group' | 'automation';
  color: string;
  mixerChannelId: string;
  instrument?: InstrumentParams;
  parentGroupId?: string | null;
  collapsed?: boolean;
  mute: boolean;
  solo: boolean;
  recordArm: boolean;
  inputMonitoring: boolean;
  height: number;
  takesCount?: number;
}

export interface MixerSend {
  targetChannelId: string;
  amount: number; // 0..1
}

export interface MixerChannel {
  id: string;
  index: number; // 0 = Master, 1..N = Inserts/Buses/Sends
  name: string;
  color: string;
  isMaster: boolean;
  isSend?: boolean;
  volume: number; // 0..1.5 (1.0 = 0dB)
  pan: number;    // -1..1
  stereoSeparation: number; // 0..2 (1 = normal)
  mute: boolean;
  solo: boolean;
  routeToId: string; // default 'master'
  sends: MixerSend[];
  effects: EffectInstance[];
}

export interface TimeSignatureMarker {
  id: string;
  beat: number;
  numerator: number;
  denominator: number;
}

export interface TempoMarker {
  id: string;
  beat: number;
  bpm: number;
}

export interface ProjectData {
  version: string;
  id: string;
  name: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  bpm: number;
  timeSignature: { numerator: number; denominator: number };
  swing: number;
  masterPitch: number;
  sampleRate: SampleRate;
  loopEnabled: boolean;
  loopStartBeat: number;
  loopEndBeat: number;
  tracks: Track[];
  clips: PlaylistClip[];
  patterns: Pattern[];
  patternChain: string[];
  mixerChannels: MixerChannel[];
  tempoMarkers: TempoMarker[];
  timeSignatureMarkers: TimeSignatureMarker[];
  activePatternId: string;
  selectedTrackId: string;
  sampleAssets: Record<string, { name: string; relativePath: string; originalPath: string }>;
}

export interface MeterLevels {
  peakL: number;
  peakR: number;
  rmsL: number;
  rmsR: number;
  clipping: boolean;
  lufs?: number;
}

export interface SampleLibraryEntry {
  id: string;
  name: string;
  path: string;
  category: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  bpm?: number;
  key?: string;
  favorite: boolean;
  peaks?: number[];
}

export interface PluginDescriptor {
  id: string;
  name: string;
  vendor: string;
  format: 'builtin' | 'vst3';
  category: 'instrument' | 'effect';
  path?: string;
  version: string;
  loaded: boolean;
  compatible: boolean;
  notes?: string;
}

export interface ExportOptions {
  format: 'wav' | 'mp3' | 'flac' | 'midi';
  bitDepth: 16 | 24 | 32;
  sampleRate: 44100 | 48000;
  channels: 'stereo' | 'mono';
  mp3Bitrate: 128 | 192 | 256 | 320;
  scope: 'arrangement' | 'selection' | 'stems' | 'mixer';
  normalize: boolean;
  dither: boolean;
  outputPath: string;
}

export type ShortcutAction =
  | 'transport.playPause'
  | 'transport.stop'
  | 'transport.record'
  | 'transport.loop'
  | 'transport.metronome'
  | 'project.save'
  | 'project.undo'
  | 'project.redo'
  | 'edit.copy'
  | 'edit.paste'
  | 'edit.duplicate'
  | 'edit.delete'
  | 'edit.splitClip'
  | 'view.zoomIn'
  | 'view.zoomOut'
  | 'view.snapToggle'
  | 'view.pianoRoll'
  | 'view.mixer'
  | 'view.browser'
  | 'track.add';

export type ShortcutMap = Record<ShortcutAction, string>;
