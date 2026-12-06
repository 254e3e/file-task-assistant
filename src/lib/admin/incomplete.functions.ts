import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {z} from 'zod';
import {incompleteSnapshotSchema,preserveVariations,priceSnapshot} from '@/lib/incomplete-checkout';
import {calculateOrder,checkoutSchema} from '@/lib/checkout';
import {loadCatalog} from '@/lib/catalog-store';
import {normalizePhone,normalizeEmail,isBlockActive,blockedCheckoutMessage} from '@/lib/blocklist';
import {sendTelegramOrderNotification} from '@/lib/telegram-notify';
import {authorize} from './access';

const idSchema=z.object({id:z.string().guid()});
async function staff(context:{supabase:any;userId:string;claims:any}){
 await authorize(context,'incomplete');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 return supabaseAdmin;
}
const safeColumns='id,session_id,customer_name,phone,email,billing,shipping_address,items,shipping_method,coupon_code,notes,subtotal,shipping_fee,vat_amount,total,quote_required,status,converted_order_id,created_at,last_activity_at';
export const listIncompleteOrders=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({q:z.string().max(100).default(''),status:z.enum(['all','incomplete','recovered','converted']).default('all'),from:z.string().optional(),to:z.string().optional(),page:z.number().int().positive().default(1)}).parse(v)).handler(async({data,context})=>{
 const db=await staff(context);let query=db.from('incomplete_orders').select(safeColumns,{count:'exact'});
 if(data.status!=='all')query=query.eq('status',data.status);
 if(data.from)query=query.gte('created_at',data.from);
 if(data.to)query=query.lte('created_at',data.to);
 const term=data.q.replace(/[^\p{L}\p{N}@.+\- ]/gu,'').trim();
 if(term)query=query.or(`customer_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
 const [rows,stats]=await Promise.all([query.order('created_at',{ascending:false}).range((data.page-1)*20,data.page*20-1),db.rpc('incomplete_checkout_stats')]);
 if(rows.error||stats.error)throw new Error('Could not load incomplete orders.');
 return {rows:rows.data??[],total:rows.count??0,stats:stats.data};
});
export const editIncompleteOrder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>idSchema.extend({snapshot:incompleteSnapshotSchema,status:z.enum(['incomplete','recovered'])}).parse(v)).handler(async({data,context})=>{
 const db=await staff(context);const priced=priceSnapshot(data.snapshot,await loadCatalog());
 const result=await db.from('incomplete_orders').update({...priced,shipping_address:priced.shipping_address??{},customer_name:`${priced.billing.first_name??''} ${priced.billing.last_name??''}`.trim(),phone:priced.billing.phone??'',email:priced.billing.email??'',status:data.status,last_activity_at:new Date().toISOString()}).eq('id',data.id).neq('status','converted').select('id').single();
 if(result.error)throw new Error('Converted orders cannot be edited here.');
 await db.from('admin_activity').insert({actor:context.userId,actor_email:String(context.claims.email??''),action:'Incomplete order updated',target:data.id});return {ok:true};
});
export const deleteIncompleteOrder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>idSchema.parse(v)).handler(async({data,context})=>{
 const db=await staff(context);const result=await db.from('incomplete_orders').delete().eq('id',data.id);if(result.error)throw new Error('Could not delete incomplete order.');
 await db.from('admin_activity').insert({actor:context.userId,actor_email:String(context.claims.email??''),action:'Incomplete order deleted',target:data.id});return {ok:true};
});
export const convertIncompleteOrder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>idSchema.parse(v)).handler(async({data,context})=>{
 const db=await staff(context);const res=await db.from('incomplete_orders').select(safeColumns).eq('id',data.id).single();if(res.error)throw new Error('Incomplete order not found.');
 const row=res.data;
 if(row.converted_order_id)return {id:row.converted_order_id,created:false};
 const snapshot=incompleteSnapshotSchema.parse(row);
 const full=checkoutSchema.safeParse({...snapshot,submission_id:row.session_id,payment_method:'cod',shipping_address:Object.keys(snapshot.shipping_address??{}).length?snapshot.shipping_address:undefined});
 if(!full.success)throw new Error('Complete the customer name, phone, email, address and products using Edit before conversion.');
 const coupon=full.data.coupon_code?(await db.from('coupons').select('*').eq('code',full.data.coupon_code.toUpperCase()).maybeSingle()).data:null;
 const order=preserveVariations(calculateOrder(full.data,await loadCatalog(),coupon),snapshot);
 const blocks=await db.from('blocked_contacts').select('kind,value,active,expires_at,public_reason').eq('active',true);
 if(blocks.error)throw new Error('Could not validate customer restrictions.');
 const hit=(blocks.data??[]).find(b=>isBlockActive(b)&&((b.kind==='phone'&&b.value===normalizePhone(order.billing.phone))||(b.kind==='email'&&b.value===normalizeEmail(order.billing.email))));
 if(hit)throw new Error(blockedCheckoutMessage(hit.public_reason));
 const result=await db.rpc('convert_incomplete_checkout',{_id:data.id,_order:order,_actor:context.userId,_email:String(context.claims.email??'')});
 if(result.error)throw new Error(/insufficient stock/i.test(result.error.message??'')?'Not enough stock for one of the items. Adjust the quantity using Edit, or add stock first.':'Could not convert incomplete order.');
 const converted=result.data as unknown as {order:{id:string;order_number:string;created_at:string;status:string};created:boolean};
 // Same as a customer checkout: tracked option (variation) quantities drop when the order is created.
 if(converted.created)await (await import('@/lib/variation-stock.server')).reduceVariationStock(db,await loadCatalog(),order.items as any);
 if(converted.created)await sendTelegramOrderNotification({...order,...converted.order});
 return {id:converted.order.id,created:converted.created};
});