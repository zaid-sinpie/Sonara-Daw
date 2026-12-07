import type { ScaleType } from '@shared/types';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Major: [0, 2, 4, 5, 7, 9, 11],
  'Harmonic Minor': [0, 2, 3, 5, 7, 8, 11],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  'Pentatonic Minor': [0, 3, 5, 7, 10],
  'Pentatonic Major': [0, 2, 4, 7, 9],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export const CHORD_PRESETS: Record<string, number[]> = {
  'Minor Triad': [0, 3, 7],
  'Major Triad': [0, 4, 7],
  'Minor 7th': [0, 3, 7, 10],
  'Major 7th': [0, 4, 7, 11],
  'Dominant 7th': [0, 4, 7, 10],
  'Sus2': [0, 2, 7],
  'Sus4': [0, 5, 7],
  'Diminished': [0, 3, 6],
  'Power (5th)': [0, 7],
  'Minor 9th': [0, 3, 7, 10, 14],
};

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${note}${octave}`;
}

export function isNoteInScale(midi: number, rootNote: number, scale: ScaleType): boolean {
  const intervals = SCALE_INTERVALS[scale];
  const semitone = (((midi - rootNote) % 12) + 12) % 12;
  return intervals.includes(semitone);
}

export function quantizeBeat(beat: number, gridSizeBeats: number, strength = 1.0): number {
  if (gridSizeBeats <= 0) return beat;
  const snapped = Math.round(beat / gridSizeBeats) * gridSizeBeats;
  return beat + (snapped - beat) * strength;
}

export function beatsToSeconds(beats: number, bpm: number): number {
  return (beats * 60) / Math.max(20, bpm);
}

export function secondsToBeats(seconds: number, bpm: number): number {
  return (seconds * Math.max(20, bpm)) / 60;
}

export function formatBarBeatTick(beat: number, numerator = 4): string {
  const safeBeat = Math.max(0, beat);
  const bar = Math.floor(safeBeat / numerator) + 1;
  const beatInBar = Math.floor(safeBeat % numerator) + 1;
  const tick = Math.floor((safeBeat - Math.floor(safeBeat)) * 96);
  return `${String(bar).padStart(3, '0')}:${beatInBar}:${String(tick).padStart(2, '0')}`;
}
