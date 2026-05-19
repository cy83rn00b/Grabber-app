import React, { useState, useRef, useEffect } from 'react';
import { Video, AudioLines, ChevronDown, Clock } from 'lucide-react';
import { MediaInfo } from '../types';

interface DownloadOptionsProps {
  info: MediaInfo;
  format: 'video' | 'audio';
  setFormat: (format: 'video' | 'audio') => void;
  resolution: string;
  setResolution: (res: string) => void;
  audioQuality: string;
  setAudioQuality: (qual: string) => void;
  startTime: string;
  setStartTime: (time: string) => void;
  endTime: string;
  setEndTime: (time: string) => void;
}

export function DownloadOptions({
  info,
  format,
  setFormat,
  resolution,
  setResolution,
  audioQuality,
  setAudioQuality,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
}: DownloadOptionsProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Disable video format for audio-only platforms (Spotify)
  const isAudioOnly = info.type === 'audio' || info.platform?.toLowerCase() === 'spotify';

  // Quality options
  const resolutions = info.resolutions?.length ? info.resolutions : ['best', '1080p', '720p', '480p'];
  const audioQualities = info.audio_qualities?.length ? info.audio_qualities : ['best', '320kbps', '128kbps'];
  
  const options = format === 'video' ? resolutions : audioQualities;
  const currentValue = format === 'video' ? resolution : audioQuality;

  const getLabel = (val: string) => {
    let base = val;
    if (val === 'best') base = 'Best Quality';
    else {
      const labels: Record<string, string> = { '2160p': '4K', '1440p': 'QHD', '1080p': 'Full HD', '720p': 'HD' };
      if (labels[val]) base = `${val} — ${labels[val]}`;
    }

    // Add File Size if available
    if (info.sizes) {
      let sizeKey = val;
      if (format === 'audio' && val === 'best') sizeKey = 'best_audio';
      
      const sizeStr = info.sizes[sizeKey];
      if (sizeStr) {
        base += ` (${sizeStr})`;
      }
    }
    
    return base;
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col gap-5 mt-6">
      
      {/* Top Row: Format & Quality */}
      <div className="flex flex-col sm:flex-row gap-5">
        {/* Format Toggle */}
        <div className="flex bg-stone-100 border-2 border-stone-900 rounded-full p-1.5 shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] flex-1 relative overflow-hidden">
          <div 
            className={`absolute top-1.5 bottom-1.5 w-[calc(50%-0.75rem)] bg-[#FFDE59] border-2 border-stone-900 rounded-full transition-all duration-300 ease-spring ${format === 'video' ? 'left-1.5' : 'left-[calc(50%+0.375rem)]'}`}
          />
          
          <button
            onClick={() => setFormat('video')}
            disabled={isAudioOnly}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-full font-black text-sm uppercase tracking-wide transition-colors relative z-10 ${
              format === 'video' ? 'text-stone-900' : 'text-stone-500'
            } ${isAudioOnly ? 'opacity-40 cursor-not-allowed' : 'hover:text-stone-700'}`}
          >
            <Video size={18} strokeWidth={2.5} /> Video
          </button>
          <button
            onClick={() => setFormat('audio')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-full font-black text-sm uppercase tracking-wide transition-colors relative z-10 ${
              format === 'audio' ? 'text-stone-900' : 'text-stone-500 hover:text-stone-700'
            }`}
          >
            <AudioLines size={18} strokeWidth={2.5} /> Audio
          </button>
        </div>

        {/* Quality Selector (Custom Dropdown) */}
        <div className="flex-1 flex flex-col justify-end relative" ref={dropdownRef}>
          <label className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em] px-3 absolute -top-2 left-4 bg-[#FFFBEA] z-20 py-0.5">
            {format === 'video' ? 'Resolution' : 'Bitrate'}
          </label>
          
          <div className="relative z-10">
            <button 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full bg-white border-2 border-stone-900 rounded-full py-4 pl-6 pr-12 font-black text-stone-900 focus:outline-none cursor-pointer shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] hover:shadow-[5px_5px_0px_0px_rgba(28,25,23,1)] transition-all flex items-center justify-between text-left"
            >
              <span className="truncate">{getLabel(currentValue)}</span>
              <ChevronDown 
                size={20} 
                strokeWidth={3} 
                className={`absolute right-5 transition-transform duration-300 ${isDropdownOpen ? 'rotate-180' : ''}`} 
              />
            </button>

            <div 
              className={`absolute top-[calc(100%+0.5rem)] left-0 w-full bg-white border-2 border-stone-900 rounded-2xl shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] overflow-hidden transition-all duration-200 origin-top z-50 ${
                isDropdownOpen ? 'opacity-100 scale-y-100 pointer-events-auto' : 'opacity-0 scale-y-95 pointer-events-none'
              }`}
            >
              {options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => {
                    if (format === 'video') setResolution(opt);
                    else setAudioQuality(opt);
                    setIsDropdownOpen(false);
                  }}
                  className={`w-full text-left px-6 py-3 font-bold transition-colors hover:bg-[#FFDE59] focus:bg-[#FFDE59] focus:outline-none ${currentValue === opt ? 'bg-stone-100 text-stone-900' : 'text-stone-700'}`}
                >
                  {getLabel(opt)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Trimming & Options */}
      <div className="flex flex-col sm:flex-row gap-5">
        
        {/* Time Trimmer */}
        <div className="flex-1 flex gap-2">
          <div className="flex-1 relative">
            <label className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em] px-2 absolute -top-2 left-4 bg-[#FFFBEA] z-10 py-0.5">
              Start Time
            </label>
            <div className="relative flex items-center bg-white border-2 border-stone-900 rounded-full shadow-[4px_4px_0px_0px_rgba(28,25,23,1)]">
              <Clock size={16} className="absolute left-4 text-stone-400" />
              <input 
                type="text" 
                placeholder="00:00" 
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-transparent py-3.5 pl-11 pr-4 font-bold text-stone-900 focus:outline-none placeholder:text-stone-300"
              />
            </div>
          </div>
          
          <div className="flex-1 relative">
            <label className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em] px-2 absolute -top-2 left-4 bg-[#FFFBEA] z-10 py-0.5">
              End Time
            </label>
            <div className="relative flex items-center bg-white border-2 border-stone-900 rounded-full shadow-[4px_4px_0px_0px_rgba(28,25,23,1)]">
              <Clock size={16} className="absolute left-4 text-stone-400" />
              <input 
                type="text" 
                placeholder="00:00" 
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-transparent py-3.5 pl-11 pr-4 font-bold text-stone-900 focus:outline-none placeholder:text-stone-300"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
