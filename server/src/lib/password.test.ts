import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordProblem } from './password.js';

test('password lemah ditolak', () => {
  assert.match(passwordProblem('abc1') ?? '', /minimal 8/);
  assert.match(passwordProblem('abcdefgh') ?? '', /huruf dan angka/);
  assert.match(passwordProblem('12345678') ?? '', /huruf dan angka/);
  assert.match(passwordProblem('password123') ?? '', /mudah ditebak/);
  assert.match(passwordProblem('dinamanis99', 'dinamanis@gmail.com') ?? '', /nama email/);
});

test('password kuat diterima', () => {
  assert.equal(passwordProblem('Langit-biru7', 'dina@gmail.com'), null);
  assert.equal(passwordProblem('tenang2026pagi'), null);
});
