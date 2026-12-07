import type { MidiNote, ProjectData, ScaleType } from '@shared/types';
import { NOTE_NAMES, SCALE_INTERVALS } from '@/utils/musicTheory';

export interface AiGenerationResult {
  notes: MidiNote[];
  description: string;
  suggestedBpm?: number;
  suggestedScale?: { root: number; scale: ScaleType };
}

export interface MixAnalysisReport {
  detectedKey: string;
  estimatedBpm: number;
  suggestions: string[];
}

/**
 * Optional, offline deterministic AI Music Assistant module.
 * Operates completely independently from the core AudioWorklet engine and
 * requires zero external paid API keys.
 */
export class AiMusicAssistant {
  generateMelodyFromPrompt(prompt: string, rootMidi = 60, bars = 2): AiGenerationResult {
    const lower = prompt.toLowerCase();
    let scale: ScaleType = 'Minor';
    let rhythmStep = 0.5;
    let octaveShift = 0;

    if (lower.includes('phonk') || lower.includes('memphis') || lower.includes('drift')) {
      scale = 'Phrygian';
      rhythmStep = 0.5;
    } else if (lower.includes('happy') || lower.includes('edm') || lower.includes('house')) {
      scale = 'Major';
      rhythmStep = 0.25;
    } else if (lower.includes('dark') || lower.includes('cinematic') || lower.includes('harmonic')) {
      scale = 'Harmonic Minor';
      rhythmStep = 1.0;
    } else if (lower.includes('lofi') || lower.includes('chill')) {
      scale = 'Pentatonic Minor';
      rhythmStep = 0.75;
    }

    if (lower.includes('bass') || lower.includes('808')) {
      octaveShift = -24;
    }

    const intervals = SCALE_INTERVALS[scale];
    const totalBeats = bars * 4;
    const notes: MidiNote[] = [];

    // Phonk / dark motif uses characteristic semitone tension (0, 1, 3, 7, 8)
    const motif =
      scale === 'Phrygian'
        ? [0, 1, 3, 4, 0, 1, 5, 4]
        : [0, 2, 4, 2, 5, 4, 3, 1];

    let idx = 0;
    for (let b = 0; b < totalBeats; b += rhythmStep) {
      if (lower.includes('sparse') && idx % 3 === 2) {
        idx++;
        continue;
      }
      const degree = motif[idx % motif.length] % intervals.length;
      const pitch = rootMidi + octaveShift + intervals[degree] + (idx % 8 === 7 ? 12 : 0);
      notes.push({
        id: `ai-n-${Date.now()}-${idx}`,
        pitch: Math.max(24, Math.min(96, pitch)),
        startBeat: b,
        durationBeats: rhythmStep * 0.85,
        velocity: 96 + ((idx * 13) % 26),
      });
      idx++;
    }

    return {
      notes,
      description: `Generated ${notes.length} notes in ${NOTE_NAMES[rootMidi % 12]} ${scale} (${bars} bars)`,
      suggestedScale: { root: rootMidi % 12, scale },
    };
  }

  generateChordProgression(rootMidi = 48, scale: ScaleType = 'Minor'): MidiNote[] {
    const intervals = SCALE_INTERVALS[scale];
    const progressionDegrees = [0, 5, 3, 4]; // i - VI - iv - v
    const notes: MidiNote[] = [];

    progressionDegrees.forEach((deg, barIdx) => {
      const chordStart = barIdx * 4;
      for (const offset of [0, 2, 4]) {
        const scIdx = (deg + offset) % intervals.length;
        const oct = Math.floor((deg + offset) / intervals.length) * 12;
        notes.push({
          id: `ai-ch-${barIdx}-${offset}`,
          pitch: rootMidi + intervals[scIdx] + oct,
          startBeat: chordStart,
          durationBeats: 3.8,
          velocity: 88,
        });
      }
    });
    return notes;
  }

  detectBpmFromBuffer(buffer: AudioBuffer): number {
    const data = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const hop = Math.floor(sr * 0.01); // 100 Hz envelope
    const env: number[] = [];
    for (let i = 0; i < data.length; i += hop) {
      let e = 0;
      const end = Math.min(data.length, i + hop);
      for (let j = i; j < end; j++) e += Math.abs(data[j]);
      env.push(e / Math.max(1, end - i));
    }
    let bestBpm = 120;
    let bestScore = -1;
    for (let bpm = 70; bpm <= 170; bpm++) {
      const lag = Math.round((60 / bpm) * 100);
      if (lag >= env.length) continue;
      let score = 0;
      for (let i = 0; i < env.length - lag; i++) {
        score += env[i] * env[i + lag];
      }
      if (score > bestScore) {
        bestScore = score;
        bestBpm = bpm;
      }
    }
    return bestBpm;
  }

  analyzeProjectMix(project: ProjectData): MixAnalysisReport {
    const allNotes = project.patterns.flatMap((p) => Object.values(p.notes).flat());
    const pitchHistogram = new Array(12).fill(0);
    for (const n of allNotes) {
      pitchHistogram[((n.pitch % 12) + 12) % 12]++;
    }
    let topRoot = 0;
    for (let i = 1; i < 12; i++) {
      if (pitchHistogram[i] > pitchHistogram[topRoot]) topRoot = i;
    }

    const suggestions: string[] = [];
    const master = project.mixerChannels.find((c) => c.isMaster);
    if (master && !master.effects.some((e) => e.type === 'limiter' && !e.bypassed)) {
      suggestions.push('Add an active Limiter on the Master channel to prevent inter-sample clipping.');
    }
    const bassCh = project.mixerChannels.find((c) => c.name.toLowerCase().includes('808') || c.name.toLowerCase().includes('bass'));
    if (bassCh && !bassCh.effects.some((e) => e.type === 'soft-clipper' || e.type === 'saturation')) {
      suggestions.push('Consider adding Soft Clipper or Saturation to the 808/Bass bus so sub frequencies translate on small speakers.');
    }
    if (project.mixerChannels.every((c) => c.sends.every((s) => s.amount === 0))) {
      suggestions.push('Send melodic tracks to Send A (Reverb) or Send B (Delay) for cohesive spatial depth.');
    }
    if (!suggestions.length) {
      suggestions.push('Mix gain staging and bus routing look balanced. Check stereo width on master visualizations.');
    }

    return {
      detectedKey: `${NOTE_NAMES[topRoot]} Minor`,
      estimatedBpm: project.bpm,
      suggestions,
    };
  }
}

export const aiAssistant = new AiMusicAssistant();
