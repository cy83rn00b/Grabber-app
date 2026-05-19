import React from 'react';
import { MediaInfo } from '../types';

interface MediaCardProps {
  info: MediaInfo;
}

export function MediaCard({ info }: MediaCardProps) {
  // Determine color based on platform
  const getPlatformColor = () => {
    switch (info.platform?.toLowerCase()) {
      case 'youtube': return 'bg-[#FF0000]';
      case 'spotify': return 'bg-[#1DB954]';
      case 'tiktok': return 'bg-[#000000]';
      case 'instagram': return 'bg-[#E1306C]';
      default: return 'bg-stone-900';
    }
  };

  return (
    <div className="w-full space-y-6 mt-8 animate-in fade-in zoom-in-95 duration-500 fill-mode-both">
      {/* Platform Tag */}
      {info.platform && (
        <div className="flex justify-center -mt-2">
          <span className={`${getPlatformColor()} text-white text-xs font-black px-4 py-1.5 rounded-full uppercase tracking-widest border-2 border-stone-900 shadow-[2px_2px_0px_0px_rgba(28,25,23,1)] rotate-[2deg]`}>
            {info.platform}
          </span>
        </div>
      )}

      {/* Media Card */}
      <div className="bg-white border-2 border-stone-900 rounded-[2rem] p-4 flex flex-col sm:flex-row gap-5 items-center sm:items-stretch shadow-[6px_6px_0px_0px_rgba(28,25,23,1)] transition-transform hover:-translate-y-1">
        <div className="relative shrink-0 w-full sm:w-36 h-48 sm:h-auto rounded-2xl overflow-hidden border-2 border-stone-900 bg-stone-100 flex items-center justify-center">
          {info.thumbnail ? (
            <img src={info.thumbnail} alt="Thumbnail" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-stone-400">
              No Image
            </div>
          )}
          
          {(info.duration || (info.is_playlist && info.count)) && (
            <div className="absolute bottom-2 right-2 bg-stone-900/90 backdrop-blur-sm text-white text-xs font-bold px-2 py-1 rounded-lg border border-stone-700">
              {info.is_playlist ? `${info.count} items` : info.duration}
            </div>
          )}
        </div>
        
        <div className="flex flex-col justify-center text-center sm:text-left flex-1 space-y-2 py-2">
          <h3 className="font-black text-lg leading-snug text-stone-900 line-clamp-3">
            {info.title || 'Unknown Title'}
          </h3>
          {info.uploader && (
            <p className="text-sm font-bold text-stone-500 bg-stone-100 px-3 py-1 rounded-lg w-fit mx-auto sm:mx-0 border border-stone-200">
              {info.uploader}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
