import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Field, SmallAction, styles } from './ui';

// A named item that can be renamed or deleted in place.
const EditableRow = ({ name, detail, busy, onRename, onDelete, children }) => {
  const [draft, setDraft] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setDraft(null);
    setConfirming(false);
  };

  if (draft === null) {
    return (
      <View style={styles.listRow}>
        <View style={styles.rowCopy}>
          <Text style={styles.itemTitle}>{name}</Text>
          {detail ? <Text style={styles.itemMeta}>{detail}</Text> : null}
        </View>
        {children}
        <SmallAction
          plain
          title="Edit"
          label={`Edit ${name}`}
          disabled={busy}
          onPress={() => setDraft(name)}
        />
      </View>
    );
  }
  return (
    <View style={styles.editor}>
      <Field label="Name" value={draft} onChangeText={setDraft} />
      <Action
        title="Save name"
        disabled={busy || !draft.trim()}
        onPress={async () => {
          if (await onRename(draft)) close();
        }}
      />
      <Action
        title={confirming ? `Yes, delete ${name}` : 'Delete'}
        danger
        disabled={busy}
        onPress={() => (confirming ? onDelete() : setConfirming(true))}
      />
      <Action title="Cancel" secondary disabled={busy} onPress={close} />
    </View>
  );
};

export default EditableRow;
