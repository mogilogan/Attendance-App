import { parseTable, readStudents, toCsv } from '../src/utils/spreadsheet';
import { reportRows, summarizeAttendance } from '../src/utils/reports';

test('reads quoted CSV and pasted cells', () => {
  expect(parseTable('\uFEFF"Rao, Asha","say ""hi"""\r\n\r\nRavi,2')).toEqual([
    ['Rao, Asha', 'say "hi"'],
    ['Ravi', '2'],
  ]);
  expect(parseTable('Asha\t1\nRao, Ravi\t2')).toEqual([['Asha', '1'], ['Rao, Ravi', '2']]);
});

test('finds the name and ID columns from the header', () => {
  const { students } = readStudents('Roll No,Section,Student Name\n7,A,Asha\n,A,Ravi');
  expect(students).toEqual([
    { name: 'Asha', studentCode: '7' },
    { name: 'Ravi', studentCode: '' },
  ]);
});

test('uses the first two columns when there is no header', () => {
  expect(readStudents('Asha\nRavi').students).toHaveLength(2);
  expect(readStudents('Asha,7').students).toEqual([{ name: 'Asha', studentCode: '7' }]);
});

test('skips rows without a name and repeated IDs', () => {
  const { students, skipped } = readStudents('Asha,X1\n,5\nRavi,x1\nMeena,OLD', ['old']);
  expect(students).toEqual([{ name: 'Asha', studentCode: 'X1' }]);
  expect(skipped.map((row) => row.line)).toEqual([2, 3, 4]);
});

test('exports marks by date and keeps names from running as formulas', () => {
  const students = [{ id: 1, name: '=SUM(A1)', student_code: 'a,b' }];
  const sessions = [
    { date: '2026-12-02', marks: { 1: 'a' } },
    { date: '2026-12-01', marks: { 1: 'l' } },
  ];
  expect(toCsv(reportRows(summarizeAttendance(students, sessions), sessions))).toBe(
    '\uFEFFStudent,Student ID,2026-12-01,2026-12-02,Attended,Counted,%\r\n' +
      '\'=SUM(A1),"a,b",Late,Absent,1,2,50\r\n'
  );
});
