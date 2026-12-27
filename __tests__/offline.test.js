import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from '../src/lib/api';
import {
  clearCache,
  discardQueued,
  flushQueue,
  getQueue,
  loadSessions,
  overwriteWithQueued,
  queueSession,
  withQueued,
} from '../src/lib/offline';

jest.mock('../src/lib/api', () => ({
  getSessions: jest.fn(),
  isSignedInAs: jest.fn(),
  saveSession: jest.fn(),
}));

const ref = { schoolId: 1, classId: 2, termId: 3, subjectId: 4 };
const item = { ...ref, date: '2026-12-01', marks: { 9: 'p' }, version: 0 };
const offline = Object.assign(new Error('No connection.'), { temporary: true, offline: true });
const conflict = Object.assign(new Error('Changed.'), { temporary: false, conflict: true });
const saved = (sent, version = sent.version + 1) => ({ id: 7, marks: sent.marks, version });

beforeEach(async () => {
  [api.getSessions, api.isSignedInAs, api.saveSession].forEach((mock) => mock.mockReset());
  api.isSignedInAs.mockResolvedValue(true);
  await AsyncStorage.clear();
});

test('keeps attendance while offline and uploads it later', async () => {
  api.saveSession.mockRejectedValueOnce(offline);
  await queueSession('u', item);
  expect(await flushQueue('u')).toHaveLength(1);

  api.saveSession.mockImplementation(async (sent) => saved(sent));
  expect(await flushQueue('u')).toEqual([]);

  api.getSessions.mockRejectedValue(offline);
  const { data, stale } = await loadSessions('u', ref);
  expect(stale).toBe(true);
  expect(data).toEqual([{ id: 7, date: '2026-12-01', marks: { 9: 'p' }, version: 1 }]);
});

test('two offline edits of a session become one upload from the original version', async () => {
  await queueSession('u', { ...item, version: 5 });
  await queueSession('u', { ...item, version: 5, marks: { 9: 'a', 10: 'p' } });
  const queue = await getQueue('u');
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({ version: 5, marks: { 9: 'a', 10: 'p' } });
});

test('an edit made during an upload is not lost', async () => {
  let finish;
  api.saveSession.mockImplementationOnce(
    (sent) => new Promise((resolve) => (finish = () => resolve(saved(sent))))
  );
  await queueSession('u', item);
  const upload = flushQueue('u');
  for (let tries = 0; !finish && tries < 100; tries += 1) await new Promise((resolve) => setTimeout(resolve));
  await queueSession('u', { ...item, marks: { 9: 'a' } });
  finish();
  expect(await upload).toMatchObject([{ version: 1, marks: { 9: 'a' } }]);
});

test('a conflict waits for a decision and does not block other uploads', async () => {
  await queueSession('u', item);
  await queueSession('u', { ...item, date: '2026-12-02' });
  api.saveSession.mockImplementation(async (sent) => {
    if (sent.date === item.date && sent.version === 0) throw conflict;
    return saved(sent);
  });
  const [stuck, ...rest] = await flushQueue('u');
  expect(rest).toEqual([]);
  expect(stuck).toMatchObject({ date: item.date, conflict: true });

  api.getSessions.mockResolvedValue([{ date: item.date, marks: { 9: 'a' }, version: 3 }]);
  expect(await overwriteWithQueued('u', stuck)).toEqual([]);
  expect(api.saveSession).toHaveBeenLastCalledWith(
    expect.objectContaining({ version: 3, marks: { 9: 'p' } })
  );
});

test('discarding removes the waiting marks', async () => {
  await queueSession('u', item);
  const [{ key }] = await getQueue('u');
  expect(await discardQueued('u', key)).toEqual([]);
});

test('does not upload under another account, and keeps the queue after sign-out', async () => {
  await queueSession('u', item);
  api.isSignedInAs.mockResolvedValue(false);
  await flushQueue('u');
  expect(api.saveSession).not.toHaveBeenCalled();
  await clearCache('u');
  expect(await getQueue('u')).toHaveLength(1);
  expect(await getQueue('someone-else')).toEqual([]);
});

test('waiting marks are shown on top of saved ones', () => {
  const sessions = [{ date: item.date, marks: { 8: 'a', 9: 'a' }, version: 1 }];
  const [shown] = withQueued(sessions, [item], ref);
  expect(shown).toMatchObject({ marks: { 8: 'a', 9: 'p' }, waiting: true });
});
