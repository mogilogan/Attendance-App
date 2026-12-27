import React from 'react';
import { Text } from 'react-native';
import ConfirmDelete from '../components/ConfirmDelete';
import { Action, Message, Panel, Screen, styles } from '../components/ui';

const AccountScreen = ({ user, busy, error, onDelete, onBack, onSignOut }) => (
  <Screen>
    <Text style={styles.title}>Your account</Text>
    <Text style={styles.subtitle}>{user.email}</Text>
    <Message error={error} />
    <Action title="Back" secondary onPress={onBack} />
    <Action title="Sign out" secondary disabled={busy} onPress={onSignOut} />
    <Panel title="Delete account">
      <Text style={styles.bodyText}>
        This deletes your sign-in and your name. Attendance you took stays with the school, without
        your name. A school that only you belong to is deleted too.
      </Text>
      <Text style={styles.gap} />
      <ConfirmDelete
        title="Delete my account"
        warning="This cannot be undone. Marks still waiting to upload are lost."
        phrase={user.email}
        busy={busy}
        onDelete={onDelete}
      />
    </Panel>
  </Screen>
);

export default AccountScreen;
