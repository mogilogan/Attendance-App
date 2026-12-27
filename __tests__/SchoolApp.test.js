import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import SchoolApp from '../src/screens/SchoolApp';
import {
  addStudent,
  addSubject,
  addTerm,
  registerSchool,
  saveTermAttendance,
} from '../src/utils/schoolStorage';

beforeEach(() => AsyncStorage.clear());

test('offers registration, and no shared login, on first launch', async () => {
  await render(<SchoolApp />);
  expect(await screen.findByText('Register your school')).toBeTruthy();
  expect(screen.queryByText('Sign in as app user')).toBeNull();
});

test('shows a later student as not marked when an old session is opened', async () => {
  await registerSchool({
    schoolName: 'Test School',
    adminName: 'Admin',
    email: 'admin@example.com',
    password: 'secret1',
  });
  await addTerm('Term 1');
  await addSubject('Maths');
  const data = await addStudent({ name: 'Asha', studentCode: '' });
  await saveTermAttendance({
    termId: data.terms[0].id,
    subjectId: data.subjects[0].id,
    date: '2026-12-01',
    marks: { [data.students[0].id]: 'present' },
  });
  await addStudent({ name: 'Ravi', studentCode: '' });

  await render(<SchoolApp />);
  await screen.findByText('Sign in as school administrator or CR.');
  const [email, password] = screen.getAllByDisplayValue('');
  await fireEvent.changeText(email, 'admin@example.com');
  await fireEvent.changeText(password, 'secret1');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await fireEvent.press(await screen.findByText('Take attendance'));

  // A new session starts with everyone present.
  expect(screen.getByLabelText('Ravi: Present. Change status.')).toBeTruthy();
  await fireEvent.changeText(screen.getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/), '2026-12-01');
  expect(screen.getByLabelText('Asha: Present. Change status.')).toBeTruthy();
  expect(screen.getByLabelText('Ravi: Not marked. Change status.')).toBeTruthy();
});
