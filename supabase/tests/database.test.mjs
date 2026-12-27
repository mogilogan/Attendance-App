// Runs the migrations in an in-process Postgres and checks the access rules.
// The first block stands in for what Supabase provides.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migrations = new URL('../migrations/', import.meta.url);
const ids = Object.fromEntries(
  ['adminA', 'teacherA', 'crA', 'adminB', 'outsider'].map((name, index) => [
    name,
    `00000000-0000-4000-8000-00000000000${index + 1}`,
  ])
);
let db;
let a;
let b;

// Runs work as a signed-in user, or as an anonymous visitor when user is null.
const as = (user, work) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [user ? ids[user] : '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return work(async (sql, params) => (await tx.query(sql, params)).rows);
  });
const run = (user, sql, params) => as(user, (query) => query(sql, params));
const save = (user, school, marks, { version = 0, date = '2026-12-01', ...ref } = {}) =>
  run(user, 'select * from save_session($1, $2, $3, $4, $5, $6)', [
    ref.class ?? school.class,
    ref.term ?? school.term,
    ref.subject ?? school.subject,
    date,
    JSON.stringify(marks),
    version,
  ]).then((rows) => rows[0]);

const setUpSchool = async (admin, name) => {
  const add = async (sql, params) => Number((await run(admin, sql, params))[0].id);
  const id = await add('select create_school($1, $2) as id', [name, admin]);
  const school = { id };
  for (const table of ['classes', 'subjects', 'terms']) {
    const key = { classes: 'class', subjects: 'subject', terms: 'term' }[table];
    school[key] = await add(
      `insert into ${table} (school_id, name) values ($1, 'One') returning id`,
      [id]
    );
  }
  school.otherClass = await add(
    "insert into classes (school_id, name) values ($1, 'Two') returning id",
    [id]
  );
  const student = 'insert into students (school_id, class_id, name) values ($1, $2, $3) returning id';
  school.student = await add(student, [id, school.class, 'Asha']);
  school.otherStudent = await add(student, [id, school.otherClass, 'Ravi']);
  return school;
};

const join = async (admin, user, school, role) => {
  const [{ code }] = await run(admin, 'select create_invite($1, $2, $3, $4) as code', [
    school.id, user, role, [school.class],
  ]);
  await run(user, 'select redeem_invite($1)', [code.toLowerCase()]);
  return code;
};

before(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  for (const id of Object.values(ids)) await db.query('insert into auth.users values ($1)', [id]);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  a = await setUpSchool('adminA', 'School A');
  b = await setUpSchool('adminB', 'School B');
  await join('adminA', 'teacherA', a, 'teacher');
  await join('adminA', 'crA', a, 'cr');
  await save('adminA', a, { [a.student]: 'p' });
  await save('adminB', b, { [b.student]: 'p' });
  await run('adminB', "select create_invite($1, 'Pending', 'cr')", [b.id]);
});

const tables = [
  'schools', 'members', 'classes', 'class_staff', 'subjects', 'terms', 'students', 'sessions',
  'invites',
];

test('every table has row level security', async () => {
  const { rows } = await db.query(
    "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity"
  );
  assert.deepEqual(rows.map((row) => row.relname).sort(), [...tables].sort());
});

test('one school sees nothing of another', async () => {
  for (const table of tables) {
    const column = table === 'schools' ? 'id' : 'school_id';
    for (const user of ['adminA', 'teacherA', 'crA', 'outsider']) {
      const rows = await run(user, `select * from ${table} where ${column} = $1`, [b.id]);
      assert.equal(rows.length, 0, `${user} read ${table}`);
    }
  }
});

test('visitors who are not signed in have no access', async () => {
  for (const table of tables) {
    await assert.rejects(run(null, `select * from ${table}`), /permission denied/);
  }
  await assert.rejects(run(null, "select create_school('X', 'Y')"), /permission denied/);
});

test('an admin cannot write to another school', async () => {
  await assert.rejects(
    run('adminA', "insert into subjects (school_id, name) values ($1, 'X')", [b.id]),
    /row-level security/
  );
  await assert.rejects(
    run('adminA', "insert into students (school_id, class_id, name) values ($1, $2, 'X')", [a.id, b.class]),
    /foreign key/
  );
  assert.equal(
    (await run('adminA', "update students set name = 'X' where id = $1 returning id", [b.student])).length,
    0
  );
  await assert.rejects(run('adminA', "select create_invite($1, 'X', 'admin')", [b.id]), /Only an admin/);
  await assert.rejects(
    run('adminA', "select create_invite($1, 'X', 'cr', $2)", [a.id, [b.class]]),
    /classes from this school/
  );
  await assert.rejects(save('adminA', b, { [b.student]: 'a' }), /not assigned/);
  await assert.rejects(save('adminA', a, { [a.student]: 'a' }, { term: b.term }), /term from this/);
  await assert.rejects(save('adminA', a, { [a.student]: 'a' }, { subject: b.subject }), /subject from/);
});

test('teachers and class reps only use their assigned classes', async () => {
  for (const user of ['teacherA', 'crA']) {
    const students = await run(user, 'select name from students');
    assert.deepEqual(students, [{ name: 'Asha' }]);
    assert.equal((await run(user, 'select * from members')).length, 1);
    await assert.rejects(save(user, a, { [a.otherStudent]: 'p' }, { class: a.otherClass }), /not assigned/);
    await assert.rejects(
      run(user, "insert into students (school_id, class_id, name) values ($1, $2, 'X')", [a.id, a.class]),
      /row-level security/
    );
    await assert.rejects(
      run(user, 'insert into class_staff values ($1, $2, $3)', [a.id, a.otherClass, ids[user]]),
      /row-level security/
    );
    assert.equal((await run(user, "update members set role = 'admin' returning role")).length, 0);
  }
});

test('attendance can only be written through save_session', async () => {
  await assert.rejects(run('adminA', "update sessions set marks = '{}'"), /permission denied/);
  await assert.rejects(run('adminA', 'delete from sessions'), /permission denied/);
});

test('saving detects conflicts but allows retries', async () => {
  const at = { date: '2026-12-02' };
  assert.equal((await save('teacherA', a, { [a.student]: 'p' }, at)).version, 1);
  assert.equal((await save('teacherA', a, { [a.student]: 'p' }, at)).version, 1);
  await assert.rejects(save('crA', a, { [a.student]: 'a' }, at), { code: 'PT409' });
  const saved = await save('crA', a, { [a.student]: 'l' }, { ...at, version: 1 });
  assert.equal(saved.version, 2);
  assert.deepEqual(saved.marks, { [a.student]: 'l' });
});

test('marks must be valid', async () => {
  const at = { date: '2026-12-03' };
  await assert.rejects(save('adminA', a, { [a.student]: 'x' }, at), /unknown student or status/);
  await assert.rejects(save('adminA', a, { [a.student]: null }, at), /unknown student or status/);
  await assert.rejects(save('adminA', a, { [b.student]: 'p' }, at), /unknown student or status/);
  await assert.rejects(save('adminA', a, {}, at), /at least one/);
  await assert.rejects(save('adminA', a, { [a.student]: 'p' }, { date: '2999-01-01' }), /future/);
});

test('editing keeps the marks of a student who changed class', async () => {
  const at = { date: '2026-12-04' };
  const [{ id }] = await run(
    'adminA',
    "insert into students (school_id, class_id, name) values ($1, $2, 'Mover') returning id",
    [a.id, a.class]
  );
  await save('adminA', a, { [a.student]: 'p', [id]: 'p' }, at);
  await run('adminA', 'update students set class_id = $1 where id = $2', [a.otherClass, id]);
  const saved = await save('adminA', a, { [a.student]: 'a' }, { ...at, version: 1 });
  assert.deepEqual(saved.marks, { [a.student]: 'a', [id]: 'p' });
});

test('closed terms are read-only', async () => {
  const [{ id }] = await run(
    'adminA',
    "insert into terms (school_id, name) values ($1, 'Old') returning id",
    [a.id]
  );
  await run('adminA', 'update terms set closed_at = now() where id = $1', [id]);
  await assert.rejects(save('adminA', a, { [a.student]: 'p' }, { term: id }), /closed/);
});

test('invite codes work once and expire', async () => {
  const code = await join('adminB', 'outsider', b, 'cr');
  await assert.rejects(run('teacherA', 'select redeem_invite($1)', [code]), /not valid/);
  const [{ code: old }] = await run('adminB', "select create_invite($1, 'X', 'cr') as code", [b.id]);
  await db.query("update invites set expires_at = now() - interval '1 day' where code = $1", [old]);
  await assert.rejects(run('teacherA', 'select redeem_invite($1)', [old]), /expired/);
});

test('a school keeps an admin, but accounts and schools can be deleted', async () => {
  const mine = [b.id, ids.adminB];
  await assert.rejects(
    run('adminB', "update members set role = 'cr' where school_id = $1 and user_id = $2", mine),
    /at least one admin/
  );
  await assert.rejects(
    run('adminB', 'delete from members where school_id = $1 and user_id = $2', mine),
    /at least one admin/
  );
  await db.query('delete from auth.users where id = $1', [ids.adminB]);
  await db.query('delete from schools where id = $1', [b.id]);
  const { rows } = await db.query('select * from sessions where school_id = $1', [b.id]);
  assert.equal(rows.length, 0);
});

test('only an admin can delete a school, and only their own', async () => {
  for (const user of ['teacherA', 'crA', 'outsider']) {
    await assert.rejects(run(user, 'select delete_school($1)', [a.id]), /Only an admin/);
  }
  const [{ id }] = await run('outsider', "select create_school('Mine', 'Me') as id");
  await assert.rejects(run('adminA', 'select delete_school($1)', [id]), /Only an admin/);
  await run('outsider', 'select delete_school($1)', [id]);
  assert.equal((await run('outsider', 'select * from schools')).length, 0);
});

test('deleting an account keeps schools that others use', async () => {
  await assert.rejects(run(null, 'select delete_account()'), /permission denied/);
  await assert.rejects(run('adminA', 'select delete_account()'), /only admin of School A/);

  await run('adminA', "update members set role = 'admin' where user_id = $1", [ids.teacherA]);
  const [{ id: alone }] = await run('adminA', "select create_school('Alone', 'Me') as id");
  await run('adminA', 'select delete_account()');

  const users = await db.query('select id from auth.users where id = $1', [ids.adminA]);
  assert.equal(users.rows.length, 0);
  const schools = await db.query('select id from schools where id = any ($1)', [[a.id, alone]]);
  assert.deepEqual(schools.rows.map((row) => Number(row.id)), [Number(a.id)]);
  assert.ok((await run('teacherA', 'select * from sessions')).length > 0);
});
