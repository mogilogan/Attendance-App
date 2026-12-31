import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, shadows } from './theme';

export const Icon = ({ name, size = 22, color = colors.text }) => (
  <Ionicons name={name} size={size} color={color} />
);

// Raised at rest, sunken while pressed.
const pressable =
  (style, { disabled, rest = shadows.low } = {}) =>
  ({ pressed }) => [style, pressed ? shadows.sunken : rest, disabled ? styles.disabled : null];

export const IconButton = ({ icon, label, onPress, disabled, color, size = 44 }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    hitSlop={4}
    onPress={onPress}
    style={pressable([styles.iconButton, { height: size, width: size }], { disabled })}
  >
    <Icon name={icon} color={color} />
  </Pressable>
);

export const Button = ({ title, icon, onPress, disabled, kind = 'primary' }) => {
  const solid = kind !== 'secondary';
  const color = solid ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={
        solid
          ? ({ pressed }) => [
              styles.button,
              shadows.accent,
              { backgroundColor: kind === 'danger' ? colors.danger : colors.accent },
              pressed ? styles.buttonPressed : null,
              disabled ? styles.disabled : null,
            ]
          : pressable(styles.button, { disabled })
      }
    >
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{title}</Text>
    </Pressable>
  );
};

export const Card = ({ title, children, style }) => (
  <View style={[styles.card, shadows.raised, style]}>
    {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
    {children}
  </View>
);

export const Field = ({ label, hint, style, ...props }) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, shadows.sunken, focused ? styles.inputFocused : null, style]}
        {...props}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
};

export const Message = ({ error, notice }) =>
  error || notice ? (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.message,
        shadows.low,
        { borderLeftColor: error ? colors.danger : colors.accent },
      ]}
    >
      <Icon
        name={error ? 'alert-circle' : 'checkmark-circle'}
        size={20}
        color={error ? colors.danger : colors.accent}
      />
      <Text style={styles.messageText}>{error || notice}</Text>
    </View>
  ) : null;

// A panel that slides up from the bottom. It shows its own error, because it
// covers the message on the screen behind it.
export const Sheet = ({ open, title, error, onClose, children }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.sheetArea}>
        <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              {title}
            </Text>
            <IconButton icon="close" label={`Close ${title}`} size={40} onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetContent}
          >
            <Message error={error} />
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const Option = ({ icon, label, detail, danger, chosen, role = 'button', onPress }) => (
  <Pressable
    accessibilityRole={role}
    accessibilityLabel={label}
    aria-checked={role === 'radio' ? Boolean(chosen) : undefined}
    onPress={onPress}
    style={({ pressed }) => [styles.option, pressed || chosen ? shadows.sunken : null]}
  >
    {icon ? <Icon name={icon} color={danger ? colors.danger : colors.accent} /> : null}
    <View style={styles.grow}>
      <Text style={[styles.optionText, danger ? { color: colors.danger } : null]}>{label}</Text>
      {detail ? <Text style={styles.meta}>{detail}</Text> : null}
    </View>
    {chosen ? <Icon name="checkmark" color={colors.accent} /> : null}
  </Pressable>
);

// iOS cannot open one panel, or the share sheet, while another is still closing.
const AFTER_CLOSE_MS = Platform.OS === 'ios' ? 450 : 0;

// The "more options" button at the top right.
export const Menu = ({ items, title = 'More options' }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="ellipsis-vertical" label={title} onPress={() => setOpen(true)} />
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        {items.filter(Boolean).map((item) => (
          <Option
            key={item.label}
            {...item}
            onPress={() => {
              setOpen(false);
              setTimeout(item.onPress, AFTER_CLOSE_MS);
            }}
          />
        ))}
      </Sheet>
    </>
  );
};

export const Select = ({ label, value, items, onChange, style }) => {
  const [open, setOpen] = useState(false);
  const current = items.find((item) => item.value === value);
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label || 'not chosen'}`}
        onPress={() => setOpen(true)}
        style={pressable(styles.select)}
      >
        <Text numberOfLines={1} style={[styles.optionText, styles.grow]}>
          {current?.label || 'Choose'}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        {items.map((item) => (
          <Option
            key={item.value}
            role="radio"
            label={item.label}
            chosen={item.value === value}
            onPress={() => {
              setOpen(false);
              onChange(item.value);
            }}
          />
        ))}
      </Sheet>
    </View>
  );
};

// A row of sections to switch between. It scrolls when it does not fit.
export const Tabs = ({ items, value, onChange }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.tabs}
    contentContainerStyle={styles.tabsContent}
  >
    {items.map((item) => {
      const on = item.value === value;
      return (
        <Pressable
          key={item.value}
          accessibilityRole="tab"
          aria-selected={on}
          accessibilityState={{ selected: on }}
          onPress={() => onChange(item.value)}
          style={[styles.tab, on ? shadows.sunken : shadows.low]}
        >
          <Text style={[styles.tabText, on ? styles.tabTextOn : null]}>{item.label}</Text>
        </Pressable>
      );
    })}
  </ScrollView>
);

// On/off chips, for choosing several items.
export const Toggles = ({ items, selected, onToggle, disabled }) => (
  <View style={styles.chips}>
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
          style={[styles.chip, on ? shadows.sunken : shadows.low]}
        >
          {on ? <Icon name="checkmark" size={16} color={colors.accent} /> : null}
          <Text style={[styles.tabText, on ? styles.tabTextOn : null]}>{item.name}</Text>
        </Pressable>
      );
    })}
  </View>
);

export const Avatar = ({ name }) => (
  <View style={[styles.avatar, shadows.low]}>
    <Text style={styles.avatarText}>{(name.trim()[0] || '?').toUpperCase()}</Text>
  </View>
);

// A line in a list. With onPress the whole line opens something.
export const Row = ({ title, detail, label, avatar, first, onPress, children }) => {
  const content = (
    <>
      {avatar ? <Avatar name={title} /> : null}
      <View style={styles.grow}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.meta}>{detail}</Text> : null}
      </View>
      {children}
      {onPress ? <Icon name="chevron-forward" size={18} color={colors.muted} /> : null}
    </>
  );
  const style = [styles.row, first ? null : styles.rowLine];
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [style, pressed ? styles.rowPressed : null]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
};

export const Empty = ({ icon, title, children }) => (
  <View style={styles.empty}>
    <View style={[styles.emptyIcon, shadows.sunken]}>
      <Icon name={icon} size={30} color={colors.muted} />
    </View>
    <Text style={styles.cardTitle}>{title}</Text>
    {children ? <Text style={[styles.body, styles.centerText]}>{children}</Text> : null}
  </View>
);

export const Stat = ({ value, label, color }) => (
  <View style={[styles.stat, shadows.low]}>
    <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
    <Text style={styles.meta}>{label}</Text>
  </View>
);

export const Spinner = () => (
  <View style={styles.empty}>
    <ActivityIndicator size="large" color={colors.accent} />
  </View>
);

// The frame of every screen: a fixed header with actions on the right, messages,
// scrolling content, and an optional fixed footer for the main action.
export const Screen = ({
  title,
  subtitle,
  onBack,
  actions,
  error,
  notice,
  footer,
  centered,
  tabbed,
  children,
}) => (
  <SafeAreaView
    edges={tabbed ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
    style={styles.screen}
  >
    <View style={[styles.column, styles.grow]}>
      {title ? (
        <View style={styles.header}>
          {onBack ? <IconButton icon="chevron-back" label="Back" onPress={onBack} /> : null}
          <View style={styles.grow}>
            <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={styles.meta}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {actions}
        </View>
      ) : null}
      {error || notice ? (
        <View style={styles.messageArea}>
          <Message error={error} notice={notice} />
        </View>
      ) : null}
      <ScrollView
        style={styles.grow}
        contentContainerStyle={[styles.content, centered ? styles.contentCentered : null]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  </SafeAreaView>
);

export const TabBar = ({ items, value, onChange }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom + 8 }]}>
      <View style={[styles.column, styles.tabBarRow]}>
        {items.map((item) => {
          const on = item.value === value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              aria-selected={on}
              accessibilityState={{ selected: on }}
              onPress={() => onChange(item.value)}
              style={[styles.tabBarItem, on ? shadows.sunken : null]}
            >
              <Icon
                name={on ? item.icon : `${item.icon}-outline`}
                color={on ? colors.accent : colors.muted}
              />
              <Text style={[styles.tabBarText, on ? styles.tabTextOn : null]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface, flex: 1 },
  column: { alignSelf: 'center', maxWidth: 640, width: '100%' },
  grow: { flex: 1 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  title: { color: colors.text, fontFamily: fonts.heavy, fontSize: 24 },
  content: { gap: 18, padding: 20, paddingTop: 10 },
  contentCentered: { flexGrow: 1, justifyContent: 'center' },
  footer: { paddingBottom: 14, paddingHorizontal: 20, paddingTop: 12 },
  messageArea: { paddingBottom: 6, paddingHorizontal: 20 },
  message: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderLeftWidth: 4,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  messageText: { color: colors.text, flex: 1, fontFamily: fonts.bold, fontSize: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 18 },
  cardTitle: { color: colors.text, fontFamily: fonts.heavy, fontSize: 17, marginBottom: 6 },
  body: { color: colors.text, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  centerText: { textAlign: 'center' },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13 },
  hint: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  link: {
    color: colors.accent,
    fontFamily: fonts.bold,
    fontSize: 15,
    paddingVertical: 8,
    textAlign: 'center',
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 18,
  },
  buttonPressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  buttonText: { fontFamily: fonts.heavy, fontSize: 16 },
  disabled: { opacity: 0.45 },
  field: { gap: 7 },
  label: { color: colors.muted, fontFamily: fonts.bold, fontSize: 13 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 50,
    outlineWidth: 0,
    paddingHorizontal: 14,
  },
  inputFocused: { borderColor: colors.accent },
  pasteBox: { minHeight: 110, paddingVertical: 12, textAlignVertical: 'top' },
  select: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 6,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  pair: { flexDirection: 'row', gap: 14 },
  sheetArea: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    backgroundColor: 'rgba(31, 45, 58, 0.45)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sheet: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    maxWidth: 640,
    width: '100%',
  },
  sheetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 10,
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  sheetTitle: { color: colors.text, flex: 1, fontFamily: fonts.heavy, fontSize: 20 },
  sheetContent: { gap: 14, padding: 22, paddingTop: 6 },
  option: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    gap: 14,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  optionText: { color: colors.text, fontFamily: fonts.bold, fontSize: 16 },
  tabs: { flexGrow: 0, marginHorizontal: -20 },
  tabsContent: { gap: 12, paddingHorizontal: 20, paddingVertical: 8 },
  tab: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
  },
  tabText: { color: colors.muted, fontFamily: fonts.bold, fontSize: 14 },
  tabTextOn: { color: colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 19,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  avatarText: { color: colors.accent, fontFamily: fonts.heavy, fontSize: 15 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 58, paddingVertical: 9 },
  rowLine: { borderTopColor: colors.faint, borderTopWidth: 1 },
  rowPressed: { opacity: 0.6 },
  rowTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 28 },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: 34,
    height: 68,
    justifyContent: 'center',
    marginBottom: 10,
    width: 68,
  },
  stats: { flexDirection: 'row', gap: 14 },
  stat: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 18,
    flex: 1,
    paddingVertical: 14,
  },
  statValue: { color: colors.text, fontFamily: fonts.heavy, fontSize: 24 },
  code: {
    color: colors.accent,
    fontFamily: fonts.heavy,
    fontSize: 24,
    letterSpacing: 2,
    textAlign: 'center',
  },
  tabBar: { backgroundColor: colors.surface, boxShadow: '0px -4px 14px #CBD3DD', paddingTop: 8 },
  tabBarRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14 },
  tabBarItem: { alignItems: 'center', borderRadius: 16, flex: 1, gap: 2, paddingVertical: 7 },
  tabBarText: { color: colors.muted, fontFamily: fonts.bold, fontSize: 12 },
});
