import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBlankProject, createStarterTemplate, STARTER_TEMPLATE_LIST } from '../shared/presets';
import { EFFECT_DEFINITIONS, createEffectInstance } from '../shared/effectDefinitions';
import { ensureStarterSampleLibrary } from '../electron/main/sampleGenerator';
import { SonoraDatabase } from '../electron/main/database';

describe('Starter Templates, 24 Effects, Sample Generator, and SQLite DB', () => {
  it('provides all 24 distinct built-in effects with valid default params', () => {
    expect(EFFECT_DEFINITIONS.length).toBe(24);
    const types = new Set(EFFECT_DEFINITIONS.map((d) => d.type));
    expect(types.size).toBe(24);
    for (const d of EFFECT_DEFINITIONS) {
      const fx = createEffectInstance(d.type, `test-${d.type}`);
      expect(fx.params).toBeDefined();
      expect(Object.keys(fx.params).length).toBeGreaterThan(0);
    }
  });

  it('builds a clean blank initial project and all 6 starter example templates', () => {
    const blank = createBlankProject();
    expect(blank.name).toBe('Untitled Project');
    expect(blank.clips.length).toBe(0);
    expect(blank.patterns[0].channels.every((ch) => ch.steps.every((s) => !s.active))).toBe(true);

    expect(STARTER_TEMPLATE_LIST.length).toBeGreaterThanOrEqual(5);
    for (const tpl of STARTER_TEMPLATE_LIST) {
      const proj = createStarterTemplate(tpl.id);
      expect(proj.tracks.length).toBeGreaterThan(0);
      expect(proj.patterns.length).toBeGreaterThan(0);
      expect(proj.mixerChannels.some((c) => c.isMaster)).toBe(true);
    }
  });

  it('generates starter sample library WAV files across all 10 categories and indexes them in SQLite', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sonora-test-'));
    try {
      const sampleDir = path.join(tmpDir, 'samples');
      const generated = ensureStarterSampleLibrary(sampleDir);
      expect(generated.length).toBeGreaterThanOrEqual(20);
      const cats = new Set(generated.map((g) => g.category));
      for (const expectedCat of ['Kicks', 'Snares', 'Claps', 'Hi-hats', '808s', 'Cowbells', 'Percussion', 'Vocals', 'FX', 'Atmospheres']) {
        expect(cats.has(expectedCat)).toBe(true);
      }
      // Verify WAV header on first generated sample
      const buf = fs.readFileSync(generated[0].path);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');

      const db = new SonoraDatabase(tmpDir);
      await db.init();
      for (const s of generated) db.upsertSample(s);
      expect(db.getSamples().length).toBe(generated.length);

      db.savePreset('effect', 'reverb', 'Dark Hall', { mix: 0.4, params: { decay: 4.5 } });
      expect(db.getPresets('effect', 'reverb').length).toBe(1);

      db.upsertRecentProject({ id: 'p1', name: 'Test Song', path: 'C:\\song.sonora', bpm: 132 });
      expect(db.getRecentProjects().length).toBe(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
