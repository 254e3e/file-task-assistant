import { describe, it, expect } from 'vitest';
import { homeProducts, homeBrands } from '../../public/storefront-selections.js';
import { defaultHomeProducts, homeProductsSchema } from './home-products';
import { autoplayConfig, nextSlidePosition } from '../../public/storefront-autoplay-config.js';
describe('homepage autoplay timing',()=>{
 it('preserves independently saved product and category timing',()=>{
  const saved=homeProductsSchema.parse({...defaultHomeProducts,product_autoplay:{enabled:true,seconds:3},category_autoplay:{enabled:true,seconds:8}});
  expect(autoplayConfig(saved.product_autoplay)).toEqual({enabled:true,seconds:3});
  expect(autoplayConfig(saved.category_autoplay)).toEqual({enabled:true,seconds:8});
 });
 it('starts legacy settings at five seconds',()=>{
  const saved=homeProductsSchema.parse({sections:defaultHomeProducts.sections});
  expect(saved.product_autoplay).toEqual({enabled:true,seconds:5});
  expect(saved.category_autoplay).toEqual({enabled:true,seconds:5});
 });
 it('can disable automatic slides',()=>{expect(autoplayConfig({enabled:false,seconds:3}).enabled).toBe(false);});
 it('rejects timing outside one to sixty whole seconds',()=>{
  for(const seconds of [0,61,1.5]) expect(homeProductsSchema.safeParse({...defaultHomeProducts,product_autoplay:{enabled:true,seconds}}).success).toBe(false);
 });
 it('advances one item and wraps at the end',()=>{
  expect(nextSlidePosition(0,900,150)).toBe(150);
  expect(nextSlidePosition(850,900,150)).toBe(900);
  expect(nextSlidePosition(900,900,150)).toBe(0);
 });
});
describe('homepage section products',()=>{
 const categories=[{id:'parent',parent_id:null},{id:'child',parent_id:'parent'},{id:'other',parent_id:null}];
 const products=[{id:'a',category_id:'child',featured:true,reviews:2},{id:'b',category_id:'other',featured:true,reviews:9},{id:'c',category_id:'parent',featured:false,reviews:5}];
 it('limits a section to selected categories including children',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,{...base,source:'all',category_ids:['parent'],count:1},'new').map(p=>p.id)).toEqual(['a']);});
 it('uses each section product count independently',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,{...base,source:'all',count:2},'new')).toHaveLength(2);});
 it('shows no products in the featured slider when none are switched on for the homepage',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');const plain=products.map(p=>({...p,featured:false}));expect(homeProducts(plain,categories,{...base,category_ids:['parent']},'new')).toEqual([]);});
 it('keeps featured selection by default',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,base,'new').map(p=>p.id)).toEqual(['a','b']);});
 it('shows manually enabled featured products despite an old category restriction',()=>{const base=defaultHomeProducts.sections[0];if(!base)throw Error('Missing default');expect(homeProducts(products,categories,{...base,category_ids:['other']},'new').map(p=>p.id)).toEqual(['a','b']);});
 it('rejects executable links',()=>{const cfg=structuredClone(defaultHomeProducts);const first=cfg.sections[0];if(!first)throw Error('Missing default');first.link='javascript:alert(1)';expect(homeProductsSchema.safeParse(cfg).success).toBe(false);});
});

describe('homepage brand visibility', () => {
 it('shows a checked brand even if an old homepage selection excludes it', () => {
  expect(homeBrands([{id:'checked',show_on_home:true}],{brand_ids:['other']}).map(b=>b.id)).toEqual(['checked']);
 });
 it('excludes an unchecked brand even if an old homepage selection includes it', () => {
  expect(homeBrands([{id:'unchecked',show_on_home:false}],{brand_ids:['unchecked']})).toEqual([]);
 });
 it('keeps all brands available for the directory without changing their records', () => {
  const brands=[{id:'shown',show_on_home:true},{id:'directory-only',show_on_home:false}];
  expect(homeBrands(brands).map(b=>b.id)).toEqual(['shown']);
  expect(brands.map(b=>b.id)).toEqual(['shown','directory-only']);
 });
 it('preserves legacy homepage selections for brands not yet edited', () => {
  expect(homeBrands([{id:'a'},{id:'b'}],{brand_ids:['b']}).map(b=>b.id)).toEqual(['b']);
 });
 it('shows every checked brand in display order without dropping brands at a legacy count limit', () => {
  expect(homeBrands([{id:'b',show_on_home:true,sort_order:2},{id:'a',show_on_home:true,sort_order:1}],{count:1}).map(b=>b.id)).toEqual(['a','b']);
 });
});

test('homepage shows at most 24 brands, in display order', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: 'b' + i, show_on_home: true, sort_order: 30 - i }));
  const shown = homeBrands(list, {});
  expect(shown).toHaveLength(24);
  expect(shown[0]?.id).toBe('b29');
});
