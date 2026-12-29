import React, { useState } from 'react';
import { Button, Field, Sheet } from './ui';

// Adds or edits something that only has a name, such as a class.
const NameSheet = ({ title, item, busy, error, onSave, onDelete, onClose, children }) => {
  const [name, setName] = useState(item?.name || '');
  const [confirming, setConfirming] = useState(false);
  return (
    <Sheet open title={title} error={error} onClose={onClose}>
      <Field label="Name" value={name} onChangeText={setName} autoFocus={!item} />
      <Button
        title={item ? 'Save name' : 'Add'}
        disabled={busy || !name.trim() || name === item?.name}
        onPress={() => onSave(name)}
      />
      {children}
      {item ? (
        <Button
          title={confirming ? `Yes, delete ${item.name}` : 'Delete'}
          icon="trash-outline"
          kind={confirming ? 'danger' : 'secondary'}
          disabled={busy}
          onPress={() => (confirming ? onDelete() : setConfirming(true))}
        />
      ) : null}
    </Sheet>
  );
};

export default NameSheet;
