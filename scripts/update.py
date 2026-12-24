"""Pull public TWSE data. Never substitute synthetic prices."""
import json, math, time, datetime as dt, pathlib, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
ROOT=pathlib.Path(__file__).resolve().parents[1]/'site/data'
API='https://openapi.twse.com.tw/v1/exchangeReport/'
HIST='https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY'
WATCH=['2330','2317','2454','2308','2881','2882','2412','0050','00631L','0056','00878','00919','00403A']
def number(v):
    try:
        n=float(str(v).replace(',','').replace('＋','+').strip())
        return n if math.isfinite(n) else None
    except (ValueError,TypeError): return None
def date(v):
    s=str(v).strip()
    if '/' in s:
        y,m,d=map(int,s.split('/')); return dt.date(y+1911 if y<1911 else y,m,d).isoformat()
    if len(s) in (7,8) and s.isdigit():
        y=int(s[:-4]); return dt.date(y+1911 if y<1911 else y,int(s[-4:-2]),int(s[-2:])).isoformat()
    return dt.date.fromisoformat(s).isoformat()
def get(url):
    for i in range(3):
        try:
            req=urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'SunnyAIInvest/1.0 public research dashboard'})
            with urllib.request.urlopen(req,timeout=40) as r: return json.load(r)
        except Exception:
            if i==2: raise
            time.sleep(3*(i+1))
def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.tmp'); tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)); tmp.replace(path)
def history(code,month):
    p=get(HIST+'?'+urllib.parse.urlencode({'date':month,'stockNo':code,'response':'json'}))
    if p.get('stat')!='OK': raise ValueError(str(p.get('stat')))
    cols={k:p['fields'].index(k) for k in ['日期','開盤價','最高價','最低價','收盤價','成交股數']}
    rows=[]
    for r in p['data']:
        d=date(r[cols['日期']]); o,h,l,c,v=[number(r[cols[k]]) for k in ['開盤價','最高價','最低價','收盤價','成交股數']]
        if valid(o,h,l,c,v): rows.append({'date':d,'open':o,'high':h,'low':l,'close':c,'volume':v})
    return rows
def valid(o,h,l,c,v):
    return None not in [o,h,l,c,v] and 0<l<=min(o,c)<=max(o,c)<=h and v>=0
def main():
    now=dt.datetime.now(ZoneInfo('Asia/Taipei')); today=now.date()
    raw=get(API+'STOCK_DAY_ALL'); valuations=get(API+'BWIBBU_ALL')
    if not isinstance(raw,list) or len(raw)<500: raise ValueError('Unexpected market size')
    byval={str(r.get('Code')):r for r in valuations}
    # Require a dated source, cross-check latest benchmark against history.
    ref=history('2330',today.strftime('%Y%m01'))
    if not ref:
        prev=today.replace(day=1)-dt.timedelta(days=1); ref=history('2330',prev.strftime('%Y%m01'))
    benchmark=next(r for r in raw if r.get('Code')=='2330')
    signature=tuple(number(benchmark.get(k)) for k in ['OpeningPrice','HighestPrice','LowestPrice','ClosingPrice'])
    if benchmark.get('Date'):
        asof=date(benchmark['Date'])
        matched=[r for r in ref if r['date']==asof and tuple(r[k] for k in ['open','high','low','close'])==signature]
    else:
        # The two official endpoints may update at different times.
        matched=[r for r in ref[-10:] if tuple(r[k] for k in ['open','high','low','close'])==signature]
        if len(matched)>1:
            matched=[r for r in matched if r['volume']==number(benchmark.get('TradeVolume'))]
        asof=matched[0]['date'] if len(matched)==1 else None
    if len(matched)!=1 or not asof:
        raise ValueError('Cannot uniquely align benchmark OHLC with official historical trade date')
    print('Cross-checked benchmark date:',asof,'daily volume',benchmark.get('TradeVolume'),'history volume',matched[0]['volume'],flush=True)
    if (today-dt.date.fromisoformat(asof)).days>10: raise ValueError('Market data stale')
    market=[]
    for r in raw:
        code=str(r.get('Code','')).strip()
        if not code.isalnum() or len(code)>6: continue
        o,h,l,c,v=[number(r.get(k)) for k in ['OpeningPrice','HighestPrice','LowestPrice','ClosingPrice','TradeVolume']]
        if not valid(o,h,l,c,v): continue
        if r.get('Date') and date(r['Date'])!=asof: raise ValueError('Quote date mismatch')
        val=byval.get(code,{})
        if val.get('Date') and date(val['Date'])!=asof: val={}
        market.append(dict(code=code,name=str(r.get('Name','')),open=o,high=h,low=l,close=c,volume=v,change=number(r.get('Change')),pe=number(val.get('PEratio')),yieldPct=number(val.get('DividendYield')),pb=number(val.get('PBratio')),etf=code.startswith('00')))
    if len(market)<500: raise ValueError('Too few valid rows')
    old={}
    histpath=ROOT/'history.json'
    if histpath.exists(): old=json.loads(histpath.read_text()).get('series',{})
    series={}
    for code in WATCH:
        prior=old.get(code,[])
        n=1 if len(prior)>=100 else 7
        rows={r['date']:r for r in prior}
        month=today.replace(day=1)
        for i in range(n):
            try:
                for r in history(code,month.strftime('%Y%m01')): rows[r['date']]=r
            except Exception as e: print(code,month,'unavailable',type(e).__name__)
            month=(month-dt.timedelta(days=1)).replace(day=1); time.sleep(1.5)
        series[code]=sorted((r for r in rows.values() if r['date']<=asof),key=lambda x:x['date'])[-260:]
    # Accumulate all listed symbols over time, no generated backfill.
    for q in market:
        rows={r['date']:r for r in old.get(q['code'],[])}
        rows.update({r['date']:r for r in series.get(q['code'],[])})
        rows[asof]={k:q[k] for k in ('open','high','low','close','volume')}|{'date':asof}
        series[q['code']]=sorted(rows.values(),key=lambda x:x['date'])[-260:]
    write(histpath,{'series':series})
    write(ROOT/'market.json',{'asof':asof,'retrievedAt':now.isoformat(),'sources':[API+'STOCK_DAY_ALL',API+'BWIBBU_ALL',HIST],'quotes':market})
    print('Verified snapshot',asof,len(market))
if __name__=='__main__': main()
