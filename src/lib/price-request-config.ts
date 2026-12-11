import { z } from 'zod/v3';
export const priceRequestConfigSchema = z.object({
 title:z.string().trim().min(1).max(100).default('Request a price'), kicker:z.string().trim().max(100).default('CAPTAIN MARINE · PRICE REQUEST'), button:z.string().trim().min(1).max(60).default('Send price request'), labels:z.record(z.string().max(100)).default({}),
 fields:z.array(z.object({id:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),label:z.string().trim().min(1).max(100),type:z.enum(['text','email','tel','number','textarea']).default('text')})).max(20).default([]),
}).superRefine((v,ctx)=>{if(new Set(v.fields.map(f=>f.id)).size!==v.fields.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Each additional field needs a unique ID.'});});
export const defaultPriceRequestConfig=priceRequestConfigSchema.parse({});
export function resolvePriceRequestConfig(value:unknown){const r=priceRequestConfigSchema.safeParse(value??{});return r.success?r.data:defaultPriceRequestConfig;}
export function validatePriceRequestFields(fields:Record<string,string>,value:unknown){const result:Record<string,string>={};for(const f of resolvePriceRequestConfig(value).fields){const text=(fields[f.id]??'').trim();if(!text)throw new Error(`Enter ${f.label}.`);if(f.type==='email'&&!z.string().email().safeParse(text).success)throw new Error(`Enter a valid ${f.label}.`);if(f.type==='number'&&!Number.isFinite(Number(text)))throw new Error(`Enter a valid ${f.label}.`);if(f.type==='tel'&&!/^[+\d\s()-]+$/.test(text))throw new Error(`Enter a valid ${f.label}.`);result[f.id]=text;}return result;}
