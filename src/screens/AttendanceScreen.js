import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import DateField from '../components/DateField';
import { colors, fonts, shadows } from '../components/theme';
import { Button, Card, Empty, Menu, Screen, Select, Spinner, styles } from '../components/ui';
import { useSessions } from '../lib/useSessions';
import { today } from '../utils/dates';
import { MARK_LABELS } from '../utils/reports';

const options = (list) => list.map((item) => ({ label: item.name, value: item.id }));
const MARKS = Object.entries(MARK_LABELS);

const AttendanceScreen = ({
  user,
  member,
  school,
  queue,
  revision,
  busy,
  error,
  notice,
  onSave,
}) => {
  const openTerms = school.terms.filter((term) => !term.closed_at);
  const [chosen, setChosen] = useState({});
  const [date, setDate] = useState(today);
  const [marks, setMarks] = useState({});
  // A choice falls back to the first item when it was removed or closed meanwhile.
  const pick = (list, id) => (list.find((item) => item.id === id) || list[0])?.id;
  const classId = pick(school.classes, chosen.classId);
  const subjectId = pick(school.subjects, chosen.subjectId);
  const termId = pick([...openTerms].reverse(), chosen.termId);
  const ref = { schoolId: member.schoolId, classId, termId, subjectId };
  const { sessions, loading, stale, error: loadError } = useSessions(user.id, ref, queue, revision);
  const session = sessions.find((item) => item.date === date);
  const students = school.students.filter(
    (student) => student.class_id === classId && student.active !== false
  );

  const saved = session
    ? session.marks
    : Object.fromEntries(students.map((student) => [student.id, 'p']));
  // Start again from the saved marks when another session, or a newer copy, is shown.
  const source = JSON.stringify([classId, termId, subjectId, date, loading, saved]);
  const reset = () => setMarks({ ...saved });
  useEffect(reset, [source]);

  const changed = students.some((student) => marks[student.id] !== saved[student.id]);
  const count = (mark) => students.filter((student) => marks[student.id] === mark).length;
  const markAll = (mark) =>
    setMarks({
      ...marks,
      ...Object.fromEntries(students.map((student) => [student.id, mark])),
    });

  const save = () => {
    const shown = Object.fromEntries(
      students
        .filter((student) => marks[student.id])
        .map((student) => [student.id, marks[student.id]])
    );
    onSave({ ...ref, date, marks: shown, version: session?.version || 0 });
  };

  const admin = member.role === 'admin';
  const missing = !school.classes.length
    ? admin
      ? 'Add a class in Manage first.'
      : 'No class is assigned to you yet. Ask your school admin.'
    : !openTerms.length
      ? `There is no open term. ${admin ? 'Create one in Manage.' : 'Ask your school admin.'}`
      : !school.subjects.length
        ? `There are no subjects yet. ${admin ? 'Add one in Manage.' : 'Ask your school admin.'}`
        : '';
  const ready = !missing && !loading && students.length > 0;

  return (
    <Screen
      tabbed
      title="Attendance"
      subtitle={session ? 'Saved. You can still change it.' : 'Not saved yet'}
      error={error || loadError}
      notice={notice}
      actions={
        ready ? (
          <Menu
            items={[
              {
                icon: 'checkmark-done-outline',
                label: 'Mark all present',
                onPress: () => markAll('p'),
              },
              {
                icon: 'close-circle-outline',
                label: 'Mark all absent',
                onPress: () => markAll('a'),
              },
              { icon: 'arrow-undo-outline', label: 'Undo my changes', onPress: reset },
            ]}
          />
        ) : null
      }
      footer={
        ready ? (
          <Button
            title={
              busy ? 'Saving…' : !session ? 'Save attendance' : changed ? 'Save changes' : 'Saved'
            }
            icon={session && !changed ? 'checkmark' : undefined}
            disabled={
              busy || (session && !changed) || !students.some((student) => marks[student.id])
            }
            onPress={save}
          />
        ) : null
      }
    >
      {missing ? (
        <Empty icon="clipboard-outline" title="Not ready yet">
          {missing}
        </Empty>
      ) : (
        <>
          <View style={styles.pair}>
            <Select
              style={styles.grow}
              label="Class"
              value={classId}
              onChange={(value) => setChosen({ ...chosen, classId: value })}
              items={options(school.classes)}
            />
            <Select
              style={styles.grow}
              label="Subject"
              value={subjectId}
              onChange={(value) => setChosen({ ...chosen, subjectId: value })}
              items={options(school.subjects)}
            />
          </View>
          {openTerms.length > 1 ? (
            <Select
              label="Term"
              value={termId}
              onChange={(value) => setChosen({ ...chosen, termId: value })}
              items={options(openTerms)}
            />
          ) : null}
          <DateField value={date} onChange={setDate} marked={sessions.map((item) => item.date)} />
          {loading ? (
            <Spinner />
          ) : !students.length ? (
            <Empty icon="people-outline" title="No students yet">
              This class has no students.
            </Empty>
          ) : (
            <>
              {stale ? (
                <Text style={styles.hint}>
                  You are offline. You can still save, and it will upload later.
                </Text>
              ) : null}
              <View style={own.totals}>
                {MARKS.map(([mark, label]) => (
                  <View key={mark} style={own.total}>
                    <View style={[own.dot, { backgroundColor: colors[mark] }]} />
                    <Text style={styles.meta}>
                      {count(mark)} {label}
                    </Text>
                  </View>
                ))}
              </View>
              <Card style={own.list}>
                {students.map((student, index) => (
                  <View key={student.id} style={[styles.row, index ? styles.rowLine : null]}>
                    <View style={styles.grow}>
                      <Text numberOfLines={2} style={styles.rowTitle}>
                        {student.name}
                      </Text>
                      <Text style={styles.meta}>
                        {[student.student_code, MARK_LABELS[marks[student.id]] || 'Not marked']
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <View style={own.marks} accessibilityRole="radiogroup">
                      {MARKS.map(([mark, label]) => {
                        const on = marks[student.id] === mark;
                        return (
                          <Pressable
                            key={mark}
                            accessibilityRole="radio"
                            accessibilityLabel={`${student.name}: ${label}`}
                            accessibilityState={{ checked: on }}
                            aria-checked={on}
                            hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }}
                            onPress={() => setMarks({ ...marks, [student.id]: mark })}
                            style={[own.mark, on ? { backgroundColor: colors[mark] } : shadows.low]}
                          >
                            <Text style={[own.markText, on ? { color: colors.onAccent } : null]}>
                              {label[0]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </Card>
            </>
          )}
        </>
      )}
    </Screen>
  );
};

const own = StyleSheet.create({
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
  total: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  dot: { borderRadius: 5, height: 10, width: 10 },
  list: { paddingVertical: 6 },
  marks: { flexDirection: 'row', gap: 8 },
  mark: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  markText: { color: colors.muted, fontFamily: fonts.heavy, fontSize: 15 },
});

export default AttendanceScreen;
