import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { colors, shadows } from '../components/theme';
import { Button, Card, Field, Icon, IconButton, Message, Screen, styles } from '../components/ui';
import { resetPassword, sendResetCode, signIn, signUp } from '../lib/api';
import { PRIVACY_URL } from '../lib/config';

const MODES = {
  signIn: {
    intro: 'For school admins, teachers and class representatives.',
    action: 'Sign in',
    other: 'I am new here',
    next: 'signUp',
  },
  signUp: {
    intro: 'Next, set up your school or join one with an invite code.',
    action: 'Create account',
    other: 'I already have an account',
    next: 'signIn',
  },
  forgot: {
    intro: 'We will email you a code to set a new password.',
    action: 'Send code',
    other: 'Back to sign in',
    next: 'signIn',
  },
  reset: {
    intro: 'Enter the code from the email and choose a new password.',
    action: 'Set new password',
    other: 'Back to sign in',
    next: 'signIn',
  },
};

const AuthScreen = () => {
  const [mode, setMode] = useState('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { intro, action, other, next } = MODES[mode];
  const choosing = mode === 'signUp' || mode === 'reset';

  const change = (to) => {
    setMode(to);
    setPassword('');
    setCode('');
    setError('');
    setNotice('');
  };

  const problem = () => {
    if (!email.trim()) return 'Enter your email.';
    if (mode === 'reset' && !code.trim()) return 'Enter the code from the email.';
    if (mode !== 'forgot' && !password) return 'Enter your password.';
    if (choosing && password.length < 8) return 'Use a password with at least 8 characters.';
    return '';
  };

  const run = async (operation) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await operation();
    } catch (operationError) {
      setError(operationError.message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    await sendResetCode(email);
    setMode('reset');
    // Do not reveal whether the address has an account.
    setNotice('If this email has an account, a code is on its way. Check your spam folder too.');
  };

  const submit = () => {
    const found = problem();
    if (found) {
      setNotice('');
      setError(found);
      return;
    }
    run(async () => {
      if (mode === 'signIn') await signIn(email, password);
      else if (mode === 'forgot') await sendCode();
      else if (mode === 'reset') await resetPassword(email, code, password);
      else if (!(await signUp(email, password)).session) {
        change('signIn');
        setNotice('Open the link we emailed you, then sign in here.');
      }
    });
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
        <Text style={[styles.body, styles.centerText]}>{intro}</Text>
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
          editable={mode !== 'reset'}
        />
        {mode === 'reset' ? (
          <Field
            label="Code from the email"
            value={code}
            onChangeText={setCode}
            autoComplete="one-time-code"
            keyboardType="number-pad"
          />
        ) : null}
        {mode === 'forgot' ? null : (
          <View style={[styles.pair, { alignItems: 'flex-end' }]}>
            <View style={styles.grow}>
              <Field
                label={
                  mode === 'reset'
                    ? 'New password (at least 8 characters)'
                    : choosing
                      ? 'Password (at least 8 characters)'
                      : 'Password'
                }
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete={choosing ? 'new-password' : 'current-password'}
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
        )}
        <Button title={busy ? 'Please wait…' : action} disabled={busy} onPress={submit} />
        {mode === 'signIn' ? (
          <Text accessibilityRole="button" onPress={() => change('forgot')} style={styles.link}>
            Forgot password?
          </Text>
        ) : null}
        {mode === 'reset' ? (
          <Text
            accessibilityRole="button"
            onPress={() => (busy ? undefined : run(sendCode))}
            style={styles.link}
          >
            Send a new code
          </Text>
        ) : null}
      </Card>
      <Button title={other} kind="secondary" disabled={busy} onPress={() => change(next)} />
      <Text
        accessibilityRole="link"
        onPress={() => Linking.openURL(PRIVACY_URL)}
        style={styles.link}
      >
        Privacy policy
      </Text>
    </Screen>
  );
};

export default AuthScreen;
