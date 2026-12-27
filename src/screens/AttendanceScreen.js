import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import DateField from '../components/DateField';
import { Action, Choice, Message, Panel, Screen, styles } from '../components/ui';
import { useSessions } from '../lib/useSessions';
import { today } from '../utils/dates';
import { MARK_LABELS } from '../utils/reports';

const MARK_STYLES = {
  p: styles.presentButton,
  a: styles.absentButton,
  l: styles.lateButton,
  e: styles.excusedButton,
};

const options = (list) => list.map((item) => ({ label: item.name, value: item.id }));

const AttendanceScreen = ({ user, member, school, queue, busy, error, onSave, onBack }) => {
  const openTerms = school.terms.filter((term) => !term.closed_at);
  const [classId, setClassId] = useState(school.classes[0]?.id);
  const [termId, setTermId] = useState(openTerms[openTerms.length - 1]?.id);
  const [subjectId, setSubjectId] = useState(school.subjects[0]?.id);
  const [date, setDate] = useState(today);
  const [marks, setMarks] = useState({});
  const ref = { schoolId: member.schoolId, classId, termId, subjectId };
  const { sessions, loading, stale, error: loadError } = useSessions(user.id, ref, queue);
  const session = sessions.find((item) => item.date === date);
  const students = school.students.filter(
    (student) => student.class_id === classId && student.active !== false
  );

  // Start again from the saved marks when another session, or a newer copy, is shown.
  const source = JSON.stringify([classId, termId, subjectId, date, loading, session?.marks]);
  useEffect(() => {
    setMarks(
      session
        ? { ...session.marks }
        : Object.fromEntries(students.map((student) => [student.id, 'p']))
    );
  }, [source]);

  const setMark = (id, mark) => setMarks((current) => ({ ...current, [id]: mark }));
  const count = (mark) => students.filter((student) => marks[student.id] === mark).length;

  const save = () => {
    const shown = Object.fromEntries(
      students.filter((student) => marks[student.id]).map((student) => [student.id, marks[student.id]])
    );
    onSave({ ...ref, date, marks: shown, version: session?.version || 0 });
  };

  const missing = !school.classes.length
    ? 'No class is assigned to you yet. Ask your school admin.'
    : !openTerms.length
      ? 'There is no open term yet. Ask your school admin to create one.'
      : !school.subjects.length
        ? 'There are no subjects yet. Ask your school admin to add one.'
        : '';

  return (
    <Screen>
      <Text style={styles.title}>Take attendance</Text>
      <Text style={styles.subtitle}>{member.schoolName}</Text>
      <Message error={error || loadError} />
      <Action title="Back to dashboard" secondary onPress={onBack} />
      {missing ? (
        <Panel title="Not ready yet">
          <Text style={styles.bodyText}>{missing}</Text>
        </Panel>
      ) : (
        <>
          <Choice
            label="Class"
            selectedValue={classId}
            onValueChange={(value) => setClassId(Number(value))}
            items={options(school.classes)}
          />
          <Choice
            label="Subject"
            selectedValue={subjectId}
            onValueChange={(value) => setSubjectId(Number(value))}
            items={options(school.subjects)}
          />
          <Choice
            label="Term"
            selectedValue={termId}
            onValueChange={(value) => setTermId(Number(value))}
            items={options(openTerms)}
          />
          <DateField
            value={date}
            onChange={setDate}
            marked={sessions.map((item) => item.date)}
          />
          {loading ? (
            <ActivityIndicator size="large" color="#166534" />
          ) : !students.length ? (
            <Text style={styles.emptyText}>This class has no students yet.</Text>
          ) : (
            <>
              <Panel title={session ? 'Edit saved attendance' : `${students.length} students`}>
                {stale ? (
                  <Text style={styles.hint}>
                    You are offline. You can still save, and it will upload later.
                  </Text>
                ) : null}
                <Text style={styles.itemMeta}>
                  {Object.entries(MARK_LABELS)
                    .map(([mark, label]) => `${count(mark)} ${label.toLowerCase()}`)
                    .join(' · ')}
                </Text>
                <View style={styles.gap} />
                {students.map((student) => (
                  <View key={student.id} style={styles.markRow}>
                    <Text style={styles.itemTitle}>
                      {student.name}
                      {student.student_code ? (
                        <Text style={styles.itemMeta}> · {student.student_code}</Text>
                      ) : null}
                    </Text>
                    <View style={styles.marks} accessibilityRole="radiogroup">
                      {Object.entries(MARK_LABELS).map(([mark, label]) => {
                        const on = marks[student.id] === mark;
                        return (
                          <Pressable
                            key={mark}
                            accessibilityRole="radio"
                            accessibilityLabel={`${student.name}: ${label}`}
                            accessibilityState={{ checked: on }}
                            aria-checked={on}
                            onPress={() => setMark(student.id, mark)}
                            style={[styles.markButton, on ? MARK_STYLES[mark] : null]}
                          >
                            <Text style={on ? styles.statusText : styles.markText}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </Panel>
              <Action
                title={busy ? 'Saving…' : 'Save attendance'}
                disabled={busy || !students.some((student) => marks[student.id])}
                onPress={save}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
};

export default AttendanceScreen;
