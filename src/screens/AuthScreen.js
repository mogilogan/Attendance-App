import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Field, Icon, IconButton, Message, Screen, styles } from '../components/ui';
import { colors, shadows } from '../components/theme';
import { signIn, signUp } from '../lib/api';

const AuthScreen = () => {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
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

  return (
    <Screen centered>
      <View style={styles.empty}>
        <View style={[styles.emptyIcon, shadows.raised]}>
          <Icon name="checkmark-done" size={34} color={colors.accent} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Attendance
        </Text>
        <Text style={[styles.body, styles.centerText]}>
          {creating
            ? 'Next, set up your school or join one with an invite code.'
            : 'For school admins, teachers and class representatives.'}
        </Text>
      </View>
      <Card style={{ gap: 16 }}>
        <Message error={error} notice={notice} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <View style={[styles.pair, { alignItems: 'flex-end' }]}>
          <View style={styles.grow}>
            <Field
              label={creating ? 'Password (at least 8 characters)' : 'Password'}
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoComplete={creating ? 'new-password' : 'current-password'}
              secureTextEntry={!shown}
              onSubmitEditing={submit}
            />
          </View>
          <IconButton
            icon={shown ? 'eye-off-outline' : 'eye-outline'}
            label={shown ? 'Hide password' : 'Show password'}
            size={50}
            onPress={() => setShown(!shown)}
          />
        </View>
        <Button
          title={busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
          disabled={busy}
          onPress={submit}
        />
      </Card>
      <Button
        title={creating ? 'I already have an account' : 'I am new here'}
        kind="secondary"
        disabled={busy}
        onPress={() => {
          setCreating(!creating);
          setError('');
          setNotice('');
        }}
      />
    </Screen>
  );
};

export default AuthScreen;
