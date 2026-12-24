/* V3 radar — existing V1 portfolio / V2 favorites are not changed. */
pages.push('進場與加碼');
let radarCode='0050',radarBudget='',radarN=4,radarBasis='',radarLoss='',radarGain='',radarResult=null,radarStop=null,radarFee=.1425,radarTax=.1;
const kindName={index:'已核對原型指數 ETF',leveraged:'槓桿／反向 ETF',stock:'一般股代號',active:'主動式 ETF',unverified:'ETF 類型待核對',unknown:'產品類型待核對'};
const radarBaseRender=render,radarBaseDetail=detail;
detail=function(){return radarBaseDetail()+card('進場與加碼研究','<button data-radarcode="'+esc(selected)+'">開啟 '+esc(selected)+' 進場雷達</button>')};
function radarAnalysis(){return R.analyze(q(radarCode),rows(radarCode),v2flow(radarCode),market.asof)}
function radarSummary(x,a){
 let html='<div class="grid">'+metric('盤後收盤',fmt(x.close),'NT$ · '+market.asof)+metric('60日最高價',fmt(a.top),'近 60 交易日最高成交價')+metric('距近期高點回檔',a.dd===null?'—':fmt(a.dd)+'%','價格回撤，非總報酬')+metric('追價風險',!a.valid?'未判斷':a.chase?'門檻觸發':'未觸發','RSI ≥70、收盤高於 MA20 達 8%、或日漲 ≥7%')+'</div>';
 let cls=!a.valid?'warn':a.chase||a.type==='leveraged'||a.status.includes('偏弱')?'warn':'radar-status';
 html+='<section class="card"><div class="'+cls+'"><div class="sub"><h2>'+esc(a.status)+'</h2><span class="pill">'+esc(kindName[a.type])+'</span></div><p>'+esc(a.why)+'</p></div><small>最新交易日：'+esc(market.asof||'—')+'。缺歷史、價格日期不一致或過期時不發出當前訊號。觀察條件不等同買賣指令。</small></section>';
 return html;
}
function radarRanges(a){
 if(!a.valid)return card('進出場觀察區間',empty('資料不足或已過期，暫不計算當前條件。'));
 if(a.type==='index')return card('ETF 回檔觀察階梯','<p class="muted">以近 60 個交易日最高成交價為基準，以下為公式所得參考價，並非買入價或止跌預測；未還原價格可能受配息、分割影響。</p>'+(a.ref.length?'<div class="scroll"><table><thead><tr><th>回檔程度</th><th>觀察價 NT$</th><th>目前條件</th></tr></thead><tbody>'+a.ref.map(v=>'<tr><td>'+v.pct+'%</td><td>'+fmt(v.price)+'</td><td class="'+(v.reached?'down':'muted')+'">'+(v.reached?'已達門檻':'未達門檻')+'</td></tr>').join('')+'</tbody></table></div>':empty('至少需要60筆有效日線。')));
 if(a.type==='stock')return card('個股歷史價位參考','<div class="grid">'+metric('20日最低價',fmt(a.t.support),'歷史區間下緣')+metric('MA20',fmt(a.t.m20),'20日均線')+metric('MA60',fmt(a.t.m60),'60日均線')+metric('20日最高價',fmt(a.t.resistance),'歷史區間上緣')+'</div><small>歷史參考線並非預測的支撐或壓力；財報、公司事件及跳空會使觀察線失效。</small>');
 return card('進出場風險參考',banner('不對此產品建立原型 ETF 加碼價位。僅顯示歷史價格風險與自訂停利／停損情境。'));
}
function radarBudgetView(a){
 if(a.type!=='index'&&a.type!=='stock')return card('分批投入模擬',empty('此類產品不提供自動加碼分級；可自行使用原有定期定額試算。'));
 return card('分批投入試算','<form id="radar-budget" class="controls"><label>本次額外投入預算 NT$<input id="radarBudget" type="number" min="0" max="1000000000" step="1" value="'+esc(radarBudget)+'" placeholder="自行輸入上限" required></label><label>等額批數<select id="radarN">'+[2,3,4,5,6].map(n=>'<option value="'+n+'" '+(n===radarN?'selected':'')+'>'+n+' 批</option>').join('')+'</select></label><button>試算分批金額</button></form><div id="radarBudgetResult">'+(radarBudget!==''?budgetOutput(a):empty('不預設你的可投入資金。'))+'</div><small>等額分批僅為預算分配情境，不是資金配置建議；含小數元時向下取整至分，成交價、整股單位及費用另計。</small>');
}
function budgetOutput(a){
 const budget=Number(radarBudget),b=R.tranches(budget,radarN);
 if(!b)return empty('預算或批數不合法');
 let c=R.concentration(positions,market.quotes,radarCode,budget);
 return '<div class="grid">'+metric('總額上限',fmt(budget,2),'NT$')+metric('每批約',fmt(b[0],2),'NT$')+metric('假設全數投入後單檔比重',pct(c.projected),'僅已報價持股市值')+'</div><div class="scroll"><table><thead><tr><th>批次</th><th>可用預算</th><th>觀察參考價（非委託價）</th></tr></thead><tbody>'+b.map((v,i)=>'<tr><td>第 '+(i+1)+' 批</td><td>'+fmt(v,2)+'</td><td>'+((a.valid&&a.type==='index'&&radarN===4&&a.ref[i])?fmt(a.ref[i].price):'自行設定')+'</td></tr>').join('')+'</tbody></table></div>'+(c.unknown?banner('有 '+c.unknown+' 筆持股尚未報價，配置計算不包含它們。'):'')+'<small>如手邊沒有持股紀錄，投入後比重可能顯示 100%；僅代表本機記錄的模型。</small>';
}
function radarStopView(x,a){
 return card('自訂停利／停損觀察','<form id="radar-stop" class="controls"><label>自訂成本基準 NT$<input id="radarBasis" type="number" min=".0001" step="any" value="'+esc(radarBasis)+'" placeholder="自行輸入" required></label><label>虧損觀察 %<input id="radarLoss" type="number" min=".01" max="99.99" step=".01" value="'+esc(radarLoss)+'" placeholder="自行設定" required></label><label>收益觀察 %<input id="radarGain" type="number" min=".01" max="10000" step=".01" value="'+esc(radarGain)+'" placeholder="自行設定" required></label><button>計算觀察線</button></form><div id="radarStopResult">'+(radarStop?stopOutput(x,a):empty('自訂門檻僅供壓力情境試算。'))+'</div><small>不是券商條件單，未連接券商；盤後收盤不反映盤中價格，跳空可能越過設定線。未含費稅配息。</small>');
}
function stopOutput(x,a){
 const r=R.stopLevels(+radarBasis,+radarLoss,+radarGain,x.close);if(!r)return empty('參數不合法');
 return '<div class="grid">'+metric('虧損觀察線',fmt(r.low),'NT$')+metric('收益觀察線',fmt(r.high),'NT$')+metric('以收盤價計算',pct(r.returnPct),'未實現價格變動',color(r.returnPct))+'</div>'+banner(a.valid?r.status:'價格資料未對齊或已過期，僅顯示試算，不判斷觸發。');
}
function radarConcentration(x){
 let c=R.concentration(positions,market.quotes,x.code);return card('持股集中度觀察','<div class="grid">'+metric('本機已報價市值',fmt(c.total,0),'NT$')+metric('此標的市值比重',pct(c.current),'非完整資產或穿透持股')+'</div>'+(c.current!==null&&c.current>=30?banner('此單檔佔已報價部位 30% 或以上：僅為集中度提醒門檻，非適合任一投資人的比例。'):'')+(c.unknown?banner('有 '+c.unknown+' 筆未報價持股未計入。'):'')+'<small>未計現金、其他帳戶與 ETF 成分股重疊；不據此自動配置資金。</small>');
}
function radarBackView(a){
 if(!['index','stock','leveraged'].includes(a.type))return card('策略回測',empty('產品類型未確認適用策略；仍可使用既有通用均線回測。'));
 let label=a.type==='index'?'回檔階梯測試（5、10、15、20%）':'20日均線歷史情境';
 let note=a.type==='index'?'前 60 日暖身。當前一收盤首次達到某級回檔，次日開盤投入初始資金 1/4；可同日觸發複數級，各級只投入一次，未用資金保留，期末按收盤清算。':'前一日收盤相對 MA20 決定次日開盤持有或清空；僅歷史情境。槓桿商品不代表可自動長期加碼。';
 return card('策略回測 · '+label,'<p class="muted">'+note+'</p><form id="radar-backtest" class="controls"><label>單邊手續費 %<input id="radarFee" type="number" min="0" max="5" step=".0001" value="'+radarFee+'" required></label><label>賣出交易稅 %<input id="radarTax" type="number" min="0" max="5" step=".01" value="'+radarTax+'" required></label><button>執行歷史回測</button></form><div id="radarBackResult">'+(radarResult?backOutput(a):empty('選擇參數後執行。'))+'</div><small>未還原股價；未含配息、分割、滑價、最低手續費、實際成交限制及現金利息。稅費請依商品及券商核對，結果不代表未來。</small>');
}
function backOutput(a){
 let r=radarResult;if(!r)return empty('至少需要足夠日線才能回測。');
 let body='<div class="grid">'+metric('策略期末報酬',pct(r.returnPct),'含指定成本',color(r.returnPct))+metric('最大回撤',fmt(r.drawdown)+'%','每日資產曲線')+metric('買入持有比較',pct(r.buyHold),'相同期間與費稅')+(r.entries?metric('未投入本金比',fmt(r.uninvested)+'%','模型保留現金'):metric('交易次數',r.trades,'含期末清算'))+'</div>'+chart(r.curve,'value');
 if(r.entries)body+='<div class="scroll"><table><thead><tr><th>訊號日</th><th>執行日</th><th>回檔級</th><th>次日開盤</th></tr></thead><tbody>'+r.entries.map(e=>'<tr><td>'+esc(e.signal)+'</td><td>'+esc(e.date)+'</td><td>'+e.threshold+'%</td><td>'+fmt(e.open)+'</td></tr>').join('')+'</tbody></table></div>';
 return body;
}
function radarRender(){
 const x=q(radarCode),a=radarAnalysis();
 const search='<form id="radar-lookup" class="controls"><label>上市代號<input id="radarCode" value="'+esc(radarCode)+'" required maxlength="6" autocapitalize="characters"></label><button>查詢觀察</button></form><div class="charttools">'+['0050','00631L','00403A','2330','00878','00919'].map(c=>'<button class="secondary" data-radarcode="'+c+'">'+c+'</button>').join('')+'</div>';
 return card('進場與加碼雷達',search)+(x?radarSummary(x,a)+radarRanges(a)+radarBudgetView(a)+radarConcentration(x)+radarStopView(x,a)+radarBackView(a):empty('無此上市標的的已驗證行情。'))+card('規則來源及限制','<p><a href="https://www.twse.com.tw/zh/products/securities/etf/products/domestic.html" target="_blank" rel="noopener">證交所國內指數 ETF</a> · <a href="https://www.twse.com.tw/zh/products/securities/etf/products/li.html" target="_blank" rel="noopener">槓桿反向 ETF</a> · <a href="https://www.twse.com.tw/zh/ETFortune/etfInfo/00919" target="_blank" rel="noopener">00919</a> · <a href="https://www.twse.com.tw/zh/products/securities/etf/products/content.html?00878=" target="_blank" rel="noopener">00878</a></p><small>原型規則只對目前已查證的 19 個台灣指數 ETF 啟用；其他 ETF 未核對則僅顯示風險。一般股票依 4 位非零代號識別，非官方完整分類清單。所有訊號只供研究，不保證報酬。</small>');
}
render=function(){if(route!==11){radarBaseRender();return}$('nav').innerHTML=pages.map((p,i)=>'<button data-route="'+i+'" class="'+(i===route?'active':'')+'">'+esc(p)+'</button>').join('');$('title').textContent=pages[route];$('content').innerHTML=radarRender()};
function setRadarCode(c){radarCode=c.trim().toUpperCase();radarResult=null;radarStop=null;radarBasis='';radarLoss='';radarGain='';radarTax=R.kind(q(radarCode))==='stock' ? .3 : .1;go(11)}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(b?.dataset.radarcode)setRadarCode(b.dataset.radarcode)});
document.addEventListener('submit',e=>{let id=e.target.id;if(!id.startsWith('radar-'))return;e.preventDefault();const x=q(radarCode),a=radarAnalysis();if(id==='radar-lookup'){setRadarCode($('radarCode').value);return}if(!x)return;if(id==='radar-budget'){radarBudget=$('radarBudget').value;radarN=+$('radarN').value;$('radarBudgetResult').innerHTML=budgetOutput(a)}if(id==='radar-stop'){radarBasis=$('radarBasis').value;radarLoss=$('radarLoss').value;radarGain=$('radarGain').value;radarStop=true;$('radarStopResult').innerHTML=stopOutput(x,a)}if(id==='radar-backtest'){radarFee=+$('radarFee').value;radarTax=+$('radarTax').value;radarResult=a.type==='index'?R.drawdownBacktest(rows(radarCode),radarFee,radarTax):E.backtest(rows(radarCode),radarFee,radarTax,20);$('radarBackResult').innerHTML=backOutput(a)}});
render();
