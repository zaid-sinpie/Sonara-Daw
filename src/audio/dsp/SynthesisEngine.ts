import type {
  CowbellSynthConfig,
  DrumSynthConfig,
  InstrumentParams,
  PolySynthConfig,
  SamplerConfig,
  Synth808Config,
} from '@shared/types';
import { midiToFreq } from '@/utils/musicTheory';
import { SampleDecoder } from './SampleDecoder';

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = Math.max(0.1, amount * 40);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * (1 + k)) / Math.tanh(1 + k);
  }
  return curve;
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 1.5): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

export class SynthesisEngine {
  private last808Freq = new Map<string, number>();
  private noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

  constructor(private sampleDecoder: SampleDecoder) {}

  private getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
    let buf = this.noiseCache.get(ctx);
    if (!buf) {
      buf = createNoiseBuffer(ctx, 1.5);
      this.noiseCache.set(ctx, buf);
    }
    return buf;
  }

  triggerNote(
    ctx: BaseAudioContext,
    destination: AudioNode,
    instrument: InstrumentParams,
    channelId: string,
    midiPitch: number,
    velocity: number,
    startTime: number,
    durationSec: number,
    pitchOffsetSemitones = 0,
    panOffset = 0
  ): void {
    const velNorm = Math.max(0.02, Math.min(1, velocity / 127));
    const effectivePitch = midiPitch + pitchOffsetSemitones;

    const voicePan = ctx.createStereoPanner();
    voicePan.pan.setValueAtTime(Math.max(-1, Math.min(1, panOffset)), startTime);
    voicePan.connect(destination);

    switch (instrument.type) {
      case 'sampler':
        this.triggerSampler(ctx, voicePan, instrument.config, effectivePitch, velNorm, startTime, durationSec);
        break;
      case '808':
        this.trigger808(ctx, voicePan, instrument.config, channelId, effectivePitch, velNorm, startTime, durationSec);
        break;
      case 'synth':
        this.triggerPolySynth(ctx, voicePan, instrument.config, effectivePitch, velNorm, startTime, durationSec);
        break;
      case 'drumsynth':
        this.triggerDrumSynth(ctx, voicePan, instrument.config, effectivePitch, velNorm, startTime);
        break;
      case 'cowbell':
        this.triggerCowbell(ctx, voicePan, instrument.config, effectivePitch, velNorm, startTime, durationSec);
        break;
    }
  }

  private triggerSampler(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cfg: SamplerConfig,
    midiPitch: number,
    vel: number,
    startTime: number,
    durationSec: number
  ): void {
    if (!cfg.samplePath) return;
    let buf = this.sampleDecoder.getCached(cfg.samplePath);
    if (!buf) return;
    if (cfg.reverse) {
      buf = this.sampleDecoder.createReversedBuffer(ctx, buf);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const totalPitchOffset = (midiPitch - 60) + cfg.pitchSemitones + cfg.fineTuneCents / 100;
    const rate = Math.pow(2, totalPitchOffset / 12) * Math.max(0.25, Math.min(4, cfg.playbackRate));
    src.playbackRate.setValueAtTime(rate, startTime);

    const startOffset = Math.max(0, Math.min(0.98, cfg.sampleStart)) * buf.duration;
    const endOffset = Math.max(startOffset + 0.01, Math.min(1, cfg.sampleEnd) * buf.duration);

    if (cfg.loop || cfg.mode === 'loop') {
      src.loop = true;
      src.loopStart = Math.max(0, cfg.loopStart * buf.duration);
      src.loopEnd = Math.max(src.loopStart + 0.01, cfg.loopEnd * buf.duration);
    }

    const amp = ctx.createGain();
    const { attack, decay, sustain, release } = cfg.envelope;
    const sustainLevel = Math.max(0.001, vel * sustain);
    const playDur = cfg.mode === 'oneshot' ? Math.max(0.05, (endOffset - startOffset) / rate) : Math.max(0.05, durationSec);

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(vel, startTime + Math.max(0.002, attack));
    amp.gain.exponentialRampToValueAtTime(sustainLevel, startTime + Math.max(0.005, attack + decay));
    const stopAt = startTime + playDur;
    amp.gain.setValueAtTime(sustainLevel, stopAt);
    amp.gain.exponentialRampToValueAtTime(0.0001, stopAt + Math.max(0.01, release));

    src.connect(amp);
    amp.connect(dest);

    if (cfg.loop || cfg.mode === 'loop') {
      src.start(startTime, startOffset);
      src.stop(stopAt + Math.max(0.02, release) + 0.01);
    } else {
      src.start(startTime, startOffset, endOffset - startOffset);
      src.stop(stopAt + Math.max(0.02, release) + 0.01);
    }
  }

  private trigger808(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cfg: Synth808Config,
    channelId: string,
    midiPitch: number,
    vel: number,
    startTime: number,
    durationSec: number
  ): void {
    const targetFreq = midiToFreq(midiPitch);
    const prevFreq = this.last808Freq.get(channelId) ?? targetFreq;
    this.last808Freq.set(channelId, targetFreq);

    const osc = ctx.createOscillator();
    osc.type = cfg.waveform;

    const pitchStart = targetFreq * Math.pow(2, cfg.pitchEnvAmount / 12);
    if (cfg.glide > 0.005 && Math.abs(prevFreq - targetFreq) > 0.5) {
      osc.frequency.setValueAtTime(prevFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, targetFreq), startTime + cfg.glide);
    } else {
      osc.frequency.setValueAtTime(Math.max(20, pitchStart), startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, targetFreq), startTime + Math.max(0.008, cfg.pitchEnvDecay));
    }

    const harmonicOsc = ctx.createOscillator();
    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(targetFreq * 2, startTime);
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(cfg.harmonics * 0.45, startTime);

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(cfg.distortion * 0.8 + cfg.saturation * 0.4);
    shaper.oversample = '2x';

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(60, cfg.filterCutoff), startTime);

    const amp = ctx.createGain();
    const { attack, decay, sustain, release } = cfg.envelope;
    const peak = vel * Math.max(0.2, cfg.subLevel);
    const sus = Math.max(0.001, peak * sustain);
    const noteEnd = startTime + Math.max(0.08, durationSec);

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(peak, startTime + Math.max(0.002, attack));
    amp.gain.exponentialRampToValueAtTime(sus, startTime + Math.max(0.01, attack + decay));
    amp.gain.setValueAtTime(sus, noteEnd);
    amp.gain.exponentialRampToValueAtTime(0.0001, noteEnd + Math.max(0.02, release));

    osc.connect(shaper);
    harmonicOsc.connect(harmonicGain);
    harmonicGain.connect(shaper);
    shaper.connect(filter);
    filter.connect(amp);
    amp.connect(dest);

    osc.start(startTime);
    harmonicOsc.start(startTime);
    const stopAt = noteEnd + Math.max(0.03, release) + 0.02;
    osc.stop(stopAt);
    harmonicOsc.stop(stopAt);
  }

  private triggerPolySynth(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cfg: PolySynthConfig,
    midiPitch: number,
    vel: number,
    startTime: number,
    durationSec: number
  ): void {
    const baseFreq = midiToFreq(midiPitch);
    const filter = ctx.createBiquadFilter();
    filter.type = cfg.filterType;
    filter.frequency.setValueAtTime(Math.max(40, cfg.filterCutoff), startTime);
    filter.Q.setValueAtTime(cfg.filterResonance, startTime);

    const amp = ctx.createGain();
    const { attack, decay, sustain, release } = cfg.envelope;
    const noteEnd = startTime + Math.max(0.06, durationSec);
    const stopAt = noteEnd + Math.max(0.02, release) + 0.03;
    const susLevel = Math.max(0.001, vel * sustain);

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(vel * 0.75, startTime + Math.max(0.003, attack));
    amp.gain.exponentialRampToValueAtTime(susLevel * 0.75, startTime + Math.max(0.01, attack + decay));
    amp.gain.setValueAtTime(susLevel * 0.75, noteEnd);
    amp.gain.exponentialRampToValueAtTime(0.0001, noteEnd + Math.max(0.02, release));

    // LFO modulation
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(cfg.lfoRate, startTime);
    const lfoGain = ctx.createGain();

    if (cfg.lfoDepth > 0.001) {
      if (cfg.lfoTarget === 'filter') {
        lfoGain.gain.setValueAtTime(cfg.lfoDepth * cfg.filterCutoff * 0.7, startTime);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
      } else if (cfg.lfoTarget === 'amp') {
        lfoGain.gain.setValueAtTime(cfg.lfoDepth * 0.35, startTime);
        lfo.connect(lfoGain);
        lfoGain.connect(amp.gain);
      }
    }

    const voices = cfg.unisonVoices;
    const voiceNorm = 1 / Math.sqrt(voices);

    for (let v = 0; v < voices; v++) {
      const spreadOffset = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1;
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(spreadOffset * cfg.unisonSpread, startTime);

      const osc1 = ctx.createOscillator();
      osc1.type = cfg.osc1Wave;
      osc1.frequency.setValueAtTime(baseFreq, startTime);
      osc1.detune.setValueAtTime(spreadOffset * cfg.detuneCents, startTime);

      const osc2 = ctx.createOscillator();
      osc2.type = cfg.osc2Wave;
      osc2.frequency.setValueAtTime(baseFreq * Math.pow(2, cfg.osc2Octave), startTime);
      osc2.detune.setValueAtTime(-spreadOffset * cfg.detuneCents * 0.7, startTime);

      if (cfg.lfoDepth > 0.001 && cfg.lfoTarget === 'pitch') {
        const pitchModGain = ctx.createGain();
        pitchModGain.gain.setValueAtTime(cfg.lfoDepth * 40, startTime);
        lfo.connect(pitchModGain);
        pitchModGain.connect(osc1.detune);
        pitchModGain.connect(osc2.detune);
      }

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(voiceNorm * (1 - cfg.osc2Mix * 0.4), startTime);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(voiceNorm * cfg.osc2Mix, startTime);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(panner);
      g2.connect(panner);
      panner.connect(filter);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    }

    if (cfg.noiseLevel > 0.005) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.getNoiseBuffer(ctx);
      nSrc.loop = true;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(cfg.noiseLevel * 0.4, startTime);
      nSrc.connect(nGain);
      nGain.connect(filter);
      nSrc.start(startTime);
      nSrc.stop(stopAt);
    }

    filter.connect(amp);
    amp.connect(dest);
    lfo.start(startTime);
    lfo.stop(stopAt);
  }

  private triggerDrumSynth(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cfg: DrumSynthConfig,
    midiPitch: number,
    vel: number,
    startTime: number
  ): void {
    const pitchScale = Math.pow(2, (midiPitch - 60) / 12);
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(cfg.drive * 0.6);
    shaper.connect(dest);

    if (cfg.drumType === 'kick') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const base = Math.max(30, cfg.pitch * pitchScale);
      osc.frequency.setValueAtTime(base * (1.8 + cfg.punch * 2.5), startTime);
      osc.frequency.exponentialRampToValueAtTime(base, startTime + 0.045);

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(vel, startTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.06, cfg.decay));

      osc.connect(amp);
      amp.connect(shaper);
      osc.start(startTime);
      osc.stop(startTime + cfg.decay + 0.04);
      return;
    }

    if (cfg.drumType === 'snare' || cfg.drumType === 'clap') {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(cfg.drumType === 'clap' ? 1450 * pitchScale : 2400 * pitchScale, startTime);
      bp.Q.setValueAtTime(0.8 + cfg.tone * 1.6, startTime);

      const nGain = ctx.createGain();
      if (cfg.drumType === 'clap') {
        nGain.gain.setValueAtTime(vel * 0.85, startTime);
        nGain.gain.setValueAtTime(0.05, startTime + 0.01);
        nGain.gain.setValueAtTime(vel * 0.9, startTime + 0.015);
        nGain.gain.setValueAtTime(0.05, startTime + 0.025);
        nGain.gain.setValueAtTime(vel, startTime + 0.03);
        nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.08, cfg.decay));
      } else {
        nGain.gain.setValueAtTime(vel * Math.max(0.2, cfg.noiseMix), startTime);
        nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.06, cfg.decay));
      }

      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(shaper);
      nSrc.start(startTime);
      nSrc.stop(startTime + cfg.decay + 0.05);

      if (cfg.drumType === 'snare') {
        const bodyOsc = ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(cfg.pitch * pitchScale * 1.4, startTime);
        bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(80, cfg.pitch * pitchScale), startTime + 0.04);
        const bodyAmp = ctx.createGain();
        bodyAmp.gain.setValueAtTime(vel * 0.7, startTime);
        bodyAmp.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.18, cfg.decay));
        bodyOsc.connect(bodyAmp);
        bodyAmp.connect(shaper);
        bodyOsc.start(startTime);
        bodyOsc.stop(startTime + 0.2);
      }
      return;
    }

    if (cfg.drumType === 'hihat') {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5500 + cfg.tone * 4500, startTime);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(vel * 0.7, startTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.03, cfg.decay));
      nSrc.connect(hp);
      hp.connect(amp);
      amp.connect(shaper);
      nSrc.start(startTime);
      nSrc.stop(startTime + cfg.decay + 0.03);
      return;
    }

    // Percussion FM synthesis
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const base = Math.max(60, cfg.pitch * pitchScale);
    carrier.frequency.setValueAtTime(base, startTime);
    mod.frequency.setValueAtTime(base * (1.5 + cfg.tone * 2), startTime);
    modGain.gain.setValueAtTime(base * (0.5 + cfg.punch * 2), startTime);
    modGain.gain.exponentialRampToValueAtTime(1, startTime + cfg.decay);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(vel * 0.85, startTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.04, cfg.decay));

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(amp);
    amp.connect(shaper);
    mod.start(startTime);
    carrier.start(startTime);
    mod.stop(startTime + cfg.decay + 0.04);
    carrier.stop(startTime + cfg.decay + 0.04);
  }

  private triggerCowbell(
    ctx: BaseAudioContext,
    dest: AudioNode,
    cfg: CowbellSynthConfig,
    midiPitch: number,
    vel: number,
    startTime: number,
    durationSec: number
  ): void {
    const pitchScale = Math.pow(2, (midiPitch - 60) / 12);
    const f1 = Math.max(120, cfg.tuning * pitchScale);
    const f2 = f1 * (1.42 + cfg.metallic * 0.14);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'square';
    osc2.type = 'square';

    const modStart = 1 + cfg.pitchMod * 0.25;
    osc1.frequency.setValueAtTime(f1 * modStart, startTime);
    osc1.frequency.exponentialRampToValueAtTime(f1, startTime + 0.025);
    osc2.frequency.setValueAtTime(f2 * modStart, startTime);
    osc2.frequency.exponentialRampToValueAtTime(f2, startTime + 0.025);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f1 * 1.45, startTime);
    bp.Q.setValueAtTime(1.5 + cfg.resonance * 7, startTime);

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(cfg.distortion);

    const amp = ctx.createGain();
    const dur = Math.max(0.08, Math.min(durationSec + 0.1, cfg.decay));
    amp.gain.setValueAtTime(vel * 0.85, startTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(shaper);
    shaper.connect(amp);
    amp.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.03);
    osc2.stop(startTime + dur + 0.03);
  }
}
