import React, { useState } from 'react';
import { Text, View } from 'react-native';
import {
  Action,
  Choice,
  Field,
  Message,
  Panel,
  Screen,
  SmallAction,
  Toggles,
  styles,
} from '../components/ui';
import * as api from '../lib/api';
import { ROLE_LABELS } from './DashboardScreen';

const NameForm = ({ label, button, busy, onAdd }) => {
  const [name, setName] = useState('');
  return (
    <>
      <Field label={label} value={name} onChangeText={setName} />
      <Action
        title={button}
        disabled={busy || !name.trim()}
        onPress={async () => {
          if (await onAdd(name)) setName('');
        }}
      />
    </>
  );
};

const ManageScreen = ({ user, member, school, busy, error, notice, onChange, onBack }) => {
  const { schoolId } = member;
  const [classId, setClassId] = useState(school.classes[0]?.id);
  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [invite, setInvite] = useState({ name: '', role: 'teacher', classIds: [] });
  const [newCode, setNewCode] = useState('');
  const selectedClass = classId || school.classes[0]?.id;
  const students = school.students.filter((student) => student.class_id === selectedClass);

  const addStudent = async () => {
    const added = await onChange(
      () => api.addStudent(schoolId, { classId: selectedClass, name: studentName, studentCode }),
      'Student added.'
    );
    if (added) {
      setStudentName('');
      setStudentCode('');
    }
  };

  const createInvite = async () => {
    setNewCode('');
    const created = await onChange(async () => {
      setNewCode(await api.createInvite(schoolId, invite));
    }, 'Invite created. Share the code with them.');
    if (created) setInvite({ name: '', role: invite.role, classIds: [] });
  };

  return (
    <Screen>
      <Text style={styles.title}>Manage {member.schoolName}</Text>
      <Message error={error} notice={notice} />
      <Action title="Back to dashboard" secondary onPress={onBack} />

      <Panel title="Terms">
        <NameForm
          label="New term name"
          button="Create term"
          busy={busy}
          onAdd={(name) => onChange(() => api.addTerm(schoolId, name), 'Term created.')}
        />
        {school.terms.map((term) => (
          <View key={term.id} style={styles.listRow}>
            <View style={styles.rowCopy}>
              <Text style={styles.itemTitle}>{term.name}</Text>
              <Text style={styles.itemMeta}>
                {term.closed_at ? 'Closed · read-only' : 'Open for attendance'}
              </Text>
            </View>
            {term.closed_at ? null : (
              <SmallAction
                title="Close"
                disabled={busy}
                onPress={() =>
                  onChange(
                    () => api.closeTerm(term.id),
                    'Term closed. Its attendance is now read-only.'
                  )
                }
              />
            )}
          </View>
        ))}
      </Panel>

      <Panel title="Subjects">
        <NameForm
          label="Subject name"
          button="Add subject"
          busy={busy}
          onAdd={(name) => onChange(() => api.addSubject(schoolId, name), 'Subject added.')}
        />
        {school.subjects.map((subject) => (
          <Text key={subject.id} style={styles.listText}>
            {subject.name}
          </Text>
        ))}
      </Panel>

      <Panel title="Classes and students">
        <NameForm
          label="Class or section name"
          button="Add class"
          busy={busy}
          onAdd={(name) => onChange(() => api.addClass(schoolId, name), 'Class added.')}
        />
        {school.classes.length ? (
          <>
            <Choice
              label="Class"
              selectedValue={selectedClass}
              onValueChange={(value) => setClassId(Number(value))}
              items={school.classes.map((item) => ({ label: item.name, value: item.id }))}
            />
            <Field label="Student name" value={studentName} onChangeText={setStudentName} />
            <Field
              label="Student ID (optional)"
              value={studentCode}
              onChangeText={setStudentCode}
            />
            <Action
              title="Add student"
              disabled={busy || !studentName.trim()}
              onPress={addStudent}
            />
            <Text style={styles.itemMeta}>{students.length} in this class</Text>
            {students.map((student) => (
              <Text key={student.id} style={styles.listText}>
                {student.name}
                {student.student_code ? ` · ${student.student_code}` : ''}
              </Text>
            ))}
          </>
        ) : (
          <Text style={styles.emptyText}>Add a class before adding students.</Text>
        )}
      </Panel>

      <Panel title="Invite someone">
        <Field
          label="Their name"
          value={invite.name}
          onChangeText={(name) => setInvite({ ...invite, name })}
        />
        <Choice
          label="Role"
          selectedValue={invite.role}
          onValueChange={(role) => setInvite({ ...invite, role })}
          items={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
        />
        {invite.role !== 'admin' && school.classes.length ? (
          <>
            <Text style={styles.label}>Classes they can use</Text>
            <Toggles
              items={school.classes}
              selected={invite.classIds}
              onToggle={(id, on) =>
                setInvite({
                  ...invite,
                  classIds: on
                    ? [...invite.classIds, id]
                    : invite.classIds.filter((other) => other !== id),
                })
              }
            />
          </>
        ) : null}
        <Action
          title="Create invite code"
          disabled={busy || !invite.name.trim()}
          onPress={createInvite}
        />
        {newCode ? (
          <Text selectable style={styles.code}>
            {newCode}
          </Text>
        ) : null}
        <Text style={styles.hint}>
          They create an account in this app and enter the code. It works once, for 7 days.
        </Text>
        {school.invites.map((item) => (
          <View key={item.code} style={styles.listRow}>
            <View style={styles.rowCopy}>
              <Text style={styles.itemTitle}>{item.name}</Text>
              <Text selectable style={styles.itemMeta}>
                {ROLE_LABELS[item.role]} · {item.code}
              </Text>
            </View>
            <SmallAction
              title="Cancel"
              disabled={busy}
              onPress={() => onChange(() => api.cancelInvite(item.code), 'Invite cancelled.')}
            />
          </View>
        ))}
      </Panel>

      <Panel title="People">
        {school.members.map((person) => (
          <View key={person.user_id}>
            <View style={styles.listRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.itemTitle}>{person.name}</Text>
                <Text style={styles.itemMeta}>{ROLE_LABELS[person.role]}</Text>
              </View>
              {person.user_id === user.id ? null : (
                <SmallAction
                  title="Remove"
                  disabled={busy}
                  onPress={() =>
                    onChange(
                      () => api.removeMember(schoolId, person.user_id),
                      `${person.name} was removed. You can invite them again.`
                    )
                  }
                />
              )}
            </View>
            {person.role === 'admin' ? null : (
              <Toggles
                items={school.classes}
                disabled={busy}
                selected={school.staff
                  .filter((item) => item.user_id === person.user_id)
                  .map((item) => item.class_id)}
                onToggle={(id, on) =>
                  onChange(
                    () => api.setClassStaff(schoolId, id, person.user_id, on),
                    'Classes updated.'
                  )
                }
              />
            )}
          </View>
        ))}
      </Panel>
    </Screen>
  );
};

export default ManageScreen;
