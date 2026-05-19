/**
 * preload.ts — Context bridge for the Electron renderer process.
 * Exposes a safe `window.api` object that the React UI uses
 * to communicate with the main process via IPC.
 */

import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  fetchInfo: (url: string) => Promise<any>;
  startDownload: (options: {
    url: string;
    format: 'video' | 'audio';
    resolution: string;
    audioQuality: string;
    startTime?: string;
    endTime?: string;
    downloadDir?: string;
  }) => Promise<any>;
  cancelDownload: (downloadId: string) => Promise<any>;
  updateExtractors: () => Promise<any>;
  onProgress: (callback: (data: any) => void) => () => void;
  onUpdateStatus: (callback: (data: any) => void) => () => void;
  selectDownloadFolder: () => Promise<string | null>;
  openDownloadsFolder: (folderPath?: string) => Promise<void>;
  ensureBinaries: () => Promise<any>;
  getDownloadDir: () => Promise<string>;
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<any>;
  getHistory: () => Promise<any>;
  clearHistory: () => Promise<void>;
}

const api: ElectronAPI = {
  fetchInfo: (url) => ipcRenderer.invoke('fetch-info', url),

  startDownload: (options) => ipcRenderer.invoke('start-download', options),

  cancelDownload: (downloadId) =>
    ipcRenderer.invoke('cancel-download', downloadId),

  updateExtractors: () => ipcRenderer.invoke('update-extractors'),

  onProgress: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, data: any) => {
      callback(data);
    };
    ipcRenderer.on('download-progress', handler);
    // Return cleanup function
    return () => {
      ipcRenderer.removeListener('download-progress', handler);
    };
  },

  onUpdateStatus: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, data: any) => {
      callback(data);
    };
    ipcRenderer.on('update-status', handler);
    return () => {
      ipcRenderer.removeListener('update-status', handler);
    };
  },

  selectDownloadFolder: () => ipcRenderer.invoke('select-download-folder'),

  openDownloadsFolder: (folderPath) =>
    ipcRenderer.invoke('open-downloads-folder', folderPath),

  ensureBinaries: () => ipcRenderer.invoke('ensure-binaries'),

  getDownloadDir: () => ipcRenderer.invoke('get-download-dir'),

  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings) => ipcRenderer.invoke('update-settings', settings),
  getHistory: () => ipcRenderer.invoke('get-history'),
  clearHistory: () => ipcRenderer.invoke('clear-history'),
};

contextBridge.exposeInMainWorld('api', api);
