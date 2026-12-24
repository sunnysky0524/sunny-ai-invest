import unittest,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from enrich import parse_flows
class Test(unittest.TestCase):
    def payload(self):
        return {'stat':'OK','title':'115年12月23日 三大法人買賣超日報','fields':['證券代號','外陸資買賣超股數(不含外資自營商)','投信買賣超股數','自營商買賣超股數','三大法人買賣超股數'],'data':[[str(1000+i),'100','-20','5','85'] for i in range(501)]}
    def test_valid(self):
        p=self.payload();self.assertEqual(parse_flows(p,'2026-12-23')['1000']['total'],85)
    def test_date_mismatch(self):
        with self.assertRaises(ValueError):parse_flows(self.payload(),'2026-12-24')
    def test_invalid_total(self):
        p=self.payload();p['data'][0][-1]='999';self.assertNotIn('1000',parse_flows(p,'2026-12-23'))
if __name__=='__main__':unittest.main()
