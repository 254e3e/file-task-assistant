import { describe, expect, it } from 'vitest';
import { catalogTrashIds, catalogTrashTransition } from './catalog-trash';
describe('brand/category Trash', () => {
  const records = [{id:'main',name:'Main'}, {id:'sub',parent_id:'main'}, {id:'leaf',parent_id:'sub'}, {id:'other'}];
  it('moves selected categories and descendants to Trash together', () => {
    expect(catalogTrashIds(records, ['main'], 'trash', true).map(r => r.id)).toEqual(['main','sub','leaf']);
  });
  it('restores original associations and parent categories', () => {
    expect(catalogTrashIds(records, ['leaf'], 'restore', true).map(r => r.id)).toEqual(['main','sub','leaf']);
    expect(catalogTrashTransition({id:'leaf',parent_id:'sub',_deleted:true}, 'restore', 'now')).toEqual({id:'leaf',parent_id:'sub'});
  });
  it('keeps brands restorable without losing their logo', () => {
    const brand = {id:'brand',name:'Whale',logo_url:'/logo.webp'};
    expect(catalogTrashTransition(catalogTrashTransition(brand,'trash','now'),'restore','later')).toEqual(brand);
  });
});