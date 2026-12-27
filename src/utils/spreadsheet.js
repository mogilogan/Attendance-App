// Splits CSV, or cells pasted from a spreadsheet (tab-separated), into rows.
export const parseTable = (text) => {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/).find((line) => line.trim()) || '';
  const separator = ['\t', ';', ','].find((candidate) => firstLine.includes(candidate)) || ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = false;
    } else if (char === '"' && !cell.trim()) {
      cell = '';
      quoted = true;
    } else if (char === separator) endCell();
    else if (char === '\n') endRow();
    else if (char !== '\r') cell += char;
  }
  endRow();
  return rows;
};

const NAME_HEADERS = ['name', 'student name', 'student', 'full name'];
const CODE_HEADERS = [
  'id', 'student id', 'roll no', 'roll no.', 'roll number', 'reg no', 'reg no.',
  'register number', 'registration number', 'admission no', 'admission number', 'code',
];
const clean = (value) => (value || '').trim().toLowerCase();

// Reads students from a table. Without a header row, the first column is the name
// and the second the ID. Rows that cannot be added are returned with a reason.
export const readStudents = (text, existingCodes = []) => {
  const rows = parseTable(text);
  const headers = (rows[0] || []).map(clean);
  let nameColumn = headers.findIndex((header) => NAME_HEADERS.includes(header));
  let codeColumn = headers.findIndex((header) => CODE_HEADERS.includes(header));
  const hasHeader = nameColumn >= 0;
  if (!hasHeader) {
    nameColumn = 0;
    codeColumn = 1;
  }
  const used = new Set(existingCodes.filter(Boolean).map(clean));
  const students = [];
  const skipped = [];
  rows.slice(hasHeader ? 1 : 0).forEach((row, index) => {
    const line = index + (hasHeader ? 2 : 1);
    const name = row[nameColumn] || '';
    const studentCode = (codeColumn >= 0 && row[codeColumn]) || '';
    let reason = '';
    if (!name) reason = 'no name';
    else if (name.length > 120) reason = 'the name is too long';
    else if (studentCode.length > 60) reason = 'the ID is too long';
    else if (studentCode && used.has(clean(studentCode))) {
      reason = `ID ${studentCode} is already used`;
    }
    if (reason) {
      skipped.push({ line, name, reason });
      return;
    }
    if (studentCode) used.add(clean(studentCode));
    students.push({ name, studentCode });
  });
  return { students, skipped };
};

const toCell = (value) => {
  let text = String(value ?? '');
  // Stops spreadsheet apps from running a name as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// The byte order mark makes Excel read names in every script correctly.
export const toCsv = (rows) =>
  `\uFEFF${rows.map((row) => row.map(toCell).join(',')).join('\r\n')}\r\n`;
