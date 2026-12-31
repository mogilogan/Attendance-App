import { createResetClient, supabase } from './supabase';

const MESSAGES = {
  23505: 'That name or ID is already used.',
  23503: 'This still has students or attendance, so it cannot be deleted.',
  23514: 'Fill in every field, and keep names under 120 characters.',
};

export class ApiError extends Error {
  constructor(message, { status, code }) {
    super(message);
    this.code = code;
    // The request never got a real answer, or the sign-in has to be renewed first.
    this.temporary = !status || status === 401 || status === 408 || status === 429 || status >= 500;
    this.offline = !status;
    this.conflict = status === 409 && code === 'PT409';
  }
}

const unwrap = ({ data, error, status }) => {
  if (!error) return data;
  const message = status
    ? MESSAGES[error.code] || error.message
    : 'No connection. Check your internet and try again.';
  throw new ApiError(message || 'The server had a problem. Try again.', {
    status,
    code: error.code,
  });
};

// The server returns at most 1,000 rows per request.
const PAGE = 1000;
const selectAll = async (table, schoolId, columns, filter = (query) => query) => {
  const rows = [];
  for (;;) {
    const page = unwrap(
      await filter(supabase.from(table).select(columns).eq('school_id', schoolId))
        .order('id')
        .range(rows.length, rows.length + PAGE - 1)
        // The copy on the phone is shown instead, sooner than retries would finish.
        .retry(false)
    );
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
};

const authResult = ({ data, error }) => {
  if (error) {
    throw new ApiError(
      error.status ? error.message : 'No connection. Check your internet and try again.',
      { status: error.status, code: error.code }
    );
  }
  return data;
};

export const signUp = async (email, password) =>
  authResult(await supabase.auth.signUp({ email: email.trim(), password }));

export const signIn = async (email, password) =>
  authResult(await supabase.auth.signInWithPassword({ email: email.trim(), password }));

export const sendResetCode = async (email) =>
  authResult(await supabase.auth.resetPasswordForEmail(email.trim()));

// A code works once. If the new password is then refused, `reset` remembers that the
// code was accepted, so the person can try another password.
let reset = null;
export const resetPassword = async (email, code, password) => {
  const address = email.trim().toLowerCase();
  if (reset?.address !== address || reset.code !== code.trim()) {
    const client = createResetClient();
    authResult(
      await client.auth.verifyOtp({ email: address, token: code.trim(), type: 'recovery' })
    );
    reset = { address, code: code.trim(), client };
  }
  authResult(await reset.client.auth.updateUser({ password }));
  reset = null;
  await signIn(address, password);
};

// Local scope works offline, and leaves the person's other devices signed in.
export const signOut = () => supabase.auth.signOut({ scope: 'local' });

export const isSignedInAs = async (userId) =>
  (await supabase.auth.getSession()).data.session?.user.id === userId;

export const getMemberships = async (userId) =>
  unwrap(
    await supabase
      .from('members')
      .select('school_id, name, role, schools(name)')
      .eq('user_id', userId)
      .order('school_id')
      .retry(false)
  ).map((row) => ({
    schoolId: row.school_id,
    schoolName: row.schools.name,
    name: row.name,
    role: row.role,
  }));

export const getSchool = async ({ schoolId, role }) => {
  const isAdmin = role === 'admin';
  const [classes, subjects, terms, students, members, staff, invites] = await Promise.all([
    selectAll('classes', schoolId, 'id, name'),
    selectAll('subjects', schoolId, 'id, name'),
    selectAll('terms', schoolId, 'id, name, closed_at'),
    selectAll('students', schoolId, 'id, class_id, name, student_code, active'),
    isAdmin
      ? supabase.from('members').select('user_id, name, role').eq('school_id', schoolId).then(unwrap)
      : [],
    isAdmin
      ? supabase.from('class_staff').select('class_id, user_id').eq('school_id', schoolId).then(unwrap)
      : [],
    isAdmin
      ? supabase
          .from('invites')
          .select('code, name, role, expires_at')
          .eq('school_id', schoolId)
          .gt('expires_at', new Date().toISOString())
          .then(unwrap)
      : [],
  ]);
  students.sort((left, right) => left.name.localeCompare(right.name));
  return { classes, subjects, terms, students, members, staff, invites };
};

const rpc = async (name, params) => unwrap(await supabase.rpc(name, params));

export const createSchool = (schoolName, adminName) =>
  rpc('create_school', { p_school_name: schoolName, p_admin_name: adminName });

export const redeemInvite = (code) => rpc('redeem_invite', { p_code: code });

export const createInvite = (schoolId, { name, role, classIds }) =>
  rpc('create_invite', {
    p_school: schoolId,
    p_name: name,
    p_role: role,
    p_class_ids: classIds,
  });

export const cancelInvite = async (code) =>
  unwrap(await supabase.from('invites').delete().eq('code', code));

const insert = async (table, rows) => unwrap(await supabase.from(table).insert(rows));

export const addClass = (schoolId, name) =>
  insert('classes', { school_id: schoolId, name: name.trim() });
export const addSubject = (schoolId, name) =>
  insert('subjects', { school_id: schoolId, name: name.trim() });
export const addTerm = (schoolId, name) =>
  insert('terms', { school_id: schoolId, name: name.trim() });
const studentRow = ({ classId, name, studentCode }) => ({
  class_id: classId,
  name: name.trim(),
  student_code: studentCode.trim() || null,
});

// Adds all of them or, if one is refused, none.
export const addStudents = (schoolId, students) =>
  insert(
    'students',
    students.map((student) => ({ school_id: schoolId, ...studentRow(student) }))
  );

const update = async (table, id, values) =>
  unwrap(await supabase.from(table).update(values).eq('id', id));

export const updateStudent = (id, student) => update('students', id, studentRow(student));

// Removed students keep their attendance history and can be restored.
export const setStudentActive = (id, active) => update('students', id, { active });

// These work on classes, subjects and terms.
export const rename = (table, id, name) => update(table, id, { name: name.trim() });
export const remove = async (table, id) =>
  unwrap(await supabase.from(table).delete().eq('id', id));

export const setTermClosed = (id, closed) =>
  update('terms', id, { closed_at: closed ? new Date().toISOString() : null });

export const setClassStaff = async (schoolId, classId, userId, assigned) => {
  if (assigned) {
    await insert('class_staff', { school_id: schoolId, class_id: classId, user_id: userId });
  } else {
    unwrap(
      await supabase.from('class_staff').delete().eq('class_id', classId).eq('user_id', userId)
    );
  }
};

export const makeAdmin = async (schoolId, userId) =>
  unwrap(
    await supabase
      .from('members')
      .update({ role: 'admin' })
      .eq('school_id', schoolId)
      .eq('user_id', userId)
  );

export const deleteSchool = (schoolId) => rpc('delete_school', { p_school: schoolId });

export const deleteAccount = () => rpc('delete_account', {});

export const removeMember = async (schoolId, userId) =>
  unwrap(
    await supabase.from('members').delete().eq('school_id', schoolId).eq('user_id', userId)
  );

export const getSessions = ({ schoolId, classId, termId, subjectId }) =>
  selectAll('sessions', schoolId, 'id, date, marks, version', (query) =>
    query.eq('class_id', classId).eq('term_id', termId).eq('subject_id', subjectId)
  );

export const saveSession = ({ classId, termId, subjectId, date, marks, version }) =>
  rpc('save_session', {
    p_class: classId,
    p_term: termId,
    p_subject: subjectId,
    p_date: date,
    p_marks: marks,
    p_expected_version: version,
  });
