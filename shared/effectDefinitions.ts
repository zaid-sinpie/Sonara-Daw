import type { EffectType, EffectInstance } from './types';

export interface EffectParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface EffectDefinition {
  type: EffectType;
  name: string;
  category: 'EQ & Filter' | 'Dynamics' | 'Saturation & Distortion' | 'Time & Space' | 'Modulation' | 'Stereo & Pitch';
  params: EffectParamDef[];
}

export const EFFECT_DEFINITIONS: EffectDefinition[] = [
  {
    type: 'parametric-eq',
    name: 'Parametric EQ',
    category: 'EQ & Filter',
    params: [
      { key: 'lowFreq', label: 'Low Freq', min: 30, max: 400, step: 1, defaultValue: 100, unit: 'Hz' },
      { key: 'lowGain', label: 'Low Gain', min: -18, max: 18, step: 0.1, defaultValue: 0, unit: 'dB' },
      { key: 'midFreq', label: 'Mid Freq', min: 250, max: 5000, step: 5, defaultValue: 1000, unit: 'Hz' },
      { key: 'midGain', label: 'Mid Gain', min: -18, max: 18, step: 0.1, defaultValue: 0, unit: 'dB' },
      { key: 'midQ', label: 'Mid Q', min: 0.3, max: 8, step: 0.1, defaultValue: 1.2 },
      { key: 'highFreq', label: 'High Freq', min: 2500, max: 16000, step: 50, defaultValue: 8000, unit: 'Hz' },
      { key: 'highGain', label: 'High Gain', min: -18, max: 18, step: 0.1, defaultValue: 0, unit: 'dB' },
    ],
  },
  {
    type: 'graphic-eq',
    name: 'Graphic EQ (7-Band)',
    category: 'EQ & Filter',
    params: [
      { key: 'b63', label: '63 Hz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b160', label: '160 Hz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b400', label: '400 Hz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b1000', label: '1 kHz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b2500', label: '2.5 kHz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b6300', label: '6.3 kHz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
      { key: 'b12500', label: '12.5 kHz', min: -12, max: 12, step: 0.5, defaultValue: 0, unit: 'dB' },
    ],
  },
  {
    type: 'compressor',
    name: 'Compressor',
    category: 'Dynamics',
    params: [
      { key: 'threshold', label: 'Threshold', min: -60, max: 0, step: 0.5, defaultValue: -18, unit: 'dB' },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.2, defaultValue: 4, unit: ':1' },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.25, step: 0.001, defaultValue: 0.01, unit: 's' },
      { key: 'release', label: 'Release', min: 0.02, max: 1.0, step: 0.01, defaultValue: 0.18, unit: 's' },
      { key: 'knee', label: 'Knee', min: 0, max: 30, step: 1, defaultValue: 6, unit: 'dB' },
      { key: 'makeup', label: 'Makeup', min: -12, max: 24, step: 0.2, defaultValue: 2, unit: 'dB' },
    ],
  },
  {
    type: 'multiband-compressor',
    name: 'Multiband Compressor',
    category: 'Dynamics',
    params: [
      { key: 'lowXover', label: 'Low Xover', min: 60, max: 500, step: 5, defaultValue: 180, unit: 'Hz' },
      { key: 'highXover', label: 'High Xover', min: 1500, max: 8000, step: 50, defaultValue: 3200, unit: 'Hz' },
      { key: 'lowThresh', label: 'Low Thresh', min: -48, max: 0, step: 0.5, defaultValue: -18, unit: 'dB' },
      { key: 'midThresh', label: 'Mid Thresh', min: -48, max: 0, step: 0.5, defaultValue: -16, unit: 'dB' },
      { key: 'highThresh', label: 'High Thresh', min: -48, max: 0, step: 0.5, defaultValue: -16, unit: 'dB' },
      { key: 'lowGain', label: 'Low Gain', min: -12, max: 12, step: 0.2, defaultValue: 1, unit: 'dB' },
      { key: 'midGain', label: 'Mid Gain', min: -12, max: 12, step: 0.2, defaultValue: 0, unit: 'dB' },
      { key: 'highGain', label: 'High Gain', min: -12, max: 12, step: 0.2, defaultValue: 1, unit: 'dB' },
    ],
  },
  {
    type: 'limiter',
    name: 'Limiter',
    category: 'Dynamics',
    params: [
      { key: 'ceiling', label: 'Ceiling', min: -12, max: -0.1, step: 0.1, defaultValue: -0.3, unit: 'dB' },
      { key: 'gain', label: 'Input Gain', min: 0, max: 24, step: 0.2, defaultValue: 3, unit: 'dB' },
      { key: 'release', label: 'Release', min: 0.01, max: 0.5, step: 0.01, defaultValue: 0.08, unit: 's' },
    ],
  },
  {
    type: 'soft-clipper',
    name: 'Soft Clipper',
    category: 'Saturation & Distortion',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 12, step: 0.1, defaultValue: 2.2 },
      { key: 'threshold', label: 'Threshold', min: 0.2, max: 1, step: 0.02, defaultValue: 0.85 },
      { key: 'output', label: 'Output', min: 0.1, max: 1.5, step: 0.02, defaultValue: 0.9 },
    ],
  },
  {
    type: 'hard-clipper',
    name: 'Hard Clipper',
    category: 'Saturation & Distortion',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 16, step: 0.1, defaultValue: 2.5 },
      { key: 'ceiling', label: 'Ceiling', min: 0.1, max: 1, step: 0.02, defaultValue: 0.8 },
      { key: 'output', label: 'Output', min: 0.1, max: 1.5, step: 0.02, defaultValue: 0.85 },
    ],
  },
  {
    type: 'distortion',
    name: 'Distortion',
    category: 'Saturation & Distortion',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 40, step: 0.5, defaultValue: 8 },
      { key: 'tone', label: 'Tone', min: 400, max: 16000, step: 50, defaultValue: 5500, unit: 'Hz' },
      { key: 'output', label: 'Output', min: 0.05, max: 1.5, step: 0.02, defaultValue: 0.65 },
    ],
  },
  {
    type: 'saturation',
    name: 'Saturation',
    category: 'Saturation & Distortion',
    params: [
      { key: 'amount', label: 'Warmth', min: 0, max: 1, step: 0.01, defaultValue: 0.45 },
      { key: 'bias', label: 'Asymmetry', min: 0, max: 0.5, step: 0.01, defaultValue: 0.1 },
      { key: 'tone', label: 'Color', min: 800, max: 18000, step: 100, defaultValue: 10000, unit: 'Hz' },
      { key: 'output', label: 'Output', min: 0.2, max: 1.5, step: 0.02, defaultValue: 0.9 },
    ],
  },
  {
    type: 'reverb',
    name: 'Reverb',
    category: 'Time & Space',
    params: [
      { key: 'decay', label: 'Decay', min: 0.2, max: 8.0, step: 0.1, defaultValue: 2.1, unit: 's' },
      { key: 'preDelay', label: 'Pre-Delay', min: 0, max: 0.12, step: 0.005, defaultValue: 0.015, unit: 's' },
      { key: 'damping', label: 'Damping', min: 800, max: 16000, step: 100, defaultValue: 6500, unit: 'Hz' },
    ],
  },
  {
    type: 'delay',
    name: 'Delay',
    category: 'Time & Space',
    params: [
      { key: 'time', label: 'Time', min: 0.01, max: 1.5, step: 0.01, defaultValue: 0.375, unit: 's' },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.92, step: 0.01, defaultValue: 0.42 },
      { key: 'tone', label: 'LP Tone', min: 400, max: 16000, step: 100, defaultValue: 4500, unit: 'Hz' },
      { key: 'pingPong', label: 'Stereo Spread', min: 0, max: 1, step: 0.05, defaultValue: 0.6 },
    ],
  },
  {
    type: 'chorus',
    name: 'Chorus',
    category: 'Modulation',
    params: [
      { key: 'rate', label: 'Rate', min: 0.1, max: 6, step: 0.05, defaultValue: 1.1, unit: 'Hz' },
      { key: 'depth', label: 'Depth', min: 0.001, max: 0.015, step: 0.0005, defaultValue: 0.004, unit: 's' },
      { key: 'delay', label: 'Delay', min: 0.005, max: 0.04, step: 0.001, defaultValue: 0.018, unit: 's' },
    ],
  },
  {
    type: 'flanger',
    name: 'Flanger',
    category: 'Modulation',
    params: [
      { key: 'rate', label: 'Rate', min: 0.05, max: 5, step: 0.05, defaultValue: 0.4, unit: 'Hz' },
      { key: 'depth', label: 'Depth', min: 0.0005, max: 0.008, step: 0.0002, defaultValue: 0.0025, unit: 's' },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.9, step: 0.02, defaultValue: 0.55 },
    ],
  },
  {
    type: 'phaser',
    name: 'Phaser',
    category: 'Modulation',
    params: [
      { key: 'rate', label: 'Rate', min: 0.05, max: 8, step: 0.05, defaultValue: 0.6, unit: 'Hz' },
      { key: 'baseFreq', label: 'Center Freq', min: 150, max: 4000, step: 20, defaultValue: 900, unit: 'Hz' },
      { key: 'depth', label: 'Sweep', min: 50, max: 3000, step: 25, defaultValue: 650, unit: 'Hz' },
      { key: 'feedback', label: 'Resonance', min: 0, max: 0.85, step: 0.02, defaultValue: 0.4 },
    ],
  },
  {
    type: 'stereo-widener',
    name: 'Stereo Widener',
    category: 'Stereo & Pitch',
    params: [
      { key: 'width', label: 'Width', min: 0, max: 2.2, step: 0.05, defaultValue: 1.35 },
      { key: 'haasDelay', label: 'Haas ms', min: 0, max: 0.025, step: 0.001, defaultValue: 0.006, unit: 's' },
    ],
  },
  {
    type: 'auto-filter',
    name: 'Auto Filter',
    category: 'EQ & Filter',
    params: [
      { key: 'rate', label: 'LFO Rate', min: 0.1, max: 12, step: 0.1, defaultValue: 1.5, unit: 'Hz' },
      { key: 'baseFreq', label: 'Base Cutoff', min: 80, max: 8000, step: 20, defaultValue: 1200, unit: 'Hz' },
      { key: 'depth', label: 'LFO Depth', min: 0, max: 6000, step: 50, defaultValue: 900, unit: 'Hz' },
      { key: 'resonance', label: 'Resonance', min: 0.5, max: 18, step: 0.2, defaultValue: 4.5 },
    ],
  },
  {
    type: 'high-pass',
    name: 'High-Pass Filter',
    category: 'EQ & Filter',
    params: [
      { key: 'frequency', label: 'Cutoff', min: 20, max: 12000, step: 10, defaultValue: 120, unit: 'Hz' },
      { key: 'resonance', label: 'Resonance', min: 0.3, max: 16, step: 0.1, defaultValue: 0.8 },
    ],
  },
  {
    type: 'low-pass',
    name: 'Low-Pass Filter',
    category: 'EQ & Filter',
    params: [
      { key: 'frequency', label: 'Cutoff', min: 60, max: 20000, step: 20, defaultValue: 8000, unit: 'Hz' },
      { key: 'resonance', label: 'Resonance', min: 0.3, max: 16, step: 0.1, defaultValue: 0.8 },
    ],
  },
  {
    type: 'bitcrusher',
    name: 'Bitcrusher',
    category: 'Saturation & Distortion',
    params: [
      { key: 'bits', label: 'Bit Depth', min: 2, max: 16, step: 1, defaultValue: 8, unit: 'bit' },
      { key: 'downsample', label: 'Downsample', min: 1, max: 32, step: 1, defaultValue: 4, unit: 'x' },
      { key: 'output', label: 'Output', min: 0.1, max: 1.5, step: 0.05, defaultValue: 0.9 },
    ],
  },
  {
    type: 'noise-gate',
    name: 'Noise Gate',
    category: 'Dynamics',
    params: [
      { key: 'threshold', label: 'Threshold', min: -70, max: -5, step: 1, defaultValue: -42, unit: 'dB' },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.05, step: 0.001, defaultValue: 0.005, unit: 's' },
      { key: 'release', label: 'Release', min: 0.02, max: 0.5, step: 0.01, defaultValue: 0.12, unit: 's' },
    ],
  },
  {
    type: 'de-esser',
    name: 'De-Esser',
    category: 'Dynamics',
    params: [
      { key: 'frequency', label: 'Sibilance Freq', min: 3500, max: 11000, step: 100, defaultValue: 6500, unit: 'Hz' },
      { key: 'reduction', label: 'Reduction', min: 0, max: 18, step: 0.5, defaultValue: 6, unit: 'dB' },
      { key: 'q', label: 'Bandwidth Q', min: 0.5, max: 6, step: 0.1, defaultValue: 2.2 },
    ],
  },
  {
    type: 'transient-shaper',
    name: 'Transient Shaper',
    category: 'Dynamics',
    params: [
      { key: 'attack', label: 'Attack Punch', min: -12, max: 12, step: 0.2, defaultValue: 3.5, unit: 'dB' },
      { key: 'sustain', label: 'Sustain', min: -12, max: 12, step: 0.2, defaultValue: -1.5, unit: 'dB' },
      { key: 'output', label: 'Output', min: 0.2, max: 1.5, step: 0.02, defaultValue: 1.0 },
    ],
  },
  {
    type: 'pitch-shifter',
    name: 'Pitch Shifter',
    category: 'Stereo & Pitch',
    params: [
      { key: 'semitones', label: 'Semitones', min: -12, max: 12, step: 1, defaultValue: 0, unit: 'st' },
      { key: 'cents', label: 'Fine Detune', min: -50, max: 50, step: 1, defaultValue: 0, unit: 'ct' },
      { key: 'grainMs', label: 'Grain Size', min: 15, max: 100, step: 5, defaultValue: 45, unit: 'ms' },
    ],
  },
  {
    type: 'stereo-panner',
    name: 'Stereo Panner',
    category: 'Stereo & Pitch',
    params: [
      { key: 'pan', label: 'Pan', min: -1, max: 1, step: 0.01, defaultValue: 0 },
      { key: 'gain', label: 'Trim', min: -12, max: 12, step: 0.1, defaultValue: 0, unit: 'dB' },
    ],
  },
];

export function createEffectInstance(type: EffectType, id: string): EffectInstance {
  const def = EFFECT_DEFINITIONS.find((d) => d.type === type)!;
  const params: Record<string, number> = {};
  for (const p of def.params) {
    params[p.key] = p.defaultValue;
  }
  return {
    id,
    type,
    name: def.name,
    bypassed: false,
    mix: 1.0,
    params,
  };
}
