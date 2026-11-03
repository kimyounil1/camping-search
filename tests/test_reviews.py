import importlib.util,pathlib,unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location("reviews",pathlib.Path(__file__).resolve().parents[1]/"scripts/update_naver_reviews.py")
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.item={"name":"캠프","naverReview":{"placeId":"123","placeName":"캠프","total":140,"visitor":100,"blog":40,"updatedAt":"2026-10-23"}}
    def test_failure_preserves_success_date(self):
        with patch.object(r,"fetch_place_detail_by_id",return_value=None):
            value=r.refresh_review(self.item,"2026-11-03")
        self.assertEqual(value["updatedAt"],"2026-10-23")
        self.assertEqual(value["total"],140)
        self.assertEqual(value["lastAttemptStatus"],"failed")
    def test_missing_counts_cannot_reduce_reviews(self):
        with patch.object(r,"fetch_place_detail_by_id",return_value={"placeId":"123","visitor":100,"blog":0,"total":100,"countsComplete":False}):
            value=r.refresh_review(self.item,"2026-11-03")
        self.assertEqual(value["total"],140)
        self.assertEqual(value["updatedAt"],"2026-10-23")
        self.assertEqual(value["lastAttemptStatus"],"incomplete")
    def test_complete_response_advances_date(self):
        with patch.object(r,"fetch_place_detail_by_id",return_value={"placeId":"123","visitor":110,"blog":45,"total":155,"countsComplete":True}):
            value=r.refresh_review(self.item,"2026-11-03")
        self.assertEqual(value["total"],155)
        self.assertEqual(value["updatedAt"],"2026-11-03")
        self.assertEqual(value["lastAttemptStatus"],"ok")
    def test_zero_guard_does_not_claim_freshness(self):
        with patch.object(r,"fetch_place_detail_by_id",return_value={"placeId":"123","visitor":0,"blog":0,"total":0,"countsComplete":True}):
            value=r.refresh_review(self.item,"2026-11-03")
        self.assertEqual(value["total"],140)
        self.assertEqual(value["updatedAt"],"2026-10-23")

    def test_parser_distinguishes_missing_blog_from_zero(self):
        import json
        candidate={"__typename":"PlaceDetailBase","id":"123","name":"캠프","visitorReviewsTotal":100}
        html="window.__APOLLO_STATE__ = "+json.dumps({"PlaceDetailBase:123":candidate})+";"
        self.assertFalse(r.extract_apollo_candidates(html)[0]["countsComplete"])
        candidate["cafeBlogReviewsTotal"]=0
        html="window.__APOLLO_STATE__ = "+json.dumps({"PlaceDetailBase:123":candidate})+";"
        self.assertTrue(r.extract_apollo_candidates(html)[0]["countsComplete"])
