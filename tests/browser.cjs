const {webkit,chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{for(const [name,engine,opts] of [['iPhone WebKit',webkit,devices['iPhone 13']],['Desktop Chromium',chromium,{viewport:{width:1280,height:900}}]]){
 let browser=await engine.launch({headless:true});let page=await browser.newPage(opts),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8173');await page.getByText('1,376',{exact:true}).waitFor({timeout:15000}).catch(()=>{});await page.waitForFunction(()=>document.getElementById('status').textContent.includes('盤後 '));
 await page.getByRole('button',{name:'0050 元大台灣50',exact:true}).first().click();await page.getByRole('img',{name:'日K線及成交量'}).waitFor();await page.getByRole('button',{name:'20日',exact:true}).click();await page.getByRole('button',{name:'加入自選清單',exact:true}).click();
 await page.getByRole('button',{name:'自選清單',exact:true}).click();assert.match(await page.locator('#content').innerText(),/0050/);
 await page.getByRole('button',{name:'法人籌碼',exact:true}).click();assert.match(await page.locator('#content').innerText(),/法人買超排行/);assert.ok(await page.locator('tbody tr').count()>0);
 await page.getByRole('button',{name:'持股管理',exact:true}).click();await page.locator('#pcode').fill('0050');await page.locator('#shares').fill('100');await page.locator('#cost').fill('50');await page.getByRole('button',{name:'新增',exact:true}).click();assert.match(await page.locator('#content').innerText(),/5,000/);await page.reload();await page.getByRole('button',{name:'持股管理',exact:true}).click();assert.match(await page.locator('tbody').innerText(),/0050/);
 await page.getByRole('button',{name:'定期定額',exact:true}).click();await page.locator('#rate').fill('0');await page.getByRole('button',{name:'試算',exact:true}).click();assert.match(await page.locator('#projection').innerText(),/1,200,000/);
 for(const n of ['市場總覽','智慧選股','個股診斷','ETF 比較','持股管理','策略回測','盤後報告','風險預警','定期定額','法人籌碼','自選清單']){await page.getByRole('button',{name:n,exact:true}).click();assert.ok(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),name+' viewport overflow')}
 assert.deepEqual(errors,[]);await browser.close();console.log(name,'11 pages, candles, watch, official flows, portfolio persistence and calculator verified');
}})().catch(e=>{console.error(e);process.exit(1)})
