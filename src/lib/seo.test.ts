import {describe,it,expect} from 'vitest';
import {applySeo,sitemapXml} from './seo';
import {catalogPage} from './catalog-pagination';
describe('SEO safety',()=>{it('escapes edited titles rather than creating executable markup',()=>{const html=applySeo('<head><title>Existing</title></head>','/',{entries:{'/':{title:'<script>x</script>'}}});expect(html).not.toContain('<script>x</script>');expect(html).toContain('&lt;script&gt;');});it('includes actual product paths in sitemap',()=>expect(sitemapXml('https://shop.example',['/product/anchor'])).toContain('https://shop.example/product/anchor'));});
describe('crawlable metadata rules',()=>{
  it('excludes cart checkout and account URLs from sitemap',()=>{const xml=sitemapXml('https://captainmarineuae.com',['/cart','/checkout','/my-account','/product/anchor']);expect(xml).not.toContain('/cart');expect(xml).not.toContain('/checkout');expect(xml).not.toContain('/my-account');expect(xml).toContain('/product/anchor');});
  it('does not fabricate review schema from manual ratings',()=>{const html=applySeo('<head><title>Old</title></head>','/product/anchor',{base_url:'https://captainmarineuae.com'},{id:'p1',name:'Anchor',price:300,rating:5,reviews:30,manual_review_count:30},{product_reviews:[]});expect(html).not.toContain('AggregateRating');expect(html).toContain('priceCurrency');});
  it('canonical points at the same page and retains pagination',()=>{const html=applySeo('<head><title>Old</title></head>','/shop',{base_url:'https://captainmarineuae.com',entries:{'/shop':{canonical:'https://other.example'}}},undefined,undefined,new URLSearchParams('page=2'));expect(html).toContain('href="https://captainmarineuae.com/shop?page=2"');expect(html).not.toContain('https://other.example');});
});
describe('optimization rules',()=>{
  it('keeps requested price products out of zero-priced offer schema',()=>{
    const html=applySeo('<head><title>Old</title></head>','/product/motor',{base_url:'https://captainmarineuae.com'},{name:'Motor',price:0,price_on_request:true});
    expect(html).toContain('"@type":"Product"');expect(html).not.toContain('"offers"');
  });
  it('uses only Captain Marine icon references',()=>{
    const html=applySeo('<head><title>Old</title><link rel="icon" href="/favicon.ico"></head>','/',{});
    expect(html).toContain('/favicon.ico?v=25');expect(html).toContain('/apple-touch-icon.png?v=25');expect(html).not.toContain('href="/favicon.ico"');
    expect(html.match(/rel="manifest"/g)?.length).toBe(1);expect(html.match(/rel="apple-touch-icon"/g)?.length).toBe(1);
  });
  it('shares the official icon on pages without a product photo',()=>{
    const html=applySeo('<head><title>Old</title><meta property="og:image" content="https://lovable.dev/opengraph-image-p98pqg.png"></head>','/about-us',{base_url:'https://captainmarineuae.com'});
    expect(html).toContain('property="og:image" content="https://captainmarineuae.com/icon-512.png?v=25"');expect(html).not.toContain('lovable.dev');
  });
  it('normalizes invalid pagination without changing valid page 2',()=>{
    expect(catalogPage('2')).toBe(2);expect(catalogPage('Infinity')).toBe(1);expect(catalogPage('2.5')).toBe(1);expect(catalogPage('word')).toBe(1);
  });
  it('retains product-specific existing SEO content',()=>{
    const html=applySeo('<head><title>Old</title></head>','/product/motor',{}, {name:'Motor',seo_title:'Exact motor title',meta_description:'Exact verified motor description',price:300});
    expect(html).toContain('<title>Exact motor title</title>');expect(html).toContain('content="Exact verified motor description"');
  });
});