// A student is only counted in sessions that hold a mark for them, so someone
// who joins mid-term is not treated as absent from earlier sessions.
export const summarizeAttendance = (students, records) =>
  students.map((student) => {
    const marks = records.map((record) => record.marks[student.id]).filter(Boolean);
    const present = marks.filter((mark) => mark === 'present').length;
    return {
      ...student,
      present,
      total: marks.length,
      percentage: marks.length ? Math.round((present / marks.length) * 100) : null,
    };
  });
