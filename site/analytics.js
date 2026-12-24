(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.E;
const finite=Number.isFinite,avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const clamp=(v,min=0,max=100)=>Math.max(min,Math.min(max,v));
function ema(a,n){let arr=[],last=null;for(let i=0;i<a.length;i++){if(i<n-1){arr.push(null);continue;}last=last===null?avg(a.slice(i-n+1,i+1)):last+(a[i]-last)*2/(n+1);arr.push(last)}return arr}
function indicators(rows){
 const closes=rows.map(r=>r.close),fast=ema(closes,12),slow=ema(closes,26),dif=fast.map((v,i)=>v===null||slow[i]===null?null:v-slow[i]);const non=dif.filter(finite), sig=ema(non,9),signal=sig.at(-1)??null,macd=dif.at(-1)??null;
 let k=50,d=50,valid=false;for(let i=8;i<rows.length;i++){let w=rows.slice(i-8,i+1),h=Math.max(...w.map(r=>r.high)),l=Math.min(...w.map(r=>r.low)),rsv=h===l?50:(rows[i].close-l)/(h-l)*100;k=(2*k+rsv)/3;d=(2*d+k)/3;valid=true}
 return {...E.tech(rows),macd,signal,hist:finite(macd)&&finite(signal)?macd-signal:null,k:valid?k:null,d:valid?d:null}
}
function stats(rows){
 const c=rows.map(r=>r.close);let peak=0,dd=0;for(const v of c){peak=Math.max(peak,v);dd=Math.max(dd,1-v/peak)}
 const returns=c.slice(1).map((v,i)=>Math.log(v/c[i]));let vol=null;if(returns.length>=20){let m=avg(returns);vol=Math.sqrt(returns.reduce((s,v)=>s+(v-m)**2,0)/(returns.length-1))*Math.sqrt(252)*100}
 const period=n=>c.length>n?100*(c.at(-1)/c.at(-n-1)-1):null;
 return {r20:period(20),r60:period(60),r120:period(120),vol,dd:c.length>=21?dd*100:null,days:c.length}
}
function score(q,rows,flow){
 if(!q||q.etf)return null;
 const t=indicators(rows),parts=[];
 const add=(name,weight,value,why)=>parts.push({name,weight,value,why});
 let tech=null;if(t.m60!==null&&t.rsi!==null){tech=50+(t.c>t.m20?15:-15)+(t.m20>t.m60?15:-15)+(t.rsi>=70?-10:t.rsi<30?-5:5);tech=clamp(tech)}
 add('技術趨勢',40,tech,tech===null?'至少 60 筆日線':'MA20/MA60 排列與 RSI14；過熱及弱勢扣分');
 let val=null;if(q.pe>0&&q.pb>0)val=clamp(50+(q.pe<=15?20:q.pe<=25?5:-20)+(q.pb<=2?15:q.pb<=4?0:-15));
 add('估值因子',25,val,val===null?'缺正本益比／股價淨值比':'固定 PE/PB 門檻，未按產業調整，不代表內在價值');
 let f=null;if(flow&&q.volume>0&&finite(flow.total))f=clamp(50+50*clamp(flow.total/q.volume,-.25,.25)/.25);
 add('法人籌碼',35,f,f===null?'缺同日法人淨買賣超':'三大法人淨買超股數 ÷ 成交股數，±25% 封頂');
 const covered=parts.filter(x=>finite(x.value)),coverage=covered.reduce((s,x)=>s+x.weight,0);
 return {value:coverage>=65?Math.round(covered.reduce((s,x)=>s+x.weight*x.value,0)/coverage):null,coverage,parts}
}
function allocation(positions,quotes){const map=new Map(quotes.map(q=>[q.code,q]));let vals={};for(const p of positions){let x=map.get(p.code);if(x&&finite(x.close))vals[p.code]=(vals[p.code]||0)+p.shares*x.close}const total=Object.values(vals).reduce((a,b)=>a+b,0);return Object.entries(vals).map(([code,v])=>({code,value:v,weight:total?v/total*100:0})).sort((a,b)=>b.value-a.value)}
function corr(a,b){let bMap=new Map(b.map(r=>[r.date,r.close]));let pairs=a.filter(r=>bMap.has(r.date)).map(r=>[r.close,bMap.get(r.date)]);if(pairs.length<21)return null;let returns=pairs.slice(1).map((p,i)=>[Math.log(p[0]/pairs[i][0]),Math.log(p[1]/pairs[i][1])]);let x=avg(returns.map(p=>p[0])),y=avg(returns.map(p=>p[1])),xx=0,yy=0,xy=0;for(const p of returns){xx+=(p[0]-x)**2;yy+=(p[1]-y)**2;xy+=(p[0]-x)*(p[1]-y)}return xx&&yy?xy/Math.sqrt(xx*yy):null}
const A={ema,indicators,stats,score,allocation,corr};if(typeof module!=='undefined')module.exports=A;else root.A=A;
})(typeof window!=='undefined'?window:globalThis);
