export function stats(input){
 const values=input.filter(x=>typeof x==='number'&&Number.isFinite(x)&&x>0);if(!values.length)return {count:0,mean:null,median:null,sd:null,kept:[],removed:[],range:null};
 const mean=values.reduce((a,b)=>a+b,0)/values.length,sd=Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/values.length);
 const kept=values.filter(x=>Math.abs(x-mean)<=2*sd),removed=values.filter(x=>Math.abs(x-mean)>2*sd);const s=kept.slice().sort((a,b)=>a-b),n=s.length;
 const q=p=>{const pos=(n-1)*p,lo=Math.floor(pos),hi=Math.ceil(pos);return s[lo]+(s[hi]-s[lo])*(pos-lo)};
 return {count:values.length,mean,sd,median:n?q(.5):null,kept,removed,range:n?[q(.25),q(.75)]:null};
}
export function profit({price,hpp,admin,acos,affiliate}){if(![price,hpp,admin,acos,affiliate].every(Number.isFinite)||price<=0||hpp<0||[admin,acos,affiliate].some(x=>x<0||x>100))throw Error('Isi harga >0, HPP ≥0 dan setiap persentase 0–100.');const variable=price*(admin+acos+affiliate)/100,net=price-variable,gain=net-hpp,margin=gain/price*100;return {variable,net,profit:gain,margin,tone:margin<10?'bad':margin>20?'good':'warn'};}
export function filterReviews(rows){return rows.filter(r=>Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=3&&!/^(barang jelek|tipu|penipuan)[.!\s]*$/i.test((r.text||'').trim())&&((r.text||'').trim().length>=15||r.media===true));}
export function keywords(rows){const seen=new Set(),map=new Map(),stop=new Set('dan yang dengan untuk dari isi pcs gram original promo murah ready stock'.split(' '));for(const r of rows){if(seen.has(r.id))continue;seen.add(r.id);const words=new Set(String(r.name||'').toLocaleLowerCase('id-ID').match(/[\p{L}\p{N}]+/gu)||[]);for(const word of words)if(word.length>2&&!stop.has(word)&&!/^\d+$/.test(word))map.set(word,(map.get(word)||0)+1);}return [...map].map(([term,count])=>({term,count})).sort((a,b)=>b.count-a.count||a.term.localeCompare(b.term)).slice(0,15);}
export function titleDraft({main='',feature='',audience='',bonus=''}){return [main,feature,audience,bonus].map(x=>String(x).trim().replace(/\s+/g,' ')).filter(Boolean).join(' | ').slice(0,255);}
