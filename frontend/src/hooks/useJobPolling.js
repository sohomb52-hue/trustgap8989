import { useEffect, useState } from 'react';
import { trustgapApi } from '../services/apiClient';

export function useJobPolling(jobId, onComplete) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!jobId) {
      setJob(null);
      return undefined;
    }

    const controller = new AbortController();
    let timer = null;
    let active = true;

    const poll = async () => {
      try {
        const status = await trustgapApi.getJobStatus(jobId, controller.signal);
        if (!active) return;
        setJob(status);
        if (status.status === 'completed' || status.status === 'failed') {
          if (onComplete) onComplete(status);
          return;
        }
        timer = setTimeout(poll, 1200);
      } catch (err) {
        if (err.name !== 'AbortError' && active) {
          setError(err.message);
        }
      }
    };

    poll();

    return () => {
      active = false;
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [jobId, onComplete]);

  return { job, error };
}
