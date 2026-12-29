import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Field, Sheet, styles } from './ui';

// Asks the person to type a phrase before something is deleted for good.
const DeleteSheet = ({ open, title, warning, phrase, busy, error, onDelete, onClose }) => {
  const [typed, setTyped] = useState('');
  const matches = typed.trim().toLowerCase() === phrase.trim().toLowerCase();
  return (
    <Sheet open={open} title={title} error={error} onClose={onClose}>
      <Text style={styles.body}>{warning}</Text>
      <Field
        label={`Type "${phrase}" to confirm`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        title="Delete for good"
        icon="trash-outline"
        kind="danger"
        disabled={busy || !matches}
        onPress={onDelete}
      />
    </Sheet>
  );
};

export default DeleteSheet;
