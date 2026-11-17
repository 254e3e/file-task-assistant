import { expect, it } from 'vitest';
import { adminUsername } from './login-schema';
it('normalizes the requested username case-insensitively',()=>expect(adminUsername.parse('Dihan')).toBe('dihan'));
it('rejects email addresses and unsafe usernames',()=>{expect(adminUsername.safeParse('name@example.com').success).toBe(false);expect(adminUsername.safeParse('x').success).toBe(false);});