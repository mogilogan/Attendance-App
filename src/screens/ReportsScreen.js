import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Action, Choice, Field, Message, Panel, Screen, styles } from '../components/ui';
import { useSessions } from '../lib/useSessions';
import { readCache, writeCache } from '../lib/offline';
import { shareCsv } from '../lib/files';
import { reportRows, summarizeAttendance } from '../utils/reports';
import { toCsv } from '../utils/spreadsheet';

const DEFAULT_MINIMUM = '75';

const ReportsScreen = ({ user, member, school, queue, onBack }) => {
  const [classId, setClassId] = useState(school.classes[0]?.id);
  const [termId, setTermId] = useState(school.terms[school.terms.length - 1]?.id);
  const [subjectId, setSubjectId] = useState(school.subjects[0]?.id);
  const ref = { schoolId: member.schoolId, classId, termId, subjectId };
  const { sessions, loading, stale, error } = useSessions(user.id, ref, queue);
  const [minimum, setMinimum] = useState(DEFAULT_MINIMUM);
  const [exportError, setExportError] = useState('');
  const summary = summarizeAttendance(
    school.students.filter((student) => student.class_id === classId && student.active !== false),
    sessions
  );
  const isLow = (student) =>
    student.percentage !== null && student.attended * 100 < Number(minimum) * student.total;
  const low = summary.filter(isLow);

  useEffect(() => {
    readCache(user.id, 'minimum').then((saved) => saved && setMinimum(saved));
  }, [user.id]);

  const changeMinimum = (text) => {
    const value = text.replace(/\D/g, '').slice(0, 3);
    if (Number(value) > 100) return;
    setMinimum(value);
    writeCache(user.id, 'minimum', value);
  };

  const share = async () => {
    setExportError('');
    const nameIn = (list, id) => list.find((item) => item.id === id)?.name;
    try {
      await shareCsv(
        [
          nameIn(school.classes, classId),
          nameIn(school.subjects, subjectId),
          nameIn(school.terms, termId),
        ].join(' '),
        toCsv(reportRows(summary, sessions))
      );
    } catch (shareError) {
      setExportError(shareError.message);
    }
  };

  const dates = sessions.map((session) => session.date).sort();

  return (
    <Screen>
      <Text style={styles.title}>Attendance report</Text>
      <Text style={styles.subtitle}>{member.schoolName}</Text>
      <Message error={error || exportError} />
      <Action title="Back to dashboard" secondary onPress={onBack} />
      {!classId || !termId || !subjectId ? (
        <Panel title="No report yet">
          <Text style={styles.bodyText}>Reports need a class, a term and a subject.</Text>
        </Panel>
      ) : (
        <>
          <Choice
            label="Class"
            selectedValue={classId}
            onValueChange={(value) => setClassId(Number(value))}
            items={school.classes.map((item) => ({ label: item.name, value: item.id }))}
          />
          <Choice
            label="Subject"
            selectedValue={subjectId}
            onValueChange={(value) => setSubjectId(Number(value))}
            items={school.subjects.map((item) => ({ label: item.name, value: item.id }))}
          />
          <Choice
            label="Term"
            selectedValue={termId}
            onValueChange={(value) => setTermId(Number(value))}
            items={school.terms.map((item) => ({
              label: item.closed_at ? `${item.name} (closed)` : item.name,
              value: item.id,
            }))}
          />
          {loading ? (
            <ActivityIndicator size="large" color="#166534" />
          ) : (
            <>
              {stale ? (
                <Text style={styles.hint}>You are offline. This report may be out of date.</Text>
              ) : null}
              <Field
                label="Minimum attendance (%)"
                value={minimum}
                onChangeText={changeMinimum}
                keyboardType="number-pad"
              />
              {low.length ? (
                <Panel title={`${low.length} below ${minimum}%`}>
                  <Text style={styles.bodyText}>
                    {low.map((student) => `${student.name} (${student.percentage}%)`).join(', ')}
                  </Text>
                </Panel>
              ) : null}
              <Action
                title="Export as spreadsheet (CSV)"
                disabled={!summary.length || !sessions.length}
                onPress={share}
              />
              <Panel title="Student attendance">
                {summary.map((student) => (
                  <View key={student.id} style={styles.listRow}>
                    <View style={styles.rowCopy}>
                      <Text style={styles.itemTitle}>{student.name}</Text>
                      <Text style={styles.itemMeta}>
                        {student.attended} / {student.total} attended
                      </Text>
                    </View>
                    <Text style={[styles.percentage, isLow(student) ? styles.lowPercentage : null]}>
                      {student.percentage === null ? '—' : `${student.percentage}%`}
                    </Text>
                  </View>
                ))}
                {summary.length ? null : (
                  <Text style={styles.emptyText}>This class has no students yet.</Text>
                )}
              </Panel>
              <Panel title={`${dates.length} sessions`}>
                {dates.map((date) => (
                  <Text key={date} style={styles.listText}>
                    {date}
                  </Text>
                ))}
              </Panel>
            </>
          )}
        </>
      )}
    </Screen>
  );
};

export default ReportsScreen;
