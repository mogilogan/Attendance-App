// Keeps a copy of what was last loaded, and a queue of attendance that still has
// to be uploaded. Both are stored per account, so people can share a phone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSessions, isSignedInAs, saveSession } from './api';

const CACHE = 'cache';
const QUEUE = 'queue';
const USER = 'attendance:user';

const read = async (key, fallback) => {
  const value = await AsyncStorage.getItem(key);
  return value ? JSON.parse(value) : fallback;
};
const write = (key, value) => AsyncStorage.setItem(key, JSON.stringify(value));

const cacheKey = (userId, name) => `attendance:${CACHE}:${userId}:${name}`;
const queueKey = (userId) => `attendance:${QUEUE}:${userId}`;

export const getRememberedUser = () => read(USER, null);
export const rememberUser = (user) =>
  user ? write(USER, { id: user.id, email: user.email }) : AsyncStorage.removeItem(USER);

export const readCache = (userId, name) => read(cacheKey(userId, name), null);
export const writeCache = (userId, name, value) => write(cacheKey(userId, name), value);

export const clearCache = async (userId) => {
  const keys = await AsyncStorage.getAllKeys();
  const prefix = cacheKey(userId, '');
  await Promise.all(
    keys.filter((key) => key.startsWith(prefix)).map((key) => AsyncStorage.removeItem(key))
  );
};

// Removes everything kept for an account, including marks that were not uploaded.
export const forgetAccount = async (userId) => {
  await clearCache(userId);
  await AsyncStorage.removeItem(queueKey(userId));
};

const refName = ({ classId, termId, subjectId }) => `sessions:${classId}:${termId}:${subjectId}`;
const itemKey = (item) => `${refName(item)}:${item.date}`;

export const getQueue = (userId) => read(queueKey(userId), []);

// Changes to the queue run one after another so none is lost.
let lastChange = Promise.resolve();
const changeQueue = (userId, change) => {
  const next = lastChange.then(async () => {
    const queue = change(await getQueue(userId));
    await write(queueKey(userId), queue);
    return queue;
  });
  lastChange = next.catch(() => {});
  return next;
};

export const queueSession = (userId, item) =>
  changeQueue(userId, (queue) => {
    const key = itemKey(item);
    const waiting = queue.find((other) => other.key === key);
    const added = {
      ...item,
      key,
      // Keep the version this phone started from, not one it only holds locally.
      version: waiting ? waiting.version : item.version,
      marks: { ...waiting?.marks, ...item.marks },
      revision: (waiting?.revision || 0) + 1,
    };
    return [...queue.filter((other) => other.key !== key), added];
  });

export const discardQueued = (userId, key) =>
  changeQueue(userId, (queue) => queue.filter((item) => item.key !== key));

const storeSaved = async (userId, item, saved) => {
  const name = refName(item);
  const sessions = (await readCache(userId, name)) || [];
  await writeCache(userId, name, [
    ...sessions.filter((session) => session.date !== item.date),
    { id: saved.id, date: item.date, marks: saved.marks, version: saved.version },
  ]);
};

const upload = async (userId) => {
  for (const item of await getQueue(userId)) {
    if (item.error) continue;
    // Never upload one person's marks under the account of the next.
    if (!(await isSignedInAs(userId))) break;
    try {
      const saved = await saveSession(item);
      await storeSaved(userId, item, saved);
      await changeQueue(userId, (queue) =>
        queue.flatMap((other) => {
          if (other.key !== item.key) return [other];
          // Edited again while uploading: send the newer marks next time.
          return other.revision === item.revision ? [] : [{ ...other, version: saved.version }];
        })
      );
    } catch (error) {
      if (error.temporary !== false) break;
      await changeQueue(userId, (queue) =>
        queue.map((other) =>
          other.key === item.key && other.revision === item.revision
            ? { ...other, error: error.message, conflict: error.conflict }
            : other
        )
      );
    }
  }
  return getQueue(userId);
};

const running = new Map();
// Uploads what is waiting and returns what is left. A call made during an upload
// runs once more afterwards, so it covers items queued in the meantime.
export const flushQueue = (userId) => {
  const next = (running.get(userId) || Promise.resolve()).catch(() => {}).then(() => upload(userId));
  running.set(userId, next);
  return next;
};

// Replaces what someone else saved with this phone's marks.
export const overwriteWithQueued = async (userId, item) => {
  const sessions = await getSessions(item);
  const current = sessions.find((session) => session.date === item.date);
  await changeQueue(userId, (queue) =>
    queue.map((other) =>
      other.key === item.key
        ? { ...other, version: current?.version || 0, error: undefined, conflict: undefined }
        : other
    )
  );
  return flushQueue(userId);
};

// Saved sessions with this phone's waiting changes on top.
export const withQueued = (sessions, queue, ref) => {
  const name = refName(ref);
  const waiting = queue.filter((item) => refName(item) === name);
  const dates = new Set(waiting.map((item) => item.date));
  return [
    ...sessions.filter((session) => !dates.has(session.date)),
    ...waiting.map((item) => {
      const saved = sessions.find((session) => session.date === item.date);
      return {
        date: item.date,
        version: item.version,
        marks: { ...saved?.marks, ...item.marks },
        waiting: true,
      };
    }),
  ];
};

// Renewing an expired sign-in can take half a minute without a connection.
const PATIENCE_MS = 8000;
const inTime = (work) => {
  let timer;
  const limit = new Promise((resolve, reject) => {
    timer = setTimeout(
      () =>
        reject(
          Object.assign(new Error('No connection. Check your internet and try again.'), {
            temporary: true,
            offline: true,
          })
        ),
      PATIENCE_MS
    );
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
};

// Waits a short while for uploads. Slower ones carry on in the background.
export const flushSoon = (userId) => inTime(flushQueue(userId)).catch(() => getQueue(userId));

// Tries the server, and falls back to the copy on this phone when offline.
export const loadWithCache = async (userId, name, load) => {
  try {
    const data = await inTime(load());
    await writeCache(userId, name, data);
    return { data, stale: false };
  } catch (error) {
    if (!error.temporary) throw error;
    const data = await readCache(userId, name);
    if (!data) throw error;
    return { data, stale: true };
  }
};

export const loadSessions = (userId, ref) =>
  loadWithCache(userId, refName(ref), () => getSessions(ref));
