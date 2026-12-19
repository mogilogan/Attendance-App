import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';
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
} from '../utils/schoolStorage';

const today = () => {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const Field = ({ label, value, onChangeText, ...props }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      style={styles.input}
      placeholderTextColor="#7b8794"
      {...props}
    />
  </View>
);

const Action = ({ title, onPress, disabled = false, secondary = false }) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={[
      styles.action,
      secondary ? styles.secondaryAction : null,
      disabled ? styles.disabledAction : null,
    ]}
  >
    <Text style={[styles.actionText, secondary ? styles.secondaryActionText : null]}>
      {title}
    </Text>
  </Pressable>
);

const Panel = ({ title, children }) => (
  <View style={styles.panel}>
    <Text style={styles.panelTitle}>{title}</Text>
    {children}
  </View>
);

const Choice = ({ label, selectedValue, onValueChange, items }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.pickerWrap}>
      <Picker selectedValue={selectedValue} onValueChange={onValueChange}>
        {items.map((item) => (
          <Picker.Item key={item.value} label={item.label} value={item.value} />
        ))}
      </Picker>
    </View>
  </View>
);

const Message = ({ error, notice }) => (
  <>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    {notice ? <Text style={styles.notice}>{notice}</Text> : null}
  </>
);

const SchoolApp = () => {
  const [schoolData, setSchoolData] = useState(null);
  const [user, setUser] = useState(null);
  const [showAppUserLogin, setShowAppUserLogin] = useState(false);
  const [page, setPage] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getSchoolData()
      .then(setSchoolData)
      .catch((loadError) => setError(loadError.message || 'Could not load school data.'))
      .finally(() => setLoading(false));
  }, []);

  const clearMessages = () => {
    setError('');
    setNotice('');
  };

  const perform = async (operation, successMessage) => {
    clearMessages();
    setBusy(true);
    try {
      const updatedData = await operation();
      setSchoolData(updatedData);
      setNotice(successMessage);
      return true;
    } catch (operationError) {
      setError(operationError.message || 'The operation could not be completed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (values) => {
    clearMessages();
    setBusy(true);
    try {
      const registeredData = await registerSchool(values);
      setSchoolData(registeredData);
      const admin = registeredData.accounts.find((item) => item.role === 'admin');
      setUser({ id: admin.id, name: admin.name, email: admin.email, role: admin.role });
      setNotice('School registered.');
      return true;
    } catch (registrationError) {
      setError(registrationError.message || 'School registration failed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (email, password) => {
    clearMessages();
    setBusy(true);
    try {
      const account = await authenticateAccount(email, password);
      const registeredData = await getSchoolData();
      if (!registeredData) throw new Error('Could not load school data after signing in.');
      setSchoolData(registeredData);
      setUser(account);
      setPage('dashboard');
    } catch (loginError) {
      setError(loginError.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleMutation = async (operation, successMessage) =>
    perform(operation, successMessage);

  const signOut = () => {
    clearMessages();
    setUser(null);
    setPage('dashboard');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#166534" />
      </SafeAreaView>
    );
  }

  if (!schoolData) {
    if (showAppUserLogin) {
      return (
        <LoginScreen
          schoolName="Attendance App"
          busy={busy}
          error={error}
          onLogin={handleLogin}
          onBack={() => setShowAppUserLogin(false)}
        />
      );
    }

    return (
      <RegistrationScreen
        busy={busy}
        error={error}
        onRegister={handleRegister}
        onAppUserLogin={() => setShowAppUserLogin(true)}
      />
    );
  }

  if (!user) {
    return (
      <LoginScreen
        schoolName={schoolData.school.name}
        busy={busy}
        error={error}
        onLogin={handleLogin}
      />
    );
  }

  const commonProps = {
    schoolData,
    user,
    busy,
    error,
    notice,
    onBack: () => {
      clearMessages();
      setPage('dashboard');
    },
    onSignOut: signOut,
  };

  if (page === 'manage' && user.role === 'admin') {
    return (
      <ManageSchoolScreen
        {...commonProps}
        onMutation={handleMutation}
        onCloseTerm={(termId) =>
          handleMutation(() => closeTerm(termId), 'Term closed. Its attendance is now read-only.')
        }
      />
    );
  }

  if (page === 'attendance') {
    return (
      <AttendanceScreen
        {...commonProps}
        onSave={async (record) => {
          const saved = await handleMutation(
            () => saveTermAttendance(record),
            'Attendance saved for this term.'
          );
          if (saved) setPage('dashboard');
        }}
      />
    );
  }

  if (page === 'reports') {
    return <ReportsScreen {...commonProps} />;
  }

  return (
    <DashboardScreen
      {...commonProps}
      onManage={() => {
        clearMessages();
        setPage('manage');
      }}
      onAttendance={() => {
        clearMessages();
        setPage('attendance');
      }}
      onReports={() => {
        clearMessages();
        setPage('reports');
      }}
    />
  );
};

const RegistrationScreen = ({ busy, error, onRegister, onAppUserLogin }) => {
  const [schoolName, setSchoolName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Register your school</Text>
        <Text style={styles.subtitle}>Create the first school administrator account.</Text>
        <Panel title="School and administrator">
          <Field label="School name" value={schoolName} onChangeText={setSchoolName} />
          <Field label="Administrator name" value={adminName} onChangeText={setAdminName} />
          <Field
            label="Administrator email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            label="Password (at least 6 characters)"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Message error={error} />
          <Action
            title={busy ? 'Registering…' : 'Register school'}
            disabled={busy}
            onPress={() => onRegister({ schoolName, adminName, email, password })}
          />
          <Action
            title="Sign in as app user"
            secondary
            disabled={busy}
            onPress={onAppUserLogin}
          />
        </Panel>
        <Text style={styles.localNotice}>
          This version stores school data and credentials only on this device. It does not sync or
          provide server-backed account security.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const LoginScreen = ({ schoolName, busy, error, onLogin, onBack }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{schoolName}</Text>
        <Text style={styles.subtitle}>Sign in as school administrator or CR.</Text>
        <Panel title="Sign in">
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Message error={error} />
          <Action
            title={busy ? 'Signing in…' : 'Sign in'}
            disabled={busy}
            onPress={() => onLogin(email, password)}
          />
          {onBack ? (
            <Action
              title="Back to school registration"
              secondary
              disabled={busy}
              onPress={onBack}
            />
          ) : null}
        </Panel>
        <Text style={styles.localNotice}>
          Accounts work only on this device. A school administrator must share each CR’s temporary
          password directly.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const DashboardScreen = ({
  schoolData,
  user,
  error,
  notice,
  onManage,
  onAttendance,
  onReports,
  onSignOut,
}) => {
  const openTerms = schoolData.terms.filter((term) => term.status === 'open').length;
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{schoolData.school.name}</Text>
        <Text style={styles.subtitle}>
          {user.name} · {user.role === 'admin' ? 'School administrator' : 'Class representative'}
        </Text>
        <Message error={error} notice={notice} />
        <Panel title="School at a glance">
          <Text style={styles.bodyText}>
            {schoolData.students.length} students · {schoolData.subjects.length} subjects ·{' '}
            {openTerms} open terms
          </Text>
          <Text style={styles.localNotice}>
            Attendance is stored by term on this device. Closed terms remain available in reports.
          </Text>
        </Panel>
        {user.role === 'admin' ? (
          <Action title="Manage school" onPress={onManage} />
        ) : null}
        <Action title="Take attendance" onPress={onAttendance} />
        <Action title="View term reports" secondary onPress={onReports} />
        <Action title="Sign out" secondary onPress={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
};

const ManageSchoolScreen = ({
  schoolData,
  busy,
  error,
  notice,
  onBack,
  onSignOut,
  onMutation,
  onCloseTerm,
}) => {
  const [termName, setTermName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [crName, setCrName] = useState('');
  const [crEmail, setCrEmail] = useState('');
  const [crPassword, setCrPassword] = useState('');

  const submit = async (operation, success, clearFields) => {
    if (await onMutation(operation, success)) clearFields();
  };

  const crs = schoolData.accounts.filter((account) => account.role === 'cr');
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Manage {schoolData.school.name}</Text>
        <Message error={error} notice={notice} />
        <Action title="Back to dashboard" secondary onPress={onBack} />

        <Panel title="Terms">
          <Field label="New term name" value={termName} onChangeText={setTermName} />
          <Action
            title="Create open term"
            disabled={busy}
            onPress={() =>
              submit(() => addTerm(termName), 'Term created and open for attendance.', () =>
                setTermName('')
              )
            }
          />
          {schoolData.terms.length ? (
            schoolData.terms.map((term) => (
              <View key={term.id} style={styles.listRow}>
                <View style={styles.rowCopy}>
                  <Text style={styles.itemTitle}>{term.name}</Text>
                  <Text style={styles.itemMeta}>
                    {term.status === 'open' ? 'Open for attendance' : 'Closed · read-only'}
                  </Text>
                </View>
                {term.status === 'open' ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => onCloseTerm(term.id)}
                    style={styles.smallAction}
                  >
                    <Text style={styles.smallActionText}>Close</Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No terms yet. Create one before taking attendance.</Text>
          )}
        </Panel>

        <Panel title="Students">
          <Field label="Student name" value={studentName} onChangeText={setStudentName} />
          <Field
            label="Student ID (optional)"
            value={studentCode}
            onChangeText={setStudentCode}
          />
          <Action
            title="Add student"
            disabled={busy}
            onPress={() =>
              submit(
                () => addStudent({ name: studentName, studentCode }),
                'Student added.',
                () => {
                  setStudentName('');
                  setStudentCode('');
                }
              )
            }
          />
          <Text style={styles.itemMeta}>{schoolData.students.length} registered</Text>
          {schoolData.students.map((student) => (
            <Text key={student.id} style={styles.listText}>
              {student.name}
              {student.studentCode ? ` · ${student.studentCode}` : ''}
            </Text>
          ))}
        </Panel>

        <Panel title="Subjects">
          <Field label="Subject name" value={subjectName} onChangeText={setSubjectName} />
          <Action
            title="Add subject"
            disabled={busy}
            onPress={() =>
              submit(() => addSubject(subjectName), 'Subject added.', () => setSubjectName(''))
            }
          />
          <Text style={styles.itemMeta}>{schoolData.subjects.length} registered</Text>
          {schoolData.subjects.map((subject) => (
            <Text key={subject.id} style={styles.listText}>
              {subject.name}
            </Text>
          ))}
        </Panel>

        <Panel title="Register a CR">
          <Field label="CR name" value={crName} onChangeText={setCrName} />
          <Field
            label="CR email"
            value={crEmail}
            onChangeText={setCrEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            label="Temporary password (at least 6 characters)"
            value={crPassword}
            onChangeText={setCrPassword}
            secureTextEntry
          />
          <Action
            title="Create CR account"
            disabled={busy}
            onPress={() =>
              submit(
                () => addCr({ name: crName, email: crEmail, password: crPassword }),
                'CR account created. Share the temporary password directly.',
                () => {
                  setCrName('');
                  setCrEmail('');
                  setCrPassword('');
                }
              )
            }
          />
          <Text style={styles.localNotice}>
            CR credentials are local to this device and are not emailed or synced.
          </Text>
          {crs.map((cr) => (
            <Text key={cr.id} style={styles.listText}>
              {cr.name} · {cr.email}
            </Text>
          ))}
        </Panel>
        <Action title="Sign out" secondary onPress={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
};

const AttendanceScreen = ({
  schoolData,
  user,
  error,
  notice,
  busy,
  onBack,
  onSignOut,
  onSave,
}) => {
  const openTerms = schoolData.terms.filter((term) => term.status === 'open');
  const [termId, setTermId] = useState(openTerms[0]?.id || '');
  const [subjectId, setSubjectId] = useState(schoolData.subjects[0]?.id || '');
  const [date, setDate] = useState(today);
  const [marks, setMarks] = useState({});
  const selectedTerm = openTerms.find((term) => term.id === termId);

  useEffect(() => {
    if (!openTerms.some((term) => term.id === termId)) {
      setTermId(openTerms[0]?.id || '');
    }
  }, [openTerms, termId]);

  useEffect(() => {
    const record = schoolData.attendance.find(
      (item) => item.termId === termId && item.date === date && item.subjectId === subjectId
    );
    setMarks(
      Object.fromEntries(
        schoolData.students.map((student) => [
          student.id,
          record?.marks?.[student.id] || 'present',
        ])
      )
    );
  }, [schoolData, termId, date, subjectId]);

  const toggleMark = (studentId) => {
    setMarks((current) => ({
      ...current,
      [studentId]: current[studentId] === 'present' ? 'absent' : 'present',
    }));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Take attendance</Text>
        <Text style={styles.subtitle}>{schoolData.school.name} · {user.name}</Text>
        <Message error={error} notice={notice} />
        <Action title="Back to dashboard" secondary onPress={onBack} />
        {!openTerms.length ? (
          <Panel title="No open term">
            <Text style={styles.bodyText}>Ask the school administrator to create an open term.</Text>
          </Panel>
        ) : !schoolData.students.length || !schoolData.subjects.length ? (
          <Panel title="Setup required">
            <Text style={styles.bodyText}>
              Ask the school administrator to add students and subjects before taking attendance.
            </Text>
          </Panel>
        ) : (
          <>
            <Choice
              label="Term"
              selectedValue={termId}
              onValueChange={setTermId}
              items={openTerms.map((term) => ({ label: term.name, value: term.id }))}
            />
            <Choice
              label="Subject"
              selectedValue={subjectId}
              onValueChange={setSubjectId}
              items={schoolData.subjects.map((subject) => ({
                label: subject.name,
                value: subject.id,
              }))}
            />
            <Field label="Attendance date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
            <Panel title={`${selectedTerm?.name || 'Selected term'} · ${schoolData.students.length} students`}>
              {schoolData.students.map((student) => {
                const status = marks[student.id] || 'present';
                return (
                  <View key={student.id} style={styles.attendanceRow}>
                    <View style={styles.rowCopy}>
                      <Text style={styles.itemTitle}>{student.name}</Text>
                      {student.studentCode ? (
                        <Text style={styles.itemMeta}>{student.studentCode}</Text>
                      ) : null}
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${student.name}: ${status}. Change status.`}
                      onPress={() => toggleMark(student.id)}
                      style={[
                        styles.statusButton,
                        status === 'present' ? styles.presentButton : styles.absentButton,
                      ]}
                    >
                      <Text style={styles.statusText}>{status === 'present' ? 'Present' : 'Absent'}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </Panel>
            <Action
              title={busy ? 'Saving…' : 'Save attendance'}
              disabled={busy || !termId || !subjectId}
              onPress={() => onSave({ termId, date, subjectId, marks })}
            />
          </>
        )}
        <Action title="Sign out" secondary onPress={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
};

const ReportsScreen = ({ schoolData, error, notice, onBack, onSignOut }) => {
  const [termId, setTermId] = useState(schoolData.terms[0]?.id || '');
  const [subjectId, setSubjectId] = useState(schoolData.subjects[0]?.id || '');
  const records = useMemo(
    () =>
      schoolData.attendance.filter(
        (record) => record.termId === termId && record.subjectId === subjectId
      ),
    [schoolData.attendance, termId, subjectId]
  );
  const summary = schoolData.students.map((student) => {
    const present = records.filter((record) => record.marks[student.id] === 'present').length;
    return {
      ...student,
      present,
      percentage: records.length ? Math.round((present / records.length) * 100) : null,
    };
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Term attendance report</Text>
        <Text style={styles.subtitle}>{schoolData.school.name}</Text>
        <Message error={error} notice={notice} />
        <Action title="Back to dashboard" secondary onPress={onBack} />
        {!schoolData.terms.length || !schoolData.subjects.length ? (
          <Panel title="No report data">
            <Text style={styles.bodyText}>Add a term and subject to view attendance reports.</Text>
          </Panel>
        ) : (
          <>
            <Choice
              label="Term"
              selectedValue={termId}
              onValueChange={setTermId}
              items={schoolData.terms.map((term) => ({
                label: `${term.name} (${term.status})`,
                value: term.id,
              }))}
            />
            <Choice
              label="Subject"
              selectedValue={subjectId}
              onValueChange={setSubjectId}
              items={schoolData.subjects.map((subject) => ({
                label: subject.name,
                value: subject.id,
              }))}
            />
            <Panel title={`${records.length} attendance sessions`}>
              {records.length ? (
                records
                  .slice()
                  .sort((left, right) => left.date.localeCompare(right.date))
                  .map((record) => (
                    <Text key={record.id} style={styles.listText}>
                      {record.date}
                    </Text>
                  ))
              ) : (
                <Text style={styles.emptyText}>No attendance has been saved for this selection.</Text>
              )}
            </Panel>
            <Panel title="Student attendance">
              {summary.map((student) => (
                <View key={student.id} style={styles.listRow}>
                  <View style={styles.rowCopy}>
                    <Text style={styles.itemTitle}>{student.name}</Text>
                    <Text style={styles.itemMeta}>
                      {student.present} / {records.length} present
                    </Text>
                  </View>
                  <Text style={styles.percentage}>
                    {student.percentage === null ? '—' : `${student.percentage}%`}
                  </Text>
                </View>
              ))}
            </Panel>
          </>
        )}
        <Action title="Sign out" secondary onPress={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, paddingBottom: 36 },
  authContent: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  title: { color: '#123b2b', fontSize: 26, fontWeight: '700', marginBottom: 6 },
  subtitle: { color: '#52616b', fontSize: 15, marginBottom: 18 },
  panel: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#dce5e1',
  },
  panelTitle: { color: '#123b2b', fontSize: 18, fontWeight: '700', marginBottom: 10 },
  field: { marginBottom: 12 },
  label: { color: '#334155', fontSize: 14, fontWeight: '600', marginBottom: 5 },
  input: {
    backgroundColor: '#fff',
    borderColor: '#cbd5e1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    minHeight: 46,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  pickerWrap: {
    borderColor: '#cbd5e1',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  action: {
    alignItems: 'center',
    backgroundColor: '#166534',
    borderRadius: 9,
    justifyContent: 'center',
    marginBottom: 10,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  secondaryAction: { backgroundColor: '#e2e8f0' },
  disabledAction: { opacity: 0.55 },
  actionText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryActionText: { color: '#1e293b' },
  error: {
    color: '#b91c1c',
    fontWeight: '600',
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
  },
  notice: {
    color: '#166534',
    fontWeight: '600',
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#dcfce7',
    borderRadius: 8,
  },
  localNotice: { color: '#64748b', fontSize: 13, lineHeight: 19, marginTop: 10 },
  bodyText: { color: '#334155', fontSize: 15, lineHeight: 22 },
  emptyText: { color: '#64748b', fontSize: 14, paddingVertical: 6 },
  listRow: {
    alignItems: 'center',
    borderTopColor: '#e2e8f0',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 8,
  },
  rowCopy: { flex: 1 },
  itemTitle: { color: '#1e293b', fontSize: 15, fontWeight: '600' },
  itemMeta: { color: '#64748b', fontSize: 13, marginTop: 3 },
  listText: { borderTopColor: '#e2e8f0', borderTopWidth: 1, color: '#334155', paddingVertical: 9 },
  smallAction: {
    backgroundColor: '#fee2e2',
    borderRadius: 7,
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallActionText: { color: '#991b1b', fontWeight: '700' },
  attendanceRow: {
    alignItems: 'center',
    borderTopColor: '#e2e8f0',
    borderTopWidth: 1,
    flexDirection: 'row',
    paddingVertical: 9,
  },
  statusButton: { borderRadius: 8, marginLeft: 10, paddingHorizontal: 12, paddingVertical: 9 },
  presentButton: { backgroundColor: '#dcfce7' },
  absentButton: { backgroundColor: '#fee2e2' },
  statusText: { color: '#1e293b', fontWeight: '700' },
  percentage: { color: '#166534', fontSize: 17, fontWeight: '700', marginLeft: 10 },
});

export default SchoolApp;
