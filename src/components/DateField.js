import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  addDays,
  addMonths,
  describeDate,
  describeMonth,
  monthWeeks,
  today,
} from '../utils/dates';
import { styles } from './ui';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const Step = ({ label, symbol, disabled, onPress }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    onPress={onPress}
    style={[styles.dateStep, disabled ? styles.disabledAction : null]}
  >
    <Text style={styles.actionText}>{symbol}</Text>
  </Pressable>
);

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
    <View style={styles.field}>
      <Text style={styles.label}>Date</Text>
      <View style={styles.dateRow}>
        <Step label="Previous day" symbol="‹" onPress={() => choose(addDays(value, -1))} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${describeDate(value)}. ${open ? 'Close' : 'Open'} calendar.`}
          onPress={() => setOpen(!open)}
          style={styles.dateValue}
        >
          <Text style={styles.itemTitle}>{describeDate(value)}</Text>
        </Pressable>
        <Step
          label="Next day"
          symbol="›"
          disabled={value >= latest}
          onPress={() => choose(addDays(value, 1))}
        />
      </View>
      {open ? (
        <View style={styles.calendar}>
          <View style={styles.dateRow}>
            <Step
              label="Previous month"
              symbol="‹"
              onPress={() => setMonth(addMonths(month, -1))}
            />
            <Text style={[styles.itemTitle, styles.calendarTitle]}>{describeMonth(month)}</Text>
            <Step
              label="Next month"
              symbol="›"
              disabled={month >= latest.slice(0, 7)}
              onPress={() => setMonth(addMonths(month, 1))}
            />
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={[styles.day, styles.weekday]}>
                {day}
              </Text>
            ))}
          </View>
          {monthWeeks(month).map((week, index) => (
            <View key={index} style={styles.week}>
              {week.map((day, column) =>
                day ? (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={`${describeDate(day)}${marked.includes(day) ? ', saved' : ''}`}
                    disabled={day > latest}
                    onPress={() => {
                      choose(day);
                      setOpen(false);
                    }}
                    style={[
                      styles.day,
                      day === value ? styles.dayChosen : null,
                      day > latest ? styles.disabledAction : null,
                    ]}
                  >
                    <Text style={styles.bodyText}>{Number(day.slice(8))}</Text>
                    <Text style={styles.dayDot}>{marked.includes(day) ? '●' : ' '}</Text>
                  </Pressable>
                ) : (
                  <View key={column} style={styles.day} />
                )
              )}
            </View>
          ))}
          <Text style={styles.hint}>A dot means attendance is saved for that day.</Text>
        </View>
      ) : null}
    </View>
  );
};

export default DateField;
