import Store from 'electron-store';
import { getDownloadDir } from './utils';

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

interface AppStore {
  settings: UserSettings;
  history: HistoryItem[];
}

const defaultSettings: UserSettings = {
  downloadDir: getDownloadDir(),
  defaultFormat: 'video',
  defaultResolution: 'best',
  defaultAudioQuality: 'best',
  autoUpdate: true,
};

export const store = new Store<AppStore>({
  defaults: {
    settings: defaultSettings,
    history: [],
  },
});

export function getSettings(): UserSettings {
  return store.get('settings');
}

export function updateSettings(newSettings: Partial<UserSettings>) {
  const current = getSettings();
  store.set('settings', { ...current, ...newSettings });
  return getSettings();
}

export function getHistory(): HistoryItem[] {
  return store.get('history') || [];
}

export function addHistoryItem(item: Omit<HistoryItem, 'timestamp'>) {
  const history = getHistory();
  const newItem: HistoryItem = { ...item, timestamp: Date.now() };
  store.set('history', [newItem, ...history]);
  return newItem;
}

export function clearHistory() {
  store.set('history', []);
}
