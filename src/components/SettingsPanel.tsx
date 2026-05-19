import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, FolderOpen, Save, Check } from 'lucide-react';
import { UserSettings } from '../types';

export function SettingsPanel() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    window.api.getSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  const handleSelectFolder = async () => {
    const folder = await window.api.selectDownloadFolder();
    if (folder) {
      updateSetting('downloadDir', folder);
    }
  };

  const updateSetting = async (key: keyof UserSettings, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await window.api.updateSettings(newSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex items-center gap-3 mb-8">
        <SettingsIcon size={32} strokeWidth={2.5} className="text-stone-900" />
        <h2 className="text-4xl font-black tracking-tight">Settings</h2>
      </div>

      <div className="bg-white border-4 border-stone-900 rounded-3xl p-6 shadow-[8px_8px_0px_0px_rgba(28,25,23,1)] space-y-6">
        {/* Download Directory */}
        <div className="space-y-3">
          <label className="text-xl font-bold tracking-tight">Default Download Folder</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              readOnly 
              value={settings.downloadDir}
              className="flex-1 bg-stone-100 border-2 border-stone-300 rounded-xl px-4 py-3 font-medium text-stone-600 outline-none"
            />
            <button 
              onClick={handleSelectFolder}
              className="bg-stone-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-stone-800 transition-colors flex items-center gap-2"
            >
              <FolderOpen size={20} />
              Browse
            </button>
          </div>
        </div>

        {/* Default Format */}
        <div className="space-y-3">
          <label className="text-xl font-bold tracking-tight">Default Format</label>
          <div className="flex gap-3">
            {['video', 'audio'].map((fmt) => (
              <button
                key={fmt}
                onClick={() => updateSetting('defaultFormat', fmt)}
                className={`flex-1 py-3 rounded-xl border-2 font-bold capitalize transition-all ${
                  settings.defaultFormat === fmt 
                    ? 'border-stone-900 bg-[#FFDE59] text-stone-900 shadow-[4px_4px_0px_0px_rgba(28,25,23,1)]' 
                    : 'border-stone-300 bg-stone-50 text-stone-500 hover:border-stone-400 hover:bg-stone-100'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        {/* Default Resolution */}
        <div className="space-y-3">
          <label className="text-xl font-bold tracking-tight">Default Video Resolution</label>
          <select 
            value={settings.defaultResolution}
            onChange={(e) => updateSetting('defaultResolution', e.target.value)}
            className="w-full bg-stone-50 border-2 border-stone-300 rounded-xl px-4 py-3 font-bold text-stone-700 outline-none focus:border-stone-900"
          >
            <option value="best">Best Available</option>
            <option value="2160p">4K (2160p)</option>
            <option value="1080p">1080p</option>
            <option value="720p">720p</option>
          </select>
        </div>

        {/* Auto Update */}
        <div className="flex items-center justify-between pt-4 border-t-2 border-stone-200">
          <div>
            <h3 className="text-xl font-bold tracking-tight">Automatic Updates</h3>
            <p className="text-stone-500 font-medium">Download updates in the background automatically.</p>
          </div>
          <button 
            onClick={() => updateSetting('autoUpdate', !settings.autoUpdate)}
            className={`w-14 h-8 rounded-full border-2 border-stone-900 p-1 transition-colors relative ${settings.autoUpdate ? 'bg-[#FFDE59]' : 'bg-stone-300'}`}
          >
            <div className={`w-5 h-5 bg-stone-900 rounded-full transition-transform ${settings.autoUpdate ? 'translate-x-6' : 'translate-x-0'}`} />
          </button>
        </div>
      </div>

      {saved && (
        <div className="fixed bottom-6 right-6 bg-stone-900 text-[#FFDE59] px-6 py-3 rounded-full font-bold flex items-center gap-2 shadow-lg animate-in fade-in slide-in-from-bottom-4">
          <Check strokeWidth={3} size={20} />
          Settings Saved
        </div>
      )}
    </div>
  );
}
