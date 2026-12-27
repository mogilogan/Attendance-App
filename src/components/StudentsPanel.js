import React, { useState } from 'react';
import { Text, View } from 'react-native';
import * as api from '../lib/api';
import { pickCsv } from '../lib/files';
import { readStudents } from '../utils/spreadsheet';
import { Action, Choice, Field, Panel, SmallAction, styles } from './ui';

const options = (classes) => classes.map((item) => ({ label: item.name, value: item.id }));

const StudentEditor = ({ student, classes, busy, onSave, onRemove, onCancel }) => {
  const [draft, setDraft] = useState({
    name: student.name,
    studentCode: student.student_code || '',
    classId: student.class_id,
  });
  return (
    <View style={styles.editor}>
      <Field
        label="Name"
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
      />
      <Field
        label="Student ID"
        value={draft.studentCode}
        onChangeText={(studentCode) => setDraft({ ...draft, studentCode })}
      />
      <Choice
        label="Move to class"
        selectedValue={draft.classId}
        onValueChange={(value) => setDraft({ ...draft, classId: Number(value) })}
        items={options(classes)}
      />
      <Action
        title="Save student"
        disabled={busy || !draft.name.trim()}
        onPress={() => onSave(draft)}
      />
      <Action title="Remove from school" danger disabled={busy} onPress={onRemove} />
      <Action title="Cancel" secondary disabled={busy} onPress={onCancel} />
    </View>
  );
};

const ImportStudents = ({ existingCodes, className, busy, onImport }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const { students, skipped } = readStudents(text, existingCodes);

  const choose = async () => {
    setError('');
    try {
      const picked = await pickCsv();
      if (picked !== null) setText(picked);
    } catch (pickError) {
      setError(pickError.message);
    }
  };

  return (
    <View style={styles.editor}>
      <Text style={styles.hint}>
        Copy the name and ID columns from Excel or Google Sheets and paste them here, or choose a
        CSV file.
      </Text>
      <Field
        label="Names and IDs"
        value={text}
        onChangeText={setText}
        multiline
        autoCorrect={false}
        style={[styles.input, styles.pasteBox]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Action title="Choose CSV file" secondary disabled={busy} onPress={choose} />
      {text.trim() ? (
        <>
          {students.slice(0, 3).map((student, index) => (
            <Text key={index} style={styles.listText}>
              {student.name}
              {student.studentCode ? ` · ${student.studentCode}` : ' · no ID'}
            </Text>
          ))}
          {students.length > 3 ? (
            <Text style={styles.itemMeta}>and {students.length - 3} more</Text>
          ) : null}
          {skipped.slice(0, 5).map((row) => (
            <Text key={row.line} style={styles.itemMeta}>
              Row {row.line} will be skipped: {row.reason}.
            </Text>
          ))}
          {skipped.length > 5 ? (
            <Text style={styles.itemMeta}>{skipped.length - 5} more rows will be skipped.</Text>
          ) : null}
          <View style={styles.gap} />
          <Action
            title={`Add ${students.length} to ${className}`}
            disabled={busy || !students.length}
            onPress={async () => {
              if (await onImport(students)) setText('');
            }}
          />
        </>
      ) : null}
    </View>
  );
};

const StudentsPanel = ({ schoolId, school, busy, onChange }) => {
  const { classes, students } = school;
  const [chosen, setChosen] = useState(classes[0]?.id);
  const [name, setName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState(null);
  // The chosen class may have been deleted.
  const current = classes.find((item) => item.id === chosen) || classes[0];

  if (!current) {
    return (
      <Panel title="Students">
        <Text style={styles.emptyText}>Add a class before adding students.</Text>
      </Panel>
    );
  }

  const inClass = students.filter((student) => student.class_id === current.id);
  const active = inClass.filter((student) => student.active !== false);
  const removed = inClass.filter((student) => student.active === false);

  const add = async () => {
    const added = await onChange(
      () => api.addStudents(schoolId, [{ classId: current.id, name, studentCode }]),
      'Student added.'
    );
    if (added) {
      setName('');
      setStudentCode('');
    }
  };

  return (
    <Panel title="Students">
      <Choice
        label="Class"
        selectedValue={current.id}
        onValueChange={(value) => {
          setChosen(Number(value));
          setEditing(null);
        }}
        items={options(classes)}
      />
      <Field label="Student name" value={name} onChangeText={setName} />
      <Field label="Student ID (optional)" value={studentCode} onChangeText={setStudentCode} />
      <Action title="Add student" disabled={busy || !name.trim()} onPress={add} />
      <Action
        title={importing ? 'Close import' : 'Import from a spreadsheet'}
        secondary
        onPress={() => setImporting(!importing)}
      />
      {importing ? (
        <ImportStudents
          existingCodes={students.map((student) => student.student_code)}
          className={current.name}
          busy={busy}
          onImport={(rows) =>
            onChange(
              () =>
                api.addStudents(
                  schoolId,
                  rows.map((row) => ({ ...row, classId: current.id }))
                ),
              `${rows.length} students added.`
            )
          }
        />
      ) : null}
      <Text style={styles.itemMeta}>{active.length} in this class</Text>
      {active.map((student) =>
        editing === student.id ? (
          <StudentEditor
            key={student.id}
            student={student}
            classes={classes}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSave={async (draft) => {
              if (await onChange(() => api.updateStudent(student.id, draft), 'Student saved.')) {
                setEditing(null);
              }
            }}
            onRemove={() =>
              onChange(
                () => api.setStudentActive(student.id, false),
                `${student.name} was removed. You can restore them below.`
              )
            }
          />
        ) : (
          <View key={student.id} style={styles.listRow}>
            <View style={styles.rowCopy}>
              <Text style={styles.itemTitle}>{student.name}</Text>
              {student.student_code ? (
                <Text style={styles.itemMeta}>{student.student_code}</Text>
              ) : null}
            </View>
            <SmallAction
              plain
              title="Edit"
              label={`Edit ${student.name}`}
              disabled={busy}
              onPress={() => setEditing(student.id)}
            />
          </View>
        )
      )}
      {removed.length ? <Text style={[styles.label, styles.gap]}>Removed students</Text> : null}
      {removed.map((student) => (
        <View key={student.id} style={styles.listRow}>
          <Text style={[styles.itemMeta, styles.rowCopy]}>{student.name}</Text>
          <SmallAction
            plain
            title="Restore"
            label={`Restore ${student.name}`}
            disabled={busy}
            onPress={() =>
              onChange(
                () => api.setStudentActive(student.id, true),
                `${student.name} was restored.`
              )
            }
          />
        </View>
      ))}
    </Panel>
  );
};

export default StudentsPanel;
