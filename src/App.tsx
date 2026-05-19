import React, { useState, useEffect, useCallback } from 'react';
import { Download, ListMusic, Home, Library, Settings as SettingsIcon } from 'lucide-react';
import { useMediaGrabber } from './hooks/useMediaGrabber';
import { UrlInput } from './components/UrlInput';
import { MediaCard } from './components/MediaCard';
import { DownloadOptions } from './components/DownloadOptions';
import { SidePanel } from './components/SidePanel';
import { QueuePanel } from './components/QueuePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { LibraryPanel } from './components/LibraryPanel';
import { UserSettings } from './types';

export default function App() {
  const [url, setUrl] = useState('');
  const [format, setFormat] = useState<'video' | 'audio'>('video');
  const [resolution, setResolution] = useState('best');
  const [audioQuality, setAudioQuality] = useState('best');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<'home' | 'library' | 'settings'>('home');

  const {
    info,
    isLoading,
    error,
    jobs,
    fetchInfo,
    startDownload,
    cancelDownload,
    clearInfo,
    clearJobs
  } = useMediaGrabber();

  // Auto-switch format to audio for audio-only platforms
  useEffect(() => {
    if (info) {
      const isAudioOnly = info.type === 'audio' || info.platform?.toLowerCase() === 'spotify';
      if (isAudioOnly) {
        setFormat('audio');
      }
    }
  }, [info]);

  const handleFetch = async () => {
    const urls = url.split('\n').map(u => u.trim()).filter(u => u);
    if (urls.length === 0) return;

    if (urls.length === 1) {
      fetchInfo(urls[0]);
    } else {
      // Batch download execution using user's default settings
      const settings: UserSettings = await window.api.getSettings();
      for (const u of urls) {
        startDownload(u, settings.defaultFormat, settings.defaultResolution, settings.defaultAudioQuality, '', '');
      }
      setUrl('');
      setIsSidePanelOpen(false);
    }
  };

  const handleDownload = () => {
    if (!info) return;
    startDownload(url, format, resolution, audioQuality, startTime, endTime);
  };

  const handleNewDownload = useCallback(() => {
    setUrl('');
    clearInfo();
    setStartTime('');
    setEndTime('');
    setFormat('video');
    setResolution('best');
    setAudioQuality('best');
  }, [clearInfo]);

  const showPlaylistBtn = info?.is_playlist && info?.tracks && info.tracks.length > 0;
  const hasActiveDownload = jobs.some(j => 
    !['complete', 'error', 'cancelled'].includes(j.progress.status) && j.url === url
  );

  return (
    <div className="min-h-screen bg-[#FFFBEA] flex flex-col items-center justify-start p-6 pt-10 font-sans text-stone-900 selection:bg-[#FFDE59] selection:text-black">
      
      {/* Top Navigation */}
      <nav className="w-full max-w-md flex items-center justify-between bg-white border-4 border-stone-900 rounded-full p-1.5 mb-12 shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] z-20 transition-all duration-500">
        {['home', 'library', 'settings'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-full font-black tracking-tight capitalize transition-all text-sm md:text-base ${
              activeTab === tab 
                ? 'bg-[#FFDE59] text-stone-900 border-2 border-stone-900 shadow-[2px_2px_0px_0px_rgba(28,25,23,1)]' 
                : 'text-stone-500 hover:bg-stone-100 border-2 border-transparent hover:border-stone-200'
            }`}
          >
            {tab === 'home' && <Home size={18} strokeWidth={3} />}
            {tab === 'library' && <Library size={18} strokeWidth={3} />}
            {tab === 'settings' && <SettingsIcon size={18} strokeWidth={3} />}
            <span className="hidden sm:inline">{tab}</span>
          </button>
        ))}
      </nav>

      {/* Main Content Area */}
      {activeTab === 'home' && (
        <div className="w-full max-w-lg space-y-8 flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-700 ease-out z-10">
          
          {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex flex-col items-center justify-center gap-3">
            <img 
              src={`${import.meta.env.BASE_URL}icon.png`}
              alt="Grabber Logo" 
              className="w-48 h-48 mix-blend-multiply hover:scale-105 transition-transform duration-300 drop-shadow-sm" 
            />
            <h1 className="text-5xl font-black tracking-tighter text-stone-900 mt-2">Grabber</h1>
          </div>
          <p className="text-stone-600 font-bold tracking-wide italic text-lg decoration-[#FFDE59] decoration-4 underline-offset-4 underline">
            Paste a link. Get your media.
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="w-full bg-red-100 border-2 border-red-600 text-red-600 font-bold rounded-xl p-3 text-center shadow-[4px_4px_0px_0px_rgba(28,25,23,1)]">
            {error}
          </div>
        )}

        {/* Input */}
        <UrlInput 
          url={url} 
          setUrl={setUrl} 
          onSubmit={handleFetch} 
          isLoading={isLoading} 
        />

        {/* Loaded Content */}
        {info && (
          <div className="w-full">
            <MediaCard info={info} />
            
            <DownloadOptions 
              info={info}
              format={format}
              setFormat={setFormat}
              resolution={resolution}
              setResolution={setResolution}
              audioQuality={audioQuality}
              setAudioQuality={setAudioQuality}
              startTime={startTime}
              setStartTime={setStartTime}
              endTime={endTime}
              setEndTime={setEndTime}
            />

            {/* Action Buttons */}
            <div className="flex gap-4 mt-6">
              {/* Download / Queued Button */}
              {hasActiveDownload ? (
                <button 
                  disabled
                  className="flex-1 bg-stone-200 border-2 border-stone-400 text-stone-500 rounded-full py-5 flex items-center justify-center gap-3 font-black text-xl shadow-[4px_4px_0px_0px_rgba(168,162,158,1)] cursor-not-allowed"
                >
                  <Download strokeWidth={3} size={24} />
                  QUEUED
                </button>
              ) : (
                <button 
                  onClick={handleDownload}
                  className="flex-1 bg-[#FFDE59] border-2 border-stone-900 text-stone-900 rounded-full py-5 flex items-center justify-center gap-3 font-black text-xl hover:bg-[#ffe57a] transition-all shadow-[6px_6px_0px_0px_rgba(28,25,23,1)] hover:shadow-[8px_8px_0px_0px_rgba(28,25,23,1)] hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0px_0px_0px_0px_rgba(28,25,23,1)]"
                >
                  <Download strokeWidth={3} size={24} className="animate-bounce" />
                  DOWNLOAD NOW
                </button>
              )}

              {showPlaylistBtn && (
                <button 
                  onClick={() => setIsSidePanelOpen(true)}
                  className="bg-white border-2 border-stone-900 text-stone-900 aspect-square h-[68px] rounded-full flex items-center justify-center transition-all hover:bg-stone-100 hover:scale-105 shadow-[6px_6px_0px_0px_rgba(28,25,23,1)] active:translate-y-1 active:shadow-[0px_0px_0px_0px_rgba(28,25,23,1)]"
                  title="View Playlist"
                >
                  <ListMusic strokeWidth={3} size={24} />
                </button>
              )}
            </div>

            {/* New Download Link */}
            {hasActiveDownload && (
              <button 
                onClick={handleNewDownload}
                className="w-full mt-4 text-center text-sm font-bold text-stone-500 hover:text-stone-900 underline underline-offset-4 transition-colors"
              >
                Download something else →
              </button>
            )}
          </div>
        )}
      </div>
      )}

      {activeTab === 'library' && <LibraryPanel />}
      {activeTab === 'settings' && <SettingsPanel />}

      <SidePanel 
        isOpen={isSidePanelOpen}
        onClose={() => setIsSidePanelOpen(false)}
        title={info?.title || 'Playlist'}
        tracks={info?.tracks || []}
      />

      {/* Queue Panel */}
      <QueuePanel 
        jobs={jobs} 
        cancelDownload={cancelDownload} 
        clearJobs={clearJobs}
      />
    </div>
  );
}
