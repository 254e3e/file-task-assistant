import { describe, expect, it } from 'vitest';
import { runInNewContext } from 'node:vm';
import { servePage } from '../legacy/serve';

describe('password recovery authorization intent', () => {
  async function intent(hash: string) {
    const html = await (await servePage('/reset-password')).text();
    const script = html.match(/<script>(window\.CaptainMarineRecovery=[\s\S]*?)<\/script>/)?.[1];
    if (!script) throw new Error('Missing recovery bootstrap');
    const window: { CaptainMarineRecovery?: boolean } = {};
    runInNewContext(script, { window, location: { hash }, URLSearchParams });
    return window.CaptainMarineRecovery;
  }
  it('retains recovery intent before auth consumes the link', async () => {
    expect(await intent('#type=recovery&access_token=test')).toBe(true);
  });
  it('does not grant recovery intent to ordinary sign-in', async () => {
    expect(await intent('#type=signup')).toBe(false);
    expect(await intent('')).toBe(false);
  });
});