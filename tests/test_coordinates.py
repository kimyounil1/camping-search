import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location("coords",pathlib.Path(__file__).resolve().parents[1]/"scripts/fill_coordinates.py")
c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
class CoordinateTests(unittest.TestCase):
    def test_named_coordinates(self):
        self.assertEqual(c.extract_coordinates('var lng = "127.2537753"; var lat = "36.642983"; new naver.maps.LatLng(lat,lng);'),(36.642983,127.2537753))
    def test_literal_coordinates(self):
        self.assertEqual(c.extract_coordinates('new naver.maps.LatLng(37.5,127.0)'),(37.5,127.0))
    def test_bad_or_missing_coordinates_are_not_guessed(self):
        self.assertIsNone(c.extract_coordinates('new naver.maps.LatLng(0,0)'))
        self.assertIsNone(c.extract_coordinates('<html>목록으로 이동</html>'))
