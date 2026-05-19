/**
 * electron-env.d.ts — TypeScript declarations for the Electron preload API.
 * Provides type safety for window.api calls in the React renderer.
 */
/// <reference types="vite/client" />

interface ElectronAPI {
  fetchInfo: (url: string) => Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }>;
  startDownload: (options: {
    url: string;
    format: 'video' | 'audio';
    resolution: string;
    audioQuality: string;
    startTime?: string;
    endTime?: string;
    downloadDir?: string;
  }) => Promise<{
    success: boolean;
    downloadId?: string;
    error?: string;
  }>;
  cancelDownload: (downloadId: string) => Promise<{ success: boolean }>;
  updateExtractors: () => Promise<{
    success: boolean;
    results: Array<{ package: string; success: boolean; output: string }>;
  }>;
  onProgress: (callback: (data: any) => void) => () => void;
  selectDownloadFolder: () => Promise<string | null>;
  openDownloadsFolder: (folderPath?: string) => Promise<void>;
  ensureBinaries: () => Promise<{
    success: boolean;
    ytdlp: boolean;
    ffmpeg: boolean;
    error?: string;
  }>;
  getDownloadDir: () => Promise<string>;
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<any>;
  getHistory: () => Promise<any>;
  clearHistory: () => Promise<void>;
}

declare global {
  interface Window {
    api: ElectronAPI;
  }
}

export {};
