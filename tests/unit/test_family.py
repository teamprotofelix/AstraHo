import copy,json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from validate_family import validate
class FamilyValidation(unittest.TestCase):
    def setUp(self):
        self.data=json.loads((ROOT/'data/family/catalog.json').read_text())
        self.realms={'asteria-ii-public'}
    def test_public_catalog(self): validate(self.data,self.realms)
    def test_invalid_records(self):
        for field,value in [('publicationStatus','PRIVATE'),('continuityId','missing'),('sourceRefs',['missing']),('canonClass','CANON'),('worldRefs',['missing'])]:
            with self.subTest(field=field):
                d=copy.deepcopy(self.data);d['characters'][0][field]=value
                with self.assertRaises(Exception):validate(d,self.realms)
    def test_duplicate(self):
        self.data['characters'].append(copy.deepcopy(self.data['characters'][0]))
        with self.assertRaises(ValueError):validate(self.data,self.realms)
