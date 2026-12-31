import React, { useState } from 'react';
import { Linking, Text } from 'react-native';
import DeleteSheet from '../components/DeleteSheet';
import { PRIVACY_URL } from '../lib/config';
import { Button, Card, Menu, Row, Screen, styles } from '../components/ui';

const AccountScreen = ({ user, busy, error, onDelete, onBack, onSignOut }) => {
  const [deleting, setDeleting] = useState(false);
  return (
    <Screen
      title="Your account"
      onBack={onBack}
      actions={
        <Menu
          items={[
            {
              icon: 'document-text-outline',
              label: 'Privacy policy',
              onPress: () => Linking.openURL(PRIVACY_URL),
            },
            {
              icon: 'trash-outline',
              label: 'Delete my account',
              danger: true,
              onPress: () => setDeleting(true),
            },
          ]}
        />
      }
    >
      <Card>
        <Row avatar first title={user.email} detail="Signed in" />
      </Card>
      <Button
        title="Sign out"
        icon="log-out-outline"
        kind="secondary"
        disabled={busy}
        onPress={onSignOut}
      />
      <Text style={styles.hint}>
        To delete your account and your data, open the menu at the top right.
      </Text>
      <DeleteSheet
        open={deleting}
        title="Delete my account"
        warning="This deletes your sign-in and your name. Attendance you took stays with the school, without your name. A school that only you belong to is deleted too. Marks still waiting to upload are lost. This cannot be undone."
        phrase={user.email}
        busy={busy}
        error={error}
        onDelete={onDelete}
        onClose={() => setDeleting(false)}
      />
    </Screen>
  );
};

export default AccountScreen;
