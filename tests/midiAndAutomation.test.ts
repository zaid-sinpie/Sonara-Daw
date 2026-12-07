import { describe, expect, it } from 'vitest';
import { exportMidiFile, parseMidiFile } from '../src/audio/dsp/MidiParser';
import { evaluateAutomationPoints, collectAutomationValuesAtBeat } from '../src/audio/dsp/AutomationEngine';
import type { MidiNote, PlaylistClip } from '../shared/types';

describe('MIDI Parser & Automation Engine', () => {
  it('round-trips Standard MIDI File export and import accurately', () => {
    const notes: MidiNote[] = [
      { id: '1', pitch: 60, startBeat: 0, durationBeats: 1, velocity: 110 },
      { id: '2', pitch: 63, startBeat: 1.5, durationBeats: 0.5, velocity: 95 },
      { id: '3', pitch: 67, startBeat: 2, durationBeats: 2, velocity: 120 },
    ];
    const bytes = exportMidiFile(notes, 134);
    const parsed = parseMidiFile(bytes);

    expect(parsed.bpm).toBeCloseTo(134, 1);
    expect(parsed.tracks.length).toBe(1);
    expect(parsed.tracks[0].notes.length).toBe(3);
    expect(parsed.tracks[0].notes[0].pitch).toBe(60);
    expect(parsed.tracks[0].notes[1].startBeat).toBeCloseTo(1.5, 2);
    expect(parsed.tracks[0].notes[2].velocity).toBe(120);
  });

  it('evaluates linear, step, and bezier automation curves', () => {
    const points = [
      { id: 'a', beat: 0, value: 0, curve: 'linear' as const },
      { id: 'b', beat: 2, value: 1, curve: 'step' as const },
      { id: 'c', beat: 4, value: 0.25, curve: 'bezier' as const, tension: 0.5 },
    ];
    expect(evaluateAutomationPoints(points, 1)).toBeCloseTo(0.5, 4);
    expect(evaluateAutomationPoints(points, 3)).toBeCloseTo(1, 4); // step holds 1 until beat 4

    const clip: PlaylistClip = {
      id: 'auto-1',
      trackId: 't1',
      type: 'automation',
      name: 'Vol',
      color: '#22d3ee',
      startBeat: 4,
      durationBeats: 4,
      offsetBeats: 0,
      automationTarget: { kind: 'mixer-volume', targetId: 'master', paramName: 'Master', min: 0, max: 2 },
      automationPoints: [{ id: 'p1', beat: 0, value: 0.5, curve: 'linear' }],
    };
    const vals = collectAutomationValuesAtBeat([clip], 5);
    expect(vals.length).toBe(1);
    expect(vals[0].value).toBeCloseTo(1.0, 4);
  });
});
