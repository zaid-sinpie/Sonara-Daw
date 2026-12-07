import { describe, expect, it } from 'vitest';
import {
  formatBarBeatTick,
  isNoteInScale,
  midiToFreq,
  midiToNoteName,
  quantizeBeat,
} from '../src/utils/musicTheory';

describe('Music Theory Utilities', () => {
  it('converts MIDI note numbers to accurate frequencies and names', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 4);
    expect(midiToFreq(57)).toBeCloseTo(220, 4);
    expect(midiToNoteName(60)).toBe('C4');
    expect(midiToNoteName(61)).toBe('C#4');
  });

  it('validates scale membership for Minor, Phrygian, Harmonic Minor, and Pentatonic', () => {
    expect(isNoteInScale(60, 0, 'Minor')).toBe(true); // C
    expect(isNoteInScale(63, 0, 'Minor')).toBe(true); // Eb
    expect(isNoteInScale(64, 0, 'Minor')).toBe(false); // E natural
    expect(isNoteInScale(61, 0, 'Phrygian')).toBe(true); // Db
    expect(isNoteInScale(71, 0, 'Harmonic Minor')).toBe(true); // B
    expect(isNoteInScale(62, 0, 'Pentatonic Minor')).toBe(false); // D
  });

  it('quantizes beats and formats bar:beat:tick strings', () => {
    expect(quantizeBeat(1.13, 0.25, 1)).toBeCloseTo(1.25, 5);
    expect(quantizeBeat(1.13, 0.25, 0.5)).toBeCloseTo(1.19, 5);
    expect(formatBarBeatTick(0, 4)).toBe('001:1:00');
    expect(formatBarBeatTick(4.5, 4)).toBe('002:1:48');
  });
});
