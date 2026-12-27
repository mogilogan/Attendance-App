import React from 'react';
import { Text, View } from 'react-native';
import { Action, Choice, Message, Panel, Screen, styles } from '../components/ui';

export const ROLE_LABELS = { admin: 'Admin', teacher: 'Teacher', cr: 'Class representative' };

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
  const nameOf = (list, id) => list.find((item) => item.id === id)?.name || 'Removed';
  const waiting = queue.filter((item) => !item.error);
  // Other schools' items are resolved after switching, when their names are loaded.
  const problems = queue.filter((item) => item.error && item.schoolId === member.schoolId);

  return (
    <Screen>
      <Text style={styles.title}>{member.schoolName}</Text>
      <Text style={styles.subtitle}>
        {member.name} · {ROLE_LABELS[member.role]}
      </Text>
      <Message error={error} notice={notice} />
      {stale ? (
        <Text style={styles.hint}>You are offline. Showing what was last loaded.</Text>
      ) : null}
      {memberships.length > 1 ? (
        <Choice
          label="School"
          selectedValue={member.schoolId}
          onValueChange={(value) => onSwitchSchool(Number(value))}
          items={memberships.map((item) => ({ label: item.schoolName, value: item.schoolId }))}
        />
      ) : null}
      {problems.map((item) => (
        <Panel key={item.key} title="Attendance not uploaded">
          <Text style={styles.bodyText}>
            {nameOf(school.classes, item.classId)} · {nameOf(school.subjects, item.subjectId)} ·{' '}
            {item.date}
          </Text>
          <Text style={styles.hint}>
            {item.conflict ? 'Someone else saved this session first.' : item.error}
          </Text>
          <View style={{ height: 10 }} />
          {item.conflict ? (
            <Action title="Use my marks" disabled={busy} onPress={() => onKeepMine(item)} />
          ) : null}
          <Action
            title="Discard my marks"
            secondary
            disabled={busy}
            onPress={() => onDiscard(item)}
          />
        </Panel>
      ))}
      {waiting.length ? (
        <Panel title={`${waiting.length} waiting to upload`}>
          <Action title="Upload now" disabled={busy} onPress={onSync} />
          <Text style={styles.hint}>They upload by themselves once you are online.</Text>
        </Panel>
      ) : null}
      <Panel title="At a glance">
        <Text style={styles.bodyText}>
          {school.classes.length} classes · {school.students.filter((student) => student.active !== false).length} students ·{' '}
          {school.subjects.length} subjects
        </Text>
      </Panel>
      {member.role === 'admin' ? (
        <Action title="Manage school" onPress={() => onOpen('manage')} />
      ) : null}
      <Action title="Take attendance" onPress={() => onOpen('attendance')} />
      <Action title="View reports" secondary onPress={() => onOpen('reports')} />
      <Action title="Add another school" secondary onPress={() => onOpen('setup')} />
      <Action title="Your account" secondary onPress={() => onOpen('account')} />
      <Action title="Sign out" secondary onPress={onSignOut} />
    </Screen>
  );
};

export default DashboardScreen;
