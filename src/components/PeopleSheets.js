import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Field, Select, Sheet, Toggles, styles } from './ui';

export const ROLE_LABELS = { admin: 'Admin', teacher: 'Teacher', cr: 'Class representative' };
const roles = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

export const InviteSheet = ({ classes, busy, error, onCreate, onClose }) => {
  const [invite, setInvite] = useState({ name: '', role: 'teacher', classIds: [] });
  const [code, setCode] = useState('');

  if (code) {
    return (
      <Sheet open title="Invite code" onClose={onClose}>
        <Text style={styles.body}>Share this code with {invite.name.trim()}:</Text>
        <Text selectable style={styles.code}>
          {code}
        </Text>
        <Text style={styles.hint}>
          They create an account in this app and enter the code. It works once, for 7 days.
        </Text>
        <Button title="Done" onPress={onClose} />
      </Sheet>
    );
  }
  return (
    <Sheet open title="Invite someone" error={error} onClose={onClose}>
      <Field
        label="Their name"
        value={invite.name}
        onChangeText={(name) => setInvite({ ...invite, name })}
        autoFocus
      />
      <Select
        label="Role"
        value={invite.role}
        onChange={(role) => setInvite({ ...invite, role })}
        items={roles}
      />
      {invite.role !== 'admin' && classes.length ? (
        <>
          <Text style={styles.label}>Classes they can use</Text>
          <Toggles
            items={classes}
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
      <Button
        title="Create invite code"
        icon="key-outline"
        disabled={busy || !invite.name.trim()}
        onPress={async () => {
          const created = await onCreate(invite);
          if (created) setCode(created);
        }}
      />
    </Sheet>
  );
};

export const PersonSheet = ({
  person,
  classes,
  classIds,
  busy,
  error,
  onAssign,
  onMakeAdmin,
  onRemove,
  onClose,
}) => (
  <Sheet open title={person.name} error={error} onClose={onClose}>
    <Text style={styles.meta}>{ROLE_LABELS[person.role]}</Text>
    {person.role === 'admin' ? (
      <Text style={styles.body}>Admins can use every class.</Text>
    ) : (
      <>
        <Text style={styles.label}>Classes they can use</Text>
        <Toggles items={classes} selected={classIds} disabled={busy} onToggle={onAssign} />
        <Button
          title="Make admin"
          icon="shield-checkmark-outline"
          kind="secondary"
          disabled={busy}
          onPress={onMakeAdmin}
        />
      </>
    )}
    <Button
      title="Remove from school"
      icon="person-remove-outline"
      kind="danger"
      disabled={busy}
      onPress={onRemove}
    />
  </Sheet>
);
