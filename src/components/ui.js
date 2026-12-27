import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';

export const Field = ({ label, value, onChangeText, ...props }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      style={styles.input}
      placeholderTextColor="#7b8794"
      {...props}
    />
  </View>
);

export const Action = ({ title, onPress, disabled = false, secondary = false }) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={[
      styles.action,
      secondary ? styles.secondaryAction : null,
      disabled ? styles.disabledAction : null,
    ]}
  >
    <Text style={[styles.actionText, secondary ? styles.secondaryActionText : null]}>
      {title}
    </Text>
  </Pressable>
);

export const Panel = ({ title, children }) => (
  <View style={styles.panel}>
    <Text style={styles.panelTitle}>{title}</Text>
    {children}
  </View>
);

export const Choice = ({ label, selectedValue, onValueChange, items }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.pickerWrap}>
      <Picker selectedValue={selectedValue} onValueChange={onValueChange}>
        {items.map((item) => (
          <Picker.Item key={item.value} label={item.label} value={item.value} />
        ))}
      </Picker>
    </View>
  </View>
);

export const Message = ({ error, notice }) => (
  <>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    {notice ? <Text style={styles.notice}>{notice}</Text> : null}
  </>
);

export const Screen = ({ centered, children }) => (
  <SafeAreaView style={styles.safeArea}>
    <ScrollView
      contentContainerStyle={centered ? styles.authContent : styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  </SafeAreaView>
);

export const SmallAction = ({ title, onPress, disabled }) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={styles.smallAction}
  >
    <Text style={styles.smallActionText}>{title}</Text>
  </Pressable>
);

// A set of on/off buttons, for choosing several items.
export const Toggles = ({ items, selected, onToggle, disabled }) => (
  <View style={styles.toggleRow}>
    {items.map((item) => {
      const on = selected.includes(item.id);
      return (
        <Pressable
          key={item.id}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on, disabled }}
          aria-checked={on}
          accessibilityLabel={item.name}
          disabled={disabled}
          onPress={() => onToggle(item.id, !on)}
          style={[styles.toggle, on ? styles.toggleOn : null]}
        >
          <Text style={styles.statusText}>{on ? `✓ ${item.name}` : item.name}</Text>
        </Pressable>
      );
    })}
  </View>
);

export const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, paddingBottom: 36 },
  authContent: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  title: { color: '#123b2b', fontSize: 26, fontWeight: '700', marginBottom: 6 },
  subtitle: { color: '#52616b', fontSize: 15, marginBottom: 18 },
  panel: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#dce5e1',
  },
  panelTitle: { color: '#123b2b', fontSize: 18, fontWeight: '700', marginBottom: 10 },
  field: { marginBottom: 12 },
  label: { color: '#334155', fontSize: 14, fontWeight: '600', marginBottom: 5 },
  input: {
    backgroundColor: '#fff',
    borderColor: '#cbd5e1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    minHeight: 46,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  pickerWrap: {
    borderColor: '#cbd5e1',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  action: {
    alignItems: 'center',
    backgroundColor: '#166534',
    borderRadius: 9,
    justifyContent: 'center',
    marginBottom: 10,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  secondaryAction: { backgroundColor: '#e2e8f0' },
  disabledAction: { opacity: 0.55 },
  actionText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryActionText: { color: '#1e293b' },
  error: {
    color: '#b91c1c',
    fontWeight: '600',
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
  },
  notice: {
    color: '#166534',
    fontWeight: '600',
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#dcfce7',
    borderRadius: 8,
  },
  hint: { color: '#64748b', fontSize: 13, lineHeight: 19, marginTop: 10 },
  bodyText: { color: '#334155', fontSize: 15, lineHeight: 22 },
  emptyText: { color: '#64748b', fontSize: 14, paddingVertical: 6 },
  listRow: {
    alignItems: 'center',
    borderTopColor: '#e2e8f0',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 8,
  },
  rowCopy: { flex: 1 },
  itemTitle: { color: '#1e293b', fontSize: 15, fontWeight: '600' },
  itemMeta: { color: '#64748b', fontSize: 13, marginTop: 3 },
  listText: { borderTopColor: '#e2e8f0', borderTopWidth: 1, color: '#334155', paddingVertical: 9 },
  smallAction: {
    backgroundColor: '#fee2e2',
    borderRadius: 7,
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallActionText: { color: '#991b1b', fontWeight: '700' },
  attendanceRow: {
    alignItems: 'center',
    borderTopColor: '#e2e8f0',
    borderTopWidth: 1,
    flexDirection: 'row',
    paddingVertical: 9,
  },
  statusButton: { borderRadius: 8, marginLeft: 10, paddingHorizontal: 12, paddingVertical: 9 },
  unmarkedButton: { backgroundColor: '#e2e8f0' },
  presentButton: { backgroundColor: '#dcfce7' },
  absentButton: { backgroundColor: '#fee2e2' },
  statusText: { color: '#1e293b', fontWeight: '700' },
  code: { color: '#123b2b', fontSize: 22, fontWeight: '700', letterSpacing: 2, marginVertical: 8 },
  toggleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12, marginTop: 6 },
  toggle: {
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  toggleOn: { backgroundColor: '#86efac' },
  percentage: { color: '#166534', fontSize: 17, fontWeight: '700', marginLeft: 10 },
});
