import unittest,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from update import number,date,valid
class Test(unittest.TestCase):
    def test_date(self):
        self.assertEqual(date('115/12/24'),'2026-12-24')
        self.assertEqual(date('20261224'),'2026-12-24')
    def test_numbers(self):
        self.assertEqual(number('1,234.00'),1234)
        self.assertIsNone(number('--'))
        self.assertIsNone(number('nan'))
    def test_valid(self):
        self.assertTrue(valid(10,12,9,11,100))
        self.assertFalse(valid(10,9,8,11,100))
        self.assertFalse(valid(10,12,9,None,100))
if __name__=='__main__':unittest.main()
