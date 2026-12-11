import {expect,it} from 'vitest';
import {collectionPosters} from './collection-posters';
it('collection posters use real images from all descendant categories and link to full category',()=>{const result=collectionPosters([{category:'electrical',image:'',link:''}],[{id:'p1',category_id:'battery',image_url:'real-battery.jpg',name:'Battery'},{id:'p2',category_id:'sockets',image_url:'real-socket.jpg',name:'Socket'},{id:'p3',category_id:'other',image_url:'wrong.jpg'}],[{id:'el',slug:'electrical'},{id:'battery',parent_id:'el'},{id:'sockets',parent_id:'el'}]);expect(result[0]?.link).toBe('/category/electrical');expect(result[0]?.photos.map(p=>p.src)).toEqual(['real-battery.jpg','real-socket.jpg']);});

it('uploaded slide image and new slides without category are published',()=>{const r=collectionPosters([{title:'New collection',category:'',image:'/uploads/x.png',link:'/category/marine-lighting'}],[],[]);expect(r).toHaveLength(1);expect(r[0]?.photos[0]?.src).toBe('/uploads/x.png');expect(r[0]?.link).toBe('/category/marine-lighting');});

it('bundled showcase pictures are shown as the slide image',()=>{const r=collectionPosters([{category:'el',image:'/media/collection-lighting.jpg'}],[{id:'p',category_id:'el',image_url:'real.jpg',name:'X'}],[{id:'el',slug:'el'}]);expect(r[0]?.photos[0]?.src).toBe('/media/collection-lighting.jpg');expect(r[0]?.custom).toBe(true);});
