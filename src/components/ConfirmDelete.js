import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Field, styles } from './ui';

// Asks the person to type a phrase before something is deleted for good.
const ConfirmDelete = ({ title, warning, phrase, busy, onDelete }) => {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  if (!open) return <Action title={title} danger disabled={busy} onPress={() => setOpen(true)} />;
  const matches = typed.trim().toLowerCase() === phrase.trim().toLowerCase();
  return (
    <View style={styles.editor}>
      <Text style={styles.bodyText}>{warning}</Text>
      <View style={styles.gap} />
      <Field
        label={`Type "${phrase}" to confirm`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Action title="Delete for good" danger disabled={busy || !matches} onPress={onDelete} />
      <Action
        title="Cancel"
        secondary
        onPress={() => {
          setOpen(false);
          setTyped('');
        }}
      />
    </View>
  );
};

export default ConfirmDelete;
