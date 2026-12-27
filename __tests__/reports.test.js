import { isValidDate } from '../src/utils/dates';
import { summarizeAttendance } from '../src/utils/reports';

const asha = { id: 1, name: 'Asha' };
const ravi = { id: 2, name: 'Ravi' };

test('does not count sessions from before a student joined', () => {
  const sessions = [{ marks: { 1: 'p' } }, { marks: { 1: 'a' } }, { marks: { 1: 'p', 2: 'p' } }];
  const [first, late] = summarizeAttendance([asha, ravi], sessions);
  expect(first).toMatchObject({ attended: 2, total: 3, percentage: 67 });
  expect(late).toMatchObject({ attended: 1, total: 1, percentage: 100 });
});

test('counts late as attended and leaves excused out', () => {
  const sessions = [{ marks: { 1: 'l' } }, { marks: { 1: 'e' } }, { marks: { 1: 'a' } }];
  expect(summarizeAttendance([asha], sessions)[0]).toMatchObject({ attended: 1, total: 2 });
});

test('has no percentage when nothing was recorded', () => {
  expect(summarizeAttendance([asha], [])[0]).toMatchObject({ total: 0, percentage: null });
});

test('accepts only real dates', () => {
  expect(isValidDate('2028-02-29')).toBe(true);
  for (const value of ['2026-02-29', '2026-13-01', '2026-1-1', '']) {
    expect(isValidDate(value)).toBe(false);
  }
});
