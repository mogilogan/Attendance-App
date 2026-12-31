import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, shadows } from '../components/theme';
import {
  Button,
  Card,
  Empty,
  Field,
  IconButton,
  Menu,
  Row,
  Screen,
  Select,
  Sheet,
  Spinner,
  Stat,
  styles,
} from '../components/ui';
import { shareCsv } from '../lib/files';
import { readCache, writeCache } from '../lib/offline';
import { useSessions } from '../lib/useSessions';
import { describeDate } from '../utils/dates';
import { reportRows, summarizeAttendance } from '../utils/reports';
import { toCsv } from '../utils/spreadsheet';

const DEFAULT_MINIMUM = '75';
const options = (list) => list.map((item) => ({ label: item.name, value: item.id }));

const ReportsScreen = ({ user, member, school, queue, revision }) => {
  const [classId, setClassId] = useState(school.classes[0]?.id);
  const [termId, setTermId] = useState(school.terms[school.terms.length - 1]?.id);
  const [subjectId, setSubjectId] = useState(school.subjects[0]?.id);
  const [minimum, setMinimum] = useState(DEFAULT_MINIMUM);
  const [lowestFirst, setLowestFirst] = useState(false);
  const [sheet, setSheet] = useState('');
  const [exportError, setExportError] = useState('');
  const ref = { schoolId: member.schoolId, classId, termId, subjectId };
  const { sessions, loading, stale, error } = useSessions(user.id, ref, queue, revision);

  const summary = summarizeAttendance(
    school.students.filter((student) => student.class_id === classId && student.active !== false),
    sessions
  );
  const isLow = (student) =>
    student.percentage !== null && student.attended * 100 < Number(minimum) * student.total;
  const low = summary.filter(isLow);
  const total = summary.reduce((sum, student) => sum + student.total, 0);
  const attended = summary.reduce((sum, student) => sum + student.attended, 0);
  const listed = lowestFirst
    ? [...summary].sort((left, right) => (left.percentage ?? 101) - (right.percentage ?? 101))
    : summary;
  const dates = sessions.map((session) => session.date).sort();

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

  const ready = classId && termId && subjectId;
  const hasData = ready && !loading && summary.length > 0 && sessions.length > 0;
  return (
    <Screen
      tabbed
      title="Reports"
      subtitle={stale ? 'Offline. This may be out of date.' : member.schoolName}
      error={error || exportError}
      actions={
        hasData ? (
          <>
            <IconButton icon="download-outline" label="Export as CSV" onPress={share} />
            <Menu
              items={[
                {
                  icon: 'options-outline',
                  label: 'Set minimum attendance',
                  detail: `Now ${minimum || 0}%`,
                  onPress: () => setSheet('minimum'),
                },
                {
                  icon: 'swap-vertical-outline',
                  label: lowestFirst ? 'Sort by name' : 'Sort by lowest first',
                  onPress: () => setLowestFirst(!lowestFirst),
                },
                {
                  icon: 'calendar-outline',
                  label: 'Show days recorded',
                  onPress: () => setSheet('days'),
                },
              ]}
            />
          </>
        ) : null
      }
    >
      {!ready ? (
        <Empty icon="bar-chart-outline" title="No report yet">
          Reports need a class, a term and a subject.
        </Empty>
      ) : (
        <>
          <View style={styles.pair}>
            <Select
              style={styles.grow}
              label="Class"
              value={classId}
              onChange={setClassId}
              items={options(school.classes)}
            />
            <Select
              style={styles.grow}
              label="Subject"
              value={subjectId}
              onChange={setSubjectId}
              items={options(school.subjects)}
            />
          </View>
          {school.terms.length > 1 ? (
            <Select
              label="Term"
              value={termId}
              onChange={setTermId}
              items={school.terms.map((item) => ({
                label: item.closed_at ? `${item.name} (closed)` : item.name,
                value: item.id,
              }))}
            />
          ) : null}
          {loading ? (
            <Spinner />
          ) : !hasData ? (
            <Empty icon="bar-chart-outline" title="Nothing recorded yet">
              Attendance you save for this class and subject shows up here.
            </Empty>
          ) : (
            <>
              <View style={styles.stats}>
                <Stat
                  value={total ? `${Math.round((attended / total) * 100)}%` : '–'}
                  label="Average"
                />
                <Stat value={dates.length} label={dates.length === 1 ? 'Day' : 'Days'} />
                <Stat
                  value={low.length}
                  label={`Below ${minimum || 0}%`}
                  color={low.length ? colors.danger : undefined}
                />
              </View>
              <Card style={own.list}>
                {listed.map((student, index) => {
                  const color = isLow(student) ? colors.danger : colors.accent;
                  return (
                    <View key={student.id} style={[own.student, index ? styles.rowLine : null]}>
                      <View style={own.line}>
                        <Text style={[styles.rowTitle, styles.grow]}>{student.name}</Text>
                        <Text style={styles.meta}>
                          {student.attended} / {student.total} attended
                        </Text>
                        <Text style={[own.percentage, { color }]}>
                          {student.percentage === null ? '–' : `${student.percentage}%`}
                        </Text>
                      </View>
                      <View style={[own.track, shadows.sunken]}>
                        <View
                          style={[
                            own.fill,
                            { backgroundColor: color, width: `${student.percentage || 0}%` },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </Card>
            </>
          )}
        </>
      )}
      <Sheet open={sheet === 'minimum'} title="Minimum attendance" onClose={() => setSheet('')}>
        <Text style={styles.body}>Students below this are shown in red.</Text>
        <Field
          label="Minimum (%)"
          value={minimum}
          onChangeText={changeMinimum}
          keyboardType="number-pad"
        />
        <Button title="Done" onPress={() => setSheet('')} />
      </Sheet>
      <Sheet open={sheet === 'days'} title="Days recorded" onClose={() => setSheet('')}>
        <View>
          {dates.map((date, index) => (
            <Row key={date} first={!index} title={describeDate(date)} />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
};

const own = StyleSheet.create({
  list: { paddingVertical: 6 },
  student: { gap: 9, paddingVertical: 13 },
  line: { alignItems: 'baseline', flexDirection: 'row', gap: 10 },
  percentage: { fontFamily: fonts.heavy, fontSize: 16, minWidth: 46, textAlign: 'right' },
  track: { borderRadius: 5, height: 10, overflow: 'hidden' },
  fill: { borderRadius: 5, height: 10 },
});

export default ReportsScreen;
