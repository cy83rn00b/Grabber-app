import React, { useState, useEffect } from 'react';
import { DownloadJob } from '../types';
import { ChevronUp, ChevronDown, XCircle, CheckCircle2, Loader2, Music, Video, AlertCircle, RefreshCw, FolderOpen, Trash2 } from 'lucide-react';

interface QueuePanelProps {
  jobs: DownloadJob[];
  cancelDownload: (id: string) => void;
  clearJobs: () => void;
}

export function QueuePanel({ jobs, cancelDownload, clearJobs }: QueuePanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  
  const prevJobsLengthRef = React.useRef(jobs.length);

  const activeJobs = jobs.filter(j => !['complete', 'error', 'cancelled'].includes(j.progress.status));

  // Auto-expand and un-dismiss when new job arrives
  useEffect(() => {
    if (jobs.length > prevJobsLengthRef.current) {
      setIsExpanded(true);
      setIsDismissed(false);
    }
    prevJobsLengthRef.current = jobs.length;
  }, [jobs.length]);

  if (jobs.length === 0 || isDismissed) return null;

  return (
    <div className={`fixed bottom-0 left-0 w-full sm:w-[420px] sm:left-auto sm:right-6 sm:bottom-6 z-40 transition-all duration-300 ease-spring ${isExpanded ? 'translate-y-0' : 'translate-y-[calc(100%-52px)] sm:translate-y-[calc(100%-56px)]'}`}>
      
      <div className="bg-white border-t-2 sm:border-2 border-stone-900 sm:rounded-2xl shadow-[0px_-4px_0px_0px_rgba(28,25,23,1)] sm:shadow-[4px_4px_0px_0px_rgba(28,25,23,1)] flex flex-col max-h-[60vh] sm:max-h-[500px]">
        
        {/* Header */}
        <div className="w-full bg-[#FFDE59] px-5 py-3.5 flex items-center justify-between font-black uppercase tracking-widest text-stone-900 sm:rounded-t-[14px] border-b-2 border-stone-900 text-sm">
          <div 
            className="flex items-center gap-3 flex-1 cursor-pointer"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {activeJobs.length > 0 ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>Downloads ({activeJobs.length} active)</span>
          </div>
          <div className="flex items-center gap-2 pl-2">
            <button 
              onClick={(e) => { e.stopPropagation(); setIsDismissed(true); }}
              className="text-stone-900 hover:text-red-600 transition-colors p-1"
              title="Dismiss Panel"
            >
              <XCircle size={20} strokeWidth={2.5} />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); setIsExpanded(!isExpanded); }}
              className="text-stone-900 transition-colors p-1"
              title={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? <ChevronDown size={20} strokeWidth={2.5} /> : <ChevronUp size={20} strokeWidth={2.5} />}
            </button>
          </div>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto bg-[#FFFBEA] p-3 flex flex-col gap-2.5 sm:rounded-b-[14px]">
          {[...jobs].reverse().map(job => {
            const isDone = job.progress.status === 'complete';
            const isError = job.progress.status === 'error';
            const isCancelled = job.progress.status === 'cancelled';
            const isProcessing = ['processing', 'zipping'].includes(job.progress.status);
            const isActive = !isDone && !isError && !isCancelled;
            
            return (
              <div key={job.id} className={`bg-white border-2 border-stone-900 rounded-xl p-3 shadow-[2px_2px_0px_0px_rgba(28,25,23,1)] flex gap-3 transition-all ${isDone ? 'opacity-60' : ''}`}>
                
                {/* Thumbnail */}
                <div className="w-11 h-11 rounded-lg bg-stone-100 border-2 border-stone-900 overflow-hidden flex-shrink-0">
                  {job.thumbnail ? (
                    <img src={job.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-300">
                      {job.format === 'video' ? <Video size={18} /> : <Music size={18} />}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <h4 className="font-bold text-sm truncate text-stone-900 leading-tight">{job.title}</h4>
                  
                  <div className="flex items-center justify-between mt-0.5">
                    <span className={`text-[10px] font-black uppercase tracking-wider ${isDone ? 'text-green-600' : isError ? 'text-red-500' : isCancelled ? 'text-stone-400' : 'text-stone-500'}`}>
                      {isDone ? '✓ COMPLETE' : isError ? '✕ FAILED' : isCancelled ? 'CANCELLED' : isProcessing ? 'PROCESSING...' : `${job.progress.progress}%`}
                    </span>
                    {isActive && job.progress.speed && (
                      <span className="text-[10px] font-bold text-stone-400">{job.progress.speed}</span>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {isActive && (
                    <div className="h-1.5 w-full bg-stone-100 rounded-full mt-1 overflow-hidden border border-stone-200">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${isProcessing ? 'bg-blue-400 animate-pulse' : 'bg-[#FFDE59]'}`} 
                        style={{ width: isProcessing ? '100%' : `${job.progress.progress}%` }} 
                      />
                    </div>
                  )}
                </div>

                {/* Action */}
                <div className="flex items-center justify-center pl-1 shrink-0">
                  {isActive ? (
                    <button 
                      onClick={() => cancelDownload(job.id)}
                      className="text-stone-300 hover:text-red-500 transition-colors p-1"
                      title="Cancel Download"
                    >
                      <XCircle size={18} strokeWidth={2.5} />
                    </button>
                  ) : isDone ? (
                    <CheckCircle2 size={18} className="text-green-500" />
                  ) : (
                    <AlertCircle size={18} className="text-red-400" />
                  )}
                </div>

              </div>
            );
          })}

          {/* Panel Footer Actions */}
          <div className="flex gap-2 mt-1">
            <button
              onClick={() => window.api.openDownloadsFolder()}
              className="flex-1 py-2.5 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-700 border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-xl transition-all"
            >
              <FolderOpen size={14} />
              Open Folder
            </button>
            <button
              onClick={clearJobs}
              className="flex-1 py-2.5 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-700 border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-xl transition-all"
            >
              <Trash2 size={14} />
              Clear
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
