import React from 'react';
import { X, Loader2, CheckCircle2, AlertCircle, Music } from 'lucide-react';
import { MediaTrack } from '../types';

interface SidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  tracks: MediaTrack[];
}

export function SidePanel({ isOpen, onClose, title, tracks }: SidePanelProps) {
  if (!isOpen) return null;

  const downloadedCount = tracks.filter(t => t.status === 'complete').length;

  return (
    <>
      <div 
        className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm z-40"
        onClick={onClose}
      />
      
      <div className={`fixed top-0 right-0 h-full w-full max-w-sm bg-[#FFFBEA] border-l-4 border-stone-900 shadow-[-8px_0_0_0_rgba(28,25,23,1)] z-50 flex flex-col transform transition-transform duration-300 ease-spring ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="p-6 border-b-4 border-stone-900 bg-[#FFDE59] flex justify-between items-start">
          <div className="space-y-1 pr-4">
            <h3 className="font-black text-xl text-stone-900 leading-tight">Playlist</h3>
            <p className="font-bold text-sm text-stone-700">{downloadedCount} / {tracks.length} downloaded</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 bg-white border-2 border-stone-900 rounded-full hover:bg-stone-100 hover:scale-105 active:scale-95 transition-all shadow-[2px_2px_0px_0px_rgba(28,25,23,1)] shrink-0"
          >
            <X size={20} strokeWidth={3} className="text-stone-900" />
          </button>
        </div>

        {/* Track List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tracks.map((track, i) => (
            <div 
              key={i} 
              className={`flex items-center gap-3 p-3 bg-white border-2 border-stone-900 rounded-xl shadow-[3px_3px_0px_0px_rgba(28,25,23,1)] ${
                track.status === 'downloading' ? 'ring-2 ring-[#FFDE59] ring-offset-2 ring-offset-[#FFFBEA]' : ''
              }`}
            >
              <div className="w-6 text-center font-black text-stone-400 text-sm">
                {i + 1}
              </div>
              
              <div className="w-10 h-10 rounded-lg overflow-hidden border-2 border-stone-900 bg-stone-100 flex items-center justify-center shrink-0">
                {track.thumbnail ? (
                  <img src={track.thumbnail} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Music size={16} className="text-stone-400" />
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-stone-900 truncate">
                  {track.name || 'Unknown Track'}
                </p>
              </div>

              <div className="w-6 flex justify-center shrink-0">
                {track.status === 'downloading' && (
                  <Loader2 size={16} strokeWidth={3} className="animate-spin text-[#06b6d4]" />
                )}
                {track.status === 'complete' && (
                  <CheckCircle2 size={18} strokeWidth={3} className="text-[#1DB954]" />
                )}
                {track.status === 'error' && (
                  <AlertCircle size={18} strokeWidth={3} className="text-[#E1306C]" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
