"""Read free official institutional flows for the validated market trading date."""
import json, re, urllib.parse
from update import ROOT, get, number, date, write
T86='https://www.twse.com.tw/rwd/zh/fund/T86'
def parse_flows(payload, asof):
    if payload.get('stat')!='OK':
        raise ValueError('TWSE T86 unavailable')
    title=str(payload.get('title',''))
    match=re.search(r'(\d{2,4})年\s*(\d{1,2})月\s*(\d{1,2})日',title)
    if match:
        source_date=date('/'.join(match.groups()))
    elif payload.get('date'):
        source_date=date(payload['date'])
    else:
        raise ValueError('T86 has no explicit trading date')
    if source_date!=asof: raise ValueError('T86 date mismatch')
    fields=payload['fields']
    columns={k:fields.index(v) for k,v in {
        'code':'證券代號','foreign':'外陸資買賣超股數(不含外資自營商)',
        'trust':'投信買賣超股數','dealer':'自營商買賣超股數',
        'total':'三大法人買賣超股數'}.items()}
    data={}
    for row in payload['data']:
        code=str(row[columns['code']]).strip()
        vals={k:number(row[i]) for k,i in columns.items() if k!='code'}
        if any(v is None or not v.is_integer() for v in vals.values()): continue
        if vals['foreign']+vals['trust']+vals['dealer']!=vals['total']: continue
        if code in data: raise ValueError('Duplicate T86 code')
        data[code]=vals
    if len(data)<500: raise ValueError('Incomplete T86 flow data')
    return data
def main():
    market=json.loads((ROOT/'market.json').read_text())
    asof=market['asof']
    url=T86+'?'+urllib.parse.urlencode({'date':asof.replace('-',''),'selectType':'ALLBUT0999','response':'json'})
    try:
        flows=parse_flows(get(url),asof)
        codes={q['code'] for q in market['quotes']}
        flows={k:v for k,v in flows.items() if k in codes}
        if len(flows)<500: raise ValueError('Insufficient intersection with quotes')
        write(ROOT/'flows.json',{'asof':asof,'source':url,'flows':flows})
        print('T86 validated',asof,len(flows),flush=True)
    except Exception as e:
        print('T86 unavailable — no fabricated data:',str(e),flush=True)
        # Explicit missing data, never show stale flow for a different session.
        write(ROOT/'flows.json',{'asof':asof,'source':url,'flows':{},'error':'官方資料不可用或驗證未通過'})
        if '--require' in __import__('sys').argv: raise
if __name__=='__main__': main()
