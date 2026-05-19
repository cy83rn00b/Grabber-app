import { useState, useRef, useCallback, useEffect } from 'react';
import { MediaInfo, DownloadJob } from '../types';

export function useMediaGrabber() {
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  
  // Store the cleanup function for the progress listener
  const progressCleanupRef = useRef<(() => void) | null>(null);

  // Set up a single persistent progress listener on mount
  useEffect(() => {
    const cleanup = window.api.onProgress((data) => {
      const { downloadId, ...progressData } = data;

      setJobs((prev) =>
        prev.map((job) =>
          job.id === downloadId
            ? { ...job, progress: { ...job.progress, ...progressData } }
            : job
        )
      );
    });

    progressCleanupRef.current = cleanup;

    return () => {
      cleanup();
    };
  }, []);

  const fetchInfo = async (url: string) => {
    setIsLoading(true);
    setError(null);
    setInfo(null);
    
    try {
      const result = await window.api.fetchInfo(url);
      if (!result.success) throw new Error(result.error || 'Failed to fetch info');
      setInfo(result.data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch info');
    } finally {
      setIsLoading(false);
    }
  };

  const startDownload = async (
    url: string, 
    format: 'video' | 'audio', 
    resolution: string, 
    audioQuality: string,
    startTime?: string,
    endTime?: string
  ) => {
    setError(null);
    
    // Capture info snapshot before the async call
    const currentInfo = info;
    if (!currentInfo) return;

    try {
      const result = await window.api.startDownload({
        url,
        format,
        resolution,
        audioQuality,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
      });

      if (!result.success) throw new Error(result.error || 'Failed to start download');

      const newJob: DownloadJob = {
        id: result.downloadId!,
        url,
        title: currentInfo.title,
        thumbnail: currentInfo.thumbnail,
        format,
        progress: { status: 'starting', progress: 0 }
      };

      setJobs(prev => [...prev, newJob]);
    } catch (err: any) {
      setError(err.message || 'Failed to start download');
    }
  };

  const cancelDownload = async (downloadId: string) => {
    try {
      // Optimistically update UI to feel instant
      setJobs((prev) =>
        prev.map((job) =>
          job.id === downloadId
            ? { ...job, progress: { ...job.progress, status: 'cancelled' } }
            : job
        )
      );
      await window.api.cancelDownload(downloadId);
    } catch (err) {
      console.error('Failed to cancel download', err);
    }
  };

  const clearInfo = () => {
    setInfo(null);
    setError(null);
  };



  const clearJobs = () => {
    setJobs((prev) => prev.filter((job) => !['complete', 'error', 'cancelled'].includes(job.progress.status)));
  };

  return {
    info,
    isLoading,
    error,
    jobs,
    fetchInfo,
    startDownload,
    cancelDownload,
    clearInfo,
    clearJobs
  };
}
