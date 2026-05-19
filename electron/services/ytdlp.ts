/**
 * ytdlp.ts — yt-dlp orchestration for the Electron main process.
 * Handles fetching media info, downloading, cancellation, and progress tracking.
 * Direct TypeScript port of backend/app.py download logic.
 */

import { execFile, ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import { BrowserWindow, Notification } from 'electron';
import { addHistoryItem } from './store';
import { getYtdlpPath, getFfmpegPath, hasFfmpeg } from './binaries';
import {
  detectPlatform,
  formatDuration,
  formatSize,
  parseTime,
  getDownloadDir,
  getTempDir,
  AUDIO_QUALITY_MAP,
} from './utils';
import {
  getSpotifyMetadata,
  getSpotifyPlaylistTracks,
  getSpotifySearchQueries,
} from './spotify';

// ─── State ────────────────────────────────────────────────────────────────────

interface DownloadState {
  status: string;
  progress: number;
  filename: string | null;
  error: string | null;
  speed: string | null;
  url: string;
  title: string;
  is_playlist: boolean;
  current_item: number;
  total_items: number;
  cancelled: boolean;
  tracks?: Array<{ name: string; thumbnail?: string | null; status: string }>;
  process?: ChildProcess;
  win?: BrowserWindow;
}

const downloads: Record<string, DownloadState> = {};

// ─── Fetch Info ───────────────────────────────────────────────────────────────

export interface FetchInfoResult {
  platform: string;
  title: string;
  thumbnail?: string | null;
  duration?: string | null;
  type: string;
  sizes: Record<string, string>;
  resolutions: string[];
  audio_qualities: string[];
  uploader: string;
  is_playlist: boolean;
  count?: number;
  tracks?: Array<{ name: string; thumbnail?: string | null }>;
}

/** Fetch metadata for a given URL. */
export async function fetchInfo(url: string): Promise<FetchInfoResult> {
  const platform = detectPlatform(url);

  // Spotify
  if (platform === 'spotify') {
    return handleSpotifyInfo(url);
  }

  // Everything else (yt-dlp)
  return handleYtdlpInfo(url, platform);
}

async function handleSpotifyInfo(url: string): Promise<FetchInfoResult> {
  const isPlaylist = url.includes('/playlist/') || url.includes('/album/');
  const metadata = await getSpotifyMetadata(url);

  let trackList: Array<{ name: string; thumbnail?: string | null }> = [];
  if (isPlaylist) {
    try {
      trackList = await getSpotifyPlaylistTracks(url);
    } catch (e) {
      console.error(`Spotify track fetch error: ${e}`);
    }
  }

  return {
    platform: 'spotify',
    title: metadata.title,
    type: 'audio',
    resolutions: [],
    audio_qualities: ['best', '320kbps', '256kbps', '128kbps'],
    sizes: {},
    thumbnail: metadata.thumbnail,
    duration: undefined,
    uploader: 'Spotify',
    is_playlist: isPlaylist,
    count: trackList.length,
    tracks: trackList,
  };
}

function handleYtdlpInfo(url: string, platform: string): Promise<FetchInfoResult> {
  return new Promise((resolve, reject) => {
    const isPlaylistUrl = url.includes('/playlist') || url.includes('list=');
    const args = ['--dump-json', '--no-download', '--no-warnings'];
    if (isPlaylistUrl) {
      args.push('--flat-playlist');
    }

    if (hasFfmpeg()) {
      args.push('--ffmpeg-location', path.dirname(getFfmpegPath()));
    }

    args.push(url);

    const ytdlpPath = getYtdlpPath();
    let stdout = '';
    let stderr = '';

    const proc = execFile(ytdlpPath, args, {
      maxBuffer: 50 * 1024 * 1024,
      timeout: 60_000,
    });

    proc.stdout?.on('data', (chunk: string) => {
      stdout += chunk;
    });
    proc.stderr?.on('data', (chunk: string) => {
      stderr += chunk;
    });

    proc.on('close', (code) => {
      if (code !== 0 && !stdout.trim()) {
        reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
        return;
      }

      try {
        // For playlists with --flat-playlist, each entry is on a separate line
        const lines = stdout.trim().split('\n').filter(Boolean);

        if (isPlaylistUrl && lines.length > 1) {
          // Multiple JSON entries = playlist
          const entries = lines.map((line) => JSON.parse(line));
          const trackList = entries.map((e: any) => ({
            name: e.title || 'Unknown',
            thumbnail:
              e.thumbnails?.length > 0
                ? e.thumbnails[e.thumbnails.length - 1].url
                : null,
          }));

          const firstEntry = entries[0];
          resolve({
            platform,
            title: firstEntry?.playlist_title || firstEntry?.title || 'Playlist',
            type: 'playlist',
            count: trackList.length,
            sizes: {},
            thumbnail:
              firstEntry?.thumbnails?.length > 0
                ? firstEntry.thumbnails[firstEntry.thumbnails.length - 1].url
                : null,
            resolutions: ['best', '2160p', '1080p', '720p', '480p', '360p'],
            audio_qualities: ['best', '320kbps', '256kbps', '128kbps'],
            uploader: firstEntry?.uploader || firstEntry?.channel || '',
            is_playlist: true,
            tracks: trackList,
          });
          return;
        }

        // Single video
        const info = JSON.parse(lines[0]);

        // Collect available resolutions and sizes
        const resolutionsMap: Record<number, number> = {};
        let bestAudioSize = 0;

        for (const f of info.formats || []) {
          const h = f.height;
          const size = f.filesize || f.filesize_approx || 0;

          if (
            (f.vcodec === 'none' || !f.vcodec) &&
            f.acodec &&
            f.acodec !== 'none'
          ) {
            if (size > bestAudioSize) bestAudioSize = size;
          }

          if (h && f.vcodec && f.vcodec !== 'none') {
            if (!resolutionsMap[h] || size > resolutionsMap[h]) {
              resolutionsMap[h] = size;
            }
          }
        }

        const sortedRes = [
          'best',
          ...Object.keys(resolutionsMap)
            .map(Number)
            .sort((a, b) => b - a)
            .map((h) => `${h}p`),
        ];

        // Map formats to size strings
        const sizes: Record<string, string> = {};
        const duration = info.duration || 0;

        const heights = Object.keys(resolutionsMap).map(Number);
        if (heights.length > 0) {
          const bestH = Math.max(...heights);
          sizes['best'] = formatSize(resolutionsMap[bestH]);
          for (const [h, size] of Object.entries(resolutionsMap)) {
            sizes[`${h}p`] = formatSize(size);
          }
        }

        sizes['best_audio'] = formatSize(bestAudioSize);
        if (duration) {
          sizes['320kbps'] = formatSize((duration * 320000) / 8);
          sizes['256kbps'] = formatSize((duration * 256000) / 8);
          sizes['128kbps'] = formatSize((duration * 128000) / 8);
        }

        resolve({
          platform,
          title: info.title || 'Unknown',
          thumbnail: info.thumbnail || null,
          duration: formatDuration(info.duration),
          type: 'video',
          sizes,
          resolutions: sortedRes,
          audio_qualities: ['best', '320kbps', '256kbps', '128kbps'],
          uploader: info.uploader || info.channel || '',
          is_playlist: false,
        });
      } catch (e) {
        reject(new Error(`Failed to parse yt-dlp output: ${e}`));
      }
    });

    proc.on('error', (err) => {
      reject(new Error(`Failed to run yt-dlp: ${err.message}`));
    });
  });
}

// ─── Download ─────────────────────────────────────────────────────────────────

export interface DownloadOptions {
  url: string;
  format: 'video' | 'audio';
  resolution: string;
  audioQuality: string;
  startTime?: string;
  endTime?: string;
  subtitles?: boolean;
  downloadDir?: string;
}

/** Start downloading media. Returns a download ID. */
export function startDownload(
  options: DownloadOptions,
  win: BrowserWindow
): string {
  const downloadId =
    Math.random().toString(36).substring(2, 10);

  downloads[downloadId] = {
    status: 'starting',
    progress: 0,
    filename: null,
    error: null,
    speed: null,
    url: options.url,
    title: 'Media Download', // Will be updated if possible, or just default
    is_playlist: false,
    current_item: 0,
    total_items: 0,
    cancelled: false,
    win,
  };

  const platform = detectPlatform(options.url);

  if (platform === 'spotify') {
    downloadSpotify(downloadId, options, win);
  } else {
    downloadYtdlp(downloadId, options, win);
  }

  return downloadId;
}

function sendProgress(win: BrowserWindow, downloadId: string, data: any) {
  if (!win.isDestroyed()) {
    win.webContents.send('download-progress', { downloadId, ...data });
  }
}

async function downloadYtdlp(
  downloadId: string,
  options: DownloadOptions,
  win: BrowserWindow
) {
  try {
    const state = downloads[downloadId];
    state.status = 'downloading';

    const dlDir = options.downloadDir || getDownloadDir();
    const tempDir = path.join(getTempDir(), downloadId);
    fs.mkdirSync(tempDir, { recursive: true });

    const outtmpl = path.join(tempDir, '%(title)s.%(ext)s');
    const args: string[] = [];

    // Output template
    args.push('-o', outtmpl);
    args.push('--no-warnings');
    args.push('--newline'); // Makes progress parsing easier
    args.push('--write-thumbnail');

    // ─── Speed optimizations ─────────────────────────────────────────
    args.push('--concurrent-fragments', '8');  // Download 8 fragments at once (huge speed boost)
    args.push('--no-part');                     // Skip .part file overhead
    args.push('--no-mtime');                    // Skip setting file modification time

    // FFmpeg location
    if (hasFfmpeg()) {
      args.push('--ffmpeg-location', path.dirname(getFfmpegPath()));
    }

    // Trimming
    if (options.startTime || options.endTime) {
      const startSec = parseTime(options.startTime) || 0;
      const endSec = parseTime(options.endTime);
      const rangeStr = endSec ? `*${startSec}-${endSec}` : `*${startSec}-inf`;
      args.push('--download-sections', rangeStr);
      args.push('--force-keyframes-at-cuts');
    }

    // Format selection
    if (options.format === 'audio') {
      args.push('-f', 'bestaudio/best');
      if (hasFfmpeg()) {
        args.push('-x', '--audio-format', 'mp3');
        const quality = AUDIO_QUALITY_MAP[options.audioQuality] || '0';
        args.push('--audio-quality', quality);
        args.push('--embed-thumbnail');
      }
    } else {
      args.push('-f', buildVideoFormat(options.resolution));
      if (hasFfmpeg()) {
        args.push('--merge-output-format', 'mp4');
        args.push('--embed-thumbnail');
      }
    }

    args.push(options.url);

    const proc = execFile(getYtdlpPath(), args, {
      maxBuffer: 50 * 1024 * 1024,
    });
    state.process = proc;

    proc.stdout?.on('data', (chunk: string) => {
      if (state.cancelled) {
        proc.kill();
        return;
      }

      const lines = chunk.toString().split('\n');
      for (const line of lines) {
        parseProgressLine(line, state);
      }

      sendProgress(win, downloadId, {
        status: state.status,
        progress: state.progress,
        speed: state.speed,
      });
    });

    proc.stderr?.on('data', (chunk: string) => {
      console.error(`[${downloadId}] stderr: ${chunk}`);
    });

    proc.on('close', (code) => {
      if (state.cancelled) {
        state.status = 'cancelled';
        sendProgress(win, downloadId, { status: 'cancelled' });
        cleanupTemp(tempDir);
        return;
      }

      // Check if files were actually downloaded before declaring failure.
      // yt-dlp may exit non-zero due to subtitle errors while the video is fine.
      const downloadedFiles = fs.existsSync(tempDir)
        ? fs.readdirSync(tempDir).filter(f => fs.statSync(path.join(tempDir, f)).isFile())
        : [];

      if (code !== 0 && downloadedFiles.length === 0) {
        state.status = 'error';
        state.error = 'Download failed';
        sendProgress(win, downloadId, {
          status: 'error',
          error: state.error,
        });
        cleanupTemp(tempDir);
        return;
      }

      // Finalize: move files to download directory
      finalizeDownload(downloadId, tempDir, dlDir, win);
    });

    proc.on('error', (err) => {
      state.status = 'error';
      state.error = err.message;
      sendProgress(win, downloadId, {
        status: 'error',
        error: err.message,
      });
    });
  } catch (e: any) {
    const state = downloads[downloadId];
    state.status = 'error';
    state.error = e.message;
    sendProgress(win, downloadId, {
      status: 'error',
      error: e.message,
    });
  }
}

async function downloadSpotify(
  downloadId: string,
  options: DownloadOptions,
  win: BrowserWindow
) {
  try {
    const state = downloads[downloadId];
    state.status = 'downloading';

    const dlDir = options.downloadDir || getDownloadDir();
    const tempDir = path.join(getTempDir(), downloadId);
    fs.mkdirSync(tempDir, { recursive: true });

    const tracksData = await getSpotifySearchQueries(options.url);
    if (!tracksData || tracksData.length === 0) {
      throw new Error('Could not extract track info from Spotify URL');
    }

    const total = tracksData.length;
    state.total_items = total;
    state.title = `Spotify Playlist (${total} tracks)`;
    state.tracks = tracksData.map((t) => ({
      name: t.name,
      thumbnail: t.thumbnail,
      status: 'pending',
    }));

    for (let i = 0; i < tracksData.length; i++) {
      if (state.cancelled) {
        state.status = 'cancelled';
        sendProgress(win, downloadId, { status: 'cancelled' });
        cleanupTemp(tempDir);
        return;
      }

      state.current_item = i + 1;
      state.progress = Math.round((i / total) * 100);
      state.tracks![i].status = 'downloading';

      sendProgress(win, downloadId, {
        status: 'downloading',
        progress: state.progress,
        current_item: state.current_item,
        total_items: state.total_items,
        tracks: state.tracks,
      });

      const track = tracksData[i];
      const outtmpl = path.join(tempDir, '%(title)s.%(ext)s');
      const args: string[] = [
        '-f', 'bestaudio/best',
        '-o', outtmpl,
        '--no-warnings',
        '--newline',
        '--write-thumbnail',
        '--default-search', 'ytsearch',
        '--concurrent-fragments', '8',
        '--no-part',
        '--no-mtime',
      ];

      if (hasFfmpeg()) {
        args.push(
          '--ffmpeg-location', path.dirname(getFfmpegPath()),
          '-x', '--audio-format', 'mp3',
          '--audio-quality', AUDIO_QUALITY_MAP[options.audioQuality] || '0',
          '--embed-thumbnail'
        );
      }

      args.push(`ytsearch1:${track.name}`);

      try {
        await new Promise<void>((resolve, reject) => {
          const proc = execFile(getYtdlpPath(), args, {
            maxBuffer: 50 * 1024 * 1024,
          });

          proc.stdout?.on('data', (chunk: string) => {
            // Parse for thumbnail updates from YouTube result
            const lines = chunk.toString().split('\n');
            for (const line of lines) {
              parseProgressLine(line, state);
            }
          });

          proc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`yt-dlp exited with code ${code}`));
          });
          proc.on('error', reject);
        });
        state.tracks![i].status = 'complete';
      } catch (err: any) {
        console.error(`[${downloadId}] Skipped: ${track.name} (${err.message})`);
        state.tracks![i].status = 'error';
      }
    }

    // Finalize
    finalizeDownload(downloadId, tempDir, dlDir, win);
  } catch (e: any) {
    const state = downloads[downloadId];
    if (e.message === 'Cancelled by user') {
      state.status = 'cancelled';
      sendProgress(win, downloadId, { status: 'cancelled' });
    } else {
      state.status = 'error';
      state.error = e.message;
      sendProgress(win, downloadId, {
        status: 'error',
        error: e.message,
      });
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildVideoFormat(resolution: string): string {
  if (resolution === 'best') {
    return 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best';
  }
  const height = resolution.replace('p', '');
  return (
    `bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/` +
    `best[height<=${height}][ext=mp4]/best`
  );
}

/** Parse a line of yt-dlp output for progress info. */
function parseProgressLine(line: string, state: DownloadState) {
  // Match: [download]  45.2% of  125.00MiB at  2.50MiB/s ETA 00:30
  const progressMatch = line.match(
    /\[download\]\s+([\d.]+)%\s+of\s+[\d.]+\w+\s+at\s+([\d.]+\w+\/s)/
  );
  if (progressMatch) {
    state.progress = parseFloat(progressMatch[1]);
    state.speed = progressMatch[2];
    state.status = 'downloading';
    return;
  }

  // Match: [download] 100% of ...
  const completeMatch = line.match(/\[download\]\s+100%/);
  if (completeMatch) {
    state.progress = 99;
    state.status = 'processing';
    return;
  }

  // Match merger/postprocessor lines
  if (
    line.includes('[Merger]') ||
    line.includes('[ExtractAudio]') ||
    line.includes('[EmbedThumbnail]') ||
    line.includes('[FFmpegEmbedSubtitle]')
  ) {
    state.status = 'processing';
    state.progress = 99;
  }
}

/** Move downloaded files from temp to the user's download directory. */
function finalizeDownload(
  downloadId: string,
  tempDir: string,
  dlDir: string,
  win: BrowserWindow
) {
  const state = downloads[downloadId];

  try {
    const allFiles = fs.readdirSync(tempDir).filter((f) =>
      fs.statSync(path.join(tempDir, f)).isFile()
    );

    if (allFiles.length === 0) {
      throw new Error('No files were downloaded');
    }

    // Separate media files from artifact files (thumbnails, subtitles)
    const ARTIFACT_EXTS = new Set([
      '.jpg', '.jpeg', '.png', '.webp', '.vtt', '.srt', '.ass', '.lrc',
    ]);
    let mediaFiles = allFiles.filter(
      (f) => !ARTIFACT_EXTS.has(path.extname(f).toLowerCase())
    );
    if (mediaFiles.length === 0) mediaFiles = allFiles;

    // Move files to download directory
    for (const file of mediaFiles) {
      const src = path.join(tempDir, file);
      let dest = path.join(dlDir, file);

      // Handle filename conflicts
      if (fs.existsSync(dest)) {
        const ext = path.extname(file);
        const base = path.basename(file, ext);
        let counter = 1;
        while (fs.existsSync(dest)) {
          dest = path.join(dlDir, `${base} (${counter})${ext}`);
          counter++;
        }
      }

      fs.copyFileSync(src, dest);
    }

    state.status = 'complete';
    state.progress = 100;
    state.filename = mediaFiles.length === 1 ? mediaFiles[0] : `${mediaFiles.length} files`;
    if (state.title === 'Media Download' && mediaFiles.length === 1) {
      state.title = mediaFiles[0];
    }

    // Save to History
    addHistoryItem({
      id: downloadId,
      title: state.title,
      url: state.url,
      filePath: path.join(dlDir, mediaFiles[0]),
      format: path.extname(mediaFiles[0]).replace('.', '') as any,
    });

    // Show Notification
    if (Notification.isSupported()) {
      new Notification({
        title: 'Download Complete',
        body: state.title,
      }).show();
    }

    sendProgress(win, downloadId, {
      status: 'complete',
      progress: 100,
      filename: state.filename,
      tracks: state.tracks,
    });

    // Clean up temp directory
    cleanupTemp(tempDir);
  } catch (e: any) {
    state.status = 'error';
    state.error = e.message;
    sendProgress(win, downloadId, {
      status: 'error',
      error: e.message,
    });
  }
}

/** Remove temporary download directory. */
function cleanupTemp(tempDir: string) {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

/** Cancel a running download. */
export function cancelDownload(downloadId: string): boolean {
  const state = downloads[downloadId];
  if (!state) return false;
  state.cancelled = true;
  state.status = 'cancelled';
  
  if (state.win) {
    sendProgress(state.win, downloadId, { status: 'cancelled' });
  }

  if (state.process) {
    try {
      state.process.kill('SIGKILL');
    } catch (e) {
      state.process.kill();
    }
  }
  return true;
}

/** Get the current state of a download. */
export function getDownloadState(downloadId: string): DownloadState | null {
  return downloads[downloadId] || null;
}

/** Cancel all active downloads and forcefully kill all child processes. Used during app teardown. */
export function cancelAllDownloads(): void {
  for (const id in downloads) {
    const state = downloads[id];
    if (state && !state.cancelled) {
      state.cancelled = true;
      state.status = 'cancelled';
      if (state.process) {
        try {
          state.process.kill('SIGKILL');
        } catch (e) {
          try {
            state.process.kill();
          } catch (err) {
            // ignore
          }
        }
      }
    }
  }
}
