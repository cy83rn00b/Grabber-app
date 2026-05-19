/**
 * main.ts — Electron main process entry point.
 * Creates the BrowserWindow, loads the React UI,
 * registers IPC handlers, and manages app lifecycle.
 */

import { app, BrowserWindow, Notification, Menu, clipboard } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { autoUpdater } from 'electron-updater';
import { registerIpcHandlers } from './ipc-handlers';
import { ensureBinaries, silentUpdateYtdlp, hasYtdlp } from './services/binaries';
import { cancelAllDownloads } from './services/ytdlp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;

/** True when running in development (Vite dev server). */
const isDev = !app.isPackaged;

// Create a basic application menu for standard shortcuts (Copy/Paste)
const menuTemplate: Electron.MenuItemConstructorOptions[] = [
  { role: 'editMenu' },
  { role: 'windowMenu' }
];
Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 750,
    minWidth: 480,
    minHeight: 600,
    title: 'Grabber',
    backgroundColor: '#FFFBEA',
    icon: isDev
      ? path.join(__dirname, '../public/icon.png')
      : path.join(process.resourcesPath, 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Show window when ready to prevent white flash
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Remove the default menu bar for a cleaner look
  mainWindow.setMenuBarVisibility(false);

  // Native Right-Click Context Menu
  mainWindow.webContents.on('context-menu', (_, params) => {
    const menuItems: Electron.MenuItemConstructorOptions[] = [];
    
    if (params.isEditable) {
      menuItems.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      );
    } else if (params.selectionText) {
      menuItems.push({ role: 'copy' });
    }
    
    if (isDev) {
      if (menuItems.length > 0) menuItems.push({ type: 'separator' });
      menuItems.push({ role: 'toggleDevTools' });
    }

    if (menuItems.length > 0) {
      Menu.buildFromTemplate(menuItems).popup({ window: mainWindow! });
    }
  });

  if (isDev) {
    // In dev, load from Vite dev server
    mainWindow.loadURL('http://localhost:3000');
    // Uncomment to open DevTools on launch:
    // mainWindow.webContents.openDevTools();
  } else {
    // In production, load built files
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  // Register IPC handlers before creating the window
  registerIpcHandlers(() => mainWindow);

  // Create the main window
  createWindow();

  // Ensure binaries are downloaded (first launch experience)
  const binStatus = await ensureBinaries((status, percent) => {
    // Send setup progress to the renderer if needed
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('setup-progress', { status, percent });
    }
  });

  if (!binStatus.ytdlp) {
    console.error('Failed to download yt-dlp. Some features may not work.');
  }

  // Silently update yt-dlp in the background — user won't notice
  if (hasYtdlp()) {
    silentUpdateYtdlp().catch((e) => {
      console.error('Background yt-dlp update failed (non-critical):', e);
    });
  }

  // macOS: re-create window when dock icon is clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Setup Auto-Updater
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  
  autoUpdater.on('update-available', (info) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-status', { status: 'available', info });
    }
  });

  autoUpdater.on('download-progress', (progressObj) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-status', { status: 'downloading', progress: progressObj.percent });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-status', { status: 'downloaded', info });
    }
  });

  if (!isDev) {
    try {
      autoUpdater.checkForUpdatesAndNotify();
    } catch (err) {
      console.error('Auto-updater error:', err);
    }
  }
});

app.on('before-quit', () => {
  // Ensure any hidden background downloading processes are forcefully stopped
  cancelAllDownloads();
});

app.on('window-all-closed', () => {
  // On macOS, apps typically stay active until Cmd+Q
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
