(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.E;
const A=typeof module!=='undefined'?require('./analytics.js'):root.A;
const finite=Number.isFinite;
// Limited verified non-leveraged Taiwan index ETF allowlist, not inferred from names.
const original=new Set(['0050','0051','0052','0053','0055','0056','0057','006203','006204','006208','00690','00692','00701','00713','00728','00730','00731','00878','00919']);
const levels=[5,10,15,20];
function kind(q){if(!q)return 'unknown';if(q.etf&&/^00\d{3}[LR]$/.test(q.code))return 'leveraged';if(q.etf&&original.has(q.code))return 'index';if(q.etf&&q.code==='00403A')return 'active';if(q.etf)return 'unverified';if(/^[1-9]\d{3}$/.test(q.code))return 'stock';return 'unknown'}
function peak(rows,n=60){return rows.length>=n?Math.max(...rows.slice(-n).map(x=>x.high)):null}
function analyze(q,rows,flow,asof,now=Date.now()){
 const type=kind(q),latest=rows.at(-1),age=asof?(now-Date.parse(asof+'T00:00:00+08:00'))/864e5:null;
 const aligned=!!q&&!!latest&&latest.date===asof&&latest.close===q.close,valid=aligned&&finite(age)&&age>=0&&age<=4;
 const t=A.indicators(rows),top=peak(rows),dd=top&&latest?100*(1-latest.close/top):null;
 const ref=top?levels.map(p=>({pct:p,price:top*(1-p/100),reached:dd>=p})):[],d=E.change(q||{});
 const chase=finite(t.rsi)&&t.rsi>=70||finite(t.m20)&&latest&&latest.close/t.m20>=1.08||finite(d)&&d>=7;
 let status='資料不足或過期',why='必須有同一交易日的價格與日線；行情超過四日不產生當前觀察訊號。';
 if(valid){
  if(type==='leveraged'){status='槓桿／反向風險監控';why='每日重設及路徑依賴；不提供回檔加碼分級或自動分批配置。'}
  else if(type==='index'){
   if(dd===null){status='歷史資料不足';why='至少 60 筆交易日才能計算近期高點。'}
   else if(chase){status='追價風險觀察';why='RSI、均線偏離或日漲幅符合過熱門檻。'}
   else if(dd>=20){status='深度回檔．重新評估';why='回檔達 20%，先檢視趨勢、資金及配置風險。'}
   else if(dd>=10){status='分批投入研究';why='回檔達 10%，僅作為分批情境試算；不代表已止跌。'}
   else if(dd>=5){status='回檔觀察';why='距 60 日高點至少 5%，未達下一觀察級。'}
   else{status='例行觀察';why='未達 5% 回檔觀察條件。'}
  }else if(type==='stock'){
   if(t.m60===null||!finite(t.rsi)||!flow||!finite(flow.total)){status='資料不足';why='需 MA60、RSI14 與同日法人資料，才判斷趨勢條件。'}
   else if(chase){status='追價風險觀察';why='RSI、均線偏離或日漲幅符合過熱門檻。'}
   else if(latest.close>t.m20&&t.m20>t.m60&&flow.total>0){status='趨勢條件符合';why='收盤高於 MA20，MA20 高於 MA60，且同日法人淨買超。'}
   else if(latest.close<t.m60){status='趨勢偏弱．暫緩評估';why='收盤低於 MA60，不代表必然續跌。'}
   else{status='等待觀察';why='尚未同時符合均線與法人條件。'}
  }else{status='產品類型需確認';why=type==='active'?'主動式 ETF 不是被動原型 ETF；僅顯示風險參考，不使用回檔加碼規則。':'尚未驗證為原型 ETF 或一般股票，故不產生加碼判斷。'}
 }
 return {type,valid,aligned,age,t,top,dd,ref,chase,status,why,latest};
}
function tranches(budget,n){if(!finite(budget)||budget<0||!Number.isInteger(n)||n<1||n>12)return null;let cents=Math.floor(budget*100+1e-7);if(!Number.isSafeInteger(cents))return null;const each=Math.floor(cents/n),extra=cents%n;return Array.from({length:n},(_,i)=>(each+(i<extra?1:0))/100)}
function stopLevels(basis,loss,gain,price){if(![basis,loss,gain,price].every(finite)||basis<=0||price<=0||loss<=0||loss>=100||gain<=0)return null;let low=basis*(1-loss/100),high=basis*(1+gain/100);return {low,high,returnPct:(price/basis-1)*100,status:price<=low?'觸及自訂虧損觀察線':price>=high?'觸及自訂收益觀察線':'尚未觸及自訂觀察線'}}
function concentration(positions,quotes,code,extra=0){let a=A.allocation(positions,quotes);const total=a.reduce((s,x)=>s+x.value,0),own=a.find(x=>x.code===code)?.value||0,unknown=positions.filter(p=>!quotes.some(q=>q.code===p.code&&finite(q.close))).length;return {total,own,unknown,current:total?own/total*100:null,projected:total+extra>0?(own+extra)/(total+extra)*100:null}}
function drawdownBacktest(rows,fee=0.1425,tax=.1){
 if(rows.length<61||![fee,tax].every(finite)||fee<0||tax<0||fee+tax>=100)return null;
 const tr=levels,first=60;let cash=1,shares=0,used=new Set(),cur=1,high=1,dd=0,curve=[{date:rows[first-1].date,value:1}],entries=[];
 for(let i=first;i<rows.length;i++){
   const prev=rows[i-1],p=peak(rows.slice(0,i)),draw=100*(1-prev.close/p),open=rows[i].open;
   // At each prior close, thresholds reached for the first time during the test trigger next open.
   for(const t of tr){if(!used.has(t)&&draw+1e-10>=t){const spend=Math.min(cash,1/tr.length);if(spend>0){cash-=spend;shares+=spend/(open*(1+fee/100));entries.push({signal:prev.date,date:rows[i].date,threshold:t,open});used.add(t)}}}
   cur=cash+shares*rows[i].close;
   if(i===rows.length-1)cur=cash+shares*rows[i].close*(1-(fee+tax)/100);
   high=Math.max(high,cur);dd=Math.max(dd,1-cur/high);curve.push({date:rows[i].date,value:cur});
 }
 const buyHold=rows.at(-1).close/rows[first].open*(1-(fee+tax)/100)/(1+fee/100)-1;
 return {returnPct:(cur-1)*100,drawdown:dd*100,entries,uninvested:cash*100,buyHold:buyHold*100,curve}
}
const R={kind,peak,analyze,tranches,stopLevels,concentration,drawdownBacktest,levels};
if(typeof module!=='undefined')module.exports=R;else root.R=R;
})(typeof window!=='undefined'?window:globalThis);
