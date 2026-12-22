import io
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

from backend.app import (
    SystemStats, WasteCategory, WasteRecord, create_app, db, update_statistics,
)


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.uploads = Path(self.directory.name)
        self.app = create_app({
            "TESTING": True,
            "UPLOAD_FOLDER": str(self.uploads),
            "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            "CORS_ORIGINS": "https://allowed.example, https://second.example",
        })
        self.client = self.app.test_client()
        self.context = self.app.app_context()
        self.context.push()

    def tearDown(self):
        db.session.remove()
        db.engine.dispose()
        self.context.pop()
        self.directory.cleanup()

    def upload(self, name="green.png", content=None, **fields):
        if content is None:
            green = np.full((32, 32, 3), (0, 255, 0), dtype=np.uint8)
            ok, png = cv2.imencode(".png", green)
            self.assertTrue(ok)
            content = png.tobytes()
        return self.client.post("/api/classify", data={
            "image": (io.BytesIO(content), name), **fields,
        })

    def check_json(self, response, status=200):
        self.assertEqual(response.status_code, status, response.data)
        self.assertTrue(response.is_json)
        data = response.get_json()
        if status >= 400:
            self.assertTrue(data["error"])
        return data

    def test_health(self):
        self.assertEqual(self.check_json(self.client.get("/api/health"))["status"], "healthy")

    def test_initial_statistics_and_categories(self):
        stats = self.check_json(self.client.get("/api/statistics"))
        self.assertEqual(stats["total_waste_processed"], 0)
        names = ["Organic", "Plastic", "Metal", "Paper", "Glass", "Other"]
        for name in names:
            self.assertEqual(stats[name.lower() + "_count"], 0)
        categories = self.check_json(self.client.get("/api/categories"))
        self.assertCountEqual([c["name"] for c in categories], names)

    def test_first_classification(self):
        result = self.check_json(self.upload(weight="0", location="Gate"))
        self.assertEqual(result["waste_type"], "organic")
        self.assertTrue(result["recommendations"]["items"])
        db.session.remove()
        record = WasteRecord.query.one()
        self.assertEqual(record.id, result["record_id"])
        self.assertEqual((record.location, record.weight, record.status), ("Gate", 0, "pending"))
        self.assertTrue(Path(record.image_path).is_file())
        stats = self.check_json(self.client.get("/api/statistics"))
        self.assertEqual(stats["total_waste_processed"], 1)
        self.assertEqual(stats["organic_count"], 1)
        counts = self.check_json(self.client.get("/api/waste-by-type"))
        self.assertEqual(counts["data"], [{"type": "organic", "count": 1}])

    def test_unicode_only_upload_stem(self):
        self.check_json(self.upload(name="废品.png"))
        path = Path(WasteRecord.query.one().image_path)
        self.assertTrue(path.is_file())
        self.assertRegex(path.name, r"^[a-zA-Z0-9_]+_upload\.png$")

    def test_invalid_uploads(self):
        self.check_json(self.client.post("/api/classify"), 400)
        for fields in ({"name": ""}, {"name": "green.txt"}, {"content": b"corrupt"},
                       {"location": "x" * 101}):
            with self.subTest(fields=fields):
                self.check_json(self.upload(**fields), 400)
                self.assertEqual(list(self.uploads.iterdir()), [])
        self.assertEqual(WasteRecord.query.count(), 0)

    def test_whitespace_weight_is_absent(self):
        self.check_json(self.upload(weight="   "))
        self.assertIsNone(WasteRecord.query.one().weight)

    def test_long_upload_filename(self):
        self.check_json(self.upload(name="x" * 150 + ".png"))
        path = Path(WasteRecord.query.one().image_path)
        self.assertTrue(path.is_file())
        self.assertEqual(path.name.rsplit("_", 1)[-1], "x" * 80 + ".png")

    def test_invalid_weights(self):
        for weight in ("-1", "NaN", "inf", "abc"):
            with self.subTest(weight=weight):
                self.check_json(self.upload(weight=weight), 400)
        self.assertEqual(list(self.uploads.iterdir()), [])

    def test_oversized_upload(self):
        response = self.upload(content=bytes(16 * 1024 * 1024 + 1))
        self.check_json(response, 413)
        response.request.environ["wsgi.input"].close()
        response.close()
        self.assertEqual(list(self.uploads.iterdir()), [])

    def test_records_pagination_and_order(self):
        # Highest ID is oldest. Equal timestamps must break ties by descending ID.
        for i in range(1, 102):
            db.session.add(WasteRecord(id=i, waste_type="paper", confidence=0.8,
                                       timestamp=datetime(2026, 1, 1 if i == 101 else 2)))
        db.session.commit()
        first = self.check_json(self.client.get("/api/records?page=0&per_page=999"))
        self.assertEqual((first["current_page"], first["pages"], first["total"]), (1, 2, 101))
        self.assertEqual([r["id"] for r in first["records"]], list(range(100, 0, -1)))
        last = self.check_json(self.client.get("/api/records?page=2&per_page=100"))
        self.assertEqual([r["id"] for r in last["records"]], [101])
        self.assertEqual(self.check_json(self.client.get("/api/records?page=999"))["records"], [])
        for key in ("page", "per_page"):
            self.check_json(self.client.get(f"/api/records?{key}=bad"), 400)
        self.assertEqual(self.check_json(self.client.get("/api/records/100")), first["records"][0])
        self.check_json(self.client.get("/api/records/999"), 404)

    def test_records_filters_and_pagination(self):
        rows = [("Plastic", "pending"), ("paper", "sorted"),
                ("bioplastic", "Sorted"), ("glass", "processed")]
        for i, (kind, status) in enumerate(rows, 1):
            db.session.add(WasteRecord(id=i, waste_type=kind, status=status,
                                       confidence=0.8, timestamp=datetime(2026, 1, 1)))
        db.session.commit()

        for params, ids in [
            ({"waste_type": "", "status": " "}, [4, 3, 2, 1]),
            ({"waste_type": "   ", "status": ""}, [4, 3, 2, 1]),
            ({"waste_type": "paper"}, [2]),
            ({"waste_type": " PLA "}, [3, 1]),
            ({"status": "sorted"}, [3, 2]),
            ({"waste_type": "pla", "status": " SORTED "}, [3]),
        ]:
            with self.subTest(params=params):
                data = self.check_json(self.client.get("/api/records", query_string=params))
                self.assertEqual([r["id"] for r in data["records"]], ids)

        page = self.check_json(self.client.get("/api/records?waste_type=pla&page=2&per_page=1"))
        self.assertEqual((page["current_page"], page["pages"], page["total"]), (2, 2, 2))
        self.assertEqual([r["id"] for r in page["records"]], [1])

    def test_records_literal_search(self):
        for kind in ("100% paper", "mixed_plastic", r"glass\metal"):
            db.session.add(WasteRecord(waste_type=kind, confidence=0.8))
        db.session.commit()
        for char, expected in [("%", "100% paper"), ("_", "mixed_plastic"), ("\\", r"glass\metal")]:
            with self.subTest(char=char):
                result = self.check_json(self.client.get("/api/records", query_string={"waste_type": char}))
                self.assertEqual([r["waste_type"] for r in result["records"]], [expected])

    def test_records_filter_validation(self):
        self.check_json(self.client.get("/api/records?status=bogus"), 400)
        self.check_json(self.client.get("/api/records?status=sort"), 400)
        self.check_json(self.client.get("/api/records?waste_type=" + "a" * 50))
        self.check_json(self.client.get("/api/records?waste_type=" + "a" * 51), 400)

    def test_status_updates(self):
        record_id = self.check_json(self.upload())["record_id"]
        url = f"/api/records/{record_id}"
        for status in ("processed", "sorted", "pending"):
            result = self.check_json(self.client.put(url + "/status", json={"status": status}))
            self.assertEqual(result["status"], status)
            db.session.remove()
            self.assertEqual(self.check_json(self.client.get(url))["status"], status)
        for payload in ({"status": "bad"}, {}, [], None):
            self.check_json(self.client.put(url + "/status", json=payload), 400)
        self.check_json(self.client.put("/api/records/999/status", json={"status": "sorted"}), 404)

    def test_create_and_duplicate_category(self):
        data = {"name": "Textiles", "color": "#123abc", "description": "Fabric", "bin_capacity": 0}
        created = self.check_json(self.client.post("/api/categories", json=data), 201)
        self.assertEqual(created, dict(data, id=created["id"]))
        self.assertIn(created, self.check_json(self.client.get("/api/categories")))
        error = self.check_json(self.client.post("/api/categories", json=data), 409)
        self.assertEqual(error["error"], "Category already exists")
        self.assertEqual(WasteCategory.query.count(), 7)

    def test_invalid_categories(self):
        invalid = {"name": [" ", 1, "x" * 51], "description": [False, "x" * 201],
                   "color": ["#gggggg", 12], "bin_capacity": [True, -1, float("nan"), "5"]}
        for key, values in invalid.items():
            for value in values:
                with self.subTest(key=key, value=value):
                    data = {"name": "Textiles", key: value}
                    self.check_json(self.client.post("/api/categories", json=data), 400)
        self.check_json(self.client.post("/api/categories", json=[]), 400)
        self.assertEqual(WasteCategory.query.count(), 6)

    @patch("backend.app.utc_now")
    def test_daily_utc_history(self, now):
        today = datetime(2026, 6, 1)
        for offset, category in [(-365, "paper"), (-364, "glass"), (-1, "organic"), (0, "metal")]:
            now.return_value = today + timedelta(days=offset)
            update_statistics(category)
        now.return_value = today + timedelta(hours=23, minutes=59)
        update_statistics("organic")
        self.assertEqual(SystemStats.query.count(), 4)

        def history(days):
            return self.check_json(self.client.get(f"/api/statistics/history?days={days}"))

        rows = history(999)
        self.assertEqual([r["total_waste_processed"] for r in rows], [2, 3, 5])
        self.assertEqual(history(2), rows[-2:])
        self.assertEqual(history(0), rows[-1:])
        self.assertEqual(rows[-1]["timestamp"], now.return_value.isoformat())
        self.assertEqual([rows[-1][k + "_count"] for k in ("paper", "glass", "organic", "metal")],
                         [1, 1, 2, 1])
        self.check_json(self.client.get("/api/statistics/history?days=bad"), 400)

    def test_cors_origins(self):
        for origin in ("https://allowed.example", "https://second.example", "https://denied.example"):
            response = self.client.get("/api/health", headers={"Origin": origin})
            expected = None if origin == "https://denied.example" else origin
            self.assertEqual(response.headers.get("Access-Control-Allow-Origin"), expected)

    def test_commit_failure_rolls_back_and_removes_image(self):
        with patch.object(db.session, "commit", side_effect=RuntimeError("commit failed")) as commit:
            with self.assertLogs("backend.app", level="ERROR"):
                self.check_json(self.upload(), 500)
            commit.assert_called_once()
        self.assertEqual(WasteRecord.query.count(), 0)
        self.assertEqual(SystemStats.query.count(), 0)
        self.assertEqual(list(self.uploads.iterdir()), [])

    def test_method_not_allowed(self):
        self.check_json(self.client.post("/api/health"), 405)
