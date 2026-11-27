import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { adminUsername } from './login-schema';
import { changeAndVerifyPassword } from './password-change';
import { attemptsLeft } from './login-guard';
import { requireApprovedDevice } from './access';
export const ADMIN_LOGIN_BLOCKED='Too many failed attempts. This device is blocked from admin login for 24 hours.';

async function passwordClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const url=process.env['SUPABASE_URL'],key=process.env['SUPABASE_PUBLISHABLE_KEY']??process.env['SUPABASE_ANON_KEY'];
  if(!url||!key)throw new Error('Sign-in is unavailable.');
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
}
export const adminLogin=createServerFn({method:'POST'}).inputValidator((v:unknown)=>z.object({username:adminUsername,password:z.string().min(1).max(200)}).parse(v)).handler(async({data})=>{
  const guard=await import('./login-guard.server');const ip=guard.requestIp();
  // Run the device-block check and username lookup together; the block is still enforced before any password check.
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const [blocked,lookup]=await Promise.all([guard.deviceBlocked(ip),db.from('admin_login_names').select('user_id').eq('username',data.username).maybeSingle()]);
  if(blocked)throw new Error(ADMIN_LOGIN_BLOCKED);
  // Only an approved device may sign in (before any device is approved, the first successful sign-in approves this one).
  const devices=await import('./device-access.server');try{await devices.assertApprovedDevice();}catch{throw new Error('Sign-in is not available on this device.');}
  const fail=async():Promise<never>=>{const n=await guard.recordLoginFailure(ip);const left=attemptsLeft(n);throw new Error(left?`Username or password is incorrect. ${left} ${left===1?'attempt':'attempts'} left before this device is blocked.`:ADMIN_LOGIN_BLOCKED);};
  if(lookup.error)throw new Error('Sign-in is temporarily unavailable.');if(!lookup.data)return fail();
  const [access,user]=await Promise.all([db.from('admin_access').select('active').eq('user_id',lookup.data.user_id).maybeSingle(),db.auth.admin.getUserById(lookup.data.user_id)]);
  if(access.error)throw new Error('Sign-in is temporarily unavailable.');if(!access.data?.active)return fail();
  const email=user.data.user?.email;if(user.error||!email)return fail();
  const client=await passwordClient();const result=await client.auth.signInWithPassword({email,password:data.password});
  if(result.error||!result.data.session)return fail();
  await guard.clearLoginFailures(ip);
  await devices.approveFirstDevice({id:lookup.data.user_id,email});
  return {access_token:result.data.session.access_token,refresh_token:result.data.session.refresh_token};
});
export const getMyAdminLogin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  await requireApprovedDevice();const allowed=await context.supabase.rpc('is_staff',{_user_id:context.userId});if(allowed.error||!allowed.data)throw new Error('Administrator access required.');
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const r=await db.from('admin_login_names').select('username').eq('user_id',context.userId).maybeSingle();if(r.error)throw new Error('Unable to load username.');return {username:r.data?.username??''};
});
export const saveMyAdminLogin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({username:adminUsername,current_password:z.string().min(1).max(200),new_password:z.string().max(200).refine(v=>!v||v.length>=8,'Use at least 8 characters.').default('')}).parse(v)).handler(async({data,context})=>{
  await requireApprovedDevice();const allowed=await context.supabase.rpc('is_staff',{_user_id:context.userId});if(allowed.error||!allowed.data)throw new Error('Administrator access required.');
  const email=String(context.claims['email']??'');const client=await passwordClient();const verified=await client.auth.signInWithPassword({email,password:data.current_password});if(verified.error||verified.data.user?.id!==context.userId)throw new Error('Current password is incorrect.');
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const existing=await db.from('admin_login_names').select('user_id').eq('username',data.username).maybeSingle();if(existing.error)throw new Error('Unable to check username.');if(existing.data&&existing.data.user_id!==context.userId)throw new Error('That username is already in use.');
  if(data.new_password) await changeAndVerifyPassword(client.auth,email,context.userId,data.current_password,data.new_password);
  const saved=await db.from('admin_login_names').upsert({user_id:context.userId,username:data.username});if(saved.error)throw new Error('Unable to save username.');
  await db.from('admin_activity').insert({actor:context.userId,actor_email:email,action:'Own administrator login updated',target:data.username});await client.auth.signOut({scope:'local'});return {ok:true};
});