import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { ROLE_LABELS } from '../components/PeopleSheets';
import { colors } from '../components/theme';
import { Button, Card, Icon, Menu, Row, Screen, Sheet, Stat, styles } from '../components/ui';
import { describeDate, today } from '../utils/dates';

const DashboardScreen = ({
  member,
  memberships,
  school,
  queue,
  stale,
  busy,
  error,
  notice,
  onSwitchSchool,
  onOpen,
  onSync,
  onKeepMine,
  onDiscard,
  onSignOut,
}) => {
  const [switching, setSwitching] = useState(false);
  const nameOf = (list, id) => list.find((item) => item.id === id)?.name || 'Removed';
  const waiting = queue.filter((item) => !item.error);
  // Other schools' items are resolved after switching, when their names are loaded.
  const problems = queue.filter((item) => item.error && item.schoolId === member.schoolId);
  const students = school.students.filter((student) => student.active !== false);
  const steps = [
    { title: 'Add a class', section: 'classes', done: school.classes.length },
    { title: 'Add students', section: 'students', done: students.length },
    { title: 'Add a subject', section: 'subjects', done: school.subjects.length },
    {
      title: 'Open a term',
      section: 'terms',
      done: school.terms.some((term) => !term.closed_at),
    },
  ];
  const settingUp = member.role === 'admin' && steps.some((step) => !step.done);

  return (
    <Screen
      tabbed
      title={member.schoolName}
      subtitle={`${member.name} · ${ROLE_LABELS[member.role]}`}
      error={error}
      notice={notice}
      actions={
        <Menu
          items={[
            memberships.length > 1 && {
              icon: 'swap-horizontal-outline',
              label: 'Switch school',
              onPress: () => setSwitching(true),
            },
            {
              icon: 'add-circle-outline',
              label: 'Add another school',
              onPress: () => onOpen('setup'),
            },
            { icon: 'person-outline', label: 'Your account', onPress: () => onOpen('account') },
            { icon: 'log-out-outline', label: 'Sign out', onPress: onSignOut },
          ]}
        />
      }
    >
      {stale ? (
        <View style={styles.pair}>
          <Icon name="cloud-offline-outline" size={18} color={colors.warning} />
          <Text style={[styles.hint, styles.grow]}>
            You are offline. Showing what was last loaded.
          </Text>
        </View>
      ) : null}

      {problems.map((item) => (
        <Card key={item.key} title="Attendance not uploaded" style={{ gap: 12 }}>
          <Text style={styles.body}>
            {nameOf(school.classes, item.classId)} · {nameOf(school.subjects, item.subjectId)} ·{' '}
            {describeDate(item.date)}
          </Text>
          <Text style={styles.hint}>
            {item.conflict ? 'Someone else saved this session first.' : item.error}
          </Text>
          <View style={styles.pair}>
            <View style={styles.grow}>
              <Button
                title="Discard mine"
                kind="secondary"
                disabled={busy}
                onPress={() => onDiscard(item)}
              />
            </View>
            {item.conflict ? (
              <View style={styles.grow}>
                <Button title="Use mine" disabled={busy} onPress={() => onKeepMine(item)} />
              </View>
            ) : null}
          </View>
        </Card>
      ))}

      {waiting.length ? (
        <Card title={`${waiting.length} waiting to upload`} style={{ gap: 10 }}>
          <Text style={styles.hint}>Uploads start by themselves once you are online.</Text>
          <Button
            title="Upload now"
            icon="cloud-upload-outline"
            kind="secondary"
            disabled={busy}
            onPress={onSync}
          />
        </Card>
      ) : null}

      {settingUp ? (
        <Card title="Finish setting up">
          {steps.map((step, index) => (
            <Row
              key={step.title}
              first={!index}
              title={step.title}
              onPress={() => onOpen('manage', step.section)}
            >
              <Icon
                name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
                color={step.done ? colors.accent : colors.muted}
              />
            </Row>
          ))}
        </Card>
      ) : (
        <Card title={describeDate(today())} style={{ gap: 14 }}>
          <Text style={styles.body}>Ready to mark today’s class?</Text>
          <Button
            title="Take attendance"
            icon="checkmark-done"
            onPress={() => onOpen('attendance')}
          />
        </Card>
      )}

      <View style={styles.stats}>
        <Stat value={students.length} label={students.length === 1 ? 'Student' : 'Students'} />
        <Stat
          value={school.classes.length}
          label={school.classes.length === 1 ? 'Class' : 'Classes'}
        />
        <Stat
          value={school.subjects.length}
          label={school.subjects.length === 1 ? 'Subject' : 'Subjects'}
        />
      </View>

      <Sheet open={switching} title="Switch school" onClose={() => setSwitching(false)}>
        {memberships.map((item, index) => (
          <Row
            key={item.schoolId}
            avatar
            first={!index}
            title={item.schoolName}
            detail={ROLE_LABELS[item.role]}
            onPress={() => {
              setSwitching(false);
              onSwitchSchool(item.schoolId);
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
};

export default DashboardScreen;
