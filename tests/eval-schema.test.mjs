// The migration file and the statements the worker runs must be the same statements, and none of them
// may touch data. A backup exists before this runs; this test is what keeps the next edit honest.
import { readFileSync } from 'node:fs';
import { test, eq, ok } from './tiny.mjs';
import { EVAL_DDL, isAdditive } from '../worker/src/eval-schema.js';

const file = readFileSync(new URL('../worker/migrations/0003_eval.sql', import.meta.url), 'utf8');

test('every statement is additive', () => {
  for (const sql of EVAL_DDL) ok(isAdditive(sql), 'additive: ' + sql.slice(0, 40));
});

test('an fts5 index is additive, anything else virtual is not', () => {
  ok(isAdditive("CREATE VIRTUAL TABLE IF NOT EXISTS doc_fts USING fts5(text)"), 'fts5 allowed');
  eq(isAdditive("CREATE VIRTUAL TABLE IF NOT EXISTS x USING other_module(a)"), false, 'other modules refused');
});

test('the guard refuses anything that changes data', () => {
  for (const bad of ['DROP TABLE users', 'ALTER TABLE users ADD COLUMN x', 'DELETE FROM users', 'UPDATE users SET x=1', 'INSERT INTO users VALUES (1)', 'CREATE TABLE users (id TEXT)']) {
    eq(isAdditive(bad), false, 'refused: ' + bad);
  }
});

test('the migration file carries exactly the same statements', () => {
  for (const sql of EVAL_DDL) ok(file.includes(sql.trim()), 'file has: ' + sql.split('\n')[0]);
  const creates = (file.match(/CREATE\s+(TABLE|INDEX)/gi) || []).length;
  eq(creates, EVAL_DDL.length, 'statement count');
});

test('the eval tables are the two the engine writes to', () => {
  const names = EVAL_DDL.map((s) => (s.match(/CREATE TABLE IF NOT EXISTS (\w+)/) || [])[1]).filter(Boolean);
  eq(names.sort(), ['eval_results', 'eval_runs']);
});
