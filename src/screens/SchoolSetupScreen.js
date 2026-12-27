import React, { useState } from 'react';
import { Text } from 'react-native';
import { Action, Field, Message, Panel, Screen, styles } from '../components/ui';
import { createSchool, redeemInvite } from '../lib/api';

const SchoolSetupScreen = ({ onJoined, onBack, onAccount, onSignOut }) => {
  const [code, setCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (operation) => {
    setError('');
    setBusy(true);
    try {
      await onJoined(await operation());
    } catch (operationError) {
      setError(operationError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <Text style={styles.title}>Choose your school</Text>
      <Text style={styles.subtitle}>Join with an invite code, or set up a new school.</Text>
      <Message error={error} />
      <Panel title="Join a school">
        <Field
          label="Invite code"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Action
          title="Join school"
          disabled={busy || !code.trim()}
          onPress={() => run(() => redeemInvite(code))}
        />
      </Panel>
      <Panel title="Set up a new school">
        <Field label="School name" value={schoolName} onChangeText={setSchoolName} />
        <Field label="Your name" value={name} onChangeText={setName} />
        <Action
          title="Create school"
          disabled={busy || !schoolName.trim() || !name.trim()}
          onPress={() => run(() => createSchool(schoolName, name))}
        />
        <Text style={styles.hint}>You will be the admin of this school.</Text>
      </Panel>
      {onBack ? <Action title="Back" secondary onPress={onBack} /> : null}
      <Action title="Your account" secondary onPress={onAccount} />
      <Action title="Sign out" secondary onPress={onSignOut} />
    </Screen>
  );
};

export default SchoolSetupScreen;
