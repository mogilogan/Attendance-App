import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, Field, Menu, Screen, Tabs, styles } from '../components/ui';
import { createSchool, redeemInvite } from '../lib/api';

const WAYS = [
  { value: 'join', label: 'Join with a code' },
  { value: 'create', label: 'Set up a school' },
];

const SchoolSetupScreen = ({ onJoined, onBack, onAccount, onSignOut }) => {
  const [way, setWay] = useState('join');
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
    <Screen
      title="Your school"
      onBack={onBack}
      error={error}
      actions={
        <Menu
          items={[
            { icon: 'person-outline', label: 'Your account', onPress: onAccount },
            { icon: 'log-out-outline', label: 'Sign out', onPress: onSignOut },
          ]}
        />
      }
    >
      <Tabs items={WAYS} value={way} onChange={setWay} />
      {way === 'join' ? (
        <Card style={{ gap: 16 }}>
          <Text style={styles.body}>Ask your school admin for an invite code.</Text>
          <Field
            label="Invite code"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Button
            title="Join school"
            disabled={busy || !code.trim()}
            onPress={() => run(() => redeemInvite(code))}
          />
        </Card>
      ) : (
        <Card style={{ gap: 16 }}>
          <Text style={styles.body}>You will be the admin of this school.</Text>
          <Field label="School name" value={schoolName} onChangeText={setSchoolName} />
          <Field label="Your name" value={name} onChangeText={setName} />
          <Button
            title="Create school"
            disabled={busy || !schoolName.trim() || !name.trim()}
            onPress={() => run(() => createSchool(schoolName, name))}
          />
        </Card>
      )}
    </Screen>
  );
};

export default SchoolSetupScreen;
