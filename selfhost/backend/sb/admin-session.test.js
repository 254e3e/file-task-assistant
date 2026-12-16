import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminSessionActive } from './admin-session.js';
test('revoked admin session rejects both access token and refresh grace reuse', async () => {
  const query = async (_conn, sql) => sql.includes('admin_access') ? [{user_id:'admin'}] : [];
  assert.equal(await adminSessionActive(query,null,'admin','old-session'), false);
});
test('fresh admin login with a live refresh token is allowed', async () => {
  const query = async (_conn, sql, args) => sql.includes('admin_access') ? [{user_id:'admin'}] : args[1] === 'new-session' ? [{token_hash:'opaque'}] : [];
  assert.equal(await adminSessionActive(query,null,'admin','new-session'), true);
  assert.equal(await adminSessionActive(query,null,'admin','old-session'), false);
});
test('admin missing session is refused', async () => assert.equal(await adminSessionActive(async()=>[{user_id:'admin'}],null,'admin',''),false));
test('customer session behavior remains unchanged', async () => {
  let calls=0;
  assert.equal(await adminSessionActive(async()=>{calls++;return [];},null,'customer',''),true);
  assert.equal(calls,1);
});
