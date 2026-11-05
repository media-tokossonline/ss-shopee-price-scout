const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {URL}=require('node:url');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({URL});vm.runInContext(fs.readFileSync(path.join(root,'research.js'),'utf8'),ctx);
const R=ctx.ScoutResearch;
assert.equal(R.totalSold({sales:'1RB+ terjual/Bln'}),null);
assert.equal(R.totalSold({sales:'1RB+ terjual'}),1000);
assert.equal(R.sameProduct('https://shopee.co.id/name-i.12.34?tracking=abc',['https://shopee.co.id/product/12/34']),true);
assert.equal(R.sameProduct('https://evil.example/product/12/34',['https://shopee.co.id/product/12/34']),false);
const samples=[
{name:'G2G Skin Tint Glow 30g',store:'Toko A',url:'https://shopee.co.id/product/1/1',sourcePage:'https://shopee.co.id/search?keyword=G2G&sortBy=relevancy'},
{name:'G2G Skin Tint Glow',store:'Toko B',url:'https://shopee.co.id/product/1/2',sourcePage:'https://shopee.co.id/search?keyword=G2G&sortBy=relevancy'},
{name:'G2G Skin Tint Glow',store:'Toko A',url:'https://shopee.co.id/product/1/1',sourcePage:'https://shopee.co.id/search?keyword=G2G&sortBy=relevancy'},
{name:'G2G Skin Tint',store:'Toko C',url:'https://shopee.co.id/product/1/3',sourcePage:'https://shopee.co.id/search?keyword=G2G&sortBy=sales'}
];
const result=R.keywords(samples);
assert.equal(result.count,2);assert.equal(result.stores,2);
assert.equal(result.words.find(x=>x.term==='skin tint').count,2);
assert.equal(result.words.find(x=>x.term==='skin tint').stores,2);
assert.equal(R.keywords(samples.slice(-1)).count,0);
assert.ok(R.titleIdeas('Produk sendiri',result.words).every(x=>!x.includes('BPOM')));
// Execute actual collector against review-card fixtures, including seller response and nested duplicate.
const content=fs.readFileSync(path.join(root,'content.js'),'utf8');
const collector=content.slice(content.indexOf('  const collectVisibleReviews='),content.indexOf('  chrome.runtime.onMessage'));
function card(text,meta,rating){
 return {getClientRects:()=>[{}],querySelector(selector){
   if(selector.includes('rating__content'))return {innerText:text};
   if(selector.includes('rating__time'))return {textContent:meta};
   if(selector.includes('aria-label'))return {getAttribute:()=>rating+' bintang'};
   return null;
 },querySelectorAll(){return [];}};
}
const a=card('Tekstur ringan, warna cocok. Respon Penjual: Terima kasih membeli','2025-11-20 12:47 | Variasi: 02 Praline',5);
const reviewCtx=vm.createContext({document:{querySelectorAll:()=>[a,a],querySelector:()=>({textContent:'Skin Tint'})},visible:x=>x.getClientRects().length>0,norm:x=>String(x).toLowerCase(),Map,Set});
vm.runInContext(collector+'globalThis.collected=collectVisibleReviews();',reviewCtx);
assert.equal(reviewCtx.collected.length,1);
assert.equal(reviewCtx.collected[0].text,'Tekstur ringan, warna cocok.');
assert.equal(reviewCtx.collected[0].rating,5);
assert.equal(reviewCtx.collected[0].reviewDate,'2025-11-20 12:47');
assert.equal(reviewCtx.collected[0].variant,'02 Praline');
assert.ok(content.includes("terjual\\s*\\/")); // raw monthly marker guard exists
console.log('PASS discovery: monthly separation, canonical product URLs, unique listing/store frequencies, review text/date/variant/rating and seller-response exclusion');
