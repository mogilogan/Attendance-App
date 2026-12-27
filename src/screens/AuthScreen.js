import React, { useState } from 'react';
import { Text } from 'react-native';
import { Action, Field, Message, Panel, Screen, styles } from '../components/ui';
import { signIn, signUp } from '../lib/api';

const AuthScreen = () => {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async () => {
    setError('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (creating && password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (!creating) {
        await signIn(email, password);
      } else if (!(await signUp(email, password)).session) {
        setCreating(false);
        setNotice('Open the link we emailed you, then sign in here.');
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  const title = creating ? 'Create account' : 'Sign in';
  return (
    <Screen centered>
      <Text style={styles.title}>Attendance App</Text>
      <Text style={styles.subtitle}>
        {creating
          ? 'Next, you can set up a school or join one with an invite code.'
          : 'For school admins, teachers and class representatives.'}
      </Text>
      <Panel title={creating ? 'New account' : 'Your account'}>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field
          label={creating ? 'Password (at least 8 characters)' : 'Password'}
          value={password}
          onChangeText={setPassword}
          autoComplete={creating ? 'new-password' : 'current-password'}
          secureTextEntry
        />
        <Message error={error} notice={notice} />
        <Action title={busy ? 'Please wait…' : title} disabled={busy} onPress={submit} />
        <Action
          title={creating ? 'I already have an account' : 'I am new here'}
          secondary
          disabled={busy}
          onPress={() => {
            setCreating(!creating);
            setError('');
            setNotice('');
          }}
        />
      </Panel>
    </Screen>
  );
};

export default AuthScreen;
