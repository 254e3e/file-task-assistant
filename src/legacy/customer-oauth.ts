import { lovable } from '@/integrations/lovable';

Object.assign(window, { CaptainMarineOAuth: async (provider: 'google') => {
  if (provider !== 'google') throw new Error('This sign-in method is unavailable.');
  const result = await lovable.auth.signInWithOAuth(provider, {
    redirect_uri: `${window.location.origin}/my-account`,
    extraParams: { prompt: 'select_account' },
  });
  if (result.error) throw result.error;
  if (!result.redirected && result.tokens) {
    const modulePath = '/assets/' + 'dist-e4N6kGj7.js';
    const { m: client } = await import(/* @vite-ignore */ modulePath) as { m: { auth: { setSession: (tokens: unknown) => Promise<{ error: Error | null }> } } };
    const { error } = await client.auth.setSession(result.tokens);
    if (error) throw error;
  }
} });