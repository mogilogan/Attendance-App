import AsyncStorage from '@react-native-async-storage/async-storage';
import localAuth from '../data/localAuth.json';

const SCHOOL_KEY = '@attendance-school:v1';
const LEGACY_ATTENDANCE_PREFIX = '@attendance:';

const createId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const normalize = (value) => value.trim().toLocaleLowerCase();

const readSchool = async () => {
  const value = await AsyncStorage.getItem(SCHOOL_KEY);
  return value ? JSON.parse(value) : null;
};

const writeSchool = async (school) => {
  await AsyncStorage.setItem(SCHOOL_KEY, JSON.stringify(school));
};

const updateSchool = async (update) => {
  const school = await readSchool();
  if (!school) throw new Error('Register a school before changing school data.');
  update(school);
  await writeSchool(school);
  return school;
};

const isValidDate = (date) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

const importLegacyAttendance = async () => {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) =>
    key.startsWith(LEGACY_ATTENDANCE_PREFIX)
  );
  const students = [];
  const subjects = [];
  const terms = [];
  const attendance = [];
  const studentIds = new Map();
  const subjectIds = new Map();
  let historyTermId;

  for (const key of keys) {
    const legacyId = key.slice(LEGACY_ATTENDANCE_PREFIX.length);
    const separatorIndex = legacyId.indexOf(':');
    if (separatorIndex < 0) continue;

    const date = legacyId.slice(0, separatorIndex);
    const subjectName = legacyId.slice(separatorIndex + 1).trim();
    if (!isValidDate(date) || !subjectName) continue;

    const value = await AsyncStorage.getItem(key);
    if (!value) continue;

    const legacyMarks = JSON.parse(value);
    if (!legacyMarks || typeof legacyMarks !== 'object' || Array.isArray(legacyMarks)) {
      continue;
    }

    const marks = {};
    for (const [studentName, status] of Object.entries(legacyMarks)) {
      if (status !== 'present' && status !== 'absent') continue;
      const normalizedName = normalize(studentName);
      let studentId = studentIds.get(normalizedName);
      if (!studentId) {
        studentId = createId('student');
        studentIds.set(normalizedName, studentId);
        students.push({ id: studentId, name: studentName.trim(), studentCode: '' });
      }
      marks[studentId] = status;
    }
    if (Object.keys(marks).length === 0) continue;

    const normalizedSubject = normalize(subjectName);
    let subjectId = subjectIds.get(normalizedSubject);
    if (!subjectId) {
      subjectId = createId('subject');
      subjectIds.set(normalizedSubject, subjectId);
      subjects.push({ id: subjectId, name: subjectName });
    }

    if (!historyTermId) {
      historyTermId = createId('term');
      terms.push({
        id: historyTermId,
        name: 'Imported attendance history',
        status: 'closed',
        createdAt: new Date().toISOString(),
        closedAt: new Date().toISOString(),
      });
    }

    attendance.push({
      id: createId('attendance'),
      termId: historyTermId,
      date,
      subjectId,
      marks,
      updatedAt: new Date().toISOString(),
    });
  }

  return { students, subjects, terms, attendance };
};

export const getSchoolData = readSchool;

export const registerSchool = async ({ schoolName, adminName, email, password }) => {
  const currentSchool = await readSchool();
  if (currentSchool) throw new Error('A school is already registered on this device.');

  const name = schoolName.trim();
  const administrator = adminName.trim();
  const normalizedEmail = email.trim().toLocaleLowerCase();
  if (!name || !administrator || !normalizedEmail || !password) {
    throw new Error('Complete every registration field.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid administrator email address.');
  }
  if (password.length < 6) throw new Error('Use a password with at least 6 characters.');

  const imported = await importLegacyAttendance();
  const school = {
    version: 1,
    school: { id: createId('school'), name },
    accounts: [
      {
        id: createId('admin'),
        name: administrator,
        email: normalizedEmail,
        password,
        role: 'admin',
      },
    ],
    students: imported.students,
    subjects: imported.subjects,
    terms: imported.terms,
    attendance: imported.attendance,
  };
  await writeSchool(school);
  return school;
};

export const authenticateAccount = async (email, password) => {
  const normalizedEmail = email.trim().toLocaleLowerCase();
  let school = await readSchool();

  if (
    normalizedEmail === localAuth.email.trim().toLocaleLowerCase() &&
    password === localAuth.password
  ) {
    if (!school) {
      school = {
        version: 1,
        school: { id: createId('school'), name: 'Attendance App' },
        accounts: [],
        students: [],
        subjects: [],
        terms: [],
        attendance: [],
      };
      await writeSchool(school);
    }

    return {
      id: 'app-user',
      name: 'App user',
      email: normalizedEmail,
      role: 'cr',
    };
  }

  if (!school) throw new Error('Register a school before signing in.');
  const account = school.accounts.find(
    (item) =>
      item.email === normalizedEmail && item.password === password
  );
  if (!account) throw new Error('Email or password is incorrect.');
  return { ...account, password: undefined };
};

export const addCr = async ({ name, email, password }) =>
  updateSchool((school) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLocaleLowerCase();
    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Enter the CR name, email, and temporary password.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Enter a valid CR email address.');
    }
    if (password.length < 6) throw new Error('Use a password with at least 6 characters.');
    if (school.accounts.some((account) => account.email === cleanEmail)) {
      throw new Error('An account already uses this email address.');
    }
    school.accounts.push({
      id: createId('cr'),
      name: cleanName,
      email: cleanEmail,
      password,
      role: 'cr',
    });
  });

export const addStudent = async ({ name, studentCode }) =>
  updateSchool((school) => {
    const cleanName = name.trim();
    const cleanCode = studentCode.trim();
    if (!cleanName) throw new Error('Enter the student name.');
    if (
      cleanCode &&
      school.students.some(
        (student) => student.studentCode && normalize(student.studentCode) === normalize(cleanCode)
      )
    ) {
      throw new Error('A student already uses this student ID.');
    }
    school.students.push({
      id: createId('student'),
      name: cleanName,
      studentCode: cleanCode,
    });
  });

export const addSubject = async (name) =>
  updateSchool((school) => {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Enter the subject name.');
    if (school.subjects.some((subject) => normalize(subject.name) === normalize(cleanName))) {
      throw new Error('This subject has already been added.');
    }
    school.subjects.push({ id: createId('subject'), name: cleanName });
  });

export const addTerm = async (name) =>
  updateSchool((school) => {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Enter a term name.');
    if (school.terms.some((term) => normalize(term.name) === normalize(cleanName))) {
      throw new Error('A term with this name already exists.');
    }
    school.terms.push({
      id: createId('term'),
      name: cleanName,
      status: 'open',
      createdAt: new Date().toISOString(),
      closedAt: null,
    });
  });

export const closeTerm = async (termId) =>
  updateSchool((school) => {
    const term = school.terms.find((item) => item.id === termId);
    if (!term) throw new Error('The selected term could not be found.');
    if (term.status === 'closed') return;
    term.status = 'closed';
    term.closedAt = new Date().toISOString();
  });

export const saveTermAttendance = async ({ termId, date, subjectId, marks }) =>
  updateSchool((school) => {
    const term = school.terms.find((item) => item.id === termId);
    if (!term || term.status !== 'open') {
      throw new Error('Attendance can only be saved for an open term.');
    }
    if (!isValidDate(date)) throw new Error('Select a valid attendance date.');
    if (!school.subjects.some((subject) => subject.id === subjectId)) {
      throw new Error('Select a valid subject.');
    }
    const activeStudentIds = new Set(school.students.map((student) => student.id));
    const validMarks = Object.fromEntries(
      Object.entries(marks).filter(
        ([studentId, status]) =>
          activeStudentIds.has(studentId) &&
          (status === 'present' || status === 'absent')
      )
    );
    if (Object.keys(validMarks).length !== activeStudentIds.size) {
      throw new Error('Set attendance for every student before saving.');
    }

    const existing = school.attendance.find(
      (record) =>
        record.termId === termId &&
        record.date === date &&
        record.subjectId === subjectId
    );
    if (existing) {
      existing.marks = validMarks;
      existing.updatedAt = new Date().toISOString();
    } else {
      school.attendance.push({
        id: createId('attendance'),
        termId,
        date,
        subjectId,
        marks: validMarks,
        updatedAt: new Date().toISOString(),
      });
    }
  });
