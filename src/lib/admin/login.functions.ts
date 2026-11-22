import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { adminUsername } from './login-schema';
import { changeAndVerifyPassword } from './password-change';

async function passwordClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const url=process.env['SUPABASE_URL'],key=process.env['SUPABASE_PUBLISHABLE_KEY']??process.env['SUPABASE_ANON_KEY'];
  if(!url||!key)throw new Error('Sign-in is unavailable.');
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
}
export const adminLogin=createServerFn({method:'POST'}).inputValidator((v:unknown)=>z.object({username:adminUsername,password:z.string().min(1).max(200)}).parse(v)).handler(async({data})=>{
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const lookup=await db.from('admin_login_names').select('user_id').eq('username',data.username).maybeSingle();
  if(lookup.error||!lookup.data)throw new Error('Username or password is incorrect.');
  const access=await db.from('admin_access').select('active').eq('user_id',lookup.data.user_id).maybeSingle();
  if(access.error||!access.data?.active)throw new Error('Username or password is incorrect.');
  const user=await db.auth.admin.getUserById(lookup.data.user_id);
  const email=user.data.user?.email;if(user.error||!email)throw new Error('Username or password is incorrect.');
  const client=await passwordClient();const result=await client.auth.signInWithPassword({email,password:data.password});
  if(result.error||!result.data.session)throw new Error('Username or password is incorrect.');
  return {access_token:result.data.session.access_token,refresh_token:result.data.session.refresh_token};
});
export const getMyAdminLogin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const allowed=await context.supabase.rpc('is_staff',{_user_id:context.userId});if(allowed.error||!allowed.data)throw new Error('Administrator access required.');
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const r=await db.from('admin_login_names').select('username').eq('user_id',context.userId).maybeSingle();if(r.error)throw new Error('Unable to load username.');return {username:r.data?.username??''};
});
export const saveMyAdminLogin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({username:adminUsername,current_password:z.string().min(1).max(200),new_password:z.string().max(200).refine(v=>!v||v.length>=8,'Use at least 8 characters.').default('')}).parse(v)).handler(async({data,context})=>{
  const allowed=await context.supabase.rpc('is_staff',{_user_id:context.userId});if(allowed.error||!allowed.data)throw new Error('Administrator access required.');
  const email=String(context.claims['email']??'');const client=await passwordClient();const verified=await client.auth.signInWithPassword({email,password:data.current_password});if(verified.error||verified.data.user?.id!==context.userId)throw new Error('Current password is incorrect.');
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const existing=await db.from('admin_login_names').select('user_id').eq('username',data.username).maybeSingle();if(existing.error)throw new Error('Unable to check username.');if(existing.data&&existing.data.user_id!==context.userId)throw new Error('That username is already in use.');
  if(data.new_password) await changeAndVerifyPassword(client.auth,email,context.userId,data.current_password,data.new_password);
  const saved=await db.from('admin_login_names').upsert({user_id:context.userId,username:data.username});if(saved.error)throw new Error('Unable to save username.');
  await db.from('admin_activity').insert({actor:context.userId,actor_email:email,action:'Own administrator login updated',target:data.username});await client.auth.signOut({scope:'local'});return {ok:true};
});