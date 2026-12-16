import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isolateAdminPreview } from './isolate-admin-preview.mjs';
test('cPanel preparation deletes the preview module and its activation branch', () => {
  const root=mkdtempSync(join(tmpdir(),'cm-admin-isolation-'));
  try {
    const dir=join(root,'src/lib/admin'); mkdirSync(dir,{recursive:true});
    for(const name of ['otp-recovery.functions.ts','otp-preview.server.ts']) writeFileSync(join(dir,name),readFileSync(join('src/lib/admin',name)));
    isolateAdminPreview(root);
    const production=readFileSync(join(dir,'otp-recovery.functions.ts'),'utf8');
    assert.equal(existsSync(join(dir,'otp-preview.server.ts')),false);
    assert.doesNotMatch(production,/246810|otp-preview|previewAdminRecovery|import.meta.env.DEV/);
    assert.match(production,/functions.invoke\('admin-otp-recovery'/);
    assert.match(production,/httpOnly: true/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
test('isolation fails closed when its expected source changes', () => {
  const root=mkdtempSync(join(tmpdir(),'cm-admin-isolation-'));
  try {const dir=join(root,'src/lib/admin');mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'otp-recovery.functions.ts'),'previewAdminRecovery();');assert.throws(()=>isolateAdminPreview(root),/target missing/);}
  finally{rmSync(root,{recursive:true,force:true});}
});
