import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csvCell, toCsv } from './csv.js';

test('csvCell meng-escape koma, kutip, dan baris baru', () => {
  assert.equal(csvCell('biasa'), 'biasa');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('kata "kutip"'), '"kata ""kutip"""');
  assert.equal(csvCell('baris\nbaru'), '"baris\nbaru"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(29000), '29000');
});

test('csvCell mencegah rumus Excel', () => {
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell(-5), '-5'); // angka negatif tetap angka
});

test('toCsv memakai BOM dan CRLF', () => {
  const out = toCsv(['a', 'b'], [[1, 'x']]);
  assert.ok(out.startsWith('﻿a,b\r\n1,x'));
});
