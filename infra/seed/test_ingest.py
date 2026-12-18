import unittest
from ingest_osm import geohash, late_hours, normalize

class IngestionTests(unittest.TestCase):
    def test_known_geohash(self):
        self.assertEqual(geohash(42.6, -5.6, 5), 'ezs42')
    def test_explicit_late_hours(self):
        for value in ('24/7', 'Mo-Sa 09:00-23:00; Su off', '18:00-02:00', '20:00-24:00'):
            self.assertTrue(late_hours(value), value)
        for value in ('09:00-17:00', 'sunrise-sunset', 'off', '"24/7"', '24/7 off'):
            self.assertFalse(late_hours(value), value)
    def test_does_not_infer_shelter_or_names(self):
        node = {'type':'node','id':123,'lat':28.6,'lon':77.2,'tags':{'railway':'station'}}
        self.assertIsNone(normalize(node, 'Delhi'))
        node['tags']['shelter'] = 'yes'
        result = normalize(node, 'Delhi')
        self.assertEqual(result['name_en'], '')
        self.assertEqual(result['osm_id'], 123)

if __name__ == '__main__':
    unittest.main()
