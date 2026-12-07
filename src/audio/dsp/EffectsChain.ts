import type { EffectInstance } from '@shared/types';
import { dbToLinear } from '@/utils/audioUtils';

function createImpulseResponse(ctx: BaseAudioContext, decaySec: number, dampingHz: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.max(sr * 0.1, Math.floor(sr * Math.min(8, decaySec)));
  const buf = ctx.createBuffer(2, len, sr);
  const dampCoeff = Math.min(0.95, Math.max(0.1, dampingHz / 18000));
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2);
      const white = Math.random() * 2 - 1;
      lp = lp + dampCoeff * (white - lp);
      data[i] = lp * env;
    }
  }
  return buf;
}

function makeClipperCurve(mode: 'soft' | 'hard' | 'dist' | 'sat', drive: number, threshold = 0.85, bias = 0): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1 + bias;
    if (mode === 'hard') {
      curve[i] = Math.max(-threshold, Math.min(threshold, x * drive));
    } else if (mode === 'soft') {
      curve[i] = Math.tanh(x * drive) * threshold;
    } else if (mode === 'sat') {
      curve[i] = Math.tanh(x * (1 + drive * 4)) * 0.92;
    } else {
      curve[i] = Math.atan(x * drive) / (Math.PI / 2);
    }
  }
  return curve;
}

export interface BuiltEffectNode {
  input: AudioNode;
  output: AudioNode;
  dispose: () => void;
}

/**
 * Constructs a real Web Audio / AudioWorklet DSP subgraph for any of the 24 EffectTypes.
 * Compatible with both live AudioContext and OfflineAudioContext.
 */
export function buildEffectNode(
  ctx: BaseAudioContext,
  fx: EffectInstance,
  workletsRegistered: boolean
): BuiltEffectNode {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const disposables: Array<() => void> = [];

  if (fx.bypassed) {
    input.connect(output);
    return { input, output, dispose: () => {} };
  }

  const mix = Math.max(0, Math.min(1, fx.mix));
  dry.gain.value = 1 - mix;
  wet.gain.value = mix;
  input.connect(dry);
  dry.connect(output);
  wet.connect(output);

  const p = fx.params;

  switch (fx.type) {
    case 'parametric-eq': {
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = p.lowFreq ?? 100;
      low.gain.value = p.lowGain ?? 0;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = p.midFreq ?? 1000;
      mid.gain.value = p.midGain ?? 0;
      mid.Q.value = p.midQ ?? 1.2;

      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = p.highFreq ?? 8000;
      high.gain.value = p.highGain ?? 0;

      input.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(wet);
      break;
    }

    case 'graphic-eq': {
      const bands: Array<[string, number]> = [
        ['b63', 63],
        ['b160', 160],
        ['b400', 400],
        ['b1000', 1000],
        ['b2500', 2500],
        ['b6300', 6300],
        ['b12500', 12500],
      ];
      let head: AudioNode = input;
      for (const [key, freq] of bands) {
        const f = ctx.createBiquadFilter();
        f.type = 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.4;
        f.gain.value = p[key] ?? 0;
        head.connect(f);
        head = f;
      }
      head.connect(wet);
      break;
    }

    case 'compressor': {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = p.threshold ?? -18;
      comp.ratio.value = p.ratio ?? 4;
      comp.attack.value = p.attack ?? 0.01;
      comp.release.value = p.release ?? 0.18;
      comp.knee.value = p.knee ?? 6;
      const makeup = ctx.createGain();
      makeup.gain.value = dbToLinear(p.makeup ?? 0);
      input.connect(comp);
      comp.connect(makeup);
      makeup.connect(wet);
      break;
    }

    case 'multiband-compressor': {
      const lowX = p.lowXover ?? 180;
      const highX = p.highXover ?? 3200;

      const lowLp = ctx.createBiquadFilter();
      lowLp.type = 'lowpass';
      lowLp.frequency.value = lowX;
      const lowComp = ctx.createDynamicsCompressor();
      lowComp.threshold.value = p.lowThresh ?? -18;
      lowComp.ratio.value = 4;
      const lowGain = ctx.createGain();
      lowGain.gain.value = dbToLinear(p.lowGain ?? 0);

      const midHp = ctx.createBiquadFilter();
      midHp.type = 'highpass';
      midHp.frequency.value = lowX;
      const midLp = ctx.createBiquadFilter();
      midLp.type = 'lowpass';
      midLp.frequency.value = highX;
      const midComp = ctx.createDynamicsCompressor();
      midComp.threshold.value = p.midThresh ?? -16;
      midComp.ratio.value = 3.5;
      const midGain = ctx.createGain();
      midGain.gain.value = dbToLinear(p.midGain ?? 0);

      const highHp = ctx.createBiquadFilter();
      highHp.type = 'highpass';
      highHp.frequency.value = highX;
      const highComp = ctx.createDynamicsCompressor();
      highComp.threshold.value = p.highThresh ?? -16;
      highComp.ratio.value = 3.5;
      const highGain = ctx.createGain();
      highGain.gain.value = dbToLinear(p.highGain ?? 0);

      input.connect(lowLp);
      lowLp.connect(lowComp);
      lowComp.connect(lowGain);
      lowGain.connect(wet);

      input.connect(midHp);
      midHp.connect(midLp);
      midLp.connect(midComp);
      midComp.connect(midGain);
      midGain.connect(wet);

      input.connect(highHp);
      highHp.connect(highComp);
      highComp.connect(highGain);
      highGain.connect(wet);
      break;
    }

    case 'limiter': {
      const inGain = ctx.createGain();
      inGain.gain.value = dbToLinear(p.gain ?? 3);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = p.ceiling ?? -0.3;
      comp.ratio.value = 20;
      comp.attack.value = 0.001;
      comp.release.value = p.release ?? 0.08;
      comp.knee.value = 0;
      input.connect(inGain);
      inGain.connect(comp);
      comp.connect(wet);
      break;
    }

    case 'soft-clipper':
    case 'hard-clipper':
    case 'distortion':
    case 'saturation': {
      const shaper = ctx.createWaveShaper();
      shaper.oversample = '2x';
      const mode =
        fx.type === 'soft-clipper'
          ? 'soft'
          : fx.type === 'hard-clipper'
            ? 'hard'
            : fx.type === 'saturation'
              ? 'sat'
              : 'dist';
      const drive = p.drive ?? p.amount ?? 2;
      const thresh = p.threshold ?? p.ceiling ?? 0.85;
      shaper.curve = makeClipperCurve(mode, drive, thresh, p.bias ?? 0);

      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = p.tone ?? 12000;

      const outGain = ctx.createGain();
      outGain.gain.value = p.output ?? 0.9;

      input.connect(shaper);
      shaper.connect(tone);
      tone.connect(outGain);
      outGain.connect(wet);
      break;
    }

    case 'reverb': {
      const preDelay = ctx.createDelay(0.5);
      preDelay.delayTime.value = p.preDelay ?? 0.015;
      const conv = ctx.createConvolver();
      conv.buffer = createImpulseResponse(ctx, p.decay ?? 2.1, p.damping ?? 6500);
      input.connect(preDelay);
      preDelay.connect(conv);
      conv.connect(wet);
      break;
    }

    case 'delay': {
      const delayL = ctx.createDelay(2.0);
      const delayR = ctx.createDelay(2.0);
      const baseTime = Math.max(0.01, Math.min(1.8, p.time ?? 0.375));
      delayL.delayTime.value = baseTime;
      delayR.delayTime.value = baseTime * (1 + (p.pingPong ?? 0.5) * 0.25);

      const fb = ctx.createGain();
      fb.gain.value = Math.min(0.92, p.feedback ?? 0.42);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = p.tone ?? 4500;
      const merger = ctx.createChannelMerger(2);

      input.connect(delayL);
      delayL.connect(lp);
      lp.connect(fb);
      fb.connect(delayR);
      delayR.connect(delayL);
      delayL.connect(merger, 0, 0);
      delayR.connect(merger, 0, 1);
      merger.connect(wet);
      break;
    }

    case 'chorus':
    case 'flanger': {
      const delayNode = ctx.createDelay(0.1);
      delayNode.delayTime.value = p.delay ?? (fx.type === 'flanger' ? 0.004 : 0.018);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = p.rate ?? 1.1;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = p.depth ?? 0.004;
      lfo.connect(lfoGain);
      lfoGain.connect(delayNode.delayTime);
      lfo.start();
      disposables.push(() => {
        try { lfo.stop(); } catch {}
      });

      input.connect(delayNode);
      if (fx.type === 'flanger') {
        const fb = ctx.createGain();
        fb.gain.value = Math.min(0.9, p.feedback ?? 0.5);
        delayNode.connect(fb);
        fb.connect(delayNode);
      }
      delayNode.connect(wet);
      break;
    }

    case 'phaser': {
      const stages: BiquadFilterNode[] = [];
      let head: AudioNode = input;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = p.rate ?? 0.6;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = p.depth ?? 650;

      for (let i = 0; i < 4; i++) {
        const ap = ctx.createBiquadFilter();
        ap.type = 'allpass';
        ap.frequency.value = p.baseFreq ?? 900;
        lfoGain.connect(ap.frequency);
        head.connect(ap);
        head = ap;
        stages.push(ap);
      }
      lfo.connect(lfoGain);
      lfo.start();
      disposables.push(() => {
        try { lfo.stop(); } catch {}
      });

      const fb = ctx.createGain();
      fb.gain.value = Math.min(0.85, p.feedback ?? 0.4);
      head.connect(fb);
      fb.connect(stages[0]);
      head.connect(wet);
      break;
    }

    case 'stereo-widener': {
      const splitter = ctx.createChannelSplitter(2);
      const merger = ctx.createChannelMerger(2);
      const haas = ctx.createDelay(0.05);
      haas.delayTime.value = p.haasDelay ?? 0.006;

      // Mid-Side width matrix
      const width = p.width ?? 1.35;
      const sideGain = ctx.createGain();
      sideGain.gain.value = Math.max(0, width - 0.5);

      input.connect(splitter);
      splitter.connect(merger, 0, 0);
      splitter.connect(haas, 1);
      haas.connect(sideGain);
      sideGain.connect(merger, 0, 1);
      merger.connect(wet);
      break;
    }

    case 'auto-filter': {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = p.baseFreq ?? 1200;
      filter.Q.value = p.resonance ?? 4.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = p.rate ?? 1.5;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = p.depth ?? 900;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      disposables.push(() => {
        try { lfo.stop(); } catch {}
      });
      input.connect(filter);
      filter.connect(wet);
      break;
    }

    case 'high-pass':
    case 'low-pass': {
      const filter = ctx.createBiquadFilter();
      filter.type = fx.type === 'high-pass' ? 'highpass' : 'lowpass';
      filter.frequency.value = p.frequency ?? (fx.type === 'high-pass' ? 120 : 8000);
      filter.Q.value = p.resonance ?? 0.8;
      input.connect(filter);
      filter.connect(wet);
      break;
    }

    case 'bitcrusher': {
      if (workletsRegistered && typeof AudioWorkletNode !== 'undefined') {
        const node = new AudioWorkletNode(ctx, 'sonora-bitcrusher-processor', {
          parameterData: {
            bits: p.bits ?? 8,
            downsample: p.downsample ?? 4,
          },
        });
        const outGain = ctx.createGain();
        outGain.gain.value = p.output ?? 0.9;
        input.connect(node);
        node.connect(outGain);
        outGain.connect(wet);
      } else {
        const shaper = ctx.createWaveShaper();
        const levels = Math.pow(2, Math.min(8, p.bits ?? 6));
        const curve = new Float32Array(2048);
        for (let i = 0; i < 2048; i++) {
          const x = (i * 2) / 2048 - 1;
          curve[i] = Math.round(x * levels) / levels;
        }
        shaper.curve = curve;
        const outGain = ctx.createGain();
        outGain.gain.value = p.output ?? 0.9;
        input.connect(shaper);
        shaper.connect(outGain);
        outGain.connect(wet);
      }
      break;
    }

    case 'noise-gate': {
      if (workletsRegistered && typeof AudioWorkletNode !== 'undefined') {
        const node = new AudioWorkletNode(ctx, 'sonora-noisegate-processor', {
          parameterData: {
            thresholdDb: p.threshold ?? -42,
            attack: p.attack ?? 0.005,
            release: p.release ?? 0.12,
          },
        });
        input.connect(node);
        node.connect(wet);
      } else {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = p.threshold ?? -42;
        comp.ratio.value = 1;
        input.connect(comp);
        comp.connect(wet);
      }
      break;
    }

    case 'de-esser': {
      const notch = ctx.createBiquadFilter();
      notch.type = 'peaking';
      notch.frequency.value = p.frequency ?? 6500;
      notch.Q.value = p.q ?? 2.2;
      notch.gain.value = -(p.reduction ?? 6);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22;
      comp.ratio.value = 4;
      input.connect(notch);
      notch.connect(comp);
      comp.connect(wet);
      break;
    }

    case 'transient-shaper': {
      // Split transient attack emphasis via high-shelf & fast compressor differential
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.ratio.value = 3;
      comp.attack.value = 0.025;
      comp.release.value = 0.09;
      const shelf = ctx.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.value = 2200;
      shelf.gain.value = (p.attack ?? 3.5) * 0.6;
      const outGain = ctx.createGain();
      outGain.gain.value = (p.output ?? 1.0) * dbToLinear((p.sustain ?? 0) * 0.35);
      input.connect(comp);
      comp.connect(shelf);
      shelf.connect(outGain);
      outGain.connect(wet);
      break;
    }

    case 'pitch-shifter': {
      // Granular dual-delay modulated pitch shifter (real-time phase-vocoder approximation)
      const semis = (p.semitones ?? 0) + (p.cents ?? 0) / 100;
      const ratio = Math.pow(2, semis / 12);
      const grainSec = (p.grainMs ?? 45) / 1000;
      const delayA = ctx.createDelay(0.5);
      const delayB = ctx.createDelay(0.5);
      const lfoA = ctx.createOscillator();
      const lfoB = ctx.createOscillator();
      lfoA.type = 'sawtooth';
      lfoB.type = 'sawtooth';
      const modFreq = Math.abs(1 - ratio) / grainSec;
      lfoA.frequency.value = Math.max(0.05, modFreq);
      lfoB.frequency.value = Math.max(0.05, modFreq);
      const depth = ctx.createGain();
      depth.gain.value = (1 - ratio >= 0 ? 1 : -1) * grainSec * 0.5;
      delayA.delayTime.value = grainSec * 0.5;
      delayB.delayTime.value = grainSec;

      if (Math.abs(semis) < 0.05) {
        input.connect(wet);
      } else {
        lfoA.connect(depth);
        depth.connect(delayA.delayTime);
        lfoB.connect(depth);
        depth.connect(delayB.delayTime);
        lfoA.start();
        lfoB.start();
        disposables.push(() => {
          try { lfoA.stop(); lfoB.stop(); } catch {}
        });
        const sumGain = ctx.createGain();
        sumGain.gain.value = 0.55;
        input.connect(delayA);
        input.connect(delayB);
        delayA.connect(sumGain);
        delayB.connect(sumGain);
        sumGain.connect(wet);
      }
      break;
    }

    case 'stereo-panner': {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, p.pan ?? 0));
      const trim = ctx.createGain();
      trim.gain.value = dbToLinear(p.gain ?? 0);
      input.connect(panner);
      panner.connect(trim);
      trim.connect(wet);
      break;
    }
  }

  return {
    input,
    output,
    dispose: () => {
      for (const d of disposables) d();
    },
  };
}
