import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, memoryStore, refuse, mask } from '../public/profile/vault.js';

test('records are encrypted with a fresh IV each, and only the right PIN opens them', async () => {
  const store = memoryStore();
  const v = createVault(store, { lockAfterMs: 0 });
  const id = await v.create('Siddamma', '4821');
  await v.put('bank_account', '123456784521');
  await v.put('name', 'Siddamma');
  const raw = await store.get(`${id}:bank_account`);
  assert.ok(raw.iv && raw.ct);
  assert.ok(!JSON.stringify(await store.keys()).includes('123456784521'));
  assert.ok(!raw.ct.includes('1234'));
  await v.put('bank_account', '123456784521');
  assert.notEqual((await store.get(`${id}:bank_account`)).iv, raw.iv);
  v.lock();
  await assert.rejects(() => v.get('name'), /locked/);
  await assert.rejects(() => v.unlock(id, '0000'), /wrong-pin/);
  await v.unlock(id, '4821');
  assert.equal(await v.get('bank_account'), '123456784521');
});

test('two people on one phone: each PIN opens only their own records; forget me deletes them', async () => {
  const store = memoryStore();
  const v = createVault(store, { lockAfterMs: 0 });
  const a = await v.create('Amma', '1111');
  await v.put('name', 'Siddamma');
  const b = await v.create('Magalu', '2222');
  await v.put('name', 'Kavya');
  assert.equal(await v.get('name'), 'Kavya');
  await v.unlock(a, '1111');
  assert.equal(await v.get('name'), 'Siddamma');
  await assert.rejects(() => v.unlock(b, '1111'), /wrong-pin/);
  await v.forget(a);
  assert.equal((await v.people()).length, 1);
  assert.ok(!(await store.keys()).some((k) => String(k).startsWith(`${a}:`)));
});

test('never stores OTP, CVV, PIN or a card number; Aadhaar must be 12 digits; masks for read-back', async () => {
  assert.equal(refuse('otp', '123456'), 'never-store');
  assert.equal(refuse('cvv', '123'), 'never-store');
  assert.equal(refuse('bank_account', '4111 1111 1111 1111'), 'looks-like-card');
  assert.equal(refuse('aadhaar', '1234'), 'aadhaar-12-digits');
  assert.equal(refuse('bank_account', '123456784521'), null);
  const v = createVault(memoryStore(), { lockAfterMs: 0 });
  await v.create('A', '4821');
  await assert.rejects(() => v.put('otp', '123456'), /never-store/);
  assert.equal(mask('aadhaar', '123456789012'), 'XXXX XXXX 9012');
  assert.equal(mask('bank_account', '123456784521'), '•••• 4521');
});

test('auto-lock after inactivity', async () => {
  const v = createVault(memoryStore(), { lockAfterMs: 30 });
  await v.create('A', '4821');
  assert.ok(v.isUnlocked());
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(!v.isUnlocked());
});
