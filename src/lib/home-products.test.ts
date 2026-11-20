import { describe, it, expect } from 'vitest';
import { homeProducts } from '../../public/storefront-selections.js';
import { defaultHomeProducts, homeProductsSchema } from './home-products';
describe('homepage section products',()=>{
 const categories=[{id:'parent',parent_id:null},{id:'child',parent_id:'parent'},{id:'other',parent_id:null}];
 const products=[{id:'a',category_id:'child',featured:true,reviews:2},{id:'b',category_id:'other',featured:true,reviews:9},{id:'c',category_id:'parent',featured:false,reviews:5}];
 it('limits a section to selected categories including children',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,{...base,source:'all',category_ids:['parent'],count:1},'new').map(p=>p.id)).toEqual(['a']);});
 it('uses each section product count independently',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,{...base,source:'all',count:2},'new')).toHaveLength(2);});
 it('keeps featured selection by default',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,base,'new').map(p=>p.id)).toEqual(['a','b']);});
 it('rejects executable links',()=>{const cfg=structuredClone(defaultHomeProducts);const first=cfg.sections[0];if(!first)throw Error('Missing default');first.link='javascript:alert(1)';expect(homeProductsSchema.safeParse(cfg).success).toBe(false);});
});
