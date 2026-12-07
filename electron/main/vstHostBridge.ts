import fs from 'node:fs';
import path from 'node:path';
import type { PluginDescriptor } from '../../shared/types';

const DEFAULT_VST3_PATHS = [
  'C:\\Program Files\\Common Files\\VST3',
  'C:\\Program Files (x86)\\Common Files\\VST3',
];

export interface VstScanResult {
  plugins: PluginDescriptor[];
  scannedDirectories: string[];
  nativeHostAvailable: boolean;
  nativeHostNotice: string;
}

export class VstHostBridge {
  private customDirs: string[] = [];
  private nativeHostExePath: string | null = null;

  constructor(appResourcesDir: string) {
    const candidate = path.join(appResourcesDir, 'native', 'SonoraVstHost.exe');
    if (fs.existsSync(candidate)) {
      this.nativeHostExePath = candidate;
    }
  }

  setCustomDirectories(dirs: string[]): void {
    this.customDirs = dirs;
  }

  isNativeHostAvailable(): boolean {
    return this.nativeHostExePath !== null;
  }

  scanVst3Plugins(): VstScanResult {
    const dirsToScan = Array.from(new Set([...DEFAULT_VST3_PATHS, ...this.customDirs]));
    const found: PluginDescriptor[] = [];

    const walk = (dir: string, depth = 0) => {
      if (depth > 4 || !fs.existsSync(dir)) return;
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.name.toLowerCase().endsWith('.vst3')) {
          const pluginName = entry.name.replace(/\.vst3$/i, '');
          let vendor = 'External VST3';
          let version = 'Unknown';
          let category: 'instrument' | 'effect' = 'effect';

          // Check standard VST3 bundle moduleinfo.json (VST3 SDK >= 3.7.5)
          const moduleInfoPath = path.join(fullPath, 'Contents', 'Resources', 'moduleinfo.json');
          if (fs.existsSync(moduleInfoPath)) {
            try {
              const info = JSON.parse(fs.readFileSync(moduleInfoPath, 'utf-8'));
              vendor = info['Factory Info']?.Vendor ?? vendor;
              version = info.Version ?? version;
              const classes = info.Classes ?? [];
              const firstSub = (classes[0]?.['Sub Categories'] ?? []).join(',').toLowerCase();
              if (firstSub.includes('instrument') || firstSub.includes('synth')) {
                category = 'instrument';
              }
            } catch {
              // Ignore malformed moduleinfo.json
            }
          }

          found.push({
            id: `vst3-${Buffer.from(fullPath).toString('base64url').slice(0, 16)}`,
            name: pluginName,
            vendor,
            format: 'vst3',
            category,
            path: fullPath,
            version,
            loaded: false,
            compatible: this.isNativeHostAvailable(),
            notes: this.isNativeHostAvailable()
              ? 'Ready for out-of-process SonoraVstHost.exe bridge'
              : 'Detected on disk. Audio execution requires compiling native/vst3-host with the Steinberg VST3 SDK.',
          });
        } else if (entry.isDirectory()) {
          walk(fullPath, depth + 1);
        }
      }
    };

    for (const dir of dirsToScan) {
      walk(dir, 0);
    }

    return {
      plugins: found,
      scannedDirectories: dirsToScan.filter((d) => fs.existsSync(d)),
      nativeHostAvailable: this.isNativeHostAvailable(),
      nativeHostNotice: this.isNativeHostAvailable()
        ? 'Native out-of-process VST3 host binary detected.'
        : 'Web Audio AudioWorklet runs built-in instruments and 24 DSP effects in-process. External .vst3 binaries are scanned from Windows VST3 folders; live VST3 audio hosting requires building the separate C++ host (native/vst3-host) against the Steinberg VST3 SDK.',
    };
  }
}
