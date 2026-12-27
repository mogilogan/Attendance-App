// Dates are YYYY-MM-DD strings in the phone's own time zone.
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const format = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

// Noon avoids days that skip or repeat midnight when clocks change.
const parse = (value) => new Date(`${value}T12:00:00`);

export const today = () => format(new Date());

export const addDays = (value, days) => {
  const date = parse(value);
  date.setDate(date.getDate() + days);
  return format(date);
};

export const describeDate = (value) => {
  const date = parse(value);
  return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

// The weeks of a month (YYYY-MM), Monday first. Days outside it are null.
export const monthWeeks = (month) => {
  const first = parse(`${month}-01`);
  const cells = Array((first.getDay() + 6) % 7).fill(null);
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
};

export const addMonths = (month, count) => {
  const date = parse(`${month}-01`);
  date.setMonth(date.getMonth() + count);
  return format(date).slice(0, 7);
};

export const describeMonth = (month) =>
  `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
