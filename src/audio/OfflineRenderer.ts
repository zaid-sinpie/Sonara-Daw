import type { ExportOptions, Pattern, ProjectData } from '@shared/types';
import { SampleDecoder } from './dsp/SampleDecoder';
import { SynthesisEngine } from './dsp/SynthesisEngine';
import { MixerGraph } from './dsp/MixerGraph';
import { collectAutomationValuesAtBeat } from './dsp/AutomationEngine';
import { encodeFlac, encodeMp3, encodeWav, normalizeAudioBuffer } from '@/utils/audioUtils';
import { exportMidiFile } from './dsp/MidiParser';

export interface RenderResultFile {
  name: string;
  bytes: ArrayBuffer;
  ext: string;
}

export class OfflineRenderer {
  constructor(private sampleDecoder: SampleDecoder) {}

  async renderPatternToWav(
    project: ProjectData,
    pattern: Pattern,
    sampleRate: 44100 | 48000 = 48000
  ): Promise<{ bytes: ArrayBuffer; durationSec: number }> {
    const dummyCtx = new OfflineAudioContext(2, 128, sampleRate);
    if (typeof window !== 'undefined' && window.sonoraAPI) {
      for (const ch of pattern.channels) {
        if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath) {
          const sp = ch.instrument.config.samplePath;
          if (!this.sampleDecoder.getCached(sp)) {
            try {
              const raw = await window.sonoraAPI.fs.readFileBytes(sp);
              await this.sampleDecoder.decodeFromArrayBuffer(dummyCtx, raw, sp);
            } catch {}
          }
        }
      }
    }

    const patBeats = Math.max(1, pattern.stepCount / pattern.stepsPerBeat);
    const virtualProject: ProjectData = {
      ...project,
      tracks: [
        {
          id: 'trk-pat-render',
          name: pattern.name,
          type: 'instrument',
          color: pattern.color,
          mixerChannelId: '',
          mute: false,
          solo: false,
          recordArm: false,
          inputMonitoring: false,
          height: 64,
        },
      ],
      clips: [
        {
          id: 'clip-pat-render',
          trackId: 'trk-pat-render',
          type: 'pattern',
          name: pattern.name,
          color: pattern.color,
          startBeat: 0,
          durationBeats: patBeats,
          offsetBeats: 0,
          patternId: pattern.id,
        },
      ],
    };

    const rendered = await this.renderToAudioBuffer(virtualProject, 0, patBeats, sampleRate);
    const normalized = normalizeAudioBuffer(rendered, 0.98);
    return {
      bytes: encodeWav(normalized, { bitDepth: 24, channels: 'stereo', dither: false }),
      durationSec: normalized.duration,
    };
  }

  async renderProject(
    project: ProjectData,
    options: ExportOptions,
    onProgress?: (pct: number, label: string) => void
  ): Promise<RenderResultFile[]> {
    // MIDI export path
    if (options.format === 'midi') {
      const allNotes = project.patterns.flatMap((p) => Object.values(p.notes).flat());
      for (const c of project.clips) {
        if (c.type === 'midi' && c.notes) {
          for (const n of c.notes) {
            allNotes.push({ ...n, startBeat: c.startBeat + n.startBeat });
          }
        }
      }
      onProgress?.(100, 'Exported MIDI');
      return [{ name: project.name, bytes: exportMidiFile(allNotes, project.bpm), ext: 'mid' }];
    }

    // Ensure all referenced audio files are cached
    onProgress?.(5, 'Loading project audio assets...');
    const samplePaths = new Set<string>();
    for (const c of project.clips) if (c.samplePath) samplePaths.add(c.samplePath);
    for (const p of project.patterns) {
      for (const ch of p.channels) {
        if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath) {
          samplePaths.add(ch.instrument.config.samplePath);
        }
      }
    }
    if (window.sonoraAPI) {
      const dummyCtx = new OfflineAudioContext(2, 128, options.sampleRate);
      for (const sp of samplePaths) {
        if (!this.sampleDecoder.getCached(sp)) {
          try {
            const raw = await window.sonoraAPI.fs.readFileBytes(sp);
            await this.sampleDecoder.decodeFromArrayBuffer(dummyCtx, raw, sp);
          } catch {}
        }
      }
    }

    const startBeat = options.scope === 'selection' ? project.loopStartBeat : 0;
    let endBeat = options.scope === 'selection' ? project.loopEndBeat : 0;
    if (endBeat <= startBeat) {
      endBeat = Math.max(
        16,
        ...project.clips.map((c) => c.startBeat + c.durationBeats)
      );
    }

    if (options.scope === 'stems') {
      const files: RenderResultFile[] = [];
      const tracks = project.tracks;
      for (let i = 0; i < tracks.length; i++) {
        const trk = tracks[i];
        onProgress?.(10 + Math.round((i / Math.max(1, tracks.length)) * 85), `Rendering stem: ${trk.name}`);
        const isolated: ProjectData = {
          ...project,
          tracks: project.tracks.map((t) => ({ ...t, solo: t.id === trk.id, mute: false })),
        };
        const buf = await this.renderToAudioBuffer(isolated, startBeat, endBeat, options.sampleRate);
        files.push({
          name: `${project.name}_Stem_${trk.name.replace(/[^\w\-]+/g, '_')}`,
          bytes: this.encodeBuffer(buf, options),
          ext: options.format,
        });
      }
      onProgress?.(100, 'All stems rendered');
      return files;
    }

    if (options.scope === 'mixer') {
      const files: RenderResultFile[] = [];
      const activeChannels = project.mixerChannels.filter((c) => !c.isMaster);
      for (let i = 0; i < activeChannels.length; i++) {
        const mc = activeChannels[i];
        onProgress?.(10 + Math.round((i / Math.max(1, activeChannels.length)) * 85), `Rendering mixer channel: ${mc.name}`);
        const isolated: ProjectData = {
          ...project,
          mixerChannels: project.mixerChannels.map((c) =>
            c.isMaster ? c : { ...c, solo: c.id === mc.id, mute: false }
          ),
        };
        const buf = await this.renderToAudioBuffer(isolated, startBeat, endBeat, options.sampleRate);
        files.push({
          name: `${project.name}_Mix_${mc.name.replace(/[^\w\-]+/g, '_')}`,
          bytes: this.encodeBuffer(buf, options),
          ext: options.format,
        });
      }
      onProgress?.(100, 'All mixer channels rendered');
      return files;
    }

    onProgress?.(35, 'Rendering audio graph offline...');
    const rendered = await this.renderToAudioBuffer(project, startBeat, endBeat, options.sampleRate);
    onProgress?.(85, `Encoding ${options.format.toUpperCase()}...`);
    const bytes = this.encodeBuffer(rendered, options);
    onProgress?.(100, 'Export complete');
    return [{ name: project.name, bytes, ext: options.format }];
  }

  private encodeBuffer(buffer: AudioBuffer, options: ExportOptions): ArrayBuffer {
    const processed = options.normalize ? normalizeAudioBuffer(buffer, 0.98) : buffer;
    if (options.format === 'mp3') {
      return encodeMp3(processed, { bitrate: options.mp3Bitrate, channels: options.channels });
    }
    if (options.format === 'flac') {
      return encodeFlac(processed, options.channels);
    }
    return encodeWav(processed, {
      bitDepth: options.bitDepth,
      channels: options.channels,
      dither: options.dither,
    });
  }

  async renderToAudioBuffer(
    project: ProjectData,
    startBeat: number,
    endBeat: number,
    sampleRate: 44100 | 48000
  ): Promise<AudioBuffer> {
    const secPerBeat = 60 / Math.max(20, project.bpm);
    const totalBeats = Math.max(1, endBeat - startBeat);
    const tailSec = 2.0; // Allow reverb/delay tails to ring out cleanly
    const totalSeconds = totalBeats * secPerBeat + tailSec;
    const totalFrames = Math.ceil(totalSeconds * sampleRate);

    const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);
    const mixer = new MixerGraph(offlineCtx, false);
    mixer.rebuild(project.mixerChannels, offlineCtx.destination);
    const synth = new SynthesisEngine(this.sampleDecoder);

    // Schedule automation across 16th-note increments
    for (let b = startBeat; b <= endBeat; b += 0.25) {
      const t = (b - startBeat) * secPerBeat;
      const updates = collectAutomationValuesAtBeat(project.clips, b);
      for (const u of updates) {
        if (u.target.kind === 'mixer-volume') {
          mixer.updateChannelGainPan(u.target.targetId, u.value, 0, false);
          // Apply scheduled param directly
          const chNode = (mixer as any).channels.get(u.target.targetId);
          chNode?.fader.gain.setValueAtTime(u.value, t);
        } else if (u.target.kind === 'mixer-pan') {
          const chNode = (mixer as any).channels.get(u.target.targetId);
          chNode?.panner.pan.setValueAtTime(Math.max(-1, Math.min(1, u.value)), t);
        }
      }
    }

    const anyTrackSolo = project.tracks.some((t) => t.solo);

    for (const clip of project.clips) {
      const track = project.tracks.find((t) => t.id === clip.trackId);
      if (!track) continue;
      if (track.mute || (anyTrackSolo && !track.solo)) continue;

      const clipEnd = clip.startBeat + clip.durationBeats;
      if (clipEnd <= startBeat || clip.startBeat >= endBeat) continue;

      if (clip.type === 'pattern' && clip.patternId) {
        const pat = project.patterns.find((p) => p.id === clip.patternId);
        if (!pat) continue;
        const anyChanSolo = pat.channels.some((c) => c.solo);
        const stepBeats = 1 / pat.stepsPerBeat;
        const patBeats = pat.stepCount * stepBeats;
        const swing = pat.swing ?? project.swing;

        for (let b = 0; b < clip.durationBeats; b += stepBeats) {
          const stepIdx = Math.floor((b % patBeats) / stepBeats);
          const absBeat = clip.startBeat + b;
          if (absBeat < startBeat || absBeat >= endBeat) continue;
          const isOdd = stepIdx % 2 === 1;
          const swingSec = isOdd ? swing * stepBeats * 0.45 * secPerBeat : 0;
          const startTime = (absBeat - startBeat) * secPerBeat + swingSec;

          for (const ch of pat.channels) {
            if (ch.mute || (anyChanSolo && !ch.solo)) continue;
            const cell = ch.steps[stepIdx];
            if (!cell?.active) continue;
            const dest = mixer.getChannelInput(track.mixerChannelId || ch.mixerChannelId);
            const ratchets = cell.ratchet ?? 1;
            const rGap = (stepBeats * secPerBeat) / ratchets;
            for (let r = 0; r < ratchets; r++) {
              synth.triggerNote(
                offlineCtx,
                dest,
                ch.instrument,
                ch.id,
                60 + ch.pitch + cell.pitchOffset + project.masterPitch,
                cell.velocity * ch.volume,
                startTime + r * rGap,
                rGap * 0.9,
                0,
                ch.pan
              );
            }
          }
        }

        // Piano roll notes in pattern
        for (const ch of pat.channels) {
          if (ch.mute || (anyChanSolo && !ch.solo)) continue;
          const notes = pat.notes[ch.id] ?? [];
          const dest = mixer.getChannelInput(track.mixerChannelId || ch.mixerChannelId);
          for (const n of notes) {
            const absBeat = clip.startBeat + n.startBeat;
            if (absBeat < startBeat || absBeat >= endBeat) continue;
            synth.triggerNote(
              offlineCtx,
              dest,
              ch.instrument,
              ch.id,
              n.pitch + ch.pitch + project.masterPitch,
              n.velocity * ch.volume,
              (absBeat - startBeat) * secPerBeat,
              n.durationBeats * secPerBeat,
              0,
              n.pan ?? ch.pan
            );
          }
        }
      } else if (clip.type === 'midi' && clip.notes) {
        const dest = mixer.getChannelInput(track.mixerChannelId);
        const inst = track.instrument ?? project.patterns[0]?.channels[6]?.instrument;
        if (!inst) continue;
        for (const n of clip.notes) {
          const absBeat = clip.startBeat + n.startBeat - clip.offsetBeats;
          if (absBeat < startBeat || absBeat >= endBeat) continue;
          synth.triggerNote(
            offlineCtx,
            dest,
            inst,
            track.id,
            n.pitch + project.masterPitch,
            n.velocity,
            (absBeat - startBeat) * secPerBeat,
            n.durationBeats * secPerBeat,
            0,
            n.pan ?? 0
          );
        }
      } else if (clip.type === 'audio' && clip.samplePath) {
        let buf = this.sampleDecoder.getCached(clip.samplePath);
        if (!buf) continue;
        if (clip.reverse) buf = this.sampleDecoder.createReversedBuffer(offlineCtx, buf);
        const src = offlineCtx.createBufferSource();
        src.buffer = buf;
        const rate = Math.pow(2, (clip.pitchSemitones ?? 0) / 12) * (clip.timeStretch ?? 1);
        src.playbackRate.setValueAtTime(rate, 0);

        const g = offlineCtx.createGain();
        const baseGain = clip.gain ?? 1;
        const startT = Math.max(0, (clip.startBeat - startBeat) * secPerBeat);
        const durSec = clip.durationBeats * secPerBeat;
        const fadeInSec = Math.min(durSec * 0.45, (clip.fadeInBeats ?? 0) * secPerBeat);
        const fadeOutSec = Math.min(durSec * 0.45, (clip.fadeOutBeats ?? 0) * secPerBeat);
        if (fadeInSec > 0.005) {
          g.gain.setValueAtTime(0.0001, startT);
          g.gain.linearRampToValueAtTime(baseGain, startT + fadeInSec);
        } else {
          g.gain.setValueAtTime(baseGain, startT);
        }
        if (fadeOutSec > 0.005) {
          g.gain.setValueAtTime(baseGain, startT + Math.max(0, durSec - fadeOutSec));
          g.gain.linearRampToValueAtTime(0.0001, startT + durSec);
        }
        src.connect(g);
        g.connect(mixer.getChannelInput(track.mixerChannelId));
        src.start(startT, (clip.offsetBeats ?? 0) * secPerBeat, Math.max(0.02, durSec * rate));
      }
    }

    const rendered = await offlineCtx.startRendering();
    mixer.dispose();
    return rendered;
  }
}
