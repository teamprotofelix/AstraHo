import copy,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
from validate_site import check_catalog, load
class CatalogTest(unittest.TestCase):
    def test_valid(self): check_catalog(load('data/worlds.json'))
    def test_invalid(self):
        for field,value in [('id','bad id'),('url','http://bad.example'),('order',2),('orbPosition',{'x':101,'y':0}),('artwork','assets/missing.webp')]:
            with self.subTest(field=field):
                worlds=copy.deepcopy(load('data/worlds.json'));worlds[0][field]=value
                with self.assertRaises(Exception): check_catalog(worlds)
