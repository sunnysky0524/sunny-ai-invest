"""Pull public TWSE data. Never substitute synthetic prices."""
import json, math, time, datetime as dt, pathlib, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
ROOT=pathlib.Path(__file__).resolve().parents[1]/'site/data'
API='https://openapi.twse.com.tw/v1/exchangeReport/'
HIST='https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY'
DAILY='https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX'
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
    # TWSE returns a non-OK status before the first session of a month.
    if p.get('stat') in ('很抱歉，沒有符合條件的資料!', '很抱歉，沒有符合條件的資料！') and not p.get('data'):
        return []
    if p.get('stat')!='OK': raise ValueError(str(p.get('stat')))
    if p.get('data')==[]: return []
    cols={k:p['fields'].index(k) for k in ['日期','開盤價','最高價','最低價','收盤價','成交股數']}
    rows=[]
    for r in p['data']:
        d=date(r[cols['日期']]); o,h,l,c,v=[number(r[cols[k]]) for k in ['開盤價','最高價','最低價','收盤價','成交股數']]
        if valid(o,h,l,c,v): rows.append({'date':d,'open':o,'high':h,'low':l,'close':c,'volume':v})
    return rows
def valid(o,h,l,c,v):
    return None not in [o,h,l,c,v] and 0<l<=min(o,c)<=max(o,c)<=h and v>=0
def month_before(day):
    return (day.replace(day=1)-dt.timedelta(days=1)).replace(day=1)

def reference(benchmark,today):
    # Ask for the actual trading month, not the runner's wall-clock month.
    stamp=date(benchmark['Date']) if benchmark.get('Date') else None
    month=dt.date.fromisoformat(stamp) if stamp else today
    ref=history('2330',month.strftime('%Y%m01'))
    if not stamp and not ref:
        ref=history('2330',month_before(today).strftime('%Y%m01'))
    return ref

def daily_bars(benchmark):
    """Verify the dated all-market report against the same day's 2330 OHLC."""
    day=benchmark['date']
    url=DAILY+'?'+urllib.parse.urlencode({'date':day.replace('-',''),'type':'ALLBUT0999','response':'json'})
    p=get(url)
    if p.get('stat')!='OK' or date(p.get('date'))!=day:
        raise ValueError('Missing or mismatched TWSE MI_INDEX: '+day)
    fields=['證券代號','開盤價','最高價','最低價','收盤價','成交股數']
    table,=[t for t in p['tables'] if set(fields)<=set(t.get('fields',[]))]
    indices=[table['fields'].index(k) for k in fields]
    result={}
    for line in table['data']:
        code=str(line[indices[0]]).strip()
        if not code.isalnum() or len(code)>6: continue
        o,h,l,c,v=[number(line[i]) for i in indices[1:]]
        if not valid(o,h,l,c,v): continue
        if code in result: raise ValueError('Duplicate MI_INDEX code: '+code)
        result[code]=dict(date=day,open=o,high=h,low=l,close=c,volume=v)
    if len(result)<500 or any(result.get('2330',{}).get(k)!=benchmark[k] for k in ('open','high','low','close')):
        raise ValueError('Incomplete or inconsistent TWSE MI_INDEX: '+day)
    return result,url

def recover_sessions(series,previous,asof,ref):
    """Only fill intervening trading dates, never interpolate holidays."""
    if not previous or previous==asof: return []
    if previous>asof: raise ValueError('Refusing to regress the published snapshot')
    days={r['date']:r for r in ref}
    month=dt.date.fromisoformat(asof).replace(day=1)
    while previous<month.isoformat():
        month=month_before(month)
        bars=history('2330',month.strftime('%Y%m01'))
        if not bars: raise ValueError('Cannot verify missing market sessions')
        days.update((r['date'],r) for r in bars)
        time.sleep(1.5)
    sources=[]
    for day in sorted(d for d in days if previous<d<asof):
        results,url=daily_bars(days[day])
        for code,bar in results.items():
            series.setdefault(code,[]).append(bar)
        sources.append(url)
        print('Recovered TWSE session',day,len(results),flush=True)
        time.sleep(1.5)
    return sources

def main():
    now=dt.datetime.now(ZoneInfo('Asia/Taipei')); today=now.date()
    raw=get(API+'STOCK_DAY_ALL'); valuations=get(API+'BWIBBU_ALL')
    if not isinstance(raw,list) or len(raw)<500: raise ValueError('Unexpected market size')
    byval={str(r.get('Code')):r for r in valuations}
    # Require a dated source, cross-check latest benchmark against history.
    benchmark=next(r for r in raw if r.get('Code')=='2330')
    ref=reference(benchmark,today)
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
    trading_day=dt.date.fromisoformat(asof)
    if not 0<=(today-trading_day).days<=10: raise ValueError('Market date stale or in future')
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
    snapshot=ROOT/'market.json'
    previous=json.loads(snapshot.read_text())['asof'] if snapshot.exists() else None
    recovered=recover_sessions(old,previous,asof,ref)
    series={code:bars[-260:] for code,bars in old.items()}
    for code in WATCH:
        prior=old.get(code,[])
        n=1 if len(prior)>=100 else 7
        rows={r['date']:r for r in prior}
        month=trading_day.replace(day=1)
        for i in range(n):
            try:
                for r in history(code,month.strftime('%Y%m01')): rows[r['date']]=r
            except Exception as e: print(code,month,'unavailable',type(e).__name__)
            month=month_before(month); time.sleep(1.5)
        series[code]=sorted((r for r in rows.values() if r['date']<=asof),key=lambda x:x['date'])[-260:]
    # Accumulate all listed symbols over time, no generated backfill.
    for q in market:
        rows={r['date']:r for r in old.get(q['code'],[])}
        rows.update({r['date']:r for r in series.get(q['code'],[])})
        rows[asof]={k:q[k] for k in ('open','high','low','close','volume')}|{'date':asof}
        series[q['code']]=sorted(rows.values(),key=lambda x:x['date'])[-260:]
    write(histpath,{'series':series})
    write(ROOT/'market.json',{'asof':asof,'retrievedAt':now.isoformat(),'sources':[API+'STOCK_DAY_ALL',API+'BWIBBU_ALL',HIST,*recovered],'quotes':market})
    print('Verified snapshot',asof,len(market))
if __name__=='__main__': main()
