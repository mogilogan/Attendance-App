import AsyncStorage from '@react-native-async-storage/async-storage';

const ATTENDANCE_PREFIX = '@attendance:';

const getKey = (date, subject) => `${ATTENDANCE_PREFIX}${date}:${subject}`;

export const getAttendance = async (date, subject) => {
  const value = await AsyncStorage.getItem(getKey(date, subject));
  return value ? JSON.parse(value) : null;
};

export const saveAttendance = async (date, subject, attendance) => {
  await AsyncStorage.setItem(getKey(date, subject), JSON.stringify(attendance));
};

export const getAttendanceDates = async () => {
  const keys = await AsyncStorage.getAllKeys();
  const dates = new Set();

  keys.forEach((key) => {
    if (!key.startsWith(ATTENDANCE_PREFIX)) return;
    const date = key.slice(ATTENDANCE_PREFIX.length).split(':')[0];
    dates.add(date);
  });

  return Array.from(dates).sort();
};

export const getSubjectsForDate = async (date) => {
  const keys = await AsyncStorage.getAllKeys();
  const prefix = `${ATTENDANCE_PREFIX}${date}:`;

  return keys
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length))
    .sort();
};

export const getSubjectAttendancePercentages = async (subject, studentNames) => {
  const keys = await AsyncStorage.getAllKeys();
  const suffix = `:${subject}`;
  const records = [];

  for (const key of keys) {
    if (!key.startsWith(ATTENDANCE_PREFIX) || !key.endsWith(suffix)) continue;
    const value = await AsyncStorage.getItem(key);
    if (value) records.push(JSON.parse(value));
  }

  if (records.length === 0) return null;

  return studentNames.map((name) => {
    const presentCount = records.filter((record) => record[name] === 'present').length;
    return Math.round((presentCount / records.length) * 100);
  });
};
