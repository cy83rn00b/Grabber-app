/**
 * ipc-handlers.ts — Central IPC handler registration.
 * Maps IPC channel names to service functions.
 */

import { ipcMain, dialog, shell, BrowserWindow } from 'electron';
import { fetchInfo, startDownload, cancelDownload } from './services/ytdlp';
import { silentUpdateYtdlp, ensureBinaries } from './services/binaries';
import { getDownloadDir } from './services/utils';
import { getSettings, updateSettings, getHistory, clearHistory } from './services/store';

/** Register all IPC handlers. Call once during app initialization. */
export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null) {
  // ─── Fetch media info ──────────────────────────────────────────────
  ipcMain.handle('fetch-info', async (_event, url: string) => {
    try {
      const result = await fetchInfo(url);
      return { success: true, data: result };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });

  // ─── Start download ────────────────────────────────────────────────
  ipcMain.handle(
    'start-download',
    async (
      _event,
      options: {
        url: string;
        format: 'video' | 'audio';
        resolution: string;
        audioQuality: string;
        startTime?: string;
        endTime?: string;
        subtitles?: boolean;
        downloadDir?: string;
      }
    ) => {
      const win = getMainWindow();
      if (!win) return { success: false, error: 'No window available' };

      try {
        const downloadId = startDownload(
          {
            url: options.url,
            format: options.format,
            resolution: options.resolution,
            audioQuality: options.audioQuality,
            startTime: options.startTime,
            endTime: options.endTime,
            subtitles: options.subtitles,
            downloadDir: options.downloadDir,
          },
          win
        );
        return { success: true, downloadId };
      } catch (e: any) {
        return { success: false, error: e.message };
      }
    }
  );

  // ─── Cancel download ───────────────────────────────────────────────
  ipcMain.handle('cancel-download', async (_event, downloadId: string) => {
    const cancelled = cancelDownload(downloadId);
    return { success: cancelled };
  });



  // ─── Select download folder ────────────────────────────────────────
  ipcMain.handle('select-download-folder', async () => {
    const win = getMainWindow();
    if (!win) return null;

    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Choose Download Folder',
      defaultPath: getDownloadDir(),
    });

    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  // ─── Open downloads folder ─────────────────────────────────────────
  ipcMain.handle('open-downloads-folder', async (_event, folderPath?: string) => {
    const dir = folderPath || getDownloadDir();
    await shell.openPath(dir);
  });

  // ─── Ensure binaries are available ─────────────────────────────────
  ipcMain.handle('ensure-binaries', async () => {
    try {
      const result = await ensureBinaries();
      return { success: true, ...result };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });

  // ─── Get default download directory ────────────────────────────────
  ipcMain.handle('get-download-dir', () => {
    return getSettings().downloadDir || getDownloadDir();
  });

  // ─── Store & History ───────────────────────────────────────────────
  ipcMain.handle('get-settings', () => getSettings());
  ipcMain.handle('update-settings', (_event, settings) => updateSettings(settings));
  ipcMain.handle('get-history', () => getHistory());
  ipcMain.handle('clear-history', () => clearHistory());
}
