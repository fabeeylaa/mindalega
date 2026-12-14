import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.MIDTRANS_SERVER_KEY = 'SB-Mid-server-TES';
const { mapMidtransStatus, verifyMidtransSignature, newOrderId } = await import('./payments.js');

const sign = (o: string, c: string, g: string) =>
  crypto.createHash('sha512').update(`${o}${c}${g}SB-Mid-server-TES`).digest('hex');

test('signature Midtrans yang benar diterima, yang palsu ditolak', () => {
  const n = { order_id: 'ML-20261214-ABCDEF1234', status_code: '200', gross_amount: '29000.00' };
  assert.equal(verifyMidtransSignature({ ...n, signature_key: sign(n.order_id, n.status_code, n.gross_amount) }), true);
  assert.equal(verifyMidtransSignature({ ...n, signature_key: sign(n.order_id, n.status_code, '1000.00') }), false);
  assert.equal(verifyMidtransSignature({ ...n, signature_key: 'palsu' }), false);
  assert.equal(verifyMidtransSignature({ ...n }), false);
});

test('status Midtrans dipetakan ke status MindaLega', () => {
  assert.equal(mapMidtransStatus('settlement'), 'berhasil');
  assert.equal(mapMidtransStatus('capture', 'accept'), 'berhasil');
  assert.equal(mapMidtransStatus('capture', 'challenge'), 'menunggu');
  assert.equal(mapMidtransStatus('capture', 'deny'), 'gagal');
  assert.equal(mapMidtransStatus('pending'), 'menunggu');
  assert.equal(mapMidtransStatus('deny'), 'gagal');
  assert.equal(mapMidtransStatus('cancel'), 'gagal');
  assert.equal(mapMidtransStatus('expire'), 'kedaluwarsa');
  assert.equal(mapMidtransStatus('refund'), 'refund');
  assert.equal(mapMidtransStatus('aneh'), null);
});

test('nomor pesanan sesuai format', () => {
  assert.match(newOrderId(), /^ML-\d{8}-[A-F0-9]{10}$/);
});
