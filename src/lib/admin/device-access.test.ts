import { describe, expect, it } from 'vitest';
import { actionAllowed, deviceProtectionEnabled, gateDecision, isAdminPagePath, nextStatus, parseDeviceCookie, parseUserAgent, signApprovalToken, verifyApprovalToken } from './device-access';

describe('admin device gate', () => {
  it('defaults protection ON and only an explicit false disables it', () => {
    expect(deviceProtectionEnabled(null)).toBe(true);
    expect(deviceProtectionEnabled({ enabled: 'false' })).toBe(true);
    expect(deviceProtectionEnabled({ enabled: false })).toBe(false);
  });
  it('bypasses only the device decision while OFF and restores pending-device denial when ON', () => {
    const device = { status: 'pending' as const };
    expect(gateDecision({ device, ipBlocked: true, bootstrapped: true, protectionEnabled: false })).toBe('allow');
    expect(gateDecision({ device, ipBlocked: false, bootstrapped: true, protectionEnabled: true })).toBe('deny');
    expect(device.status).toBe('pending');
  });
  it('shows the admin login page only to an approved device once a device has been approved', () => {
    expect(gateDecision({ device: { status: 'approved' }, ipBlocked: false, bootstrapped: true })).toBe('allow');
    expect(gateDecision({ device: { status: 'pending' }, ipBlocked: false, bootstrapped: true })).toBe('deny');
    expect(gateDecision({ device: null, ipBlocked: false, bootstrapped: true })).toBe('deny');
    expect(gateDecision({ device: { status: 'rejected' }, ipBlocked: false, bootstrapped: true })).toBe('deny');
    expect(gateDecision({ device: { status: 'revoked' }, ipBlocked: false, bootstrapped: true })).toBe('deny');
  });
  it('treats blocked devices and blocked IPs as blocked, but an approved device on a blocked IP still gets in', () => {
    expect(gateDecision({ device: { status: 'blocked' }, ipBlocked: false, bootstrapped: true })).toBe('blocked');
    expect(gateDecision({ device: null, ipBlocked: true, bootstrapped: true })).toBe('blocked');
    expect(gateDecision({ device: { status: 'approved' }, ipBlocked: true, bootstrapped: true })).toBe('allow');
  });
  it('keeps the page open until the very first device is approved', () => {
    expect(gateDecision({ device: null, ipBlocked: false, bootstrapped: false })).toBe('allow');
  });
  it('guards admin pages but not the recovery or approval pages', () => {
    expect(isAdminPagePath('/admin')).toBe(true);
    expect(isAdminPagePath('/admin/orders')).toBe(true);
    expect(isAdminPagePath('/admin-recovery')).toBe(false);
    expect(isAdminPagePath('/admin-device-approve')).toBe(false);
  });
  it('allows only sensible status changes', () => {
    expect(actionAllowed('reject', 'pending')).toBe(true);
    expect(actionAllowed('revoke', 'pending')).toBe(false);
    expect(actionAllowed('approve', 'approved')).toBe(false);
    expect(nextStatus('unblock')).toBe('rejected');
  });
});

describe('device details and tokens', () => {
  it('reads device type, browser and OS', () => {
    expect(parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toEqual({ device_type: 'Mobile', browser: 'Safari', os: 'iOS' });
    expect(parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0')).toEqual({ device_type: 'Desktop', browser: 'Edge', os: 'Windows' });
  });
  it('rejects malformed device cookies', () => {
    expect(parseDeviceCookie('abc.def')).toBeNull();
    expect(parseDeviceCookie('a'.repeat(32) + '.' + 'b'.repeat(43))).toEqual({ id: 'a'.repeat(32), secret: 'b'.repeat(43) });
  });
  it('accepts only untampered, unexpired approval links', async () => {
    const secret = 'x'.repeat(32);
    const token = await signApprovalToken(secret, 'dev1', 'n1', 1000);
    expect(await verifyApprovalToken(secret, token, 2000)).toMatchObject({ d: 'dev1', n: 'n1' });
    expect(await verifyApprovalToken('y'.repeat(32), token, 2000)).toBeNull();
    expect(await verifyApprovalToken(secret, token, 1000 + 25 * 3600e3)).toBeNull();
  });
});
