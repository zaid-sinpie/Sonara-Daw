import { describe, expect, it } from 'vitest';
import { aiAssistant } from '../src/audio/dsp/AiAssistant';
import { useDawStore } from '../src/store/useDawStore';
import { createStarterTemplate } from '../shared/presets';

describe('AI Assistant & DAW Store State Operations', () => {
  it('generates phonk MIDI melodies and analyzes project mix offline', () => {
    const res = aiAssistant.generateMelodyFromPrompt('dark drift phonk cowbell', 60, 2);
    expect(res.notes.length).toBeGreaterThan(4);
    const proj = createStarterTemplate('drift-phonk');
    const report = aiAssistant.analyzeProjectMix(proj);
    expect(report.estimatedBpm).toBe(132);
    expect(report.suggestions.length).toBeGreaterThan(0);
  });

  it('supports undo/redo, clip splitting, step toggling, and mixer effects in store', () => {
    const store = useDawStore.getState();
    store.newFromTemplate('drift-phonk');

    const initialClips = useDawStore.getState().project.clips.length;
    const firstClip = useDawStore.getState().project.clips[0];
    store.setSelectedClips([firstClip.id]);
    store.seekBeat(firstClip.startBeat + firstClip.durationBeats / 2);
    store.splitClipAtPlayhead();
    expect(useDawStore.getState().project.clips.length).toBe(initialClips + 1);

    store.undo();
    expect(useDawStore.getState().project.clips.length).toBe(initialClips);

    store.redo();
    expect(useDawStore.getState().project.clips.length).toBe(initialClips + 1);

    store.addEffectToMixer('ch-1', 'parametric-eq');
    const ch1 = useDawStore.getState().project.mixerChannels.find((c) => c.id === 'ch-1')!;
    expect(ch1.effects.some((fx) => fx.type === 'parametric-eq')).toBe(true);

    // Channel rack delete channel & delete pattern
    const patChannelsBefore = useDawStore.getState().project.patterns[0].channels.length;
    const chanToDelete = useDawStore.getState().project.patterns[0].channels[0].id;
    store.deleteSequencerChannel(chanToDelete);
    expect(useDawStore.getState().project.patterns[0].channels.length).toBe(patChannelsBefore - 1);

    store.createPattern('Extra Pat');
    expect(useDawStore.getState().project.patterns.length).toBe(2);
    store.deleteActivePattern();
    expect(useDawStore.getState().project.patterns.length).toBe(1);
  });
});
