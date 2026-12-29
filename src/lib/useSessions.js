import { useEffect, useMemo, useState } from 'react';
import { loadSessions, withQueued } from './offline';

const NONE = [];

// Sessions of one class, term and subject, including those waiting to upload.
export const useSessions = (userId, ref, queue, revision) => {
  const { schoolId, classId, termId, subjectId } = ref;
  const name = [schoolId, classId, termId, subjectId].join(':');
  const ready = Boolean(classId && termId && subjectId);
  const [result, setResult] = useState({});

  useEffect(() => {
    if (!ready) return undefined;
    let current = true;
    loadSessions(userId, { schoolId, classId, termId, subjectId })
      .then(({ data, stale }) => current && setResult({ name, data, stale }))
      .catch(
        (error) =>
          current &&
          setResult({ name, data: NONE, stale: true, error: error.offline ? '' : error.message })
      );
    return () => {
      current = false;
    };
    // Uploads change the saved sessions. `revision` goes up when they may have changed.
  }, [userId, name, ready, queue, revision]);

  const loaded = result.name === name;
  const data = loaded ? result.data : NONE;
  const sessions = useMemo(
    () => withQueued(data, queue, { classId, termId, subjectId }),
    [data, queue, classId, termId, subjectId]
  );
  return { sessions, loading: ready && !loaded, stale: loaded && result.stale, error: result.error };
};
