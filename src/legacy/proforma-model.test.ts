import { describe, it, expect } from 'vitest';
import { proformaModel } from './proforma-model';
describe('Thank You proforma actual order values', () => {
 it('keeps a pending order pending regardless of delivery method', () => { const m=proformaModel({order_number:'CM-42',payment_method:'bank_transfer',payment_status:'pending'});expect(m.payment).toBe('pending');expect(m.method).toBe('bank_transfer');expect(m.number).toBe('PI-CM-42'); });
 it('uses stored totals, discount and item prices without repricing', () => {const m=proformaModel({items:[{name:'Pump',sku:'P-1',qty:3,price:17.25}],subtotal:51.75,shipping_fee:35,discount:5,vat_amount:2.34,total:84.09});expect(m.items[0]?.subtotal).toBe(51.75);expect(m.shippingFee).toBe(35);expect(m.discount).toBe(5);expect(m.total).toBe(84.09);});
 it('keeps billing and shipping addresses distinct', () => {const m=proformaModel({billing:{first_name:'Billing',last_name:'Customer',email:'test@example.com',phone:'123',address:'Billing Road',city:'Dubai'},shipping_address:{first_name:'Shipping',last_name:'Customer',address:'Delivery Road',city:'Sharjah'}});expect(m.billing).toBe('Billing Road, Dubai');expect(m.shipping).toBe('Delivery Road, Sharjah');expect(m.email).toBe('test@example.com');expect(m.name).toBe('Billing Customer');expect(m.shippingName).toBe('Shipping Customer');});
});
