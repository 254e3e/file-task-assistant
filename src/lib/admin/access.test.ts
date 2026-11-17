import { describe, expect, it } from 'vitest';
import { permits } from './access';
describe('admin permissions', () => {
  it('keeps existing full administrators unrestricted as Super Admin', () => expect(permits({role:'super_admin',active:true,permissions:[]},'accounts')).toBe(true));
  it('restricts account management to Super Admin even with an explicit grant', () => expect(permits({role:'admin',active:true,permissions:['accounts']},'accounts')).toBe(false));
  it('denies inactive administrators', () => expect(permits({role:'super_admin',active:false,permissions:[]},'orders')).toBe(false));
  it('checks section permission for staff', () => { const a={role:'staff',active:true,permissions:['orders']}; expect(permits(a,'orders')).toBe(true); expect(permits(a,'customers')).toBe(false); });
});