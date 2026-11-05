const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');const source=fs.readFileSync(path.join(root,'research.js'),'utf8');
const ctx=vm.createContext({});vm.runInContext(source,ctx);const R=ctx.ScoutResearch;
const items=values=>values.map((price,id)=>({price,id,included:true,sales:'1000 terjual'}));
test('low and high outliers excluded without changing original selection or records',()=>{
const input=items([1000,39000,39500,40000,40500,41000,41500,100000]);const before=JSON.stringify(input);const x=R.priceSample(input);
assert.deepEqual(Array.from(x.outliers,x=>x.price),[1000,100000]);assert.equal(x.items.length,6);assert.equal(JSON.stringify(input),before);
});
test('small and zero-IQR samples remain unchanged with explicit status',()=>{
assert.equal(R.priceSample(items([1,2,3,100])).status,'small');const x=R.priceSample(items([10,10,10,10,100]));assert.equal(x.status,'flat');assert.equal(x.items.length,5);assert.equal(x.outliers.length,0);
});
test('fence equality is retained and input order does not change classification',()=>{
const input=items([0,10,20,30,60]);const x=R.priceSample(input);assert.equal(x.upper,60);assert.equal(x.outliers.length,0);
const reverse=R.priceSample(input.slice().reverse());assert.deepEqual(Array.from(reverse.items,x=>x.id).sort(),Array.from(x.items,x=>x.id).sort());
});
test('real panel uses filtered prices consistently for mean, median, range, count and profit',()=>{
const html=fs.readFileSync(path.join(root,'sidepanel.html'),'utf8');const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],{value:'',textContent:'',innerHTML:'',style:{},dataset:{},addEventListener(){},querySelectorAll(){return [];}}]));
const marketItems=items([1000,39000,39500,40000,40500,41000,41500,100000]).map(x=>({...x,researchKeyword:'PI',captureId:'test-capture',sourcePage:'https://shopee.co.id/search?keyword=PI&sortBy=relevancy',sourceSort:'relevancy',matchConfirmed:true}));const original=JSON.stringify(marketItems);let writes=0;
const sandbox=vm.createContext({URL,console,document:{getElementById:id=>elements.get(id)},chrome:{storage:{local:{get(k,cb){cb({scoutState:{currentCapture:{id:'test-capture',keyword:'PI',sort:'relevancy',sourcePage:'https://shopee.co.id/search?keyword=PI&sortBy=relevancy'},marketKeyword:'PI',marketItems,hpp:30000}});},set(){writes++;}},onChanged:{addListener(){}}}},fetch(){throw Error('unexpected network');}});
vm.runInContext(source,sandbox);vm.runInContext(fs.readFileSync(path.join(root,'panel.js'),'utf8'),sandbox);
assert.equal(elements.get('meanPrice').textContent,'Rp 40.250');assert.equal(elements.get('medianPrice').textContent,'Rp 40.250');assert.equal(elements.get('fullRange').textContent,'Rp 39.000 – Rp 41.500');assert.match(elements.get('sampleBadge').textContent,/6 sampel statistik · 2 outlier/);assert.match(elements.get('estimate').textContent,/Rp -1.020/);assert.equal(JSON.stringify(marketItems),original);assert.equal(writes,0);
});
