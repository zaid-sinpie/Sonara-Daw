import { app, BrowserWindow, session } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { SonoraDatabase } from './database';
import { VstHostBridge } from './vstHostBridge';
import { registerIpcHandlers } from './ipc';

let mainWindow: BrowserWindow | null = null;
let db: SonoraDatabase | null = null;

function getStarterSamplesDir(): string {
  const userSamples = path.join(app.getPath('userData'), 'starter-samples');
  return userSamples;
}

function getResourcesDir(): string {
  return app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '../..');
}

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 920,
    minWidth: 1180,
    minHeight: 720,
    backgroundColor: '#0e0f12',
    title: 'SONORA — Digital Audio Workstation',
    autoHideMenuBar: true,
    show: false,
    icon: path.join(getResourcesDir(), 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false, // Keep audio timers steady
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Handle microphone permissions cleanly for audio recording
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'midi' || permission === 'midiSysex') {
      callback(true);
    } else {
      callback(false);
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    const indexHtml = path.join(__dirname, '../../dist/index.html');
    await mainWindow.loadFile(indexHtml);
  }

  // If launched with a .sonora file association argument
  const fileArg = process.argv.find((arg) => arg.endsWith('.sonora') && fs.existsSync(arg));
  if (fileArg) {
    mainWindow.webContents.once('did-finish-load', () => {
      mainWindow?.webContents.send('project:openFromArg', fileArg);
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const fileArg = argv.find((arg) => arg.endsWith('.sonora') && fs.existsSync(arg));
      if (fileArg) {
        mainWindow.webContents.send('project:openFromArg', fileArg);
      }
    }
  });

  app.whenReady().then(async () => {
    const userDataDir = app.getPath('userData');
    db = new SonoraDatabase(userDataDir);
    await db.init();
    const vstBridge = new VstHostBridge(getResourcesDir());
    registerIpcHandlers(() => mainWindow, db, vstBridge, getStarterSamplesDir());
    await createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
