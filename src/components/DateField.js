import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, addMonths, describeDate, describeMonth, monthWeeks, today } from '../utils/dates';
import { colors, fonts, shadows } from './theme';
import { Icon, IconButton, Sheet, styles } from './ui';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// Picks a day up to today. `marked` days get a dot.
const DateField = ({ value, onChange, marked }) => {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const latest = today();
  const choose = (date) => {
    onChange(date);
    setMonth(date.slice(0, 7));
  };

  return (
    <View style={own.row}>
      <IconButton
        icon="chevron-back"
        label="Previous day"
        onPress={() => choose(addDays(value, -1))}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${describeDate(value)}. Open calendar.`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [own.value, pressed ? shadows.sunken : shadows.low]}
      >
        <Icon name="calendar-outline" size={18} color={colors.accent} />
        <Text style={styles.rowTitle}>{value === latest ? 'Today' : describeDate(value)}</Text>
      </Pressable>
      <IconButton
        icon="chevron-forward"
        label="Next day"
        disabled={value >= latest}
        onPress={() => choose(addDays(value, 1))}
      />
      <Sheet open={open} title="Choose a day" onClose={() => setOpen(false)}>
        <View style={own.row}>
          <IconButton
            icon="chevron-back"
            label="Previous month"
            onPress={() => setMonth(addMonths(month, -1))}
          />
          <Text style={[styles.rowTitle, styles.grow, styles.centerText]}>
            {describeMonth(month)}
          </Text>
          <IconButton
            icon="chevron-forward"
            label="Next month"
            disabled={month >= latest.slice(0, 7)}
            onPress={() => setMonth(addMonths(month, 1))}
          />
        </View>
        <View>
          <View style={own.week}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={own.weekday}>
                {day}
              </Text>
            ))}
          </View>
          {monthWeeks(month).map((week, index) => (
            <View key={index} style={own.week}>
              {week.map((day, column) => {
                if (!day) return <View key={column} style={own.day} />;
                const saved = marked.includes(day);
                const chosen = day === value;
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={`${describeDate(day)}${saved ? ', saved' : ''}`}
                    disabled={day > latest}
                    onPress={() => {
                      choose(day);
                      setOpen(false);
                    }}
                    style={[
                      own.day,
                      chosen ? shadows.sunken : null,
                      day > latest ? styles.disabled : null,
                    ]}
                  >
                    <Text style={[own.dayText, chosen ? styles.tabTextOn : null]}>
                      {Number(day.slice(8))}
                    </Text>
                    <View style={[own.dot, saved ? own.dotOn : null]} />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Text style={styles.hint}>A dot means attendance is saved for that day.</Text>
      </Sheet>
    </View>
  );
};

const own = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  value: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 46,
  },
  week: { flexDirection: 'row' },
  weekday: {
    color: colors.muted,
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 13,
    paddingBottom: 6,
    textAlign: 'center',
  },
  day: {
    alignItems: 'center',
    borderRadius: 14,
    flex: 1,
    gap: 3,
    justifyContent: 'center',
    minHeight: 46,
  },
  dayText: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  dot: { borderRadius: 3, height: 5, width: 5 },
  dotOn: { backgroundColor: colors.accent },
});

export default DateField;
