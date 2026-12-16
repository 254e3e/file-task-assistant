import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAdminRecovery, validateRecoveryValue, digest } from './admin-otp.js';
function fixture() {
  let time = 1000, sequence = 123456;
  const rows = new Map(), mails = [], events = [], updates = [];
  const account = { id: 'primary-admin', email: 'owner@example.test' };
  const service = createAdminRecovery({ secret: 's'.repeat(32), now: () => time, randomCode: () => String(sequence++),
    send: async (email, code, kind) => mails.push({ email, code, kind }),
    transaction: async fn => {
      const effects = [], snapshot = structuredClone(rows);
      try {
        const out = await fn({ primary: async () => account, read: async k => rows.get(k), save: async (k,v) => rows.set(k,v), remove: async k => rows.delete(k), audit: async (id,action) => events.push({id,action}), afterCommit: effect => effects.push(effect), update: async (id,kind,value) => { if (value === 'taken') throw new Error('That username is already in use.'); updates.push({ id, kind, value }); } });
        for (const e of effects) await e();
        return out;
      } catch (e) { rows.clear(); for (const [k,v] of snapshot) rows.set(k,v); throw e; }
    },
  });
  const base = { kind: 'password', session: 'a'.repeat(64) };
  return { rows, mails, events, updates, base, service, advance: n => time += n, request: () => service({ ...base, action: 'request' }), verify: code => service({ ...base, action: 'verify', code }), complete: () => service({ ...base, action: 'complete', value: 'SecureTest123', confirm: 'SecureTest123' }) };
}
test('OTP delivered only to configured primary mailbox; response and stored row contain no plaintext OTP', async () => {
  const f = fixture(); const out = await f.request();
  assert.equal(f.mails[0].email, 'owner@example.test');
  assert.match(f.mails[0].code, /^\d{6}$/);
  assert.equal(JSON.stringify(out).includes(f.mails[0].code), false);
  assert.equal(JSON.stringify([...f.rows.values()]).includes(f.mails[0].code), false);
  assert.equal(JSON.stringify(f.events).includes(f.mails[0].code), false);
});
test('resend cooldown is sixty seconds', async () => {
  const f = fixture(); await f.request(); f.advance(59999); await assert.rejects(f.request(), /wait 60/); f.advance(1); await f.request(); assert.equal(f.mails.length, 2);
});
test('resend invalidates the preceding OTP', async () => {
  const f = fixture(); await f.request(); f.advance(60000); await f.request(); await assert.rejects(f.verify(f.mails[0].code), /incorrect/); await f.verify(f.mails[1].code);
});
test('five incorrect attempts block even the correct code until a new code', async () => {
  const f = fixture(); await f.request(); for (let i=0;i<5;i++) await assert.rejects(f.verify('000000'), /incorrect/); await assert.rejects(f.verify(f.mails[0].code), /Too many/); assert.equal([...f.rows.values()][0].attempts,5);
});
test('five minute expiry is enforced on the server', async () => {
  const f = fixture(); await f.request(); f.advance(300000); await assert.rejects(f.verify(f.mails[0].code), /expired/);
});
test('verification consumes OTP and prevents replay', async () => {
  const f = fixture(); await f.request(); await f.verify(f.mails[0].code); assert.equal([...f.rows.values()][0].hash,''); await assert.rejects(f.verify(f.mails[0].code), /already been used/);
});
test('no credential update before verification', async () => {
  const f = fixture(); await f.request(); await assert.rejects(f.complete(), /Verify the email/); assert.equal(f.updates.length,0);
});
test('recovery is bound to the session', async () => {
  const f = fixture(); await f.request(); await assert.rejects(f.service({...f.base,session:'b'.repeat(64),action:'verify',code:f.mails[0].code}), /expired/);
});
test('username OTP cannot verify password operation', async () => {
  const f = fixture(); await f.service({...f.base,kind:'username',action:'request'}); await assert.rejects(f.verify(f.mails[0].code), /expired/);
});
test('password OTP cannot verify username operation', async () => {
  const f = fixture(); await f.request(); await assert.rejects(f.service({...f.base,kind:'username',action:'verify',code:f.mails[0].code}), /expired/);
});
test('verified recovery updates only original identity and consumes the grant', async () => {
  const f = fixture(); await f.request(); await f.verify(f.mails[0].code); assert.equal((await f.complete()).stage,'complete'); assert.equal(f.updates[0].id,'primary-admin'); assert.equal(f.rows.size,0); await assert.rejects(f.complete(), /expired/);
});
test('verification grant expires after five minutes', async () => {
  const f = fixture(); await f.request(); await f.verify(f.mails[0].code); f.advance(300000); await assert.rejects(f.complete(), /expired/);
});
test('duplicate username leaves the verified grant and identity intact', async () => {
  const f = fixture(); const base={...f.base,kind:'username'}; await f.service({...base,action:'request'}); await f.service({...base,action:'verify',code:f.mails[0].code}); await assert.rejects(f.service({...base,action:'complete',value:'taken',confirm:'taken'}), /already in use/); assert.equal(f.updates.length,0); assert.equal([...f.rows.values()][0].verified,true);
});
test('username format and confirmation rules', () => {
  assert.equal(validateRecoveryValue('username','New.Admin','New.Admin'),'new.admin');
  for (const value of ['ab','bad name','x'.repeat(41)]) assert.throws(() => validateRecoveryValue('username',value,value));
  assert.throws(() => validateRecoveryValue('username','valid','other'), /confirmation/);
});
test('password strength and confirmation rules', () => {
  assert.equal(validateRecoveryValue('password','Secure123','Secure123'),'Secure123');
  for (const value of ['short','alllower123','ALLUPPER123','NoNumbersHere','x'.repeat(73)]) assert.throws(() => validateRecoveryValue('password',value,value));
  assert.throws(() => validateRecoveryValue('password','Secure123','Secure124'), /confirmation/);
});
test('operation and session are included in the digest', () => { assert.notEqual(digest('s'.repeat(32),'admin:password:session:123456'),digest('s'.repeat(32),'admin:username:session:123456')); });
