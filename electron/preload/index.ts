import { contextBridge, ipcRenderer } from 'electron';

export interface SonoraAPI {
  samples: {
    getLibrary: () => Promise<any[]>;
    toggleFavorite: (samplePath: string) => Promise<boolean>;
    remove: (samplePath: string) => Promise<any[]>;
    importDialog: () => Promise<string[]>;
    browseFolder: () => Promise<{ folder: string; count: number; samples: any[] } | null>;
  };
  fs: {
    readFileBytes: (filePath: string) => Promise<ArrayBuffer>;
    fileExists: (filePath: string) => Promise<boolean>;
    locateMissingSample: (missingName: string) => Promise<string | null>;
  };
  project: {
    saveDialog: (defaultName: string) => Promise<string | null>;
    openDialog: () => Promise<{ filePath: string; content: string } | null>;
    writeFile: (payload: { filePath: string; content: string; id: string; name: string; bpm: number }) => Promise<boolean>;
    readFile: (filePath: string) => Promise<string | null>;
    consolidate: (payload: { projectName: string; samplePaths: string[]; projectJson: string }) => Promise<{ targetDir: string; projectFile: string; copiedCount: number } | null>;
    getRecent: () => Promise<Array<{ id: string; name: string; path: string; bpm: number; updated_at: string }>>;
    saveRecovery: (json: string) => Promise<boolean>;
    getRecovery: () => Promise<{ projectJson: string; savedAt: string } | null>;
    clearRecovery: () => Promise<boolean>;
    onOpenFromArg: (cb: (filePath: string) => void) => () => void;
  };
  presets: {
    save: (payload: { kind: string; targetType: string; name: string; data: unknown }) => Promise<string>;
    list: (payload?: { kind?: string; targetType?: string }) => Promise<any[]>;
  };
  settings: {
    get: <T>(key: string, fallback: T) => Promise<T>;
    set: (key: string, value: unknown) => Promise<boolean>;
  };
  audio: {
    saveRecording: (payload: { name: string; bytes: ArrayBuffer }) => Promise<string>;
    saveBeatMix: (payload: { name: string; wavBytes: ArrayBuffer; patternJson: string; durationSec: number; sampleRate: number; filePath?: string }) => Promise<{ wavPath: string; patPath: string }>;
  };
  export: {
    saveDialog: (payload: { defaultName: string; ext: string }) => Promise<string | null>;
    selectDirectory: () => Promise<string | null>;
    writeBytes: (payload: { filePath: string; bytes: ArrayBuffer }) => Promise<string>;
  };
  plugins: {
    scanVst3: (customDirs?: string[]) => Promise<any>;
  };
  app: {
    getVersionInfo: () => Promise<{ name: string; version: string; electron: string; chrome: string; node: string; userData: string }>;
  };
}

const api: SonoraAPI = {
  samples: {
    getLibrary: () => ipcRenderer.invoke('samples:getLibrary'),
    toggleFavorite: (samplePath) => ipcRenderer.invoke('samples:toggleFavorite', samplePath),
    remove: (samplePath) => ipcRenderer.invoke('samples:remove', samplePath),
    importDialog: () => ipcRenderer.invoke('samples:importDialog'),
    browseFolder: () => ipcRenderer.invoke('samples:browseFolder'),
  },
  fs: {
    readFileBytes: (filePath) => ipcRenderer.invoke('fs:readFileBytes', filePath),
    fileExists: (filePath) => ipcRenderer.invoke('fs:fileExists', filePath),
    locateMissingSample: (missingName) => ipcRenderer.invoke('fs:locateMissingSample', missingName),
  },
  project: {
    saveDialog: (defaultName) => ipcRenderer.invoke('project:saveDialog', defaultName),
    openDialog: () => ipcRenderer.invoke('project:openDialog'),
    writeFile: (payload) => ipcRenderer.invoke('project:writeFile', payload),
    readFile: (filePath) => ipcRenderer.invoke('project:readFile', filePath),
    consolidate: (payload) => ipcRenderer.invoke('project:consolidate', payload),
    getRecent: () => ipcRenderer.invoke('project:getRecent'),
    saveRecovery: (json) => ipcRenderer.invoke('project:saveRecovery', json),
    getRecovery: () => ipcRenderer.invoke('project:getRecovery'),
    clearRecovery: () => ipcRenderer.invoke('project:clearRecovery'),
    onOpenFromArg: (cb) => {
      const listener = (_e: Electron.IpcRendererEvent, filePath: string) => cb(filePath);
      ipcRenderer.on('project:openFromArg', listener);
      return () => ipcRenderer.removeListener('project:openFromArg', listener);
    },
  },
  presets: {
    save: (payload) => ipcRenderer.invoke('presets:save', payload),
    list: (payload) => ipcRenderer.invoke('presets:list', payload),
  },
  settings: {
    get: (key, fallback) => ipcRenderer.invoke('settings:get', key, fallback),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  },
  audio: {
    saveRecording: (payload) => ipcRenderer.invoke('audio:saveRecording', payload),
    saveBeatMix: (payload) => ipcRenderer.invoke('audio:saveBeatMix', payload),
  },
  export: {
    saveDialog: (payload) => ipcRenderer.invoke('export:saveDialog', payload),
    selectDirectory: () => ipcRenderer.invoke('export:selectDirectory'),
    writeBytes: (payload) => ipcRenderer.invoke('export:writeBytes', payload),
  },
  plugins: {
    scanVst3: (customDirs) => ipcRenderer.invoke('plugins:scanVst3', customDirs),
  },
  app: {
    getVersionInfo: () => ipcRenderer.invoke('app:getVersionInfo'),
  },
};

contextBridge.exposeInMainWorld('sonoraAPI', api);
