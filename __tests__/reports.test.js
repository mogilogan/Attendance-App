import { addDays, addMonths, monthWeeks } from '../src/utils/dates';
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

test('moves between days and months', () => {
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  expect(addMonths('2026-12', 1)).toBe('2027-01');
});

test('lays out a month in weeks starting on Monday', () => {
  const weeks = monthWeeks('2026-12');
  expect(weeks[0].slice(0, 2)).toEqual([null, '2026-12-01']);
  expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  expect(weeks.every((week) => week.length === 7)).toBe(true);
});
