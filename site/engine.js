(function(root){
const finite=Number.isFinite;
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const ma=(rows,n)=>rows.length>=n?avg(rows.slice(-n).map(x=>x.close)):null;
function change(q){const p=q.close-q.change;return finite(q.change)&&p>0?100*q.change/p:null}
function tech(rows){const c=rows.at(-1)?.close??null, m20=ma(rows,20),m60=ma(rows,60);let rsi=null;
if(rows.length>=15){let gains=0,loss=0;for(let i=1;i<15;i++){const d=rows[i].close-rows[i-1].close;gains+=Math.max(0,d)/14;loss+=Math.max(0,-d)/14}for(let i=15;i<rows.length;i++){const d=rows[i].close-rows[i-1].close;gains=(13*gains+Math.max(0,d))/14;loss=(13*loss+Math.max(0,-d))/14}rsi=loss===0?(gains===0?50:100):100-100/(1+gains/loss)}
const prior=rows.slice(-21,-1),range=rows.slice(-20);return {c,m20,m60,rsi,support:range.length===20?Math.min(...range.map(x=>x.low)):null,resistance:range.length===20?Math.max(...range.map(x=>x.high)):null,breakout:prior.length===20&&c>Math.max(...prior.map(x=>x.high))&&rows.at(-1).volume>1.5*avg(prior.map(x=>x.volume)),return20:rows.length>=21?100*(c/rows.at(-21).close-1):null}}
function dca(monthly,years,annual){const n=Math.round(years*12),r=Math.pow(1+annual/100,1/12)-1;return {paid:monthly*n,total:r===0?monthly*n:monthly*Math.expm1(n*Math.log1p(r))/r}}
function backtest(rows,fee=0.1425,tax=0.3,window=20){if(rows.length<window+2)return null;let equity=1,peak=1,draw=0,pos=0,trades=0;const curve=[{date:rows[window-1].date,value:1}];let cash=1,shares=0;for(let i=window;i<rows.length;i++){const prev=rows[i-1],m=ma(rows.slice(0,i),window),want=prev.close>m?1:0,p=rows[i].open;if(want!==pos){if(want){shares=cash/(p*(1+fee/100));cash=0}else{cash=shares*p*(1-(fee+tax)/100);shares=0}pos=want;trades++}equity=cash+shares*rows[i].close;if(i===rows.length-1&&pos){equity=shares*rows[i].close*(1-(fee+tax)/100);trades++}peak=Math.max(peak,equity);draw=Math.max(draw,1-equity/peak);curve.push({date:rows[i].date,value:equity})}const buyHold=rows.at(-1).close/rows[window].open*(1-(fee+tax)/100)/(1+fee/100)-1;return {returnPct:100*(equity-1),drawdown:draw*100,trades,buyHold:100*buyHold,curve}}
const E={ma,change,tech,dca,backtest}; if(typeof module!=='undefined')module.exports=E;else root.E=E;
})(typeof window!=='undefined'?window:globalThis);
