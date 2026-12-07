import type {
  BufferSize,
  InstrumentParams,
  MeterLevels,
  PlaylistClip,
  ProjectData,
  SampleRate,
} from '@shared/types';
import { SONORA_WORKLET_CODE } from './worklets/sonoraWorkletCode';
import { SampleDecoder } from './dsp/SampleDecoder';
import { SynthesisEngine } from './dsp/SynthesisEngine';
import { MixerGraph } from './dsp/MixerGraph';
import { collectAutomationValuesAtBeat } from './dsp/AutomationEngine';
import { encodeWav } from '@/utils/audioUtils';

export interface EngineStatus {
  initialized: boolean;
  sampleRate: number;
  baseLatencyMs: number;
  outputDeviceId: string;
  inputDeviceId: string;
  workletsActive: boolean;
  error: string | null;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private workletsRegistered = false;
  private sampleDecoder = new SampleDecoder();
  private synthEngine = new SynthesisEngine(this.sampleDecoder);
  private mixerGraph: MixerGraph | null = null;

  private isPlaying = false;
  private playMode: 'song' | 'pattern' = 'song';
  private playheadBeat = 0;
  private lastSchedulerBeat = 0;
  private nextEventTime = 0;
  private schedulerTimer: number | null = null;
  private projectGetter: (() => ProjectData) | null = null;
  private onBeatUpdate: ((beat: number) => void) | null = null;
  private onMeterUpdate: ((meters: Record<string, MeterLevels>) => void) | null = null;
  private onAutomationUpdate: ((updates: Array<{ target: NonNullable<PlaylistClip['automationTarget']>; value: number }>) => void) | null = null;

  private metronomeEnabled = false;
  private countInBars = 0;
  private outputDeviceId = 'default';
  private inputDeviceId = 'default';
  private sampleRate: SampleRate = 48000;
  private bufferSize: BufferSize = 256;
  private lastError: string | null = null;

  // Audio recording state
  private mediaStream: MediaStream | null = null;
  private recordNode: ScriptProcessorNode | null = null;
  private monitorGain: GainNode | null = null;
  private recordedChunksL: Float32Array[] = [];
  private isRecordingAudio = false;
  private activeSources: AudioBufferSourceNode[] = [];

  getSampleDecoder(): SampleDecoder {
    return this.sampleDecoder;
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  getAnalyser(): AnalyserNode | null {
    return this.mixerGraph?.getMasterAnalyser() ?? null;
  }

  setCallbacks(callbacks: {
    getProject: () => ProjectData;
    onBeat: (beat: number) => void;
    onMeters: (meters: Record<string, MeterLevels>) => void;
    onAutomation?: (updates: Array<{ target: NonNullable<PlaylistClip['automationTarget']>; value: number }>) => void;
  }): void {
    this.projectGetter = callbacks.getProject;
    this.onBeatUpdate = callbacks.onBeat;
    this.onMeterUpdate = callbacks.onMeters;
    this.onAutomationUpdate = callbacks.onAutomation ?? null;
  }

  setMetronome(enabled: boolean, countInBars = 0): void {
    this.metronomeEnabled = enabled;
    this.countInBars = countInBars;
  }

  async init(sampleRate: SampleRate = 48000, bufferSize: BufferSize = 256): Promise<EngineStatus> {
    this.sampleRate = sampleRate;
    this.bufferSize = bufferSize;
    this.lastError = null;

    try {
      if (this.ctx) {
        await this.ctx.close();
      }
      const latencyHint: AudioContextLatencyCategory | number =
        bufferSize <= 256 ? 'interactive' : bufferSize <= 512 ? 'balanced' : 'playback';

      this.ctx = new AudioContext({
        sampleRate,
        latencyHint,
      });

      this.workletsRegistered = false;
      try {
        const blob = new Blob([SONORA_WORKLET_CODE], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        await this.ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        this.workletsRegistered = true;
      } catch (err) {
        this.workletsRegistered = false;
        this.lastError = `AudioWorklet registration fallback: ${(err as Error).message}`;
      }

      this.mixerGraph = new MixerGraph(this.ctx, this.workletsRegistered);
      if (this.projectGetter) {
        this.syncMixer(this.projectGetter());
      }

      if (this.outputDeviceId !== 'default' && typeof (this.ctx as any).setSinkId === 'function') {
        try {
          await (this.ctx as any).setSinkId(this.outputDeviceId);
        } catch (err) {
          this.lastError = `Output device switch error: ${(err as Error).message}`;
        }
      }

      return this.getStatus();
    } catch (err) {
      this.lastError = (err as Error).message;
      return this.getStatus();
    }
  }

  getStatus(): EngineStatus {
    return {
      initialized: this.ctx !== null,
      sampleRate: this.ctx?.sampleRate ?? this.sampleRate,
      baseLatencyMs: this.ctx ? Math.round((this.ctx.baseLatency || 0.01) * 1000 * 10) / 10 : 0,
      outputDeviceId: this.outputDeviceId,
      inputDeviceId: this.inputDeviceId,
      workletsActive: this.workletsRegistered,
      error: this.lastError,
    };
  }

  async setOutputDevice(deviceId: string): Promise<void> {
    this.outputDeviceId = deviceId;
    if (this.ctx && typeof (this.ctx as any).setSinkId === 'function') {
      await (this.ctx as any).setSinkId(deviceId === 'default' ? '' : deviceId);
    }
  }

  setInputDevice(deviceId: string): void {
    this.inputDeviceId = deviceId;
  }

  syncMixer(project: ProjectData): void {
    if (!this.ctx || !this.mixerGraph) return;
    this.mixerGraph.rebuild(project.mixerChannels, this.ctx.destination);
  }

  updateMixerChannelLive(project: ProjectData, channelId: string): void {
    if (!this.mixerGraph) return;
    const anySolo = project.mixerChannels.some((c) => !c.isMaster && c.solo);
    const mc = project.mixerChannels.find((c) => c.id === channelId);
    if (!mc) return;
    const muted = mc.mute || (!mc.isMaster && !mc.isSend && anySolo && !mc.solo);
    this.mixerGraph.updateChannelGainPan(mc.id, mc.volume, mc.pan, muted);
  }

  async ensureSampleLoaded(filePath: string): Promise<AudioBuffer | null> {
    if (!filePath) return null;
    const existing = this.sampleDecoder.getCached(filePath);
    if (existing) return existing;
    if (!this.ctx) await this.init(this.sampleRate, this.bufferSize);
    if (!this.ctx) return null;

    try {
      let arrayBuffer: ArrayBuffer;
      if (window.sonoraAPI) {
        arrayBuffer = await window.sonoraAPI.fs.readFileBytes(filePath);
      } else {
        const res = await fetch(filePath);
        arrayBuffer = await res.arrayBuffer();
      }
      return await this.sampleDecoder.decodeFromArrayBuffer(this.ctx, arrayBuffer, filePath);
    } catch (err) {
      this.lastError = `Sample decode error (${filePath}): ${(err as Error).message}`;
      return null;
    }
  }

  async previewSample(filePath: string): Promise<void> {
    if (!this.ctx) await this.init(this.sampleRate, this.bufferSize);
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const buf = await this.ensureSampleLoaded(filePath);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.85;
    src.connect(gain);
    gain.connect(this.mixerGraph?.getChannelInput('master') ?? this.ctx.destination);
    src.start();
  }

  async auditionNote(
    instrument: InstrumentParams,
    channelId: string,
    mixerChannelId: string,
    midiPitch: number,
    velocity = 110,
    durationSec = 0.35
  ): Promise<void> {
    if (!this.ctx) await this.init(this.sampleRate, this.bufferSize);
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (instrument.type === 'sampler' && instrument.config.samplePath) {
      await this.ensureSampleLoaded(instrument.config.samplePath);
    }
    const dest = this.mixerGraph?.getChannelInput(mixerChannelId) ?? this.ctx.destination;
    this.synthEngine.triggerNote(this.ctx, dest, instrument, channelId, midiPitch, velocity, this.ctx.currentTime + 0.005, durationSec);
  }

  async start(mode: 'song' | 'pattern', startBeat?: number): Promise<void> {
    if (!this.ctx) await this.init(this.sampleRate, this.bufferSize);
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.playMode = mode;
    if (typeof startBeat === 'number') {
      this.playheadBeat = Math.max(0, startBeat);
    }
    this.lastSchedulerBeat = this.playheadBeat;
    this.isPlaying = true;
    this.nextEventTime = this.ctx.currentTime + 0.03;

    // Preload all project samples before playback starts
    if (this.projectGetter) {
      const proj = this.projectGetter();
      const paths = new Set<string>();
      for (const c of proj.clips) if (c.samplePath) paths.add(c.samplePath);
      for (const p of proj.patterns) {
        for (const ch of p.channels) {
          if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath) {
            paths.add(ch.instrument.config.samplePath);
          }
        }
      }
      await Promise.all(Array.from(paths).map((p) => this.ensureSampleLoaded(p)));
    }

    if (this.schedulerTimer !== null) window.clearInterval(this.schedulerTimer);
    this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 20);
  }

  pause(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopActiveSources();
  }

  stop(): void {
    this.pause();
    this.playheadBeat = 0;
    this.onBeatUpdate?.(0);
  }

  seek(beat: number): void {
    this.playheadBeat = Math.max(0, beat);
    this.lastSchedulerBeat = this.playheadBeat;
    this.onBeatUpdate?.(this.playheadBeat);
  }

  private stopActiveSources(): void {
    for (const s of this.activeSources) {
      try { s.stop(); } catch {}
    }
    this.activeSources = [];
  }

  private getEffectiveBpmAtBeat(project: ProjectData, beat: number): number {
    if (!project.tempoMarkers.length) return project.bpm;
    let bpm = project.bpm;
    for (const m of [...project.tempoMarkers].sort((a, b) => a.beat - b.beat)) {
      if (m.beat <= beat) bpm = m.bpm;
    }
    return bpm;
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying || !this.projectGetter || !this.mixerGraph) return;

    const project = this.projectGetter();
    const lookaheadSec = 0.1;
    const now = this.ctx.currentTime;

    while (this.nextEventTime < now + lookaheadSec) {
      const currentBeat = this.playheadBeat;
      const bpm = this.getEffectiveBpmAtBeat(project, currentBeat);
      const stepBeats = 0.25; // 16th note resolution
      const stepDurationSec = (stepBeats * 60) / Math.max(20, bpm);

      this.scheduleWindow(project, currentBeat, currentBeat + stepBeats, this.nextEventTime, bpm);

      // Advance beat with loop support
      let nextBeat = currentBeat + stepBeats;
      if (this.playMode === 'pattern') {
        const activePat = project.patterns.find((p) => p.id === project.activePatternId);
        const patBeats = activePat ? activePat.stepCount / activePat.stepsPerBeat : 4;
        if (nextBeat >= patBeats) nextBeat = 0;
      } else if (project.loopEnabled && project.loopEndBeat > project.loopStartBeat) {
        if (nextBeat >= project.loopEndBeat) nextBeat = project.loopStartBeat;
      }

      this.playheadBeat = nextBeat;
      this.nextEventTime += stepDurationSec;
    }

    this.onBeatUpdate?.(this.playheadBeat);
    if (this.onMeterUpdate) {
      this.onMeterUpdate(this.mixerGraph.readChannelMeters());
    }
  }

  private scheduleWindow(project: ProjectData, fromBeat: number, toBeat: number, audioTime: number, bpm: number): void {
    if (!this.ctx || !this.mixerGraph) return;
    const secPerBeat = 60 / Math.max(20, bpm);

    // Metronome click on quarter-note beats
    if (this.metronomeEnabled) {
      const beatIndex = Math.floor(fromBeat);
      if (beatIndex >= fromBeat && beatIndex < toBeat) {
        const isDownbeat = beatIndex % project.timeSignature.numerator === 0;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(isDownbeat ? 1320 : 880, audioTime);
        gain.gain.setValueAtTime(isDownbeat ? 0.28 : 0.16, audioTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioTime + 0.045);
        osc.connect(gain);
        gain.connect(this.mixerGraph.getChannelInput('master'));
        osc.start(audioTime);
        osc.stop(audioTime + 0.05);
      }
    }

    // Evaluate Automation Clips
    if (this.playMode === 'song') {
      const autoUpdates = collectAutomationValuesAtBeat(project.clips, fromBeat);
      for (const u of autoUpdates) {
        if (u.target.kind === 'mixer-volume') {
          const ch = project.mixerChannels.find((c) => c.id === u.target.targetId);
          if (ch) this.mixerGraph.updateChannelGainPan(ch.id, u.value, ch.pan, ch.mute);
        } else if (u.target.kind === 'mixer-pan') {
          const ch = project.mixerChannels.find((c) => c.id === u.target.targetId);
          if (ch) this.mixerGraph.updateChannelGainPan(ch.id, ch.volume, u.value, ch.mute);
        }
      }
      if (autoUpdates.length && this.onAutomationUpdate) {
        this.onAutomationUpdate(autoUpdates);
      }
    }

    if (this.playMode === 'pattern') {
      const pat = project.patterns.find((p) => p.id === project.activePatternId);
      if (pat) {
        this.schedulePatternSlice(project, pat, 0, fromBeat, toBeat, audioTime, secPerBeat);
      }
      return;
    }

    // Song mode: iterate tracks & clips
    const anyTrackSolo = project.tracks.some((t) => t.solo);
    for (const clip of project.clips) {
      const track = project.tracks.find((t) => t.id === clip.trackId);
      if (!track) continue;
      if (track.mute || (anyTrackSolo && !track.solo)) continue;

      const clipEnd = clip.startBeat + clip.durationBeats;
      if (clipEnd <= fromBeat || clip.startBeat >= toBeat) continue;

      if (clip.type === 'pattern' && clip.patternId) {
        const pat = project.patterns.find((p) => p.id === clip.patternId);
        if (pat) {
          this.schedulePatternSlice(project, pat, clip.startBeat, fromBeat, toBeat, audioTime, secPerBeat, track.mixerChannelId);
        }
      } else if (clip.type === 'midi' && clip.notes) {
        const dest = this.mixerGraph.getChannelInput(track.mixerChannelId);
        const inst = track.instrument ?? project.patterns[0]?.channels[6]?.instrument;
        if (inst) {
          for (const n of clip.notes) {
            const absBeat = clip.startBeat + n.startBeat - clip.offsetBeats;
            if (absBeat >= fromBeat && absBeat < toBeat) {
              const offsetSec = (absBeat - fromBeat) * secPerBeat;
              this.synthEngine.triggerNote(
                this.ctx,
                dest,
                inst,
                track.id,
                n.pitch,
                n.velocity,
                audioTime + offsetSec,
                n.durationBeats * secPerBeat,
                project.masterPitch,
                n.pan ?? 0
              );
            }
          }
        }
      } else if (clip.type === 'audio' && clip.samplePath) {
        // Trigger audio clip if its start (or playhead resume) falls in this window
        if (clip.startBeat >= fromBeat && clip.startBeat < toBeat) {
          this.scheduleAudioClip(clip, track.mixerChannelId, audioTime + (clip.startBeat - fromBeat) * secPerBeat, secPerBeat);
        }
      }
    }
  }

  private schedulePatternSlice(
    project: ProjectData,
    pat: ProjectData['patterns'][number],
    clipStartBeat: number,
    fromBeat: number,
    toBeat: number,
    audioTime: number,
    secPerBeat: number,
    overrideMixerId?: string
  ): void {
    if (!this.ctx || !this.mixerGraph) return;
    const anyChanSolo = pat.channels.some((c) => c.solo);
    const stepBeats = 1 / pat.stepsPerBeat;
    const patTotalBeats = pat.stepCount * stepBeats;
    const swing = pat.swing ?? project.swing;

    // 1. Step sequencer cells
    const localFrom = fromBeat - clipStartBeat;
    const localTo = toBeat - clipStartBeat;
    const stepIndex = Math.floor((localFrom % patTotalBeats) / stepBeats);
    if (stepIndex >= 0 && stepIndex < pat.stepCount) {
      const stepBeatInClip = Math.floor(localFrom / patTotalBeats) * patTotalBeats + stepIndex * stepBeats;
      const isOdd = stepIndex % 2 === 1;
      const swingShiftSec = isOdd ? swing * stepBeats * 0.45 * secPerBeat : 0;

      if (stepBeatInClip >= localFrom - 0.001 && stepBeatInClip < localTo) {
        for (const ch of pat.channels) {
          if (ch.mute || (anyChanSolo && !ch.solo)) continue;
          const cell = ch.steps[stepIndex];
          if (!cell?.active) continue;
          if (cell.probability < 1 && Math.random() > cell.probability) continue;

          const dest = this.mixerGraph.getChannelInput(overrideMixerId ?? ch.mixerChannelId);
          const triggerAt = audioTime + swingShiftSec;
          const ratchets = cell.ratchet ?? 1;
          const ratchetGap = (stepBeats * secPerBeat) / ratchets;

          for (let r = 0; r < ratchets; r++) {
            this.synthEngine.triggerNote(
              this.ctx,
              dest,
              ch.instrument,
              ch.id,
              60 + ch.pitch + cell.pitchOffset + project.masterPitch,
              cell.velocity * ch.volume,
              triggerAt + r * ratchetGap,
              ratchetGap * 0.9,
              0,
              ch.pan
            );
          }
          if (cell.flam) {
            this.synthEngine.triggerNote(
              this.ctx,
              dest,
              ch.instrument,
              ch.id,
              60 + ch.pitch + cell.pitchOffset + project.masterPitch,
              cell.velocity * ch.volume * 0.65,
              triggerAt + 0.022,
              stepBeats * secPerBeat * 0.8,
              0,
              ch.pan
            );
          }
        }
      }
    }

    // 2. Piano roll notes inside the pattern
    for (const ch of pat.channels) {
      if (ch.mute || (anyChanSolo && !ch.solo)) continue;
      const notes = pat.notes[ch.id];
      if (!notes?.length) continue;
      const dest = this.mixerGraph.getChannelInput(overrideMixerId ?? ch.mixerChannelId);

      for (const n of notes) {
        const absBeat = clipStartBeat + n.startBeat;
        if (absBeat >= fromBeat && absBeat < toBeat) {
          const offsetSec = (absBeat - fromBeat) * secPerBeat;
          this.synthEngine.triggerNote(
            this.ctx,
            dest,
            ch.instrument,
            ch.id,
            n.pitch + ch.pitch + project.masterPitch,
            n.velocity * ch.volume,
            audioTime + offsetSec,
            n.durationBeats * secPerBeat,
            0,
            n.pan ?? ch.pan
          );
        }
      }
    }
  }

  private scheduleAudioClip(clip: PlaylistClip, mixerChannelId: string, startTime: number, secPerBeat: number): void {
    if (!this.ctx || !this.mixerGraph || !clip.samplePath) return;
    let buf = this.sampleDecoder.getCached(clip.samplePath);
    if (!buf) return;
    if (clip.reverse) {
      buf = this.sampleDecoder.createReversedBuffer(this.ctx, buf);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate = Math.pow(2, (clip.pitchSemitones ?? 0) / 12) * (clip.timeStretch ?? 1);
    src.playbackRate.setValueAtTime(Math.max(0.25, Math.min(4, rate)), startTime);

    const clipGain = this.ctx.createGain();
    const baseGain = clip.gain ?? 1.0;
    const durSec = clip.durationBeats * secPerBeat;
    const fadeInSec = Math.min(durSec * 0.45, (clip.fadeInBeats ?? 0) * secPerBeat);
    const fadeOutSec = Math.min(durSec * 0.45, (clip.fadeOutBeats ?? 0) * secPerBeat);

    if (fadeInSec > 0.005) {
      clipGain.gain.setValueAtTime(0.0001, startTime);
      clipGain.gain.linearRampToValueAtTime(baseGain, startTime + fadeInSec);
    } else {
      clipGain.gain.setValueAtTime(baseGain, startTime);
    }

    if (fadeOutSec > 0.005) {
      clipGain.gain.setValueAtTime(baseGain, startTime + Math.max(0, durSec - fadeOutSec));
      clipGain.gain.linearRampToValueAtTime(0.0001, startTime + durSec);
    }

    src.connect(clipGain);
    clipGain.connect(this.mixerGraph.getChannelInput(mixerChannelId));
    const offsetSec = (clip.offsetBeats ?? 0) * secPerBeat;
    src.start(startTime, Math.max(0, offsetSec), Math.max(0.02, durSec * rate));
    this.activeSources.push(src);
  }

  async startRecording(inputMonitoring: boolean): Promise<void> {
    if (!this.ctx) await this.init(this.sampleRate, this.bufferSize);
    if (!this.ctx) throw new Error('AudioContext unavailable');
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    const constraints: MediaStreamConstraints = {
      audio: {
        deviceId: this.inputDeviceId !== 'default' ? { exact: this.inputDeviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    };

    this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
    const source = this.ctx.createMediaStreamSource(this.mediaStream);
    this.recordedChunksL = [];
    this.isRecordingAudio = true;

    const proc = this.ctx.createScriptProcessor(2048, 1, 1);
    proc.onaudioprocess = (ev) => {
      if (!this.isRecordingAudio) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.recordedChunksL.push(new Float32Array(input));
    };

    this.monitorGain = this.ctx.createGain();
    this.monitorGain.gain.value = inputMonitoring ? 0.85 : 0;

    source.connect(proc);
    proc.connect(this.monitorGain);
    this.monitorGain.connect(this.ctx.destination);
    this.recordNode = proc;
  }

  async stopRecording(name = 'Vocal_Take'): Promise<{ filePath: string; durationSec: number } | null> {
    this.isRecordingAudio = false;
    if (this.recordNode) {
      try { this.recordNode.disconnect(); } catch {}
      this.recordNode = null;
    }
    if (this.monitorGain) {
      try { this.monitorGain.disconnect(); } catch {}
      this.monitorGain = null;
    }
    if (this.mediaStream) {
      for (const t of this.mediaStream.getTracks()) t.stop();
      this.mediaStream = null;
    }

    if (!this.ctx || !this.recordedChunksL.length) return null;
    const totalLen = this.recordedChunksL.reduce((acc, c) => acc + c.length, 0);
    const buf = this.ctx.createBuffer(1, totalLen, this.ctx.sampleRate);
    const out = buf.getChannelData(0);
    let offset = 0;
    for (const chunk of this.recordedChunksL) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    this.recordedChunksL = [];

    const wavBytes = encodeWav(buf, { bitDepth: 24, channels: 'mono' });
    if (window.sonoraAPI) {
      const filePath = await window.sonoraAPI.audio.saveRecording({ name, bytes: wavBytes });
      this.sampleDecoder.setCached(filePath, buf);
      return { filePath, durationSec: buf.duration };
    }
    return null;
  }
}

export const sonoraEngine = new AudioEngine();
