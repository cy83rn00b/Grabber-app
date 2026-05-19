import React, { useRef, useEffect } from 'react';
import { Link as LinkIcon, ArrowRight, Loader2 } from 'lucide-react';

interface UrlInputProps {
  url: string;
  setUrl: (url: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
}

export function UrlInput({ url, setUrl, onSubmit, isLoading }: UrlInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Listen for native paste events to bridge Electron clipboard → React state
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData?.getData('text/plain') || '';
      if (text) {
        setUrl(text);
      }
    };

    el.addEventListener('paste', handlePaste);
    return () => el.removeEventListener('paste', handlePaste);
  }, [setUrl]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !isLoading) {
      e.preventDefault();
      onSubmit();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLTextAreaElement>) => {
    const el = inputRef.current;
    if (el && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      // If it's a single line or no vertical overflow, convert scroll to horizontal
      if (el.scrollHeight <= el.clientHeight + 5) {
        el.scrollBy({ left: e.deltaY, behavior: 'smooth' });
        e.preventDefault();
      }
    }
  };

  const lineCount = Math.max(1, Math.min(url.split('\n').length, 5));

  return (
    <div className="w-full relative bg-white border-2 border-stone-900 shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] rounded-[34px] group transition-all hover:shadow-[6px_6px_0px_0px_rgba(28,25,23,1)] mt-2 overflow-hidden focus-within:bg-stone-50">
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>
      <div className="absolute top-[20px] left-[20px] flex items-center pointer-events-none transition-transform group-focus-within:rotate-12 group-focus-within:scale-110">
        <LinkIcon className="text-stone-400 group-focus-within:text-[#FFDE59]" size={24} strokeWidth={3} />
      </div>
      
      <div className="mr-[64px] overflow-hidden">
        <textarea
          ref={inputRef}
          className="block w-full bg-transparent py-[20px] pl-[56px] pr-[4px] text-lg focus:outline-none font-bold text-stone-800 placeholder-stone-400 transition-colors resize-none overflow-x-auto whitespace-pre no-scrollbar leading-tight"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={handleKeyDown}
          onWheel={handleWheel}
          placeholder="Paste one or multiple links..."
          disabled={isLoading}
          rows={lineCount}
          style={{ minHeight: '64px', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        />
      </div>
      
      <button 
        onClick={onSubmit}
        disabled={isLoading || !url.trim()}
        className="absolute top-[6px] right-[6px] bg-stone-900 text-[#FFDE59] aspect-square w-[52px] h-[52px] rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
      >
        {isLoading ? (
          <Loader2 size={24} strokeWidth={3} className="animate-spin" />
        ) : (
          <ArrowRight size={24} strokeWidth={3} />
        )}
      </button>
    </div>
  );
}
