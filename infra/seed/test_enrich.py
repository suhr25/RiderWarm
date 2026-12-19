"""Synthetic unit fixtures only; no test records are written to application datasets."""
import unittest
from enrich_osm import normalize_feature

class ExpandedSourceTests(unittest.TestCase):
    def test_unknown_hours_remain_unknown(self):
        item=normalize_feature({'type':'node','id':1,'lat':12.96,'lon':77.71,'tags':{'amenity':'cafe','name':'TEST ONLY'}},'Karnataka')
        self.assertEqual(item['opening_hours'],'')
        self.assertFalse(item['verified'])
        self.assertEqual(item['coordinate_kind'],'osm_node')
    def test_area_coordinates_and_ids_are_distinct(self):
        item=normalize_feature({'type':'way','id':1,'center':{'lat':12.96,'lon':77.71},'tags':{'amenity':'fuel'}},'Karnataka')
        self.assertEqual(item['id'],'osm-way-1')
        self.assertEqual(item['osm_type'],'way')
        self.assertEqual(item['coordinate_kind'],'osm_center')
    def test_restricted_and_unmapped_areas_are_not_invented(self):
        self.assertIsNone(normalize_feature({'type':'node','id':1,'lat':12.96,'lon':77.71,'tags':{'amenity':'cafe','access':'private'}},'Karnataka'))
        self.assertIsNone(normalize_feature({'type':'way','id':1,'tags':{'amenity':'cafe'}},'Karnataka'))

if __name__=='__main__': unittest.main()
