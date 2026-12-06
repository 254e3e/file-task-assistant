CREATE OR REPLACE FUNCTION public.revoke_user_sessions(_user uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
  DELETE FROM auth.sessions WHERE user_id = _user;
$$;
REVOKE EXECUTE ON FUNCTION public.revoke_user_sessions(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_user_sessions(uuid) TO service_role;