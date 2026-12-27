import { summarizeAttendance } from '../src/utils/reports';

const asha = { id: 'a', name: 'Asha' };
const ravi = { id: 'r', name: 'Ravi' };

test('does not count sessions from before a student joined', () => {
  const records = [
    { marks: { a: 'present' } },
    { marks: { a: 'absent' } },
    { marks: { a: 'present', r: 'present' } },
  ];
  const [first, late] = summarizeAttendance([asha, ravi], records);
  expect(first).toMatchObject({ present: 2, total: 3, percentage: 67 });
  expect(late).toMatchObject({ present: 1, total: 1, percentage: 100 });
});

test('has no percentage when nothing was recorded', () => {
  expect(summarizeAttendance([asha], [])[0]).toMatchObject({ total: 0, percentage: null });
});
