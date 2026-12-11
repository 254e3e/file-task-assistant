import {expect,it,vi} from 'vitest';
const {db}=vi.hoisted(()=>({db:{from:vi.fn(),rpc:vi.fn()}}));
vi.mock('./catalog-store',()=>({loadCatalog:async()=>({products:[{id:'p',slug:'test',name:'Test',price:0}],site_settings:[{key:'price_request_form',value:{fields:[{id:'year',label:'Engine year',type:'number'}]}}]})}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:db}));
vi.mock('./notification-settings.server',()=>({loadNotificationSettings:async()=>({})}));
vi.mock('./notification-settings',()=>({resolveTelegramTarget:()=>({mode:'off'})}));
import {submitPriceRequest} from './price-request.server';
const input={submission_id:'00000000-0000-4000-8000-000000000009',product_id:'p',first_name:'Test',last_name:'Visitor',email:'test@example.test',phone:'+971501234567',quantity:1,fields:{year:'2026'}};
function request(body:unknown){return new Request('https://store.test/api/public/price-request',{method:'POST',headers:{origin:'https://store.test'},body:JSON.stringify(body)});}
it('server refuses missing configured required answers before saving',async()=>{db.from.mockClear();expect((await submitPriceRequest(request({...input,fields:{}}))).status).toBe(400);expect(db.from).not.toHaveBeenCalled();});
it('server saves a custom year of 2026 with the existing inquiry message',async()=>{const insert=vi.fn(async(_row:{id:string;message:string})=>({error:null}));db.from.mockImplementation(()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})}),insert}));db.rpc.mockResolvedValue({data:true,error:null});const result=await submitPriceRequest(request(input));expect(result.status).toBe(200);expect(insert.mock.calls[0]?.[0]).toMatchObject({id:input.submission_id});expect(insert.mock.calls[0]?.[0]?.message).toContain('Engine year: 2026');});
