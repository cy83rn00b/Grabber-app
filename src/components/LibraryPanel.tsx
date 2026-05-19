import React, { useState, useEffect } from 'react';
import { History, FolderOpen, Trash2, FileAudio, FileVideo } from 'lucide-react';
import { HistoryItem } from '../types';

export function LibraryPanel() {
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const loadHistory = async () => {
    const data = await window.api.getHistory();
    setHistory(data || []);
  };

  useEffect(() => {
    loadHistory();
    // In a real app we might poll or listen to an event, but for now loading on mount is fine.
  }, []);

  const handleClear = async () => {
    await window.api.clearHistory();
    setHistory([]);
  };

  const handleOpenFolder = (pathStr: string) => {
    window.api.openDownloadsFolder(pathStr);
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <History size={32} strokeWidth={2.5} className="text-stone-900" />
          <h2 className="text-4xl font-black tracking-tight">Library</h2>
        </div>
        {history.length > 0 && (
          <button 
            onClick={handleClear}
            className="flex items-center gap-2 text-stone-500 hover:text-red-500 font-bold transition-colors px-4 py-2 rounded-xl hover:bg-red-50"
          >
            <Trash2 size={18} strokeWidth={3} />
            Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border-4 border-stone-900 border-dashed rounded-3xl p-12 text-center">
          <p className="text-xl font-bold text-stone-400">Your downloaded media will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((item) => (
            <div key={item.id + item.timestamp} className="bg-white border-4 border-stone-900 rounded-2xl p-4 shadow-[6px_6px_0px_0px_rgba(28,25,23,1)] flex items-center justify-between group transition-transform hover:-translate-y-1">
              <div className="flex items-center gap-4 overflow-hidden">
                <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center shrink-0 border-2 border-stone-200">
                  {item.format === 'video' ? <FileVideo size={24} className="text-stone-700" /> : <FileAudio size={24} className="text-stone-700" />}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-stone-900 truncate" title={item.title}>{item.title}</h3>
                  <p className="text-sm font-medium text-stone-500 truncate" title={item.url}>
                    {new Date(item.timestamp).toLocaleString()} • {item.url}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => handleOpenFolder(item.filePath)}
                className="ml-4 shrink-0 bg-[#FFDE59] text-stone-900 p-3 rounded-xl font-bold transition-transform hover:scale-110 active:scale-95 border-2 border-stone-900"
                title="Show in folder"
              >
                <FolderOpen size={20} strokeWidth={2.5} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
