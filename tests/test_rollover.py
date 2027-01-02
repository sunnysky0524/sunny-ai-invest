"""Regression tests for TWSE's month boundary and missed daily closes."""
import datetime as dt
import pathlib
import sys
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))
import update as u

HOLIDAY = dt.date(2027, 1, 1)
EMPTY = {'stat':'很抱歉，沒有符合條件的資料!', 'total':0}
DEC = {'stat':'OK', 'fields':['日期','開盤價','最高價','最低價','收盤價','成交股數'],
       'data':[['115/12/30','2,135','2,180','2,130','2,175','17,017,532'],
               ['115/12/31','2,140','2,165','2,135','2,150','18,205,173']]}
DAY = {'date':'2026-12-30','open':2135,'high':2180,'low':2130,'close':2175,'volume':17017532}

def requested_dates(fetch):
    return [parse_qs(urlsplit(call.args[0]).query)['date'][0] for call in fetch.call_args_list]

def report():
    rows=[[str(code),'1','2','1','2','100'] for code in range(1000,1500)]
    rows.append(['2330','2135','2180','2130','2175','17017532'])
    return {'stat':'OK','date':'20261230',
            'tables':[{}, {'fields':['證券代號','開盤價','最高價','最低價','收盤價','成交股數'],'data':rows}]}

class Rollover(unittest.TestCase):
    def test_dated_snapshot_uses_quote_month(self):
        with patch.object(u,'get',return_value=DEC) as fetch:
            self.assertEqual(u.reference({'Date':'1151231'},HOLIDAY)[-1]['date'],'2026-12-31')
            self.assertEqual(requested_dates(fetch),['20261201'])

    def test_undated_first_weekend(self):
        for payload in (EMPTY, {'stat':'OK','data':[]}):
            with patch.object(u,'get',side_effect=[payload,DEC]) as fetch:
                self.assertEqual(u.reference({},dt.date(2027,1,2))[0],DAY)
                self.assertEqual(requested_dates(fetch),['20270101','20261201'])

    def test_bad_response_is_not_a_holiday(self):
        with patch.object(u,'get',return_value={'stat':'Service unavailable'}) as fetch:
            with self.assertRaises(ValueError):
                u.reference({},HOLIDAY)
            self.assertEqual(fetch.call_count,1)

    def test_current_month(self):
        with patch.object(u,'get',return_value=DEC) as fetch:
            self.assertEqual(u.reference({},dt.date(2026,12,31))[0],DAY)
            self.assertEqual(requested_dates(fetch),['20261201'])

    @patch.object(u.time,'sleep')
    def test_backfill_and_no_holiday_bars(self,_):
        old={}
        with patch.object(u,'get',side_effect=[DEC,report()]) as fetch:
            ref=u.reference({'Date':'1151231'},HOLIDAY)
            urls=u.recover_sessions(old,'2026-12-29','2026-12-31',ref)
            self.assertEqual(requested_dates(fetch),['20261201','20261230'])
            self.assertEqual(old['2330'],[DAY])
            self.assertEqual(len(urls),1)
            self.assertEqual(u.recover_sessions(old,'2026-12-31','2026-12-31',ref),[])
            self.assertEqual(fetch.call_count,2)

    @patch.object(u.time,'sleep')
    def test_first_session_new_month_checks_previous(self,_):
        old={}
        with patch.object(u,'get',side_effect=[DEC,report()]) as fetch:
            with self.assertRaisesRegex(ValueError,'mismatched'):
                u.recover_sessions(old,'2026-12-30','2027-01-04',[])
            self.assertEqual(requested_dates(fetch),['20261201','20261231'])
            self.assertEqual(old,{})

    def test_inconsistent_ohlc_and_regression_rejected(self):
        with patch.object(u,'get',return_value=report()):
            with self.assertRaisesRegex(ValueError,'inconsistent'):
                u.daily_bars(dict(DAY,close=2000))
        with self.assertRaisesRegex(ValueError,'regress'):
            u.recover_sessions({},'2026-12-31','2026-12-29',[])

if __name__=='__main__':
    unittest.main()
