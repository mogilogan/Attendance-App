import React, { useState } from 'react';
import { Text } from 'react-native';
import DeleteSheet from '../components/DeleteSheet';
import NameSheet from '../components/NameSheet';
import { InviteSheet, PersonSheet, ROLE_LABELS } from '../components/PeopleSheets';
import { ImportSheet, StudentSheet } from '../components/StudentSheets';
import {
  Button,
  Card,
  Empty,
  IconButton,
  Menu,
  Row,
  Screen,
  Select,
  Sheet,
  Tabs,
  styles,
} from '../components/ui';
import * as api from '../lib/api';

const SECTIONS = [
  { value: 'students', label: 'Students' },
  { value: 'classes', label: 'Classes' },
  { value: 'subjects', label: 'Subjects' },
  { value: 'terms', label: 'Terms' },
  { value: 'people', label: 'People' },
];

// What differs between the three kinds of things that only have a name.
const NAMED = {
  classes: { one: 'class', add: api.addClass, icon: 'albums-outline' },
  subjects: { one: 'subject', add: api.addSubject, icon: 'book-outline' },
  terms: { one: 'term', add: api.addTerm, icon: 'time-outline' },
};
const capital = (text) => text[0].toUpperCase() + text.slice(1);

const ManageScreen = ({
  user,
  member,
  school,
  section,
  busy,
  error,
  notice,
  onSection,
  onChange,
  onDeleteSchool,
  onClearMessages,
}) => {
  const { schoolId } = member;
  const { classes } = school;
  const [chosenClass, setChosenClass] = useState(null);
  const [sheet, setSheet] = useState(null);
  const current = classes.find((item) => item.id === chosenClass) || classes[0];
  const inClass = school.students.filter((student) => student.class_id === current?.id);
  const students = inClass.filter((student) => student.active !== false);
  const removed = inClass.filter((student) => student.active === false);

  const show = (kind, item) => {
    onClearMessages();
    setSheet({ kind, item });
  };
  const close = () => {
    onClearMessages();
    setSheet(null);
  };
  // Closes the panel once the change went through, and keeps the success message.
  const change = async (operation, success) => {
    const done = await onChange(operation, success);
    if (done) setSheet(null);
    return done;
  };
  const panel = { busy, error, onClose: close };

  const named = NAMED[section];
  const add = () => {
    if (section === 'students') show('student');
    else if (section === 'people') show('invite');
    else show('name');
  };
  const addLabel =
    {
      students: 'Add student',
      people: 'Invite someone',
    }[section] || `Add ${named?.one}`;
  const canAdd = section !== 'students' || Boolean(current);

  const renderSheet = () => {
    if (!sheet) return null;
    const { kind, item } = sheet;
    if (kind === 'student') {
      return (
        <StudentSheet
          {...panel}
          student={item}
          classId={current.id}
          classes={classes}
          onSave={(draft) =>
            item
              ? change(() => api.updateStudent(item.id, draft), 'Student saved.')
              : onChange(() => api.addStudents(schoolId, [draft]), `${draft.name.trim()} added.`)
          }
          onRemove={() =>
            change(
              () => api.setStudentActive(item.id, false),
              `${item.name} was removed. You can restore them from the menu.`
            )
          }
        />
      );
    }
    if (kind === 'import') {
      return (
        <ImportSheet
          {...panel}
          classId={current.id}
          classes={classes}
          existingCodes={school.students.map((student) => student.student_code)}
          onImport={(rows) =>
            change(
              () => api.addStudents(schoolId, rows),
              `${rows.length} ${rows.length === 1 ? 'student' : 'students'} added.`
            )
          }
        />
      );
    }
    if (kind === 'removed') {
      return (
        <Sheet open title="Removed students" error={error} onClose={close}>
          <Text style={styles.hint}>Their attendance history is kept.</Text>
          {removed.map((student, index) => (
            <Row key={student.id} first={!index} title={student.name} detail={student.student_code}>
              <IconButton
                icon="arrow-undo-outline"
                label={`Restore ${student.name}`}
                disabled={busy}
                onPress={() =>
                  change(
                    () => api.setStudentActive(student.id, true),
                    `${student.name} was restored.`
                  )
                }
              />
            </Row>
          ))}
        </Sheet>
      );
    }
    if (kind === 'name') {
      const title = capital(named.one);
      return (
        <NameSheet
          {...panel}
          title={item ? `Edit ${named.one}` : `Add ${named.one}`}
          item={item}
          onSave={(name) =>
            item
              ? change(() => api.rename(section, item.id, name), `${title} renamed.`)
              : change(() => named.add(schoolId, name), `${title} added.`)
          }
          onDelete={() => change(() => api.remove(section, item.id), `${title} deleted.`)}
        >
          {item && section === 'terms' ? (
            <Button
              title={item.closed_at ? 'Reopen term' : 'Close term'}
              icon={item.closed_at ? 'lock-open-outline' : 'lock-closed-outline'}
              kind="secondary"
              disabled={busy}
              onPress={() =>
                change(
                  () => api.setTermClosed(item.id, !item.closed_at),
                  item.closed_at ? 'Term reopened.' : 'Term closed. Its attendance is read-only.'
                )
              }
            />
          ) : null}
        </NameSheet>
      );
    }
    if (kind === 'invite') {
      return (
        <InviteSheet
          {...panel}
          classes={classes}
          onCreate={async (invite) => {
            let code = '';
            await onChange(async () => {
              code = await api.createInvite(schoolId, invite);
            }, 'Invite created.');
            return code;
          }}
        />
      );
    }
    if (kind === 'code') {
      return (
        <Sheet open title={`Invite for ${item.name}`} error={error} onClose={close}>
          <Text selectable style={styles.code}>
            {item.code}
          </Text>
          <Text style={styles.hint}>
            They create an account in this app and enter the code. It works once.
          </Text>
          <Button
            title="Cancel invite"
            icon="trash-outline"
            kind="secondary"
            disabled={busy}
            onPress={() => change(() => api.cancelInvite(item.code), 'Invite cancelled.')}
          />
        </Sheet>
      );
    }
    if (kind === 'person') {
      // Read the person again, because assigning a class keeps the panel open.
      const person = school.members.find((other) => other.user_id === item.user_id);
      if (!person) return null;
      return (
        <PersonSheet
          {...panel}
          person={person}
          classes={classes}
          classIds={school.staff
            .filter((other) => other.user_id === person.user_id)
            .map((other) => other.class_id)}
          onAssign={(id, on) =>
            onChange(() => api.setClassStaff(schoolId, id, person.user_id, on), 'Classes updated.')
          }
          onMakeAdmin={() =>
            change(() => api.makeAdmin(schoolId, person.user_id), `${person.name} is now an admin.`)
          }
          onRemove={() =>
            change(
              () => api.removeMember(schoolId, person.user_id),
              `${person.name} was removed. You can invite them again.`
            )
          }
        />
      );
    }
    return null;
  };

  const renderNamed = () => {
    const items = school[section];
    if (!items.length) {
      return (
        <Empty icon={named.icon} title={`No ${section} yet`}>
          Use the + button at the top to add one.
        </Empty>
      );
    }
    const detail = (item) => {
      if (section === 'terms') return item.closed_at ? 'Closed · read-only' : 'Open';
      if (section !== 'classes') return '';
      const count = school.students.filter(
        (student) => student.class_id === item.id && student.active !== false
      ).length;
      return `${count} ${count === 1 ? 'student' : 'students'}`;
    };
    return (
      <Card>
        {items.map((item, index) => (
          <Row
            key={item.id}
            first={!index}
            title={item.name}
            detail={detail(item)}
            label={`Edit ${item.name}`}
            onPress={() => show('name', item)}
          />
        ))}
      </Card>
    );
  };

  return (
    <Screen
      tabbed
      title="Manage"
      subtitle={member.schoolName}
      error={sheet ? '' : error}
      notice={sheet ? '' : notice}
      actions={
        <>
          {canAdd ? <IconButton icon="add" label={addLabel} onPress={add} /> : null}
          <Menu
            items={[
              current && {
                icon: 'cloud-upload-outline',
                label: 'Import students',
                detail: 'From Excel, Google Sheets or a CSV file',
                onPress: () => {
                  onSection('students');
                  show('import');
                },
              },
              section === 'students' &&
                removed.length > 0 && {
                  icon: 'archive-outline',
                  label: 'Removed students',
                  detail: `${removed.length} in ${current.name}`,
                  onPress: () => show('removed'),
                },
              {
                icon: 'trash-outline',
                label: 'Delete this school',
                danger: true,
                onPress: () => show('delete'),
              },
            ]}
          />
        </>
      }
    >
      <Tabs items={SECTIONS} value={section} onChange={onSection} />

      {named ? renderNamed() : null}

      {section === 'students' && !current ? (
        <Empty icon="people-outline" title="Start with a class">
          Students belong to a class, so add a class first.
        </Empty>
      ) : null}
      {section === 'students' && current ? (
        <>
          <Select
            label="Class"
            value={current.id}
            onChange={setChosenClass}
            items={classes.map((item) => ({ label: item.name, value: item.id }))}
          />
          {students.length ? (
            <Card title={`${students.length} ${students.length === 1 ? 'student' : 'students'}`}>
              {students.map((student, index) => (
                <Row
                  key={student.id}
                  avatar
                  first={!index}
                  title={student.name}
                  detail={student.student_code}
                  label={`Edit ${student.name}`}
                  onPress={() => show('student', student)}
                />
              ))}
            </Card>
          ) : (
            <Empty icon="people-outline" title="No students yet">
              Use + to add one, or import a whole class from the menu.
            </Empty>
          )}
        </>
      ) : null}

      {section === 'people' ? (
        <>
          <Card>
            {school.members.map((person, index) => {
              const you = person.user_id === user.id;
              return (
                <Row
                  key={person.user_id}
                  avatar
                  first={!index}
                  title={you ? `${person.name} (you)` : person.name}
                  detail={ROLE_LABELS[person.role]}
                  label={`Edit ${person.name}`}
                  onPress={you ? undefined : () => show('person', person)}
                />
              );
            })}
          </Card>
          {school.invites.length ? (
            <Card title="Waiting to join">
              {school.invites.map((invite, index) => (
                <Row
                  key={invite.code}
                  first={!index}
                  title={invite.name}
                  detail={`${ROLE_LABELS[invite.role]} · ${invite.code}`}
                  label={`Invite for ${invite.name}`}
                  onPress={() => show('code', invite)}
                />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      {renderSheet()}
      <DeleteSheet
        {...panel}
        open={sheet?.kind === 'delete'}
        title="Delete this school"
        warning="This deletes the school with all its classes, students and attendance, for everyone. It cannot be undone."
        phrase={member.schoolName}
        onDelete={onDeleteSchool}
      />
    </Screen>
  );
};

export default ManageScreen;
