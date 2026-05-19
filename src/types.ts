export interface MediaTrack {
  name: string;
  thumbnail?: string;
  status?: 'pending' | 'downloading' | 'complete' | 'error';
}

export interface MediaInfo {
  platform: string;
  title: string;
  thumbnail: string;
  duration?: string;
  type: 'video' | 'audio' | 'playlist';
  sizes?: Record<string, string>;
  resolutions: string[];
  audio_qualities: string[];
  uploader: string;
  is_playlist: boolean;
  count?: number;
  tracks?: MediaTrack[];
}

export interface DownloadProgress {
  status: 'idle' | 'starting' | 'downloading' | 'processing' | 'zipping' | 'complete' | 'error' | 'cancelled';
  progress: number;
  speed?: string;
  filename?: string;
  error?: string;
  is_playlist?: boolean;
  current_item?: number;
  total_items?: number;
  tracks?: MediaTrack[];
}

export interface DownloadJob {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  format: 'video' | 'audio';
  progress: DownloadProgress;
}

export interface UserSettings {
  downloadDir: string;
  defaultFormat: 'video' | 'audio';
  defaultResolution: string;
  defaultAudioQuality: string;
  autoUpdate: boolean;
}

export interface HistoryItem {
  id: string;
  title: string;
  url: string;
  filePath: string;
  format: 'video' | 'audio';
  timestamp: number;
}
