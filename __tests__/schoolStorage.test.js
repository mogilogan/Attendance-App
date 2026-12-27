import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addCr,
  addStudent,
  addSubject,
  addTerm,
  authenticateAccount,
  closeTerm,
  getSchoolData,
  registerSchool,
  saveTermAttendance,
} from '../src/utils/schoolStorage';

const admin = {
  schoolName: 'Test School',
  adminName: 'Admin',
  email: 'Admin@Example.com',
  password: 'secret1',
};

beforeEach(() => AsyncStorage.clear());

const setUp = async () => {
  await registerSchool(admin);
  await addTerm('Term 1');
  await addSubject('Maths');
  const data = await addStudent({ name: 'Asha', studentCode: '1' });
  return {
    termId: data.terms[0].id,
    subjectId: data.subjects[0].id,
    asha: data.students[0].id,
    date: '2026-12-01',
  };
};

test('registers one school with an empty roster', async () => {
  const data = await registerSchool(admin);
  expect(data.students).toEqual([]);
  await expect(registerSchool(admin)).rejects.toThrow('already registered');
});

test('signs in registered accounts only', async () => {
  await expect(authenticateAccount('a@b.co', 'secret1')).rejects.toThrow('Register a school');
  await registerSchool(admin);
  await addCr({ name: 'Rep', email: 'rep@example.com', password: 'secret2' });

  const account = await authenticateAccount('admin@example.com', 'secret1');
  expect(account.role).toBe('admin');
  expect(account.password).toBeUndefined();
  expect((await authenticateAccount('rep@example.com', 'secret2')).role).toBe('cr');
  await expect(authenticateAccount('admin@example.com', 'wrong')).rejects.toThrow('incorrect');
});

test('rejects duplicate student IDs, subjects and terms', async () => {
  await setUp();
  await expect(addStudent({ name: 'Other', studentCode: '1' })).rejects.toThrow('student ID');
  await expect(addSubject(' maths ')).rejects.toThrow('already been added');
  await expect(addTerm('TERM 1')).rejects.toThrow('already exists');
});

test('saving the same session twice updates it', async () => {
  const { asha, ...session } = await setUp();
  await saveTermAttendance({ ...session, marks: { [asha]: 'present' } });
  await saveTermAttendance({ ...session, marks: { [asha]: 'absent' } });
  const { attendance } = await getSchoolData();
  expect(attendance).toHaveLength(1);
  expect(attendance[0].marks).toEqual({ [asha]: 'absent' });
});

test('editing an old session leaves a later student unmarked', async () => {
  const { asha, ...session } = await setUp();
  await saveTermAttendance({ ...session, marks: { [asha]: 'present' } });
  await addStudent({ name: 'Ravi', studentCode: '2' });

  await saveTermAttendance({ ...session, marks: { [asha]: 'absent' } });
  expect((await getSchoolData()).attendance[0].marks).toEqual({ [asha]: 'absent' });
  await expect(saveTermAttendance({ ...session, marks: {} })).rejects.toThrow('every student');
  await expect(
    saveTermAttendance({ ...session, date: '2026-12-02', marks: { [asha]: 'present' } })
  ).rejects.toThrow('every student');
});

test('rejects invalid dates and closed terms', async () => {
  const { asha, ...session } = await setUp();
  const marks = { [asha]: 'present' };
  await expect(
    saveTermAttendance({ ...session, date: '2026-02-30', marks })
  ).rejects.toThrow('valid attendance date');
  await closeTerm(session.termId);
  await expect(saveTermAttendance({ ...session, marks })).rejects.toThrow('open term');
});
