/**
 * utils.ts — Shared utilities for the Media Grabber Electron backend.
 * Contains platform detection, formatting helpers, and constants.
 * Direct TypeScript port of backend/utils.py.
 */

import { app } from 'electron';
import path from 'path';
import fs from 'fs';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Default download directory: user's system Downloads folder. */
export function getDownloadDir(): string {
  return app.getPath('downloads');
}

/** Temporary working directory for in-progress downloads. */
export function getTempDir(): string {
  const dir = path.join(app.getPath('userData'), 'temp_downloads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Directory where yt-dlp and ffmpeg binaries are cached. */
export function getBinDir(): string {
  const dir = path.join(app.getPath('userData'), 'bin');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const AUDIO_QUALITY_MAP: Record<string, string> = {
  best: '0',
  '320kbps': '320',
  '256kbps': '256',
  '128kbps': '128',
};

// ─── Platform Detection ──────────────────────────────────────────────────────

const PLATFORM_DOMAINS: Record<string, string[]> = {
  youtube: ['youtube.com', 'youtu.be'],
  spotify: ['spotify.com'],
  tiktok: ['tiktok.com'],
  instagram: ['instagram.com'],
  twitter: ['twitter.com', 'x.com'],
  soundcloud: ['soundcloud.com'],
  vimeo: ['vimeo.com'],
  facebook: ['facebook.com', 'fb.watch'],
  twitch: ['twitch.tv'],
  reddit: ['reddit.com'],
};

/** Detect which platform a URL belongs to. */
export function detectPlatform(url: string): string {
  const lower = url.toLowerCase();
  for (const [platform, domains] of Object.entries(PLATFORM_DOMAINS)) {
    for (const domain of domains) {
      if (lower.includes(domain)) return platform;
    }
  }
  return 'other';
}

/** Format seconds into MM:SS or HH:MM:SS. */
export function formatDuration(seconds: number | null | undefined): string | null {
  if (!seconds) return null;
  const s = Math.floor(seconds);
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

/** Format bytes to human-readable string (MB or GB). */
export function formatSize(bytes: number | null | undefined): string {
  if (!bytes) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(1)} MB`;
}

/** Convert MM:SS or HH:MM:SS string to seconds. */
export function parseTime(timeStr: string | null | undefined): number | null {
  if (!timeStr || !timeStr.trim()) return null;
  const parts = timeStr.trim().split(':');
  try {
    if (parts.length === 2) {
      return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    } else if (parts.length === 3) {
      return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
    }
  } catch {
    return null;
  }
  return null;
}
