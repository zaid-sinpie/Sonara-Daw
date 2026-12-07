import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;

function writeWavFile(filePath: string, samples: Float32Array, sampleRate = SAMPLE_RATE): void {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20);  // AudioFormat = 1
  buffer.writeUInt16LE(1, 22);  // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

// Deterministic pseudo-random noise so starter samples are reproducible
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

function synthKick(duration: number, startHz: number, endHz: number, drive: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = endHz + (startHz - endHz) * Math.exp(-t * 38);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.exp(-t * 8.5) * Math.min(1, t / 0.002);
    const click = Math.exp(-t * 140) * 0.35;
    out[i] = Math.tanh((Math.sin(phase) * env + click) * drive);
  }
  return out;
}

function synth808(duration: number, baseHz: number, dist: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = baseHz + 140 * Math.exp(-t * 45);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.exp(-t * 2.4) * Math.min(1, t / 0.003);
    const body = Math.sin(phase) + 0.18 * Math.sin(phase * 2);
    out[i] = Math.tanh(body * env * dist) * 0.92;
  }
  return out;
}

function synthSnare(duration: number, bodyHz: number, seed: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  const rand = createRng(seed);
  let phase = 0;
  let hp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = bodyHz + 120 * Math.exp(-t * 50);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const noise = rand();
    hp = 0.85 * (hp + noise - prev);
    prev = noise;
    const toneEnv = Math.exp(-t * 22);
    const noiseEnv = Math.exp(-t * 14);
    out[i] = Math.tanh((Math.sin(phase) * toneEnv * 0.65 + hp * noiseEnv * 0.75) * 1.4);
  }
  return out;
}

function synthClap(duration: number, seed: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  const rand = createRng(seed);
  let lp = 0;
  let hp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = rand();
    hp = 0.8 * (hp + n - prev);
    prev = n;
    lp = lp + 0.35 * (hp - lp);
    // Multi-burst clap envelope
    const burst =
      Math.exp(-Math.pow((t - 0.005) * 120, 2)) +
      Math.exp(-Math.pow((t - 0.016) * 120, 2)) +
      Math.exp(-Math.pow((t - 0.028) * 120, 2));
    const tail = t > 0.025 ? Math.exp(-(t - 0.025) * 14) : 0;
    out[i] = Math.tanh(lp * (burst * 0.8 + tail * 0.9) * 1.5);
  }
  return out;
}

function synthHiHat(duration: number, open: boolean, seed: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  const rand = createRng(seed);
  const ratios = [1, 1.34, 1.67, 2.13, 2.71, 3.39];
  let hp1 = 0;
  let hp2 = 0;
  let prev1 = 0;
  let prev2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    let metallic = 0;
    for (const r of ratios) {
      metallic += Math.sin(2 * Math.PI * 540 * r * t) > 0 ? 0.12 : -0.12;
    }
    const sig = metallic * 0.5 + rand() * 0.7;
    hp1 = 0.92 * (hp1 + sig - prev1);
    prev1 = sig;
    hp2 = 0.9 * (hp2 + hp1 - prev2);
    prev2 = hp1;
    const env = Math.exp(-t * (open ? 6.5 : 42)) * Math.min(1, t / 0.001);
    out[i] = Math.max(-1, Math.min(1, hp2 * env * 1.1));
  }
  return out;
}

function synthCowbell(duration: number, baseHz: number, dist: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  let bp = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const sq1 = Math.sin(2 * Math.PI * baseHz * t) >= 0 ? 1 : -1;
    const sq2 = Math.sin(2 * Math.PI * (baseHz * 1.482) * t) >= 0 ? 1 : -1;
    const raw = (sq1 + sq2) * 0.5;
    lp += 0.25 * (raw - lp);
    bp += 0.12 * (lp - bp);
    const sig = lp - bp * 0.4;
    const env = Math.exp(-t * 11) * Math.min(1, t / 0.0015);
    out[i] = Math.tanh(sig * env * dist) * 0.85;
  }
  return out;
}

function synthPerc(duration: number, freq: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const f = freq * (1 + 0.6 * Math.exp(-t * 45));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const fm = Math.sin(phase * 2.4) * 1.8 * Math.exp(-t * 25);
    out[i] = Math.sin(phase + fm) * Math.exp(-t * 18) * 0.85;
  }
  return out;
}

function synthVocalChant(duration: number, baseHz: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    // Formant-filtered saw approximation (3 formants)
    const f0 = baseHz * (1 - 0.04 * t);
    const glottal = ((t * f0) % 1) * 2 - 1;
    const form1 = Math.sin(2 * Math.PI * 680 * t) * 0.4;
    const form2 = Math.sin(2 * Math.PI * 1180 * t) * 0.25;
    const env = Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - 0.08) * 5.5);
    out[i] = Math.tanh((glottal * 0.4 + form1 + form2) * env * 1.1) * 0.8;
  }
  return out;
}

function synthFxRiser(duration: number, seed: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  const rand = createRng(seed);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const prog = t / duration;
    const cutoff = 0.02 + prog * prog * 0.45;
    lp += cutoff * (rand() - lp);
    const sweep = Math.sin(2 * Math.PI * (120 + prog * 1400) * t) * 0.25;
    const env = Math.pow(prog, 1.5) * Math.min(1, (duration - t) / 0.05);
    out[i] = (lp * 0.8 + sweep) * env * 0.85;
  }
  return out;
}

function synthAtmosphere(duration: number, rootHz: number): Float32Array {
  const len = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(len);
  const freqs = [rootHz, rootHz * 1.189, rootHz * 1.498, rootHz * 2.003];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    let sum = 0;
    for (let f = 0; f < freqs.length; f++) {
      const detune = 1 + 0.004 * Math.sin(2 * Math.PI * (0.2 + f * 0.11) * t);
      sum += Math.sin(2 * Math.PI * freqs[f] * detune * t) * 0.22;
    }
    const env = Math.min(1, t / 0.45) * Math.min(1, (duration - t) / 0.6);
    out[i] = sum * env;
  }
  return out;
}

export interface GeneratedSampleMeta {
  id: string;
  name: string;
  path: string;
  category: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
}

export function ensureStarterSampleLibrary(baseDir: string): GeneratedSampleMeta[] {
  const specs: Array<{ category: string; name: string; gen: () => Float32Array }> = [
    { category: 'Kicks', name: 'SONORA_Punch_Kick.wav', gen: () => synthKick(0.38, 175, 48, 1.6) },
    { category: 'Kicks', name: 'SONORA_Phonk_Hard_Kick.wav', gen: () => synthKick(0.32, 220, 54, 2.8) },
    { category: 'Kicks', name: 'SONORA_Deep_Club_Kick.wav', gen: () => synthKick(0.42, 145, 44, 1.3) },

    { category: 'Snares', name: 'SONORA_Trap_Snare.wav', gen: () => synthSnare(0.24, 195, 101) },
    { category: 'Snares', name: 'SONORA_Memphis_Crunch_Snare.wav', gen: () => synthSnare(0.22, 230, 202) },

    { category: 'Claps', name: 'SONORA_Tight_Clap.wav', gen: () => synthClap(0.26, 303) },
    { category: 'Claps', name: 'SONORA_Arena_Clap.wav', gen: () => synthClap(0.36, 404) },

    { category: 'Hi-hats', name: 'SONORA_Closed_Hat.wav', gen: () => synthHiHat(0.09, false, 505) },
    { category: 'Hi-hats', name: 'SONORA_Open_Hat.wav', gen: () => synthHiHat(0.45, true, 606) },

    { category: '808s', name: 'SONORA_Drift_808_C1.wav', gen: () => synth808(1.2, 32.7, 2.4) },
    { category: '808s', name: 'SONORA_Clean_Sub_808_C1.wav', gen: () => synth808(1.4, 32.7, 1.15) },

    { category: 'Cowbells', name: 'SONORA_Phonk_Cowbell_540.wav', gen: () => synthCowbell(0.35, 540, 2.4) },
    { category: 'Cowbells', name: 'SONORA_Brazil_Bell_660.wav', gen: () => synthCowbell(0.28, 660, 2.9) },

    { category: 'Percussion', name: 'SONORA_Metallic_Perc.wav', gen: () => synthPerc(0.22, 420) },
    { category: 'Percussion', name: 'SONORA_Tribal_Tom.wav', gen: () => synthPerc(0.28, 165) },

    { category: 'Vocals', name: 'SONORA_Synth_Chant_Hey.wav', gen: () => synthVocalChant(0.35, 165) },
    { category: 'Vocals', name: 'SONORA_Dark_Vocal_Chop.wav', gen: () => synthVocalChant(0.42, 130) },

    { category: 'FX', name: 'SONORA_White_Noise_Riser.wav', gen: () => synthFxRiser(1.6, 707) },
    { category: 'FX', name: 'SONORA_Impact_Sub_Drop.wav', gen: () => synth808(1.6, 58, 1.8) },

    { category: 'Atmospheres', name: 'SONORA_Dark_Pad_Cm.wav', gen: () => synthAtmosphere(2.5, 130.81) },
    { category: 'Atmospheres', name: 'SONORA_Cinematic_Drone_Dm.wav', gen: () => synthAtmosphere(2.8, 146.83) },
  ];

  const results: GeneratedSampleMeta[] = [];
  for (const spec of specs) {
    const filePath = path.join(baseDir, spec.category, spec.name);
    let durationSec = 0;
    if (!fs.existsSync(filePath)) {
      const data = spec.gen();
      durationSec = data.length / SAMPLE_RATE;
      writeWavFile(filePath, data, SAMPLE_RATE);
    } else {
      const stat = fs.statSync(filePath);
      durationSec = Math.max(0, (stat.size - 44) / (SAMPLE_RATE * 2));
    }
    results.push({
      id: `starter-${spec.category}-${spec.name}`,
      name: spec.name,
      path: filePath,
      category: spec.category,
      durationSec,
      sampleRate: SAMPLE_RATE,
      channels: 1,
    });
  }

  return results;
}
