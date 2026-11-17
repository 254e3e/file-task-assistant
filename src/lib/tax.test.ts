import {describe,it,expect} from 'vitest';
import {taxTotals} from './tax';
describe('VAT management',()=>{
 it('calculates 5% exclusive VAT on AED 100',()=>expect(taxTotals(100,5)).toEqual({vat_rate:5,vat_amount:5,total:105}));
 it('extracts 5% inclusive VAT from AED 105',()=>expect(taxTotals(105,5,true,true)).toEqual({vat_rate:5,vat_amount:5,total:105}));
 it('disables tax without changing the base',()=>expect(taxTotals(100,5,false)).toEqual({vat_rate:0,vat_amount:0,total:100}));
});