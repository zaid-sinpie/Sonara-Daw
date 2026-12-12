import { ipcMain, dialog, BrowserWindow, app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { SonoraDatabase } from './database';
import type { VstHostBridge } from './vstHostBridge';
import { ensureStarterSampleLibrary } from './sampleGenerator';

export function registerIpcHandlers(
  getWindow: () => BrowserWindow | null,
  db: SonoraDatabase,
  vstBridge: VstHostBridge,
  starterSamplesDir: string
): void {
  // Starter sample library + DB indexing
  ipcMain.handle('samples:getLibrary', async () => {
    const seeded = db.getSetting<boolean>('starterSamplesSeeded', false);
    if (!seeded) {
      const generated = ensureStarterSampleLibrary(starterSamplesDir);
      for (const s of generated) {
        db.upsertSample(s);
      }
      db.setSetting('starterSamplesSeeded', true);
    }
    return db.getSamples();
  });

  ipcMain.handle('samples:toggleFavorite', async (_e, samplePath: string) => {
    return db.toggleSampleFavorite(samplePath);
  });

  ipcMain.handle('samples:remove', async (_e, samplePath: string) => {
    db.removeSample(samplePath);
    return db.getSamples();
  });

  ipcMain.handle('samples:importDialog', async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: 'Import Audio or MIDI Files',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Audio & MIDI', extensions: ['wav', 'mp3', 'flac', 'ogg', 'aiff', 'aif', 'mid', 'midi'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (res.canceled) return [];
    const imported: any[] = [];
    for (const filePath of res.filePaths) {
      const ext = path.extname(filePath).toLowerCase();
      if (ext !== '.mid' && ext !== '.midi') {
        const name = path.basename(filePath);
        db.upsertSample({
          id: `user-${Date.now()}-${name}`,
          name,
          path: filePath,
          category: 'Imported',
          durationSec: 0,
          sampleRate: 44100,
          channels: 2,
        });
      }
      imported.push(filePath);
    }
    return imported;
  });

  ipcMain.handle('samples:browseFolder', async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: 'Select Sample Directory',
      properties: ['openDirectory'],
    });
    if (res.canceled || !res.filePaths.length) return null;
    const folder = res.filePaths[0];
    const audioExts = new Set(['.wav', '.mp3', '.flac', '.ogg', '.aiff', '.aif']);
    const files: Array<{ name: string; path: string; category: string }> = [];

    const scan = (dir: string, depth = 0) => {
      if (depth > 3) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scan(full, depth + 1);
        } else if (audioExts.has(path.extname(entry.name).toLowerCase())) {
          const cat = path.basename(dir);
          files.push({ name: entry.name, path: full, category: cat });
          db.upsertSample({
            id: `dir-${Buffer.from(full).toString('base64url').slice(0, 14)}`,
            name: entry.name,
            path: full,
            category: cat,
            durationSec: 0,
            sampleRate: 44100,
            channels: 2,
          });
        }
      }
    };
    scan(folder);
    return { folder, count: files.length, samples: db.getSamples() };
  });

  ipcMain.handle('fs:readFileBytes', async (_e, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }
    const buf = fs.readFileSync(filePath);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  });

  ipcMain.handle('fs:fileExists', async (_e, filePath: string) => {
    return Boolean(filePath && fs.existsSync(filePath));
  });

  ipcMain.handle('fs:locateMissingSample', async (_e, missingName: string) => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: `Locate Missing Sample: ${missingName}`,
      properties: ['openFile'],
      filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'flac', 'ogg', 'aiff', 'aif'] }],
    });
    if (res.canceled || !res.filePaths.length) return null;
    return res.filePaths[0];
  });

  // Project save / open / consolidate / recovery
  ipcMain.handle('project:saveDialog', async (_e, defaultName: string) => {
    const win = getWindow();
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save SONORA Project',
      defaultPath: `${defaultName}.sonora`,
      filters: [{ name: 'SONORA Project', extensions: ['sonora', 'json'] }],
    });
    return res.canceled ? null : res.filePath;
  });

  ipcMain.handle('project:openDialog', async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: 'Open SONORA Project',
      properties: ['openFile'],
      filters: [{ name: 'SONORA Project', extensions: ['sonora', 'json'] }],
    });
    if (res.canceled || !res.filePaths.length) return null;
    const filePath = res.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf-8');
    return { filePath, content };
  });

  ipcMain.handle('project:writeFile', async (_e, payload: { filePath: string; content: string; id: string; name: string; bpm: number }) => {
    const dir = path.dirname(payload.filePath);
    fs.mkdirSync(dir, { recursive: true });
    // Atomic backup before overwrite
    if (fs.existsSync(payload.filePath)) {
      const backupDir = path.join(dir, '.sonora-backups');
      fs.mkdirSync(backupDir, { recursive: true });
      const backupFile = path.join(backupDir, `${path.basename(payload.filePath)}.${Date.now()}.bak`);
      fs.copyFileSync(payload.filePath, backupFile);
    }
    fs.writeFileSync(payload.filePath, payload.content, 'utf-8');
    db.upsertRecentProject({ id: payload.id, name: payload.name, path: payload.filePath, bpm: payload.bpm });
    db.clearRecovery();
    return true;
  });

  ipcMain.handle('project:readFile', async (_e, filePath: string) => {
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, 'utf-8');
  });

  ipcMain.handle('project:consolidate', async (_e, payload: { projectName: string; samplePaths: string[]; projectJson: string }) => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose Folder for Consolidated Project Bundle',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || !res.filePaths.length) return null;
    const targetDir = path.join(res.filePaths[0], payload.projectName.replace(/[^\w\- ]+/g, '_'));
    const audioDir = path.join(targetDir, 'Audio');
    fs.mkdirSync(audioDir, { recursive: true });

    const remapped: Record<string, string> = {};
    for (const src of payload.samplePaths) {
      if (src && fs.existsSync(src)) {
        const dest = path.join(audioDir, path.basename(src));
        fs.copyFileSync(src, dest);
        remapped[src] = dest;
      }
    }

    let updatedJson = payload.projectJson;
    for (const [oldPath, newPath] of Object.entries(remapped)) {
      updatedJson = updatedJson.split(JSON.stringify(oldPath)).join(JSON.stringify(newPath));
    }
    const projectFile = path.join(targetDir, `${payload.projectName}.sonora`);
    fs.writeFileSync(projectFile, updatedJson, 'utf-8');
    return { targetDir, projectFile, copiedCount: Object.keys(remapped).length };
  });

  ipcMain.handle('project:getRecent', async () => db.getRecentProjects());
  ipcMain.handle('project:saveRecovery', async (_e, json: string) => {
    db.saveRecovery(json);
    return true;
  });
  ipcMain.handle('project:getRecovery', async () => db.getRecovery());
  ipcMain.handle('project:clearRecovery', async () => {
    db.clearRecovery();
    return true;
  });

  // Presets & settings
  ipcMain.handle('presets:save', async (_e, payload: { kind: string; targetType: string; name: string; data: unknown }) => {
    return db.savePreset(payload.kind, payload.targetType, payload.name, payload.data);
  });
  ipcMain.handle('presets:list', async (_e, payload?: { kind?: string; targetType?: string }) => {
    return db.getPresets(payload?.kind, payload?.targetType);
  });
  ipcMain.handle('settings:get', async (_e, key: string, fallback: unknown) => db.getSetting(key, fallback));
  ipcMain.handle('settings:set', async (_e, key: string, value: unknown) => {
    db.setSetting(key, value);
    return true;
  });

  // Recordings & exports
  ipcMain.handle('audio:saveRecording', async (_e, payload: { name: string; bytes: ArrayBuffer }) => {
    const recDir = path.join(app.getPath('userData'), 'recordings');
    fs.mkdirSync(recDir, { recursive: true });
    const filePath = path.join(recDir, `${payload.name.replace(/[^\w\-]+/g, '_')}_${Date.now()}.wav`);
    fs.writeFileSync(filePath, Buffer.from(payload.bytes));
    db.upsertSample({
      id: `rec-${Date.now()}`,
      name: path.basename(filePath),
      path: filePath,
      category: 'Recordings',
      durationSec: 0,
      sampleRate: 48000,
      channels: 1,
    });
    return filePath;
  });

  ipcMain.handle('audio:saveBeatMix', async (_e, payload: { name: string; wavBytes: ArrayBuffer; patternJson: string; durationSec: number; sampleRate: number; filePath?: string }) => {
    const safeName = payload.name.replace(/[^\w\- ]+/g, '_').trim() || 'Beat_Mix';
    let wavPath = payload.filePath;
    if (!wavPath) {
      const beatsDir = path.join(app.getPath('userData'), 'saved-beats');
      fs.mkdirSync(beatsDir, { recursive: true });
      wavPath = path.join(beatsDir, `${safeName}_${Date.now()}.wav`);
    } else {
      fs.mkdirSync(path.dirname(wavPath), { recursive: true });
    }
    const patPath = wavPath.replace(/\.wav$/i, '') + '.sonora-beat.json';
    fs.writeFileSync(wavPath, Buffer.from(payload.wavBytes));
    fs.writeFileSync(patPath, payload.patternJson, 'utf-8');

    db.savePreset('pattern', 'channel-rack', payload.name, JSON.parse(payload.patternJson));
    db.upsertSample({
      id: `beat-${Date.now()}`,
      name: path.basename(wavPath),
      path: wavPath,
      category: 'Saved Beats',
      durationSec: payload.durationSec,
      sampleRate: payload.sampleRate,
      channels: 2,
    });
    return { wavPath, patPath };
  });

  ipcMain.handle('export:saveDialog', async (_e, payload: { defaultName: string; ext: string }) => {
    const win = getWindow();
    const res = await dialog.showSaveDialog(win!, {
      title: 'Export Audio / MIDI',
      defaultPath: `${payload.defaultName}.${payload.ext}`,
      filters: [{ name: payload.ext.toUpperCase(), extensions: [payload.ext] }],
    });
    return res.canceled ? null : res.filePath;
  });

  ipcMain.handle('export:selectDirectory', async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: 'Select Stems Export Folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
  });

  ipcMain.handle('export:writeBytes', async (_e, payload: { filePath: string; bytes: ArrayBuffer }) => {
    fs.mkdirSync(path.dirname(payload.filePath), { recursive: true });
    fs.writeFileSync(payload.filePath, Buffer.from(payload.bytes));
    return payload.filePath;
  });

  // VST3 scanner & host info
  ipcMain.handle('plugins:scanVst3', async (_e, customDirs?: string[]) => {
    if (customDirs?.length) vstBridge.setCustomDirectories(customDirs);
    return vstBridge.scanVst3Plugins();
  });

  ipcMain.handle('app:getVersionInfo', async () => ({
    name: 'SONORA',
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    userData: app.getPath('userData'),
  }));
}
