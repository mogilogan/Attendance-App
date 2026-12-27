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
import ConfirmDelete from '../components/ConfirmDelete';
import EditableRow from '../components/EditableRow';
import StudentsPanel from '../components/StudentsPanel';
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

const ManageScreen = ({
  user,
  member,
  school,
  busy,
  error,
  notice,
  onChange,
  onDeleteSchool,
  onBack,
}) => {
  const { schoolId } = member;
  const [invite, setInvite] = useState({ name: '', role: 'teacher', classIds: [] });
  const [newCode, setNewCode] = useState('');

  const editing = (table, item, kind) => ({
    busy,
    onRename: (name) => onChange(() => api.rename(table, item.id, name), `${kind} renamed.`),
    onDelete: () => onChange(() => api.remove(table, item.id), `${kind} deleted.`),
  });

  const createInvite = async () => {
    setNewCode('');
    const created = await onChange(async () => {
      setNewCode(await api.createInvite(schoolId, invite));
    }, 'Invite created. Share the code with them.');
    if (created) setInvite({ name: '', role: invite.role, classIds: [] });
  };

  return (
    <Screen banner={error || notice ? <Message error={error} notice={notice} /> : null}>
      <Text style={styles.title}>Manage {member.schoolName}</Text>
      <Action title="Back to dashboard" secondary onPress={onBack} />

      <Panel title="Terms">
        <NameForm
          label="New term name"
          button="Create term"
          busy={busy}
          onAdd={(name) => onChange(() => api.addTerm(schoolId, name), 'Term created.')}
        />
        {school.terms.map((term) => (
          <EditableRow
            key={term.id}
            name={term.name}
            detail={term.closed_at ? 'Closed · read-only' : 'Open for attendance'}
            {...editing('terms', term, 'Term')}
          >
            <SmallAction
              title={term.closed_at ? 'Reopen' : 'Close'}
              label={`${term.closed_at ? 'Reopen' : 'Close'} ${term.name}`}
              plain={Boolean(term.closed_at)}
              disabled={busy}
              onPress={() =>
                onChange(
                  () => api.setTermClosed(term.id, !term.closed_at),
                  term.closed_at
                    ? 'Term reopened.'
                    : 'Term closed. Its attendance is now read-only.'
                )
              }
            />
          </EditableRow>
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
          <EditableRow
            key={subject.id}
            name={subject.name}
            {...editing('subjects', subject, 'Subject')}
          />
        ))}
      </Panel>

      <Panel title="Classes">
        <NameForm
          label="Class or section name"
          button="Add class"
          busy={busy}
          onAdd={(name) => onChange(() => api.addClass(schoolId, name), 'Class added.')}
        />
        {school.classes.map((item) => (
          <EditableRow key={item.id} name={item.name} {...editing('classes', item, 'Class')} />
        ))}
      </Panel>

      <StudentsPanel schoolId={schoolId} school={school} busy={busy} onChange={onChange} />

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
                <>
                  {person.role === 'admin' ? null : (
                    <SmallAction
                      plain
                      title="Make admin"
                      label={`Make ${person.name} an admin`}
                      disabled={busy}
                      onPress={() =>
                        onChange(
                          () => api.makeAdmin(schoolId, person.user_id),
                          `${person.name} is now an admin.`
                        )
                      }
                    />
                  )}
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
                </>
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

      <Panel title="Delete school">
        <ConfirmDelete
          title="Delete this school"
          warning="This deletes the school with all its classes, students and attendance, for everyone. It cannot be undone."
          phrase={member.schoolName}
          busy={busy}
          onDelete={onDeleteSchool}
        />
      </Panel>
    </Screen>
  );
};

export default ManageScreen;
