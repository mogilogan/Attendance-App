export const MARK_LABELS = { p: 'Present', a: 'Absent', l: 'Late', e: 'Excused' };

// Late counts as attended. Excused sessions, and sessions without a mark for the
// student, are left out, so joining mid-term does not count as being absent.
export const summarizeAttendance = (students, sessions) =>
  students.map((student) => {
    const marks = sessions
      .map((session) => session.marks[student.id])
      .filter((mark) => mark && mark !== 'e');
    const attended = marks.filter((mark) => mark !== 'a').length;
    return {
      ...student,
      attended,
      total: marks.length,
      percentage: marks.length ? Math.round((attended / marks.length) * 100) : null,
    };
  });
