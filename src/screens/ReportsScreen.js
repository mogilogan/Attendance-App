import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Action, Choice, Message, Panel, Screen, styles } from '../components/ui';
import { useSessions } from '../lib/useSessions';
import { summarizeAttendance } from '../utils/reports';

const ReportsScreen = ({ user, member, school, queue, onBack }) => {
  const [classId, setClassId] = useState(school.classes[0]?.id);
  const [termId, setTermId] = useState(school.terms[school.terms.length - 1]?.id);
  const [subjectId, setSubjectId] = useState(school.subjects[0]?.id);
  const ref = { schoolId: member.schoolId, classId, termId, subjectId };
  const { sessions, loading, stale, error } = useSessions(user.id, ref, queue);
  const students = school.students.filter((student) => student.class_id === classId);
  const dates = sessions.map((session) => session.date).sort();

  return (
    <Screen>
      <Text style={styles.title}>Attendance report</Text>
      <Text style={styles.subtitle}>{member.schoolName}</Text>
      <Message error={error} />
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
              <Panel title="Student attendance">
                {summarizeAttendance(students, sessions).map((student) => (
                  <View key={student.id} style={styles.listRow}>
                    <View style={styles.rowCopy}>
                      <Text style={styles.itemTitle}>{student.name}</Text>
                      <Text style={styles.itemMeta}>
                        {student.attended} / {student.total} attended
                      </Text>
                    </View>
                    <Text style={styles.percentage}>
                      {student.percentage === null ? '—' : `${student.percentage}%`}
                    </Text>
                  </View>
                ))}
                {students.length ? null : (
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
