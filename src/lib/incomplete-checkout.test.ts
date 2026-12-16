import { describe,it,expect } from 'vitest';
import { captureSchema,incompleteSnapshotSchema,priceSnapshot,preserveVariations } from './incomplete-checkout';
import catalog from '@/legacy/db.json';
import {calculateOrder,checkoutSchema} from './checkout';
const snapshot={billing:{first_name:'Test'},shipping_method:'delivery',items:[{id:'p-anchor',qty:1,price:1,variation:'Standard'}]};
describe('incomplete checkout rules',()=>{
 it('accepts partial details without requiring an order submission',()=>expect(incompleteSnapshotSchema.parse(snapshot).billing).toEqual({first_name:'Test'}));
 it('never accepts payment credentials',()=>expect(incompleteSnapshotSchema.parse({...snapshot,password:'private',card_number:'private'})).not.toHaveProperty('password'));
 it('uses catalog prices rather than browser prices',()=>expect(priceSnapshot(incompleteSnapshotSchema.parse(snapshot),catalog).subtotal).toBe(300));
 it('charges AED 35 below AED 1,000',()=>expect(priceSnapshot(incompleteSnapshotSchema.parse({...snapshot,items:[{id:'p-anchor',qty:3}]}),catalog).shipping_fee).toBe(35));
 it('keeps UAE delivery free at AED 1,000 and above',()=>expect(priceSnapshot(incompleteSnapshotSchema.parse({...snapshot,items:[{id:'p-anchor',qty:4}]}),catalog).shipping_fee).toBe(0));
 it('keeps pickup free',()=>expect(priceSnapshot(incompleteSnapshotSchema.parse({...snapshot,shipping_method:'pickup'}),catalog).shipping_fee).toBe(0));
 it('requires quotation for international shipping',()=>expect(priceSnapshot(incompleteSnapshotSchema.parse({...snapshot,shipping_method:'international'}),catalog).quote_required).toBe(true));
 it('rejects a missing session capability',()=>expect(captureSchema.safeParse({session_id:crypto.randomUUID(),revision:1,snapshot}).success).toBe(false));
 it('preserves product variation on conversion',()=>{const full=checkoutSchema.parse({submission_id:crypto.randomUUID(),billing:{first_name:'Test',last_name:'Customer',phone:'501234567',email:'test@example.com',country:'United Arab Emirates',city:'Dubai',address:'Marina street'},shipping_method:'pickup',payment_method:'cod',items:snapshot.items});expect(preserveVariations(calculateOrder(full),incompleteSnapshotSchema.parse(snapshot)).items[0]?.variation).toBe('Standard');});
});