import React, { useState } from 'react';
import { Text } from 'react-native';
import { pickCsv } from '../lib/files';
import { readStudents } from '../utils/spreadsheet';
import { Button, Field, Row, Select, Sheet, styles } from './ui';

const options = (classes) => classes.map((item) => ({ label: item.name, value: item.id }));

export const StudentSheet = ({
  student,
  classId,
  classes,
  busy,
  error,
  onSave,
  onRemove,
  onClose,
}) => {
  const [draft, setDraft] = useState({
    name: student?.name || '',
    studentCode: student?.student_code || '',
    classId: student?.class_id || classId,
  });
  return (
    <Sheet open title={student ? 'Edit student' : 'Add student'} error={error} onClose={onClose}>
      <Field
        label="Student name"
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
        autoFocus={!student}
      />
      <Field
        label="Student ID (optional)"
        value={draft.studentCode}
        onChangeText={(studentCode) => setDraft({ ...draft, studentCode })}
      />
      <Select
        label="Class"
        value={draft.classId}
        onChange={(value) => setDraft({ ...draft, classId: value })}
        items={options(classes)}
      />
      <Button
        title={student ? 'Save student' : 'Add student'}
        disabled={busy || !draft.name.trim()}
        onPress={async () => {
          // Stay open after adding, ready for the next student.
          if ((await onSave(draft)) && !student) setDraft({ ...draft, name: '', studentCode: '' });
        }}
      />
      {student ? (
        <Button
          title="Remove from school"
          icon="person-remove-outline"
          kind="secondary"
          disabled={busy}
          onPress={onRemove}
        />
      ) : null}
    </Sheet>
  );
};

export const ImportSheet = ({
  classId,
  classes,
  existingCodes,
  busy,
  error,
  onImport,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [target, setTarget] = useState(classId);
  const [fileError, setFileError] = useState('');
  const { students, skipped } = readStudents(text, existingCodes);
  const className = classes.find((item) => item.id === target)?.name;

  const choose = async () => {
    setFileError('');
    try {
      const picked = await pickCsv();
      if (picked !== null) setText(picked);
    } catch (pickError) {
      setFileError(pickError.message);
    }
  };

  return (
    <Sheet open title="Import students" error={fileError || error} onClose={onClose}>
      <Text style={styles.hint}>
        Copy the name and ID columns from Excel or Google Sheets and paste them here, or choose a
        CSV file.
      </Text>
      <Select label="Add to class" value={target} onChange={setTarget} items={options(classes)} />
      <Field
        label="Names and IDs"
        value={text}
        onChangeText={setText}
        multiline
        autoCorrect={false}
        style={styles.pasteBox}
      />
      <Button
        title="Choose CSV file"
        icon="document-outline"
        kind="secondary"
        disabled={busy}
        onPress={choose}
      />
      {text.trim() ? (
        <>
          {students.slice(0, 3).map((student, index) => (
            <Row
              key={index}
              first={!index}
              title={student.name}
              detail={student.studentCode || 'No ID'}
            />
          ))}
          {students.length > 3 ? (
            <Text style={styles.meta}>and {students.length - 3} more</Text>
          ) : null}
          {skipped.slice(0, 5).map((row) => (
            <Text key={row.line} style={styles.meta}>
              Row {row.line} will be skipped: {row.reason}.
            </Text>
          ))}
          {skipped.length > 5 ? (
            <Text style={styles.meta}>{skipped.length - 5} more rows will be skipped.</Text>
          ) : null}
          <Button
            title={`Add ${students.length} to ${className}`}
            disabled={busy || !students.length}
            onPress={() => onImport(students.map((student) => ({ ...student, classId: target })))}
          />
        </>
      ) : null}
    </Sheet>
  );
};
